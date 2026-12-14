#!/usr/bin/env python3
"""Remove the plain white background from a product photo and save a transparent PNG.

Near-white pixels connected to the image border become transparent, as do enclosed
near-white pockets in the top part of the photo (the gap under a bag's handle).
White areas inside the product itself (rice, labels) stay because they are not
connected to the border. Edges get a soft 1-pixel feather.

Usage:
    python3 scripts/cutout_white_bg.py input.webp output.png [--scale 2] [--top 0.22]
"""

import argparse

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("src")
    ap.add_argument("dst")
    ap.add_argument("--scale", type=float, default=2.0, help="upscale factor for the output")
    ap.add_argument("--top", type=float, default=0.22, help="enclosed white pockets above this fraction of the height are removed too")
    ap.add_argument("--threshold", type=int, default=232, help="a pixel is near-white when all channels are at least this")
    args = ap.parse_args()

    im = Image.open(args.src).convert("RGB")
    a = np.asarray(im)
    white = (a.min(axis=2) >= args.threshold) & ((a.max(axis=2).astype(int) - a.min(axis=2)) < 18)
    labels, n = ndimage.label(white)
    h, w = white.shape
    border = set(np.unique(np.concatenate([labels[0], labels[-1], labels[:, 0], labels[:, -1]]))) - {0}
    bg = np.isin(labels, list(border))
    for i, sl in enumerate(ndimage.find_objects(labels), start=1):
        if i in border or sl is None:
            continue
        if sl[0].stop <= h * args.top and (labels[sl] == i).sum() > 30:
            bg |= labels == i
    # grow the background by one pixel to eat the light halo, then feather
    bg = ndimage.binary_dilation(bg, iterations=1)
    alpha = Image.fromarray(np.where(bg, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.7))
    out = im.convert("RGBA")
    out.putalpha(alpha)
    out = out.crop(out.getbbox())
    if args.scale != 1:
        out = out.resize((round(out.width * args.scale), round(out.height * args.scale)), Image.LANCZOS)
    out.save(args.dst)
    print(f"saved {args.dst} {out.size}")


if __name__ == "__main__":
    main()
