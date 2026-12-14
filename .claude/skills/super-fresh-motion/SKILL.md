---
name: super-fresh-motion
description: House rules and tuned motion recipes for Super Fresh product shorts in the Remotion template (remotion/src/ProductShort.tsx). Use when changing how a video moves, looks or sounds, adding a shot or effect, making a multi-product range video, or checking a render before it goes out.
---

# Super Fresh motion

The videos are 1080x1920, 30 fps vertical shorts drawn by Remotion in
`remotion/src/ProductShort.tsx`, with a Bangla voiceover and captions from
MoneyPrinterTurbo (`scripts/remotion_render.py` passes the props). Every frame is
drawn from the product's own photo and copy, in Super Fresh pink `#E1306C` on white.

For the words in the video, see the `bangla-product-short-script` skill.

## The shape of a product short (15 to 30 s)

| Part | Share | Energy | What happens |
| --- | --- | --- | --- |
| Open | first 1 to 2 s | low to mid | Banner drops in, photo card lands, product name reveals. One hero: the pack. |
| Product | most of the video | mid | Slow zoom on the photo, crossfade between photos, pack-size pill, captions in time with the voice. At most one emphasis move (see recipes). |
| End card | last 3 s | highest | Pink card, brand, call to action, phone number in a white pill. The phone number holds still at least 1 s before the video ends. |

A short video merges parts rather than squeezing them, but the opening hold and the
end card are never dropped.

## Rules

Each rule is a short version of a rule learned in production by video-shotcraft
(code in brackets), adapted to grocery packs on a white background.

**Rhythm**
1. Let key information breathe (R1). Once the name, the pack size or the phone number
   lands, it stays still at least 1 s (30 frames). Budget those hold frames first,
   then fit the motion into what is left.
2. Speed comes from easing, not from moving fast (R2). Nothing moves at constant speed:
   use `spring()` or ease-out curves. Several things entering (photos, products in a
   range) enter faster and faster, then rest 0.5 s.
3. When in doubt, slower (R3). First drafts are almost always too fast. The hero
   action at the open gets at least 1.5 s in a 15 s video, 3 s in a 30 s one.

**Look**
4. Steady camera (Q3). No handheld shake, no wobble on the photo card.
5. One hero per shot (Q5). The pack photo is the hero; text supports it. Do not
   animate the banner, the name and the pill all at once with equal weight: stagger
   them (the template staggers by 0, 8 and 20 frames; keep that order).
6. Light effects: at most one, on one element, clipped to its rounded corners (Q4).
   A sheen is invisible on white; use it only on the pink end card, if at all.
7. Readable on a phone (Q11). Measure on the rendered frame, at 1080 px wide:
   captions and the product name at least 56 px tall (60 px preferred), anything
   else meant to be read (pack pill, phone in the banner) at least 32 px. Anything
   smaller is texture, not text. The phone number on the end card is the line that
   must never be small. Check Bangla conjuncts are not clipped by `lineHeight`.
8. Deterministic frames. No `Date.now()` or `Math.random()` in components; seed any
   randomness from the frame or the item index so every render matches.

**Sound**
9. Voice first. The Bangla voiceover is the soundtrack; music sits under it
   (`bgm_volume` 0.15 in `brand/brand.toml`). Any sound effect is a real-world sound
   for a real action on screen (a sack landing, a pop when the pill appears), never a
   game-like bleep (S1, S4), trimmed to the length of the action.
10. Sound after picture (S3). Place effects once timing is locked; if a shot's
    length changes, re-place every effect.

**Words**
11. Every line on screen matches what is on screen at that moment (C1); no silent
    stretch longer than 3 s except the end card.
12. Specific over clever (C2): dish names, grain, pack size, not slogans.

**Process**
13. Look at your own frames before anyone else does (P1). After a change, render
    stills at the moments that matter and look at them:

    ```shell
    cd remotion
    # Sample props from Root.tsx:
    npx remotion still src/index.ts ProductShort out/open.png --frame=45
    # A real product, after scripts/run_batch.py has rendered it once:
    npx remotion still src/index.ts ProductShort out/end.png --frame=-1 \
      --props=public/jobs/<sku>/props.json
    ```

    Check: name fully in, nothing cut off, captions readable, phone number sharp,
    no element moving in the hold frames. Then render the whole video once.
14. Each motion technique plays the lead once per video (P4). If two shots say the
    same thing, cut one.

## Recipes

Tuned motion recipes for this template are in
[references/recipes.md](references/recipes.md): word-by-word name reveal,
marker underline, photo-card lift with a real contact shadow, a single crash zoom on
the pack, a range-video card stack, and the end-card phone hold. Each gives frame
counts and values that were tuned by eye in video-shotcraft; treat them as starting
points and check them on a real render.

## What was left out of video-shotcraft

video-shotcraft targets software promos built from web page screenshots. Its
screenshot capture, 3D page cameras, beat-sync analysis, sound-effect downloader,
browser editor, CapCut export, social auto-posting and its 124 demo components are
not included. Its posting tool sends videos to a third-party service, and its
closing steps promote the skill's author; neither fits here.

## Credits

Rules and recipes adapted from
[video-shotcraft](https://github.com/Vincentwei1021/video-shotcraft) by Vincent Wei,
Apache License 2.0. See [NOTICE](NOTICE). Translated from Chinese, shortened, and
rewritten for vertical grocery shorts.
