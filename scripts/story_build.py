#!/usr/bin/env python3
"""Build the audio and timeline for a story ad (stories/<name>/story.json).

1. Speaks every line with its character's Edge TTS voice, pitch and speed
   (cached in build/story/<name>/voice/).
2. Lays the lines out scene by scene, with each scene's lead-in, tail and sound cues.
3. Mixes voices, synthesized sound effects and synthesized music (ducked under speech).
4. Measures how loud each line is on every video frame, so the characters' mouths
   move with their own voice.
5. Writes remotion/public/story/<name>/{mix.wav,timeline.json,...} for Remotion.

Then render with:  python3 scripts/story_render.py <name>

Behind a TLS-inspecting proxy set SSL_CERT_FILE to the proxy's CA bundle.
"""

from __future__ import annotations

import argparse
import asyncio
import hashlib
import json
import os
import shutil
import ssl
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import story_sounds as snd  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
RATE = snd.RATE


def patch_edge_tts_ssl() -> None:
    cafile = os.environ.get("SSL_CERT_FILE")
    if not (cafile and os.path.isfile(cafile)):
        return
    import edge_tts.communicate as communicate

    ctx = ssl.create_default_context(cafile=cafile)
    communicate._SSL_CTX = ctx  # older edge-tts
    communicate.SSL_CTX = ctx  # edge-tts 7.x


async def speak(text: str, voice: str, pitch: str, rate: str, out: Path) -> None:
    import edge_tts

    for attempt in range(4):
        try:
            await edge_tts.Communicate(text, voice, rate=rate, pitch=pitch).save(str(out))
            if out.stat().st_size > 0:
                return
        except Exception as exc:  # network hiccups
            print(f"  retry {attempt + 1}: {exc}", file=sys.stderr)
            await asyncio.sleep(1.5 * (attempt + 1))
    raise RuntimeError(f"TTS failed for: {text}")


def read_audio(path: Path) -> np.ndarray:
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(path), "-f", "f32le", "-ac", "1", "-ar", str(RATE), "-"],
        check=True, capture_output=True,
    ).stdout
    return np.frombuffer(raw, np.float32).copy()


def trim_silence(x: np.ndarray, thresh: float = 0.01, pad: float = 0.03) -> np.ndarray:
    loud = np.where(np.abs(x) > thresh)[0]
    if len(loud) == 0:
        return x
    a = max(0, loud[0] - int(pad * RATE))
    b = min(len(x), loud[-1] + int(pad * RATE))
    return x[a:b]


def frame_envelope(x: np.ndarray, fps: int) -> list[float]:
    hop = RATE // fps
    n = int(np.ceil(len(x) / hop))
    rms = np.array([np.sqrt(np.mean(x[i * hop:(i + 1) * hop] ** 2) + 1e-12) for i in range(n)])
    ref = np.percentile(rms, 90) or 1
    e = np.clip(rms / ref, 0, 1)
    e[e < 0.12] = 0
    return [round(float(v), 2) for v in e]


