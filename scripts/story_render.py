#!/usr/bin/env python3
"""Render a story ad with Remotion after scripts/story_build.py has made its timeline.

Usage:
    python3 scripts/story_render.py owner-biryani                 # output/<name>.mp4
    python3 scripts/story_render.py owner-biryani --stills 3,12,50  # PNG stills at those seconds

Set REMOTION_BROWSER to use an installed Chrome/Chromium.
"""

from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
import tomllib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
REMOTION = ROOT / "remotion"


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("story")
    ap.add_argument("--out", type=Path, default=None)
    ap.add_argument("--stills", default="", help="comma-separated seconds; renders PNGs instead of the video")
    ap.add_argument("--concurrency", default=None)
    args = ap.parse_args()

    tl_path = REMOTION / "public" / "story" / args.story / "timeline.json"
    if not tl_path.exists():
        sys.exit(f"{tl_path} is missing: run scripts/story_build.py {args.story} first")
    brand = tomllib.loads((ROOT / "brand" / "brand.toml").read_text())["brand"]
    props = {"timeline": json.loads(tl_path.read_text()), "phone": brand["phone"], "website": brand["website"]}
    build = ROOT / "build" / "story" / args.story
    build.mkdir(parents=True, exist_ok=True)
    props_file = build / "props.json"
    props_file.write_text(json.dumps(props, ensure_ascii=False))

    extra = [f"--props={props_file}"]
    if os.environ.get("REMOTION_BROWSER"):
        extra.append(f"--browser-executable={os.environ['REMOTION_BROWSER']}")
    if args.concurrency:
        extra.append(f"--concurrency={args.concurrency}")

    if args.stills:
        fps = props["timeline"]["fps"]
        for sec in args.stills.split(","):
            out = build / f"still_{float(sec):06.2f}.png"
            subprocess.run(["npx", "remotion", "still", "src/index.ts", "StoryAd", str(out),
                            f"--frame={round(float(sec) * fps)}", *extra], cwd=REMOTION, check=True)
            print(out)
        return

    out = (args.out or ROOT / "output" / f"{args.story}.mp4").resolve()
    out.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(["npx", "remotion", "render", "src/index.ts", "StoryAd", str(out),
                    "--codec=h264", "--audio-codec=aac", "--audio-bitrate=192k", "--crf=20", *extra],
                   cwd=REMOTION, check=True)
    print(out)


if __name__ == "__main__":
    main()
