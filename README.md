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
| `scripts/remotion_render.py` | Renders one product with Remotion |
| `remotion/` | Remotion project: the animated branded video template (`src/ProductShort.tsx`) |
| `vendor/MoneyPrinterTurbo` | Voiceover, subtitles, and the fallback video engine (submodule) |
| `hyperframes/product-promo/` | HyperFrames template: a 14-second product promo written as HTML + GSAP |
| `scripts/hyperframes_render.py` | Renders product promos with HyperFrames, one per CSV row |
| `vendor/hyperframes` | [HyperFrames](https://github.com/heygen-com/hyperframes) source and its agent skills (submodule, tag v0.10.43) |
| `.claude/skills/` | Links to the HyperFrames core skills, so Claude Code can build and edit HyperFrames videos here |

## Setup

Requires Python 3.11+, [uv](https://docs.astral.sh/uv/) and FFmpeg.

Requires Node.js 18+ as well, for Remotion.

```shell
git clone --recurse-submodules https://github.com/superfreshny/SuperFreshVideo
cd SuperFreshVideo/vendor/MoneyPrinterTurbo && uv sync && cd ../..
cd remotion && npm install && cd ..
```

Behind a proxy that inspects TLS, set `SSL_CERT_FILE` to the proxy's CA bundle so the
Edge TTS voice can connect (`scripts/mpt_cli.py` passes it to edge-tts).

Remotion downloads its own headless Chrome on first render. To use a Chrome or
Chromium already installed, set `REMOTION_BROWSER` to its path.

## How a video is made

1. MoneyPrinterTurbo writes the voiceover with the Bangla voice and times the subtitles.
2. Remotion draws the video: pink banner with the brand and phone, the product photo on a
   white card with a slow zoom, the animated product name and pack size, pop-in
   captions, and a pink end card with the call to action and phone number.

Preview and tweak the design live with `cd remotion && npm run studio`.
`--engine moneyprinter` skips Remotion and lets MoneyPrinterTurbo edit the video,
with an FFmpeg brand banner on top.

Remotion is free for individuals and for companies with up to 3 employees; larger
companies need a [company license](https://www.remotion.dev/license).

## Make videos

1. Get the product photos. `python3 scripts/fetch_images.py` downloads every photo in
   the `image_urls` column of `products/products.csv` from superfreshusa.com into
   `products/images/`. You can also drop in your own photos and list them in the
   `images` column (separated by `;`).
   It also trims the thin dark lines that phone screenshots leave along a photo's
   edge (needs Pillow: `pip install pillow`).
2. Optionally add `brand/logo.png` (transparent PNG), and your own background music
   as MP3s in `brand/music/` (otherwise MoneyPrinterTurbo's sample tracks are used, at
   `bgm_volume` in `brand/brand.toml`; set it to 0 for no music).
3. Run:

```shell
python3 scripts/run_batch.py                      # every product
python3 scripts/run_batch.py --only mango-drink   # just some
```

Finished videos land in `output/`.

Scripts come from the template in `brand/brand.toml` unless a row has its own
`script`. To have an AI write them instead, set an LLM provider and key in
`vendor/MoneyPrinterTurbo/config.toml` and pass `--ai-script`.

## Bangla voiceover

Videos are in Bangla by default (`default_language` in `brand/brand.toml`), read by
the Bangladeshi Bangla voice `bn-BD-NabanitaNeural` (free Edge TTS, no key). To keep
it accurate, each product row has its name, tagline and pack size written in Bangla
script (`name_bn`, `tagline_bn`, `pack_bn`), and the phone number is spoken digit by
digit in Bangla. Subtitles use Noto Sans Bengali from `brand/fonts/`.
Set a row's `language` to `en` for an English video.

## Updating the engine

```shell
git -C vendor/MoneyPrinterTurbo fetch && git -C vendor/MoneyPrinterTurbo checkout <commit>
git add vendor/MoneyPrinterTurbo && git commit -m "Update MoneyPrinterTurbo"
```

## HyperFrames promos

[HyperFrames](https://github.com/heygen-com/hyperframes) (HeyGen, Apache 2.0) renders a
web page (HTML, CSS and a paused GSAP timeline) to MP4 in headless Chrome, frame by frame.
It renders locally for free: no HeyGen account or API key is needed for anything here.

The template `hyperframes/product-promo/index.html` declares its text, photo, voice, phone
and brand colour as HyperFrames variables, so one file makes a video for every product:

```shell
cd hyperframes && npm install && cd ..           # pinned CLI, needs Node.js 22.19+
pip install edge-tts                             # free Bangla/English voice
python3 scripts/fetch_images.py
python3 scripts/hyperframes_render.py --only super-fresh-premium-basmati-10
python3 scripts/hyperframes_render.py            # every product
```

Videos land in `output/hyperframes/`. Edit the design live with
`cd hyperframes && npm run preview` (it opens HyperFrames Studio in the browser), and
check it with `npm run check`, which also flags text under the TikTok, Reels and Shorts
buttons.

Usage telemetry to HeyGen is on by default in the HyperFrames CLI. Our scripts turn it
off (`HYPERFRAMES_NO_TELEMETRY=1`); when you run `npx hyperframes` yourself, run
`npx hyperframes telemetry disable` once. HyperFrames' optional paid parts (HeyGen
avatars, cloud render, premium voice and music models, `hyperframes share`) are not used.

Clone with `--recurse-submodules` (or run `git submodule update --init`) so the
skills under `.claude/skills/` resolve.
