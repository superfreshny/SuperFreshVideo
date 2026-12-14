# Motion recipes for the Super Fresh template

Frame counts are at 30 fps on the 1080x1920 canvas of `remotion/src/ProductShort.tsx`.
The values were tuned by eye on video-shotcraft's demos (landscape, software UI);
they are starting points. Check every change on a rendered still before rendering
the whole video.

Contents:
1. Word-by-word name reveal
2. Marker underline on one key word
3. Photo card landing and lift, with a real contact shadow
4. Crash zoom onto the pack (once per video)
5. Card stack and fan, for a range video
6. End card: land, then hold the phone number
7. Sound timing

All snippets use only `remotion` (`interpolate`, `spring`, `Easing`, `useCurrentFrame`,
`useVideoConfig`).

---

## 1. Word-by-word name reveal

*From video-shotcraft `blur-slide`.* The default text reveal: each word rises out of
soft focus. It is calm, so it works under everything else. Use it for the product
name in place of the single spring the template uses now.

- One progress value per word drives all three channels, with the same easing:
  `opacity = p`, `translateY = (1 - p) * dy`, `blur = (1 - p) * B`. Separate curves for
  each channel look wrong ("in place but still blurry").
- Stagger 4 frames per word, 22 frames per word to settle; the last (key) word may
  take 30. Over 8 words, cut the stagger to 2 or 2.5 frames.
- `dy` about 0.38 em (about 29 px at the 76 px name size). `B` at most 12% of the
  font size (9 px at 76 px); more turns the middle frames into blobs.
- Split on spaces: Bangla names have spaces between words, so
  `name.split(" ")` gives word-level pieces. Never animate letter by letter: Bangla
  conjuncts and vowel signs break apart.
- A subtitle line, if any, starts before the title finishes (overlap about 25
  frames) with a smaller `dy` and `B`, and a tighter stagger. Overlap reads as one
  sentence; waiting reads as two beats.

```tsx
const WordReveal: React.FC<{ text: string; start: number; fontSize: number }> = ({ text, start, fontSize }) => {
  const frame = useCurrentFrame();
  const words = text.split(" ");
  const gap = words.length > 8 ? 2.5 : 4;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", columnGap: "0.3em", fontSize }}>
      {words.map((w, i) => {
        const p = interpolate(frame, [start + i * gap, start + i * gap + 22], [0, 1], {
          easing: Easing.out(Easing.poly(5)), extrapolateLeft: "clamp", extrapolateRight: "clamp",
        });
        return (
          <span key={i} style={{
            display: "inline-block", opacity: p,
            transform: `translateY(${(1 - p) * fontSize * 0.38}px)`,
            filter: `blur(${(1 - p) * fontSize * 0.12}px)`,
          }}>{w}</span>
        );
      })}
    </div>
  );
};
```

## 2. Marker underline on one key word

*From video-shotcraft `marker-underline-title`.* A quick hand-drawn pink stroke under
one word (দেশি, প্রিমিয়াম, পাইকারি) pulls it out of the line, like a shop owner
circling a word on a poster.

- Start 4 to 8 frames after the text has fully landed, never with it.
- Draw left to right in 8 to 12 frames (10 is the sweet spot), ease-out. Slower than
  14 frames reads as a loading bar.
- Sit tight under the word: about 0.1 em below the text. Bangla has a headline bar
  on top, so the underline goes under the lowest vowel signs (ু ূ ৃ), not through them;
  check on a still.
- Stroke width about 0.12 em in the middle, thinner at the ends (draw the path as a
  filled shape, or stack two strokes). Bangla is upright: keep the stroke level with
  a slight wobble, not slanted.
- One underline per video.

```tsx
// Inside a relatively positioned span around the key word:
const draw = interpolate(frame, [landed + 6, landed + 16], [0, 1], {
  easing: Easing.out(Easing.cubic), extrapolateLeft: "clamp", extrapolateRight: "clamp",
});
<svg viewBox="0 0 100 10" preserveAspectRatio="none"
  style={{ position: "absolute", left: "-4%", width: "108%", bottom: "-0.22em", height: "0.3em", overflow: "visible", opacity: draw > 0 ? 1 : 0 }}>
  <path d="M2 6 C 30 4.5, 60 5.5, 98 4" pathLength={1} fill="none" stroke={pink}
    strokeWidth={3.2} strokeLinecap="round" strokeDasharray={1} strokeDashoffset={1 - draw} />
</svg>
```

## 3. Photo card landing and lift, with a real contact shadow

*From video-shotcraft `element-body-moves` (contact-shadow-lift).* A box-shadow
moves with the card, so the card never seems to leave the table. A separate shadow
that stays put, growing softer as the card rises, sells the lift.

- The card itself has no `boxShadow`. Under it, two shadow layers sit where the card
  rests: a tight contact shadow and a wide ambient one.
- Lift: `translateY` up to -28 px and `scale` 1.08 (in 2D). Less than 12 px of visible
  movement is not noticed: use the full lift or none.
- As the card lifts: contact shadow alpha 0.32 to 0.14, blur 3 to 25 px; ambient
  shadow alpha 0.09 to 0.22, blur 14 to 54 px, drifting a little down.
- Landing: drop in with a spring, then press to `scale` 0.99 for 2 frames and back
  to 1 over 5 frames. Without the press it floats down weightless.
