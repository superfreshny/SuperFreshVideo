#!/usr/bin/env python3
"""Make Super Fresh product shorts end to end.

1. Builds build/manifest.json from products/products.csv (scripts/build_manifest.py).
2. Runs MoneyPrinterTurbo's batch CLI on it (voiceover, subtitles, music, editing).
3. Stamps Super Fresh branding on each result and saves it as output/<sku>.mp4.

Usage:
    python3 scripts/run_batch.py                        # all products
    python3 scripts/run_batch.py --only mango-drink     # some products
    python3 scripts/run_batch.py --ai-script            # AI-written scripts (needs LLM key)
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

ROOT = Path(__file__).resolve().parent.parent
MPT = ROOT / "vendor" / "MoneyPrinterTurbo"
MANIFEST = ROOT / "build" / "manifest.json"
OUTPUT = ROOT / "output"


def mpt_command() -> list[str]:
    if shutil.which("uv"):
        return ["uv", "run", "python", "cli.py"]
    return [sys.executable, "cli.py"]


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--only", help="comma-separated SKUs to include")
    ap.add_argument("--ai-script", action="store_true")
    ap.add_argument("--no-overlay", action="store_true",
                    help="keep MoneyPrinterTurbo's output without the brand banner")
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
    skus = json.loads(MANIFEST.with_suffix(".skus.json").read_text())

    proc = subprocess.run(mpt_command() + ["--batch-file", str(MANIFEST)],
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
        sku = skus[entry["index"] - 1]  # the CLI counts tasks from 1
        videos = (entry.get("result") or {}).get("videos") or []
        if entry.get("status") != "succeeded" or not videos:
            print(f"failed {sku}: {entry.get('failed_stage')}: {entry.get('error')}",
                  file=sys.stderr)
            continue
        src = MPT / videos[0] if not Path(videos[0]).is_absolute() else Path(videos[0])
        dst = OUTPUT / f"{sku}.mp4"
        if args.no_overlay:
            shutil.copyfile(src, dst)
        else:
            brand_overlay.overlay(src, dst, brand)
        print(dst)
        made += 1

    print(f"{made} of {len(skus)} video(s) in {OUTPUT}")
    return 0 if made == len(skus) else 1


if __name__ == "__main__":
    sys.exit(main())
