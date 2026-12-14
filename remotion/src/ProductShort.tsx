import { loadFont } from "@remotion/fonts";
import {
  AbsoluteFill,
  Audio,
  Img,
  interpolate,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

export type Caption = { start: number; end: number; text: string };

export type ProductShortProps = {
  lang: string;
  brandName: string;
  phone: string;
  primaryColor: string;
  /** Paths below are relative to remotion/public. */
  logo: string | null;
  images: string[];
  name: string;
  tagline: string;
  pack: string;
  ctaTitle: string;
  ctaAction: string;
  audio: string | null;
  captions: Caption[];
  durationInSeconds: number;
  endCardSeconds: number;
};

const LATIN = "BeVietnamPro";
const BENGALI = "NotoSansBengali";
const FONT_STACK = `${LATIN}, ${BENGALI}, sans-serif`;

loadFont({ family: LATIN, url: staticFile("fonts/BeVietnamPro-Bold.ttf"), weight: "700" });
loadFont({ family: BENGALI, url: staticFile("fonts/NotoSansBengali-Bold.ttf"), weight: "700" });

const INK = "#1F1F1F";
const BANNER_H = 150;

export const ProductShort: React.FC<ProductShortProps> = (props) => {
  const { fps, durationInFrames } = useVideoConfig();
  const endFrames = Math.min(durationInFrames, Math.round(props.endCardSeconds * fps));
  const mainFrames = durationInFrames - endFrames;

  return (
    <AbsoluteFill style={{ fontFamily: FONT_STACK, fontWeight: 700, backgroundColor: "#fff" }}>
      {props.audio ? <Audio src={staticFile(props.audio)} /> : null}
      {mainFrames > 0 ? (
        <Sequence durationInFrames={mainFrames} name="Product">
          <ProductScene {...props} frames={mainFrames} />
        </Sequence>
      ) : null}
      {endFrames > 0 ? (
        <Sequence from={mainFrames} durationInFrames={endFrames} name="End card">
          <EndCard {...props} />
        </Sequence>
      ) : null}
    </AbsoluteFill>
  );
};

const ProductScene: React.FC<ProductShortProps & { frames: number }> = (props) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pink = props.primaryColor;

  const bannerIn = spring({ frame, fps, config: { damping: 200 } });
  const titleIn = spring({ frame: frame - 8, fps, config: { damping: 14, mass: 0.8 } });
  const packIn = spring({ frame: frame - 20, fps, config: { damping: 200 } });

  return (
    <AbsoluteFill>
      <Backdrop images={props.images} frames={props.frames} pink={pink} />

      {/* Top banner */}
      <div
        style={{
          position: "absolute", top: 0, left: 0, right: 0, height: BANNER_H,
          backgroundColor: pink, display: "flex", alignItems: "center",
          padding: "0 44px", gap: 24, color: "#fff",
          transform: `translateY(${interpolate(bannerIn, [0, 1], [-BANNER_H, 0])}px)`,
          boxShadow: "0 6px 24px rgba(0,0,0,0.18)",
        }}
      >
        {props.logo ? (
          <Img src={staticFile(props.logo)} style={{ height: BANNER_H - 36, objectFit: "contain" }} />
        ) : null}
        <div style={{ fontSize: 60, letterSpacing: 1, flex: 1 }}>{props.brandName.toUpperCase()}</div>
        <div style={{ fontSize: 40 }}>{props.phone}</div>
      </div>

      {/* Product photos */}
      <PhotoCard images={props.images} frames={props.frames} />

      {/* Name, with the pack size right under it */}
      <div
        style={{
          position: "absolute", top: 1250, left: 60, right: 60,
          display: "flex", flexDirection: "column", alignItems: "center", gap: 28,
        }}
      >
        <div
          style={{
            textAlign: "center", fontSize: props.name.length > 24 ? 64 : 76, lineHeight: 1.25, color: INK,
            opacity: titleIn, transform: `translateY(${interpolate(titleIn, [0, 1], [60, 0])}px)`,
          }}
        >
          {props.name}
        </div>
        {props.pack ? (
          <div
            style={{
              border: `5px solid ${pink}`, color: pink, borderRadius: 999, opacity: packIn,
              padding: "12px 36px", fontSize: 40, backgroundColor: "rgba(255,255,255,0.92)",
            }}
          >
            {props.pack}
          </div>
        ) : null}
      </div>

      <Captions captions={props.captions} pink={pink} />
    </AbsoluteFill>
  );
};

