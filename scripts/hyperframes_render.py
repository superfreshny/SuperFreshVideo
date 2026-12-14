#!/usr/bin/env python3
"""Render Super Fresh product promos with HyperFrames (HTML to MP4).

For each product in products/products.csv this:
  1. copies the product's first photo into hyperframes/product-promo/assets/products/,
  2. makes a Bangla (or English) voiceover with free Edge TTS into assets/voice/,
  3. renders hyperframes/product-promo/index.html with the product's text as
     HyperFrames variables, to output/hyperframes/<sku>.mp4.

The template is a fixed 14-second vertical video. A voiceover longer than the slot is
sped up slightly (at most 15%) to fit.

Usage:
    python3 scripts/hyperframes_render.py                        # every product
    python3 scripts/hyperframes_render.py --only super-fresh-premium-basmati-10
    python3 scripts/hyperframes_render.py --no-voice --quality draft

Needs Node.js 22.19+, FFmpeg, `npm install` in hyperframes/, and `pip install edge-tts`
for the voice. Telemetry is turned off for every HyperFrames command run from here.
Behind a TLS-inspecting proxy, set SSL_CERT_FILE to its CA bundle for the voice.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import os
import shutil
import ssl
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_manifest import (  # noqa: E402
    DEFAULT_BRAND,
    DEFAULT_PRODUCTS,
    ROOT,
    load_brand,
    read_products,
)

HF_DIR = ROOT / "hyperframes"
PROJECT = HF_DIR / "product-promo"
OUT_DIR = ROOT / "output" / "hyperframes"
VOICE_SLOT = 13.4  # seconds of the 14 s video the voice may use (it starts at 0.3 s)
MAX_SPEEDUP = 1.15


def voice_name(brand: dict, lang: str) -> str:
    # brand.toml stores MoneyPrinterTurbo names like "bn-BD-NabanitaNeural-Female".
    name = brand["voices"].get(lang, brand["voices"]["en"])
    return name.rsplit("-", 1)[0] if name.endswith(("-Female", "-Male")) else name


def make_voice(text: str, voice: str, out: Path) -> None:
    import edge_tts
    from edge_tts import communicate

    cafile = os.environ.get("SSL_CERT_FILE")
    if cafile:
        # edge-tts pins certifi's bundle; trust the given one instead (name varies by version).
        ctx = ssl.create_default_context(cafile=cafile)
        for attr in ("_SSL_CTX", "SSL_CTX"):
            if hasattr(communicate, attr):
                setattr(communicate, attr, ctx)
    out.parent.mkdir(parents=True, exist_ok=True)
    asyncio.run(edge_tts.Communicate(text, voice, rate="+5%").save(str(out)))


def seconds(path: Path) -> float:
    res = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
        capture_output=True, text=True, check=True,
    )
    return float(res.stdout.strip())


def fit_voice(path: Path) -> None:
    length = seconds(path)
    if length <= VOICE_SLOT:
        return
    tempo = length / VOICE_SLOT
    if tempo > MAX_SPEEDUP:
        print(f"  warning: voice is {length:.1f}s; shorten the tagline to fit {VOICE_SLOT}s")
        tempo = MAX_SPEEDUP
    tmp = path.with_suffix(".fit.mp3")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(path),
                    "-filter:a", f"atempo={tempo:.3f}", str(tmp)], check=True)
    tmp.replace(path)


def variables(row: dict, brand: dict, lang: str, photo: str, voice: str) -> dict:
    bn = lang == "bn"
    end = brand["end_card"]
    pick = lambda key: (row.get(f"{key}_bn") if bn else None) or row.get(key, "")  # noqa: E731
    return {
        "brand_name": brand["brand"]["name"],
        "brand_color": brand["brand"]["primary_color"],
        "name": pick("name"),
        "tagline": pick("tagline"),
        "pack": pick("pack"),
        "photo": photo,
        "voice": voice,
        "cta_title": end.get(f"{lang}_title", end["en_title"]),
        "cta_action": end.get(f"{lang}_action", end["en_action"]),
        "phone": brand["brand"]["phone"],
        "website": brand["brand"].get("website", ""),
    }


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--only", nargs="*", help="SKUs to render (default: all)")
    ap.add_argument("--products", type=Path, default=DEFAULT_PRODUCTS)
    ap.add_argument("--brand", type=Path, default=DEFAULT_BRAND)
    ap.add_argument("--no-voice", action="store_true", help="render without a voiceover")
    ap.add_argument("--quality", default="looks", help="draft, looks (default) or delivery")
    args = ap.parse_args(argv)

    brand = load_brand(args.brand)
    rows = read_products(args.products)
    if args.only:
        rows = [r for r in rows if r["sku"] in args.only]
    if not rows:
        print("no matching products")
        return 1

    cli = HF_DIR / "node_modules" / ".bin" / "hyperframes"
    if not cli.exists():
        print("run `npm install` in hyperframes/ first")
        return 1
    env = {**os.environ, "HYPERFRAMES_NO_TELEMETRY": "1", "DO_NOT_TRACK": "1",
           "HYPERFRAMES_SKIP_SKILLS": "1"}
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    for row in rows:
        sku = row["sku"]
        lang = (row.get("language") or brand["voices"].get("default_language", "en")).strip()
        print(f"{sku} ({lang})")
        images = [p for p in row.get("images", "").split(";") if p.strip()]
        src = ROOT / "products" / images[0].strip() if images else None
        if not src or not src.is_file():
            print("  skipped: no photo (run scripts/fetch_images.py)")
            continue
        photo = f"assets/products/{sku}{src.suffix.lower()}"
        (PROJECT / photo).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(src, PROJECT / photo)

        vars_ = variables(row, brand, lang, photo, "assets/voice/silence.mp3")
        if args.no_voice:
            silence = PROJECT / vars_["voice"]
            silence.parent.mkdir(parents=True, exist_ok=True)
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i",
                            "anullsrc=r=24000:cl=mono", "-t", "1", str(silence)], check=True)
        else:
            voice = f"assets/voice/{sku}.mp3"
            sep = "। " if lang == "bn" else ". "
            text = sep.join(s.strip(" ।.") for s in
                            [vars_["name"], vars_["tagline"], vars_["cta_title"], vars_["cta_action"]]) + sep.strip()
            make_voice(text, voice_name(brand, lang), PROJECT / voice)
            fit_voice(PROJECT / voice)
            vars_["voice"] = voice

        vars_file = PROJECT / ".hyperframes" / f"{sku}.vars.json"
        vars_file.parent.mkdir(parents=True, exist_ok=True)
        vars_file.write_text(json.dumps(vars_, ensure_ascii=False, indent=2), encoding="utf-8")
        out = OUT_DIR / f"{sku}.mp4"
        subprocess.run([str(cli), "render", str(PROJECT), "--variables-file", str(vars_file),
                        "--quality", args.quality, "-o", str(out), "--quiet"],
                       cwd=HF_DIR, env=env, check=True)
        print(f"  -> {out.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
