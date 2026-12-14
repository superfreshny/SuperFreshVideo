#!/usr/bin/env python3
"""Download product photos listed in products/products.csv from the Super Fresh website.

For each row, the `image_urls` column (separated by `;`) gives the photo URLs and the
`images` column gives the local file names, in the same order. Files that already
exist are left alone, so you can replace any photo by hand.

Usage:
    python3 scripts/fetch_images.py
"""

from __future__ import annotations

import argparse
import sys
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_manifest import DEFAULT_PRODUCTS, read_products  # noqa: E402

USER_AGENT = "Mozilla/5.0 (SuperFreshVideo image fetcher)"


def split(value: str) -> list[str]:
    return [p.strip() for p in (value or "").split(";") if p.strip()]


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--products", type=Path, default=DEFAULT_PRODUCTS)
    args = ap.parse_args(argv)

    base = args.products.resolve().parent
    failed = 0
    for row in read_products(args.products):
        urls, files = split(row.get("image_urls", "")), split(row.get("images", ""))
        if len(urls) != len(files):
            print(f"skip {row.get('sku')}: {len(urls)} URL(s) but {len(files)} file name(s)",
                  file=sys.stderr)
            continue
        for url, rel in zip(urls, files):
            dst = base / rel
            if dst.is_file():
                continue
            dst.parent.mkdir(parents=True, exist_ok=True)
            try:
                req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
                with urllib.request.urlopen(req, timeout=60) as resp:
                    data = resp.read()
                dst.write_bytes(data)
                print(f"saved {dst.relative_to(base)} ({len(data) // 1024} KB)")
            except OSError as e:
                failed += 1
                print(f"failed {row.get('sku')}: {url}: {e}", file=sys.stderr)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
