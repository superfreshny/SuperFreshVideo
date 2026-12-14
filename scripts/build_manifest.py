#!/usr/bin/env python3
"""Turn products/products.csv into a MoneyPrinterTurbo batch manifest.

Each product row becomes one vertical short made from that product's own photos,
with a Super Fresh voiceover script, brand-colored subtitles and background music.

Usage:
    python3 scripts/build_manifest.py                  # template scripts, no AI key needed
    python3 scripts/build_manifest.py --ai-script      # let MoneyPrinterTurbo's LLM write scripts
    python3 scripts/build_manifest.py --only mango-drink,spicy-noodles
"""

from __future__ import annotations

import argparse
import csv
import json
import sys
import tomllib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_BRAND = ROOT / "brand" / "brand.toml"
DEFAULT_PRODUCTS = ROOT / "products" / "products.csv"
DEFAULT_OUT = ROOT / "build" / "manifest.json"

AI_PROMPT = (
    "Write a 20 to 30 second voiceover for a vertical social video advertising "
    "{brand} {name} ({category}). Super Fresh is a New York importer and wholesaler "
    "of South Asian groceries. Be warm and upbeat, no hashtags or emojis. "
    "End with exactly: {cta}"
)


def load_brand(path: Path) -> dict:
    with path.open("rb") as f:
        return tomllib.load(f)


def read_products(path: Path) -> list[dict]:
    with path.open(newline="", encoding="utf-8-sig") as f:
        return [
            {k.strip(): (v or "").strip() for k, v in row.items() if k}
            for row in csv.DictReader(f)
        ]


def product_task(row: dict, brand: dict, products_dir: Path, manifest_dir: Path,
                 ai_script: bool) -> dict:
    b = brand["brand"]
    video = brand["video"]
    lang = row.get("language") or brand["voices"].get("default_language", "en")
    if lang == "default_language" or lang not in brand["voices"]:
        raise ValueError(f"language '{lang}' has no voice in brand.toml [voices]")
    font = brand["fonts"].get(lang, "")
    if not font:
        raise ValueError(
            f"language '{lang}' has no subtitle font in brand.toml [fonts]; "
            "add a font with the right glyphs first"
        )

    images = [p.strip() for p in row.get("images", "").split(";") if p.strip()]
    if not images:
        raise ValueError("no images listed")
    materials = []
    for rel in images:
        src = (products_dir / rel).resolve()
        if not src.is_file():
            raise FileNotFoundError(f"image not found: {src}")
        materials.append({
            "provider": "local",
            "url": str(Path(_relpath(src, manifest_dir))),
            "duration": 0,
        })

    fields = {
        "brand": b["name"],
        "name": row["name"],
        "name_bn": row.get("name_bn") or row["name"],
        "category": row.get("category") or "grocery",
        "tagline": row.get("tagline", ""),
        "tagline_bn": row.get("tagline_bn", ""),
        "pack": row.get("pack", ""),
        "pack_bn": row.get("pack_bn", ""),
        "phone": b["phone"],
        "phone_spoken_bn": spoken_phone_bn(b["phone"]),
    }
    if lang == "bn" and not row.get("name_bn"):
        print(f"warning: {row.get('sku')}: no name_bn, the Bangla voice will read "
              "the English name", file=sys.stderr)
    cta = brand["cta"][lang].format(**fields)
    fields["cta"] = cta

    # Kept outside the manifest (MoneyPrinterTurbo rejects unknown fields) for the
    # Remotion renderer, which shows the name, pack and photos on screen.
    display = {
        "sku": row.get("sku") or row["name"],
        "lang": lang,
        "name": fields["name_bn"] if lang == "bn" else row["name"],
        "pack": fields["pack_bn"] if lang == "bn" else fields["pack"],
        "images": [str((products_dir / rel).resolve()) for rel in images],
    }

    task = {
        "video_subject": f'{b["name"]} {row["name"]}',
        "video_language": lang,
        "video_aspect": video["aspect"],
        "video_source": "local",
        "video_materials": materials,
        "video_concat_mode": "sequential",
        "video_clip_duration": int(video["clip_duration"]),
        "image_motion": video["image_motion"],
        "voice_name": brand["voices"][lang],
        "bgm_type": "random",
        "bgm_volume": float(video["bgm_volume"]),
        "subtitle_enabled": True,
        "subtitle_position": video["subtitle_position"],
        "font_name": font,
        "font_size": int(video["font_size"]),
        "text_fore_color": b["text_color"],
        "text_background_color": b["primary_color"],
        "rounded_subtitle_background": True,
        "stroke_width": 0,
    }

    script = row.get("script", "")
    if script:
        task["video_script"] = script
    elif ai_script:
        task["video_script_prompt"] = AI_PROMPT.format(**fields)
    else:
        task["video_script"] = " ".join(
            brand["script_template"][lang].format(**fields).split()
        )
    if lang == "bn" and ai_script and not script:
        task["video_script_prompt"] += (
            " Write it in natural Bangladeshi Bangla, in Bangla script only. "
            f"Write the product name as: {fields['name_bn']}."
        )
    if row.get("keywords"):
        task["video_terms"] = [k.strip() for k in row["keywords"].split(";") if k.strip()]
    return task, display


