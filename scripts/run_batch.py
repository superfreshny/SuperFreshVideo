#!/usr/bin/env python3
"""Make Super Fresh product shorts end to end.

1. Builds build/manifest.json from products/products.csv (scripts/build_manifest.py).
2. Runs MoneyPrinterTurbo's batch CLI on it (voiceover, subtitles, music, editing).
3. Renders each video and saves it as output/<sku>.mp4. With the default Remotion
   engine, MoneyPrinterTurbo stops after the voiceover and subtitles and Remotion
   draws the animated branded video. With --engine moneyprinter, MoneyPrinterTurbo
   edits the video itself and FFmpeg stamps the brand banner on it.

Usage:
    python3 scripts/run_batch.py                          # all products
    python3 scripts/run_batch.py --only super-fresh-kalijeera-10
    python3 scripts/run_batch.py --engine moneyprinter    # no Remotion
    python3 scripts/run_batch.py --ai-script              # AI-written scripts (needs LLM key)
"""

from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
import tomllib
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import brand_overlay  # noqa: E402
import build_manifest  # noqa: E402
import remotion_render  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
MPT = ROOT / "vendor" / "MoneyPrinterTurbo"
MANIFEST = ROOT / "build" / "manifest.json"
OUTPUT = ROOT / "output"


def mpt_command() -> list[str]:
    cli = str(ROOT / "scripts" / "mpt_cli.py")  # cli.py, with the proxy CA fix for Edge TTS
    if shutil.which("uv"):
        return ["uv", "run", "python", cli]
    return [sys.executable, cli]


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--only", help="comma-separated SKUs to include")
    ap.add_argument("--ai-script", action="store_true")
    ap.add_argument("--engine", choices=["remotion", "moneyprinter"], default="remotion",
                    help="who draws the video (default: remotion)")
    ap.add_argument("--no-overlay", action="store_true",
                    help="with --engine moneyprinter, skip the FFmpeg brand banner")
    args = ap.parse_args(argv)

    if not (MPT / "cli.py").is_file():
        print("error: MoneyPrinterTurbo is missing; run "
              "`git submodule update --init` first", file=sys.stderr)
        return 2

    # MoneyPrinterTurbo only loads subtitle fonts from its own resource/fonts.
    for font in (ROOT / "brand" / "fonts").glob("*.[ot]t[fc]"):
        target = MPT / "resource" / "fonts" / font.name
        if not target.exists():
            shutil.copyfile(font, target)

    build_args = ["--out", str(MANIFEST)]
    if args.only:
        build_args += ["--only", args.only]
    if args.ai_script:
        build_args.append("--ai-script")
    if build_manifest.main(build_args) != 0:
        return 1
    products = json.loads(MANIFEST.with_suffix(".products.json").read_text(encoding="utf-8"))
    remotion = args.engine == "remotion"
    if remotion and not (ROOT / "remotion" / "node_modules").is_dir():
        print("error: run `npm install` in remotion/ first", file=sys.stderr)
        return 2

    stop_at = ["--stop-at", "subtitle"] if remotion else []
    proc = subprocess.run(mpt_command() + ["--batch-file", str(MANIFEST), *stop_at],
                          cwd=MPT, stdout=subprocess.PIPE, text=True)
    try:
        summary = json.loads(proc.stdout.strip().splitlines()[-1])
    except (IndexError, json.JSONDecodeError):
        print(proc.stdout, file=sys.stderr)
        print("error: MoneyPrinterTurbo did not print a batch summary", file=sys.stderr)
        return 1

    with (ROOT / "brand" / "brand.toml").open("rb") as f:
        brand = tomllib.load(f)
    OUTPUT.mkdir(exist_ok=True)
    made = 0
    for entry in summary.get("tasks", []):
        product = products[entry["index"] - 1]  # the CLI counts tasks from 1
        sku = product["sku"]
        dst = OUTPUT / f"{sku}.mp4"
        if entry.get("status") != "succeeded":
            print(f"failed {sku}: {entry.get('failed_stage')}: {entry.get('error')}",
                  file=sys.stderr)
            continue
        if remotion:
            task_dir = MPT / "storage" / "tasks" / entry["task_id"]
            try:
                remotion_render.render(product, task_dir, dst, brand)
            except (subprocess.CalledProcessError, OSError) as e:
                print(f"failed {sku}: remotion: {e}", file=sys.stderr)
                continue
            print(dst)
            made += 1
            continue
        videos = (entry.get("result") or {}).get("videos") or []
        if not videos:
            print(f"failed {sku}: no video in result", file=sys.stderr)
            continue
        src = MPT / videos[0] if not Path(videos[0]).is_absolute() else Path(videos[0])
        if args.no_overlay:
            shutil.copyfile(src, dst)
        else:
            brand_overlay.overlay(src, dst, brand)
        print(dst)
        made += 1

    print(f"{made} of {len(products)} video(s) in {OUTPUT}")
    return 0 if made == len(products) else 1


if __name__ == "__main__":
    sys.exit(main())