def write_wav(path: Path, x: np.ndarray) -> None:
    pcm = (np.clip(x, -1, 1) * 32767).astype(np.int16)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(pcm.tobytes())


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("story", help="folder name under stories/, e.g. owner-biryani")
    args = ap.parse_args()

    sdir = ROOT / "stories" / args.story
    story = json.loads((sdir / "story.json").read_text())
    fps = story["fps"]
    chars = story["characters"]
    cache = ROOT / "build" / "story" / args.story / "voice"
    cache.mkdir(parents=True, exist_ok=True)
    pub = ROOT / "remotion" / "public" / "story" / args.story
    pub.mkdir(parents=True, exist_ok=True)

    # 1. voices
    patch_edge_tts_ssl()
    clips: list[list[np.ndarray]] = []
    for scene in story["scenes"]:
        row = []
        for line in scene["lines"]:
            c = chars[line["who"]]
            say = line.get("say", line["text"])
            key = hashlib.sha1(f"{c['voice']}|{c['pitch']}|{c['rate']}|{say}".encode()).hexdigest()[:16]
            mp3 = cache / f"{key}.mp3"
            if not mp3.exists() or mp3.stat().st_size == 0:
                print(f"TTS {line['who']}: {say}")
                asyncio.run(speak(say, c["voice"], c["pitch"], c["rate"], mp3))
            row.append(trim_silence(read_audio(mp3)))
        clips.append(row)

    # 2. timeline
    gap_default = story.get("line_gap", 0.35)
    tl_scenes, tl_lines, tl_sfx = [], [], []
    cursor = 0.0
    for scene, row in zip(story["scenes"], clips):
        start = cursor
        tt = start + scene.get("lead", 0.5)
        gap = scene.get("gap", gap_default)
        line_times = []
        extra = {c["line"]: c.get("extra_gap", 0) for c in scene.get("sfx", []) if "line" in c and "extra_gap" in c}
        for i, (line, clip) in enumerate(zip(scene["lines"], row)):
            dur = len(clip) / RATE
            line_times.append((tt, tt + dur))
            tl_lines.append({
                "scene": scene["id"], "index": i, "who": line["who"], "name": chars[line["who"]]["name"],
                "text": line["text"], "start": round(tt, 3), "end": round(tt + dur, 3),
                "env": frame_envelope(clip, fps), "_clip": clip,
            })
            tt += dur + gap + extra.get(i, 0)
        end = max(tt - gap + scene.get("tail", 0.5), start + scene.get("min", 0))
        for cue in scene.get("sfx", []):
            # A cue is placed at "at" seconds into the scene, "from_end" seconds before
            # its end, or relative to a line: "line" with "from" ("start"/"end") + "offset".
            if "line" in cue:
                a, b = line_times[cue["line"]]
                legacy_end = cue.get("offset") == "end"
                base = b if (cue.get("from") == "end" or legacy_end) else a
                at = base + (0.1 if legacy_end else cue.get("offset", 0))
            elif "from_end" in cue:
                at = end - cue["from_end"]
            else:
                at = start + cue.get("at", 0)
            until = end + cue.get("until_end", 0) if cue.get("loop") else None
            tl_sfx.append({"name": cue["name"], "at": round(at, 3), "until": round(until, 3) if until else None,
                           "gain": cue.get("gain", 1.0)})
        tl_scenes.append({"id": scene["id"], "place": scene["place"], "start": round(start, 3), "end": round(end, 3)})
        cursor = end
    total = cursor

    # 3. mix
    n = int(np.ceil(total * RATE)) + RATE // 2
    voice = np.zeros(n, np.float32)
    for ln in tl_lines:
        snd.mix_at(voice, ln.pop("_clip") * 0.95, ln["start"])
    fx = np.zeros(n, np.float32)
    for cue in tl_sfx:
        length = (cue["until"] - cue["at"]) if cue["until"] else None
        clip = snd.effect(cue["name"], length)
        if length:
            clip = clip[: int(length * RATE)].copy()
            f = min(len(clip), int(0.3 * RATE))
            clip[:f] *= np.linspace(0, 1, f)
            clip[-f:] *= np.linspace(1, 0, f)
        snd.mix_at(fx, clip, cue["at"], 0.8 * cue["gain"])
    music = np.zeros(n, np.float32)
    music[: int(total * RATE)] = snd.music(total)[: int(total * RATE)]
    # duck music under speech, with smooth 150 ms ramps
    speaking = np.zeros(n)
    for ln in tl_lines:
        speaking[int((ln["start"] - 0.1) * RATE):int((ln["end"] + 0.15) * RATE)] = 1
    k = int(0.15 * RATE)
    speaking = np.convolve(speaking, np.ones(k) / k, mode="same")
    music *= 0.30 - 0.20 * speaking
    mix = voice + fx + music
    mix = mix / max(1.0, np.abs(mix).max() / 0.95)
    write_wav(pub / "mix.wav", mix)
    for name, x in (("voice", voice), ("sfx", fx), ("music", music)):
        write_wav(ROOT / "build" / "story" / args.story / f"{name}.wav", x)

    # 4. assets and timeline
    for f in (sdir / "assets").iterdir():
        if f.suffix.lower() in (".png", ".jpg", ".webp"):
            shutil.copy2(f, pub / f.name)
    fonts = ROOT / "remotion" / "public" / "fonts"
    fonts.mkdir(parents=True, exist_ok=True)
    latin = ROOT / "vendor" / "MoneyPrinterTurbo" / "resource" / "fonts" / "BeVietnamPro-Bold.ttf"
    for f in [latin, *(ROOT / "brand" / "fonts").glob("*.ttf")]:
        if not f.is_file():
            continue
        shutil.copy2(f, fonts / f.name)
    timeline = {
        "story": args.story, "title": story["title"], "fps": fps, "duration": round(total, 3),
        "audio": f"story/{args.story}/mix.wav", "assetDir": f"story/{args.story}",
        "characters": {k: {"name": v["name"]} for k, v in chars.items()},
        "scenes": tl_scenes, "lines": tl_lines, "sfx": tl_sfx,
    }
    (pub / "timeline.json").write_text(json.dumps(timeline, ensure_ascii=False))
    print(f"{len(tl_lines)} lines, {len(tl_sfx)} sound cues, {total:.1f} s -> {pub / 'timeline.json'}")
    for s in tl_scenes:
        print(f"  {s['start']:6.2f}-{s['end']:6.2f}  {s['id']}")


if __name__ == "__main__":
    main()