- Lift only one thing at a time, and use it once: at the open as the card lands, or
  on a key moment like "২০ পাউন্ডের ব্যাগ".

```tsx
const lift = spring({ frame: frame - liftAt, fps, config: { damping: 14, stiffness: 120 } }); // 0..1
const shadow = (a0: number, a1: number, b0: number, b1: number, y: number) => ({
  position: "absolute" as const, left: 90, top: 210, width: 900, height: 980, borderRadius: 48,
  boxShadow: `0 ${y * lift}px ${interpolate(lift, [0, 1], [b0, b1])}px rgba(0,0,0,${interpolate(lift, [0, 1], [a0, a1])})`,
});
<div style={shadow(0.32, 0.14, 3, 25, 6)} />
<div style={shadow(0.09, 0.22, 14, 54, 24)} />
{/* card: transform: `translateY(${-28 * lift}px) scale(${1 + 0.08 * lift})`, no boxShadow */}
```

## 4. Crash zoom onto the pack (once per video)

*From video-shotcraft `crash-zoom-punch`.* A slow zoom says "look"; a crash zoom
says "look at this!". Use it for the one thing that sells: the brand on the pack, or
the pack size.

- Before: show the whole photo still for at least 30 frames. 6 to 8 frames before
  the push, pull back 3 to 4% (wind-up).
- Push: 6 frames (4 to 8), `Easing.in(Easing.cubic)`, to a zoom where the target fills
  60 to 75% of the card (about 2.4 to 2.8). Move the zoom origin to the target at the
  same time. Over 10 frames it reads as an ordinary zoom.
- Land: overshoot and settle back 3 to 6% over 5 frames. (video-shotcraft also has a
  shake-on-impact landing; skip it, rule 4 says no shake.)
- After: hold the close-up at least 45 frames so the label can be read.
- The photo must be sharp at that zoom: a 2.5x zoom on the 900 px card needs a source
  about 2250 px wide. Check the photo size first; phone photos from the website may
  be smaller. If it would blur, do not zoom.
- At most once per video, and not in the same video as the lift in recipe 3 at the
  same moment.

```tsx
const z = (f: number) => {
  if (f < t0 - 7) return 1;
  if (f < t0) return interpolate(f, [t0 - 7, t0], [1, 0.965], { easing: Easing.out(Easing.quad) });
  if (f < t0 + 6) return interpolate(f, [t0, t0 + 6], [0.965, 2.6], { easing: Easing.in(Easing.cubic) });
  return interpolate(f, [t0 + 6, t0 + 11], [2.6, 2.48], { easing: Easing.out(Easing.quad), extrapolateRight: "clamp" });
};
// <Img style={{ transform: `scale(${z(frame)})`, transformOrigin: "52% 40%" }} />
```

## 5. Card stack and fan, for a range video

*From video-shotcraft `card-stack`.* For a video about a whole range (all the rice,
all the oils): pack cards drop into one pile, then fan out like a hand of cards.
First the pile says "we have a lot", then the fan says "and each one is different".

- Entry: each card springs up from below the frame (`damping` 13, `stiffness` 150,
  about 20 frames to settle). Start times spread over 40 frames with an ease-out
  spread, so they come faster and faster. Each card tilts up to plus or minus 9
  degrees in flight and straightens as it lands.
- Weight: each landing presses the whole pile down 5 px (a 9-frame sine bump).
  In the pile, give each card a fixed small offset (plus or minus 3 degrees, 11 px)
  seeded from its index, so it looks hand-stacked.
- Fan: one shared spring (`damping` 20, `stiffness` 95) about 2 s in. Card `k`
  (from the middle, `k = i - (n-1)/2`) ends at `rotate(k * 6.5deg)` and
  `translateX(k * 80px)`, with `transformOrigin: "50% 130%"` so the cards turn around
  a point below them, like a wrist. On the 1080 px wide frame keep it to 7 cards or
  fewer.
- Stacking order is the card index the whole time; never reorder mid-shot.
- Finish: pull the featured card up 72 px with a slight overshoot and a 3 px pink
  outline, then hold about 1 s.

## 6. End card: land, then hold the phone number

*From video-shotcraft rules R1 and Q8.* The end card is the high point and the
call to action; the phone number is what the viewer has to remember.

- Everything has landed by about frame 30 of the end card; the last 30 frames or
  more are still. A spring with `damping` 10 on the phone pill still wobbles after a
  second: use `damping` 12 or more, or start it earlier.
- The phone number is the biggest, sharpest line (at least 90 px on the pill now).
- At most one light effect, here if anywhere: one sheen across the white phone pill,
  clipped by its `borderRadius` with `overflow: hidden`, played once.

## 7. Sound timing

*From video-shotcraft rules S2 to S5.*

- Keep sound effects in one table: frame, file, volume, and a comment naming the
  action on screen. Never place them by feel.
- Repeated effects (cards landing one by one) alternate two samples and step the
  volume down (for example 0.40 to 0.25 over six hits); a single repeated sample at one
  volume sounds like a machine gun.
- Rendered MP4s play the audio about 1.3 frames late (AAC encoder priming,
  about 2048 samples at 48 kHz in video-shotcraft's measurements). Place sharp
  effects 1 frame early, and measure on the real render if timing matters.
- Every new effect file must have a license that allows commercial use (CC0 or
  similar); record where it came from next to the file.
