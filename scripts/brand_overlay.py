#!/usr/bin/env python3
"""Stamp Super Fresh branding onto a finished video with FFmpeg.

Adds a pink top banner with the brand name and phone number, and the logo
(brand/logo.png) in the banner when that file exists. Audio is copied as is.

Usage:
    python3 scripts/brand_overlay.py input.mp4 output.mp4
"""

from __future__ import annotations

import argparse
import shutil
import subprocess
import sys
import tomllib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FONTS = ROOT / "vendor" / "MoneyPrinterTurbo" / "resource" / "fonts"


def _esc(text: str) -> str:
    """Escape text for an FFmpeg drawtext value inside single quotes."""
    text = text.replace("'", "\u2019")  # a straight quote would end the value
    return text.replace("\\", "\\\\").replace(":", "\\:").replace("%", "\\%")


def probe_size(path: Path) -> tuple[int, int]:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", "v:0",
         "-show_entries", "stream=width,height", "-of", "csv=p=0:s=x", str(path)],
        check=True, capture_output=True, text=True,
    ).stdout.strip()
    w, h = out.split("x")[:2]
    return int(w), int(h)


def build_command(src: Path, dst: Path, brand: dict) -> list[str]:
    b = brand["brand"]
    w, h = probe_size(src)
    bar = round(h * 0.075)
    pink = "0x" + b["primary_color"].lstrip("#")
    font = FONTS / brand["fonts"]["en"]
    big, small = round(bar * 0.42), round(bar * 0.28)

    logo = ROOT / b.get("logo", "") if b.get("logo") else None
    has_logo = bool(logo and logo.is_file())
    text_x = f"{bar}+{round(bar * 0.2)}" if has_logo else f"{round(bar * 0.35)}"

    draw = (
        f"drawbox=x=0:y=0:w=iw:h={bar}:color={pink}:t=fill,"
        f"drawtext=fontfile='{font}':text='{_esc(b['name'].upper())}':"
        f"fontcolor=white:fontsize={big}:x={text_x}:y=({bar}-th)/2,"
        f"drawtext=fontfile='{font}':text='{_esc(b['phone'])}':"
        f"fontcolor=white:fontsize={small}:x=w-tw-{round(bar * 0.35)}:y=({bar}-th)/2"
    )
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-i", str(src)]
    if has_logo:
        pad = round(bar * 0.1)
        cmd += ["-i", str(logo), "-filter_complex",
                f"[0:v]{draw}[bg];[1:v]scale=-1:{bar - 2 * pad}[lg];"
                f"[bg][lg]overlay={pad}:{pad}[v]",
                "-map", "[v]", "-map", "0:a?"]
    else:
        cmd += ["-vf", draw, "-map", "0:v", "-map", "0:a?"]
    cmd += ["-c:v", "libx264", "-preset", "medium", "-crf", "20",
            "-pix_fmt", "yuv420p", "-c:a", "copy", "-movflags", "+faststart", str(dst)]
    return cmd


def overlay(src: Path, dst: Path, brand: dict) -> None:
    dst.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(build_command(src, dst, brand), check=True)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("input", type=Path)
    ap.add_argument("output", type=Path)
    ap.add_argument("--brand", type=Path, default=ROOT / "brand" / "brand.toml")
    args = ap.parse_args(argv)
    if not shutil.which("ffmpeg"):
        print("error: ffmpeg is not installed", file=sys.stderr)
        return 2
    with args.brand.open("rb") as f:
        brand = tomllib.load(f)
    overlay(args.input, args.output, brand)
    print(args.output)
    return 0


if __name__ == "__main__":
    sys.exit(main())