/** Soft pink-tinted, blurred copy of the photo behind everything. */
const Backdrop: React.FC<{ images: string[]; frames: number; pink: string }> = ({ images, pink }) => (
  <AbsoluteFill style={{ background: `linear-gradient(180deg, #fff 0%, ${pink}22 100%)` }}>
    {images[0] ? (
      <Img
        src={staticFile(images[0])}
        style={{ width: "100%", height: "100%", objectFit: "cover", filter: "blur(40px)", opacity: 0.35, transform: "scale(1.2)" }}
      />
    ) : null}
    <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(255,255,255,0.55), rgba(255,255,255,0.8))" }} />
  </AbsoluteFill>
);

/** White card with the product photos, slow zoom, crossfading between photos. */
const PhotoCard: React.FC<{ images: string[]; frames: number }> = ({ images, frames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const cardIn = spring({ frame: frame - 4, fps, config: { damping: 18 } });
  const slice = images.length ? frames / images.length : frames;
  const fade = Math.min(12, slice / 4);

  return (
    <div
      style={{
        position: "absolute", top: 210, left: 90, width: 900, height: 980,
        borderRadius: 48, backgroundColor: "#fff", overflow: "hidden",
        boxShadow: "0 24px 60px rgba(0,0,0,0.18)",
        transform: `scale(${interpolate(cardIn, [0, 1], [0.85, 1])})`, opacity: cardIn,
      }}
    >
      {images.map((src, i) => {
        const start = i * slice;
        const opacity = images.length === 1 ? 1 : interpolate(
          frame, [start - fade, start, start + slice - fade, start + slice],
          [i === 0 ? 1 : 0, 1, 1, i === images.length - 1 ? 1 : 0],
          { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
        );
        const zoom = interpolate(frame, [start, start + slice], [1, 1.08], {
          extrapolateLeft: "clamp", extrapolateRight: "clamp",
        });
        return (
          <Img
            key={src + i}
            src={staticFile(src)}
            style={{
              position: "absolute", inset: 0, width: "100%", height: "100%",
              objectFit: "contain", padding: 30, opacity, transform: `scale(${zoom})`,
            }}
          />
        );
      })}
    </div>
  );
};

const Captions: React.FC<{ captions: Caption[]; pink: string }> = ({ captions, pink }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const current = captions.find((c) => t >= c.start && t < c.end);
  if (!current) return null;
  const pop = spring({ frame: frame - Math.round(current.start * fps), fps, config: { damping: 12, mass: 0.6 } });

  return (
    <div style={{ position: "absolute", top: 1590, left: 60, right: 60, display: "flex", justifyContent: "center" }}>
      <div
        style={{
          backgroundColor: pink, color: "#fff", borderRadius: 32, padding: "22px 38px",
          fontSize: 54, lineHeight: 1.35, textAlign: "center", maxWidth: 960,
          boxShadow: "0 12px 30px rgba(0,0,0,0.2)",
          transform: `scale(${interpolate(pop, [0, 1], [0.8, 1])})`, opacity: Math.min(1, pop * 1.5),
        }}
      >
        {current.text}
      </div>
    </div>
  );
};

const EndCard: React.FC<ProductShortProps> = (props) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const bgIn = spring({ frame, fps, config: { damping: 200 } });
  const textIn = spring({ frame: frame - 6, fps, config: { damping: 12 } });
  const phoneIn = spring({ frame: frame - 14, fps, config: { damping: 10 } });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: props.primaryColor, color: "#fff", alignItems: "center",
        justifyContent: "center", textAlign: "center", gap: 48, padding: 70,
        clipPath: `circle(${interpolate(bgIn, [0, 1], [0, 120])}% at 50% 50%)`,
      }}
    >
      {props.logo ? (
        <Img src={staticFile(props.logo)} style={{ height: 260, objectFit: "contain", transform: `scale(${textIn})` }} />
      ) : null}
      <div style={{ fontSize: 120, letterSpacing: 2, transform: `scale(${textIn})` }}>
        {props.brandName.toUpperCase()}
      </div>
      <div style={{ fontSize: 70, lineHeight: 1.3, opacity: textIn }}>{props.ctaTitle}</div>
      <div style={{ fontSize: 52, lineHeight: 1.3, opacity: textIn }}>{props.ctaAction}</div>
      <div
        style={{
          backgroundColor: "#fff", color: props.primaryColor, borderRadius: 999,
          padding: "24px 60px", fontSize: 96, transform: `scale(${phoneIn})`,
        }}
      >
        {props.phone}
      </div>
    </AbsoluteFill>
  );
};