BN_DIGITS = str.maketrans("0123456789", "০১২৩৪৫৬৭৮৯")


def spoken_phone_bn(phone: str) -> str:
    """'(929) 438-1198' -> '৯ ২ ৯, ৪ ৩ ৮, ১ ১ ৯ ৮' so each digit is read clearly."""
    groups = ["".join(ch for ch in part if ch.isdigit())
              for part in phone.replace("(", " ").replace(")", " ").replace("-", " ").split()]
    return ", ".join(" ".join(g.translate(BN_DIGITS)) for g in groups if g)


def _relpath(path: Path, start: Path) -> str:
    import os
    return os.path.relpath(path, start)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--brand", type=Path, default=DEFAULT_BRAND)
    ap.add_argument("--products", type=Path, default=DEFAULT_PRODUCTS)
    ap.add_argument("--out", type=Path, default=DEFAULT_OUT)
    ap.add_argument("--only", help="comma-separated SKUs to include")
    ap.add_argument("--ai-script", action="store_true",
                    help="leave scripts to MoneyPrinterTurbo's LLM (needs an LLM key "
                         "in its config.toml) for rows without a script")
    ap.add_argument("--strict", action="store_true",
                    help="fail on the first bad row instead of skipping it")
    args = ap.parse_args(argv)

    brand = load_brand(args.brand)
    rows = read_products(args.products)
    if args.only:
        wanted = {s.strip() for s in args.only.split(",")}
        rows = [r for r in rows if r.get("sku") in wanted]

    out = args.out.resolve()
    out.parent.mkdir(parents=True, exist_ok=True)
    tasks, displays, skipped = [], [], []
    for row in rows:
        sku = row.get("sku") or row.get("name", "?")
        try:
            task, display = product_task(row, brand, args.products.resolve().parent,
                                         out.parent, args.ai_script)
            tasks.append(task)
            displays.append(display)
        except (ValueError, FileNotFoundError, KeyError) as e:
            if args.strict:
                print(f"error: {sku}: {e}", file=sys.stderr)
                return 2
            skipped.append(sku)
            print(f"skipped {sku}: {e}", file=sys.stderr)

    if len(tasks) > 100:
        print("error: MoneyPrinterTurbo batches hold at most 100 tasks; use --only",
              file=sys.stderr)
        return 2
    out.write_text(json.dumps(tasks, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    # run_batch.py matches results to products by manifest order.
    out.with_suffix(".products.json").write_text(
        json.dumps(displays, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"wrote {len(tasks)} task(s) to {out}" +
          (f" ({len(skipped)} skipped)" if skipped else ""))
    return 0 if tasks else 1


if __name__ == "__main__":
    sys.exit(main())
