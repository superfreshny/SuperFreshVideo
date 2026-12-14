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
EDGE = 0.05  # look this far in from each edge (fraction of the image) for stray lines
MAX_LINE = 8  # thickest line, in pixels, that counts as a stray line


def trim_edge_lines(path: Path) -> None:
    """Crop off thin dark lines along the edges, left over from phone screenshots.

    Several website photos are screenshots with a dark divider line near the top or
    bottom, which shows up on the white photo card. Needs Pillow; skipped without it.
    """
    try:
        from PIL import Image
    except ImportError:
        return
    with Image.open(path) as im:
        im.load()
        gray = im.convert("L")
    w, h = gray.size
    px = gray.load()

    def line_kind(values: list[int]) -> str:
        """'dark' or 'light' for an even line of pixels, '' for image content."""
        if max(values) - min(values) > 60:
            return ""
        return "dark" if sum(values) / len(values) < 100 else "light"

    def scan(n: int, limit: int, pixels) -> int:
        """Walk in from one edge over even lines; return how many to cut, or 0.

        Cuts only through a thin dark line (at most MAX_LINE thick) that has plain
        background or the edge before it, never into the photo itself.
        """
        cut, run = 0, 0
        for i in range(min(limit, n)):
            kind = line_kind(pixels(i))
            if kind == "dark":
                run += 1
                if run > MAX_LINE:
                    return 0
            elif kind == "light":
                if run:
                    cut = i
                run = 0
            else:
                return cut if not run else 0
        return cut

    row = lambda y: [px[x, y] for x in range(0, w, 4)]
    col = lambda x: [px[x, y] for y in range(0, h, 4)]
    top = scan(h, int(h * EDGE), row)
    bottom = h - scan(h, int(h * EDGE), lambda i: row(h - 1 - i))
    left = scan(w, int(w * EDGE), col)
    right = w - scan(w, int(w * EDGE), lambda i: col(w - 1 - i))
    if (top, bottom, left, right) == (0, h, 0, w):
        return
    box = (left, top, right, bottom)
    im.crop(box).save(path, quality=95) if path.suffix.lower() in (".jpg", ".jpeg") \
        else im.crop(box).save(path)
    print(f"trimmed edge lines from {path.name}")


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
                trim_edge_lines(dst)
                print(f"saved {dst.relative_to(base)} ({len(data) // 1024} KB)")
            except OSError as e:
                failed += 1
                print(f"failed {row.get('sku')}: {url}: {e}", file=sys.stderr)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
