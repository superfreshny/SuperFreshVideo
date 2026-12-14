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

## Story ads

A story ad is a short film with illustrated characters, dialogue in several voices,
sound effects and music, built from one file: `stories/<name>/story.json`. The first one is
`stories/owner-biryani` (Rina asks her friends for the best biryani rice, buys OWNER 1121
Extra Long Grain Basmati, cooks, and invites everyone to dinner).

```shell
pip install edge-tts numpy scipy pillow
python3 scripts/cutout_white_bg.py photo.webp stories/<name>/assets/owner-bag.png   # product cutout
python3 scripts/story_build.py owner-biryani     # voices, sound effects, music, timeline
python3 scripts/story_render.py owner-biryani    # output/owner-biryani.mp4
python3 scripts/story_render.py owner-biryani --stills 5,30,60   # check a few frames first
```

- **Characters** are drawn in code (`remotion/src/story/Character.tsx`), one fixed design per
  person, so they look the same in every scene. Mouths open with the loudness of that
  character's own voice line, frame by frame, and eyes blink.
- **Voices**: each character in `story.json` has an Edge TTS voice plus a pitch and speed.
  There are four Bengali voices (bn-BD Nabanita and Pradeep, bn-IN Tanishaa and Bashkar);
  pitch and speed make the different characters. A line's `say` field is what is spoken
  (for example "ওনার ইলেভেন টোয়েন্টি ওয়ান") when it differs from the caption `text`.
- **Sound effects and music** are synthesized by `scripts/story_sounds.py`, so they need no
  license. Each scene lists its cues (`sfx`) at a time or tied to a line.
- **Sync**: `story_build.py` places every line and cue on one timeline and mixes one audio
  track; the video reads the same timeline, so captions, mouths and props change on the
  frame the sound does.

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
