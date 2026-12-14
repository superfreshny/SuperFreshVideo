#!/usr/bin/env python3
"""Render one Super Fresh product short with Remotion (remotion/ project).

MoneyPrinterTurbo supplies the voiceover (audio.mp3) and its timed subtitles
(subtitle.srt); Remotion draws the animated branded video around them: pink banner,
product photo card, animated name and pack size, captions, and an end card.
"""

from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
REMOTION = ROOT / "remotion"
PUBLIC = REMOTION / "public"
MPT_FONTS = ROOT / "vendor" / "MoneyPrinterTurbo" / "resource" / "fonts"
# Background music: your own tracks in brand/music win over MoneyPrinterTurbo's samples.
MUSIC_DIRS = [ROOT / "brand" / "music", ROOT / "vendor" / "MoneyPrinterTurbo" / "resource" / "songs"]

_TIME = re.compile(r"(\d+):(\d+):(\d+)[,.](\d+)")


def _seconds(stamp: str) -> float:
    h, m, s, ms = _TIME.match(stamp.strip()).groups()
    return int(h) * 3600 + int(m) * 60 + int(s) + int(ms) / 10 ** len(ms)


def parse_srt(path: Path) -> list[dict]:
    captions = []
    for block in re.split(r"\n\s*\n", path.read_text(encoding="utf-8-sig").strip()):
        lines = [l for l in block.splitlines() if l.strip()]
        timing = next((i for i, l in enumerate(lines) if "-->" in l), None)
        if timing is None:
            continue
        start, end = lines[timing].split("-->")
        text = " ".join(lines[timing + 1:]).strip()
        if text:
            captions.append({"start": _seconds(start), "end": _seconds(end), "text": text})
    return captions


def audio_seconds(path: Path) -> float:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
        check=True, capture_output=True, text=True,
    ).stdout.strip()
    return float(out)


def pick_music(sku: str) -> Path | None:
    """The same track for a product every time, spread across the available tracks."""
    for folder in MUSIC_DIRS:
        tracks = sorted(folder.glob("*.mp3")) if folder.is_dir() else []
        if tracks:
            return tracks[zlib.crc32(sku.encode()) % len(tracks)]
    return None


def add_music(video: Path, music: Path, volume: float) -> None:
    """Mix background music under the voiceover, fading out at the end."""
    seconds = audio_seconds(video)
    tmp = video.with_suffix(".music.mp4")
    subprocess.run(
        ["ffmpeg", "-loglevel", "error", "-y", "-i", str(video), "-stream_loop", "-1",
         "-i", str(music), "-filter_complex",
         f"[1:a]volume={volume},afade=t=out:st={max(0.0, seconds - 1.5):.2f}:d=1.5[m];"
         "[0:a][m]amix=inputs=2:duration=first:normalize=0[a]",
         "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k",
         "-t", f"{seconds:.3f}", str(tmp)],
        check=True,
    )
    tmp.replace(video)


def prepare_public(brand: dict) -> str | None:
    """Copy fonts and the logo into remotion/public. Returns the logo's public path."""
    fonts = PUBLIC / "fonts"
    fonts.mkdir(parents=True, exist_ok=True)
    for src in [MPT_FONTS / brand["fonts"]["en"], *(ROOT / "brand" / "fonts").glob("*.ttf")]:
        if src.is_file():
            shutil.copyfile(src, fonts / src.name)
    logo = brand["brand"].get("logo")
    if logo and (ROOT / logo).is_file():
        dst = PUBLIC / "jobs" / "brand" / Path(logo).name
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(ROOT / logo, dst)
        return dst.relative_to(PUBLIC).as_posix()
    return None


def render(product: dict, task_dir: Path, out_file: Path, brand: dict) -> None:
    sku = product["sku"]
    job = PUBLIC / "jobs" / sku
    if job.exists():
        shutil.rmtree(job)
    job.mkdir(parents=True)

    images = []
    for i, src in enumerate(product["images"], 1):
        dst = job / f"photo-{i}{Path(src).suffix.lower()}"
        shutil.copyfile(src, dst)
        images.append(dst.relative_to(PUBLIC).as_posix())
    audio_src = task_dir / "audio.mp3"
    shutil.copyfile(audio_src, job / "voice.mp3")
    srt = task_dir / "subtitle.srt"

    lang = product["lang"]
    end = brand["end_card"]
    end_seconds = float(end.get("seconds", 3))
    props = {
        "lang": lang,
        "brandName": brand["brand"]["name"],
        "phone": brand["brand"]["phone"],
        "primaryColor": brand["brand"]["primary_color"],
        "logo": prepare_public(brand),
        "images": images,
        "name": product["name"],
        "tagline": "",
        "pack": product.get("pack", ""),
        "ctaTitle": end.get(f"{lang}_title", end["en_title"]),
        "ctaAction": end.get(f"{lang}_action", end["en_action"]),
        "audio": f"jobs/{sku}/voice.mp3",
        "captions": parse_srt(srt) if srt.is_file() else [],
        "durationInSeconds": round(audio_seconds(audio_src) + 0.5 + end_seconds, 2),
        "endCardSeconds": end_seconds,
    }
    props_file = job / "props.json"
    props_file.write_text(json.dumps(props, ensure_ascii=False, indent=2), encoding="utf-8")

    out_file.parent.mkdir(parents=True, exist_ok=True)
    cmd = ["npx", "remotion", "render", "src/index.ts", "ProductShort", str(out_file.resolve()),
           f"--props={props_file}"]
    # Use a local Chrome/Chromium instead of letting Remotion download one.
    if os.environ.get("REMOTION_BROWSER"):
        cmd.append(f"--browser-executable={os.environ['REMOTION_BROWSER']}")
    subprocess.run(cmd, cwd=REMOTION, check=True)

    volume = float(brand.get("video", {}).get("bgm_volume", 0))
    music = pick_music(sku) if volume > 0 else None
    if music:
        add_music(out_file, music, volume)
