#!/usr/bin/env python3
"""Check that each product's Bangla voiceover fits the video and reads well.

Builds every row's script the way scripts/build_manifest.py does (the row's own
`script`, or the brand template), estimates how long bn-BD-NabanitaNeural takes
to read it, and flags things the voice or the ad platforms handle badly.

Usage:
    python3 .claude/skills/bangla-product-short-script/scripts/script_fit.py
    python3 .claude/skills/bangla-product-short-script/scripts/script_fit.py \
        --only super-fresh-kalijeera-10 --max-seconds 20

Exit codes: 0 fits, 4 a script is longer than --max-seconds, 2 bad input.
Standard library only; makes no network calls.
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[4]
sys.path.insert(0, str(ROOT / "scripts"))
from build_manifest import (  # noqa: E402
    DEFAULT_BRAND, DEFAULT_PRODUCTS, load_brand, read_products, spoken_phone_bn,
)

# Measured on bn-BD-NabanitaNeural, Dec 2026: six template scripts of 39-43 words
# took 18.2-19.6 s, 2.09-2.22 words per second.
WORDS_PER_SECOND = 2.15
LONG_SENTENCE_WORDS = 14

RISKY = [
    (r"১\s*নম্বর|এক\s*নম্বর|#1|নাম্বার\s*ওয়ান", "'number one' claims need proof"),
    (r"সবচেয়ে\s*সস্তা|সবচেয়ে\s*কম\s*দাম", "'cheapest' claims need proof"),
    (r"গ্যারান্টি|নিশ্চিত\s*ফল", "guarantees get ads rejected"),
    (r"সারায়|রোগ|ডায়াবেটিস|ক্যান্সার|ওজন\s*কমা|প্রেসার", "health or cure claims"),
    (r"আজই\s*শেষ|সীমিত\s*সময়|এখনই\s*না\s*নিলে", "urgency: only if an offer really ends"),
    (r"[!?।]{2,}|!.*!", "stacked or repeated punctuation"),
]


def build_script(row: dict, brand: dict) -> tuple[str, str, str]:
    """Return (language, spoken script, its CTA) for a row, like build_manifest.py."""
    lang = row.get("language") or brand["voices"].get("default_language", "en")
    b = brand["brand"]
    fields = {
        "brand": b["name"],
        "name": row.get("name", ""),
        "name_bn": row.get("name_bn") or row.get("name", ""),
        "category": row.get("category") or "grocery",
        "tagline": row.get("tagline", ""),
        "tagline_bn": row.get("tagline_bn", ""),
        "pack": row.get("pack", ""),
        "pack_bn": row.get("pack_bn", ""),
        "phone": b["phone"],
        "phone_spoken_bn": spoken_phone_bn(b["phone"]),
    }
    fields["cta"] = brand["cta"][lang].format(**fields)
    script = row.get("script") or brand["script_template"][lang].format(**fields)
    return lang, " ".join(script.split()), " ".join(fields["cta"].split())


def words(text: str) -> int:
    return len(text.split())


def check(row: dict, brand: dict) -> tuple[float, list[str]]:
    lang, script, cta = build_script(row, brand)
    seconds = words(script) / WORDS_PER_SECOND
    notes: list[str] = []
    if lang != "bn":
        return seconds, ["not a Bangla row; timing uses the Bangla rate"]
    if not row.get("name_bn"):
        notes.append("no name_bn: the voice will read the English name")
    if re.search(r"[0-9]", script):
        notes.append("Latin digits: write numbers as Bangla numerals (০-৯)")
    latin = re.findall(r"[A-Za-z]{2,}", script)
    if latin:
        notes.append(f"Latin words {sorted(set(latin))[:5]}: write them in Bangla script")
    # The CTA is shared by every product and is checked once, by whoever edits brand.toml.
    for sentence in re.split(r"[।!?]", script.replace(cta, "")):
        if words(sentence) > LONG_SENTENCE_WORDS:
            notes.append(f"long sentence ({words(sentence)} words): "
                         f"'{sentence.strip()[:40]}...' splits into a hard-to-read caption")
    for pattern, why in RISKY:
        if re.search(pattern, script):
            notes.append(f"check claim: {why}")
    return seconds, notes


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--brand", type=Path, default=DEFAULT_BRAND)
    ap.add_argument("--products", type=Path, default=DEFAULT_PRODUCTS)
    ap.add_argument("--only", default="", help="comma-separated SKUs")
    ap.add_argument("--max-seconds", type=float, default=0,
                    help="fail when a script's voiceover is longer (main scene, without end card)")
    args = ap.parse_args()

    try:
        brand = load_brand(args.brand)
        rows = read_products(args.products)
    except (OSError, ValueError) as e:
        print(f"error: {e}", file=sys.stderr)
        return 2
    only = {s.strip() for s in args.only.split(",") if s.strip()}
    if only:
        rows = [r for r in rows if r.get("sku") in only]
        missing = only - {r.get("sku") for r in rows}
        if missing:
            print(f"error: unknown sku {sorted(missing)}", file=sys.stderr)
            return 2

    over = 0
    for row in rows:
        seconds, notes = check(row, brand)
        status = "ok"
        if args.max_seconds and seconds > args.max_seconds + 0.25:
            cut = int((seconds - args.max_seconds) * WORDS_PER_SECOND + 0.999)
            status = f"TOO LONG: cut about {cut} words from the tagline"
            over += 1
        print(f"{row.get('sku')}: ~{seconds:.1f}s voiceover, {status}")
        for note in notes:
            print(f"    - {note}")
    return 4 if over else 0


if __name__ == "__main__":
    sys.exit(main())
