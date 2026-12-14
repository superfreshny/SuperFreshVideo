# Super Fresh Video

Makes short vertical videos (TikTok, Reels, YouTube Shorts) for
[Super Fresh USA](https://superfreshusa.com/) products. Each video shows the
product's own photos with a voiceover, subtitles in Super Fresh pink, background
music, and a branded banner with the phone number.

The video engine is [MoneyPrinterTurbo](https://github.com/harry0703/MoneyPrinterTurbo)
(MIT), pinned as a git submodule in `vendor/MoneyPrinterTurbo`. This repo holds
only the Super Fresh layer on top of it.

## Layout

| Path | What it is |
| --- | --- |
| `brand/brand.toml` | Brand name, phone, pink color, logo, voices, fonts, call-to-action, script template |
| `products/products.csv` | One row per product: name, category, language, tagline, photos, optional script |
| `products/images/` | Product photos referenced by the CSV |
| `scripts/build_manifest.py` | Turns the CSV into a MoneyPrinterTurbo batch manifest |
| `scripts/brand_overlay.py` | Adds the pink banner, brand name, phone and logo with FFmpeg |
| `scripts/run_batch.py` | Runs everything and writes `output/<sku>.mp4` |
| `vendor/MoneyPrinterTurbo` | The video engine (submodule) |

## Setup

Requires Python 3.11+, [uv](https://docs.astral.sh/uv/) and FFmpeg.

```shell
git clone --recurse-submodules https://github.com/superfreshny/SuperFreshVideo
cd SuperFreshVideo/vendor/MoneyPrinterTurbo && uv sync && cd ../..
```

## Make videos

1. Put product photos in `products/images/` and list them in `products/products.csv`
   (`images` column, separated by `;`).
2. Optionally add `brand/logo.png` (transparent PNG).
3. Run:

```shell
python3 scripts/run_batch.py                      # every product
python3 scripts/run_batch.py --only mango-drink   # just some
```

Finished videos land in `output/`.

Scripts come from the template in `brand/brand.toml` unless a row has its own
`script`. To have an AI write them instead, set an LLM provider and key in
`vendor/MoneyPrinterTurbo/config.toml` and pass `--ai-script`.

The voiceover uses Edge TTS, which is free and needs no key. Set a row's
`language` to `bn` for a Bangla voiceover; Bangla subtitles also need a Bengali
font named under `[fonts] bn` in `brand/brand.toml`.

## Updating the engine

```shell
git -C vendor/MoneyPrinterTurbo fetch && git -C vendor/MoneyPrinterTurbo checkout <commit>
git add vendor/MoneyPrinterTurbo && git commit -m "Update MoneyPrinterTurbo"
```
