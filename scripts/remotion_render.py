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
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
REMOTION = ROOT / "remotion"
PUBLIC = REMOTION / "public"
MPT_FONTS = ROOT / "vendor" / "MoneyPrinterTurbo" / "resource" / "fonts"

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
