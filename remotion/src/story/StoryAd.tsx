// Story ad: "Owner 1121 Basmati — Rina's biryani". Scenes, captions and the end card.
// Timing comes from timeline.json, written by scripts/story_build.py, so every mouth,
// caption and prop change lines up with the voice and sound effects in mix.wav.

import { loadFont } from "@remotion/fonts";
import React from "react";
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
import { CAST, CAST_COLORS, Character } from "./Character";

export type TLLine = { scene: string; index: number; who: string; name: string; text: string; start: number; end: number; env: number[] };
export type TLScene = { id: string; place: string; start: number; end: number };
export type Timeline = {
  story: string;
  title: string;
  fps: number;
  duration: number;
  audio: string;
  assetDir: string;
  characters: Record<string, { name: string }>;
  scenes: TLScene[];
  lines: TLLine[];
};
export type StoryAdProps = { timeline: Timeline | null; phone: string; website: string };

const BENGALI = "NotoSansBengali";
const LATIN = "BeVietnamPro, sans-serif";
const FONT = `BeVietnamPro, ${BENGALI}, sans-serif`;
loadFont({ family: BENGALI, url: staticFile("fonts/NotoSansBengali-Bold.ttf"), weight: "700" });

const W = 1080;
const H = 1920;
const PINK = "#E1306C";
const GREEN = "#3E9B2E";
const LIME = "#9BCB2C";

// ------------------------------------------------------------------ timing helpers

type Ctx = { tl: Timeline; f: number; fps: number; scene: TLScene; lines: TLLine[]; t: number; lt: number };

const mouthOf = (c: Ctx, who: string) => {
  for (const l of c.lines) {
    if (l.who !== who) continue;
    const s = Math.round(l.start * c.fps);
    const i = c.f - s;
    if (i >= 0 && i < l.env.length) {
      // smooth a little so the mouth doesn't flicker
      const a = l.env[i] ?? 0;
      const b = l.env[i + 1] ?? a;
      return Math.min(1, (a * 0.7 + b * 0.3) * 1.1);
    }
  }
  return 0;
};
const speaking = (c: Ctx, who: string) => c.lines.some((l) => l.who === who && c.t >= l.start && c.t < l.end + 0.15);
/** Seconds since line i of this scene started (negative before). */
const since = (c: Ctx, i: number) => c.t - (c.lines[i]?.start ?? 1e9);
const pop = (c: Ctx, sec: number, dur = 12) =>
  spring({ frame: Math.round(sec * c.fps), fps: c.fps, durationInFrames: dur, config: { damping: 12 } });

const bag = (c: Ctx) => staticFile(`${c.tl.assetDir}/owner-bag.png`);
const BAG_RATIO = 1120 / 620;

const Bag: React.FC<{ c: Ctx; x: number; y: number; w: number; rot?: number; glow?: number; style?: React.CSSProperties }> = ({ c, x, y, w, rot = 0, glow = 0, style }) => (
  <Img
    src={bag(c)}
    style={{
      position: "absolute", left: x - w / 2, top: y - (w * BAG_RATIO) / 2, width: w, height: w * BAG_RATIO,
      transform: `rotate(${rot}deg)`,
      filter: `drop-shadow(0 ${w * 0.04}px ${w * 0.06}px rgba(0,0,0,0.35))${glow > 0 ? ` drop-shadow(0 0 ${30 * glow}px rgba(255,230,120,${glow}))` : ""}`,
      ...style,
    }}
  />
);

// ------------------------------------------------------------------ shared scenery

const Floor: React.FC<{ color: string; y: number }> = ({ color, y }) => (
  <div style={{ position: "absolute", left: 0, top: y, width: W, height: H - y, background: color }} />
);

const Steam: React.FC<{ x: number; y: number; f: number; n?: number; scale?: number; color?: string }> = ({ x, y, f, n = 3, scale = 1, color = "rgba(255,255,255,0.75)" }) => (
  <svg style={{ position: "absolute", left: x - 150 * scale, top: y - 400 * scale, width: 300 * scale, height: 400 * scale, overflow: "visible" }} viewBox="0 0 300 400">
    {Array.from({ length: n }).map((_, i) => {
      const ph = (f / 45 + i / n) % 1;
      const yy = 380 - ph * 360;
      const xx = 150 + (i - (n - 1) / 2) * 60 + Math.sin(f / 12 + i) * 18;
      return (
        <path key={i} d={`M${xx} ${yy} q -25 -30 0 -60 q 25 -30 0 -60`} stroke={color} strokeWidth={14} fill="none" strokeLinecap="round" opacity={Math.sin(ph * Math.PI)} />
      );
    })}
  </svg>
);

const BiryaniPot: React.FC<{ x: number; y: number; w: number; f: number; lid?: number; steam?: boolean }> = ({ x, y, w, f, lid = 0, steam = true }) => (
  <div style={{ position: "absolute", left: x - w / 2, top: y, width: w, height: w * 0.75 }}>
    <svg viewBox="0 0 400 300" width={w} height={w * 0.75} style={{ overflow: "visible" }}>
      <ellipse cx="200" cy="80" rx="170" ry="40" fill="#E9B44C" />
      {/* rice heap with saffron and colors */}
      <ellipse cx="200" cy="72" rx="150" ry="30" fill="#FFF6DF" />
      {Array.from({ length: 34 }).map((_, i) => (
        <rect key={i} x={70 + ((i * 53) % 260)} y={58 + ((i * 17) % 26)} width="22" height="5" rx="2.5" fill={i % 5 === 0 ? "#F2A33A" : i % 7 === 0 ? "#E0702E" : "#FFFDF4"} transform={`rotate(${(i * 37) % 60 - 30} ${80 + ((i * 53) % 260)} ${60 + ((i * 17) % 26)})`} />
      ))}
      <circle cx="150" cy="70" r="7" fill="#6BA539" />
      <circle cx="250" cy="76" r="6" fill="#6BA539" />
      <path d="M30 80 Q35 280 200 285 Q365 280 370 80 Q360 120 200 122 Q40 120 30 80Z" fill="#B8862D" />
      <path d="M30 80 Q35 280 200 285 Q365 280 370 80" stroke="#8E6620" strokeWidth="6" fill="none" />
      <rect x="0" y="110" width="40" height="22" rx="10" fill="#8E6620" />
      <rect x="360" y="110" width="40" height="22" rx="10" fill="#8E6620" />
      {/* lid */}
      <g transform={`translate(${lid * 120} ${-lid * 160}) rotate(${lid * 25} 200 70)`}>
        <ellipse cx="200" cy="70" rx="178" ry="46" fill="#C99A3B" opacity={lid < 1 ? 1 : 0} />
        <ellipse cx="200" cy="40" rx="30" ry="14" fill="#8E6620" opacity={lid < 1 ? 1 : 0} />
      </g>
    </svg>
    {steam && <Steam x={w / 2} y={w * 0.1} f={f} scale={w / 400} n={4} />}
  </div>
);

// ------------------------------------------------------------------ scenes
// Scene ids match stories/owner-biryani/story.json. Line indexes (since(c, i)) are
// the scene's dialogue lines in order.

const Sofa: React.FC = () => (
  <>
    <div style={{ position: "absolute", left: 90, top: 200, width: 330, height: 420, background: "linear-gradient(#8FD3FF,#D9F1FF)", border: "18px solid #fff", borderRadius: 12 }} />
    <div style={{ position: "absolute", left: 247, top: 200, width: 16, height: 456, background: "#fff" }} />
    <Floor color="#D6A777" y={1150} />
    <div style={{ position: "absolute", left: 80, top: 900, width: 920, height: 330, background: "#2D7A78", borderRadius: "70px 70px 30px 30px" }} />
    <div style={{ position: "absolute", left: 40, top: 1020, width: 1000, height: 230, background: "#256664", borderRadius: 40 }} />
  </>
);

const Phone: React.FC<{ x: number; y: number; w: number; children?: React.ReactNode; style?: React.CSSProperties }> = ({ x, y, w, children, style }) => (
  <div style={{ position: "absolute", left: x, top: y, width: w, height: w * 2, borderRadius: w * 0.12, background: "#1B1B1F", padding: w * 0.05, boxShadow: "0 20px 50px rgba(0,0,0,.35)", ...style }}>
    <div style={{ width: "100%", height: "100%", borderRadius: w * 0.08, background: "#fff", overflow: "hidden", position: "relative" }}>{children}</div>
  </div>
);

const SceneCraving: React.FC<{ c: Ctx }> = ({ c }) => {
  const scroll = interpolate(c.lt, [0.2, 1.3], [0, 760], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: (x) => 1 - (1 - x) ** 3 });
  const found = pop(c, c.lt - 1.4, 14);
  const posts = ["#FFD3B6", "#C7E9F1", "BIRYANI", "#E6D3F5", "#D5F0C7"];
  return (
    <AbsoluteFill style={{ background: "linear-gradient(#FCE9D2, #F7D9B5)" }}>
      <Sofa />
      <Character id="rina" frame={c.f} size={520} x={330} y={640} mouth={0} look={1} smile={c.lt > 1.4}
        hand={{ x: 330, y: 400, side: "right" }} />
      <Phone x={560} y={330} w={420} style={{ transform: `rotate(4deg) scale(${1 + found * 0.06})` }}>
        <div style={{ position: "absolute", left: 0, right: 0, top: -scroll + 40 }}>
          {posts.map((p, i) => (
            <div key={i} style={{ margin: "0 20px 24px", height: 360, borderRadius: 20, background: p === "BIRYANI" ? "#FFF3DC" : p, position: "relative", overflow: "hidden" }}>
              {p === "BIRYANI" && (
                <>
                  <BiryaniPot x={170} y={60} w={300} f={c.f} lid={1} />
                  <div style={{ position: "absolute", left: 20, bottom: 14, fontSize: 40, color: PINK }}>❤ ১২হা</div>
                </>
              )}
            </div>
          ))}
        </div>
      </Phone>
      {found > 0.01 && (
        <div style={{ position: "absolute", left: 640, top: 250, fontSize: 110, transform: `scale(${found})` }}>😍</div>
      )}
    </AbsoluteFill>
  );
};

const CALL_ORDER = ["rina", "mitu", "sathi", "nadia", "lipi", "rafi", "sumon", "arif"];
const TILE_BG = ["#FFE0EA", "#D8F3F0", "#FFE6D0", "#ECE4FF", "#DFF2DF", "#DCE8FF", "#F6EEDC", "#FFF4C8"];

const SceneCall: React.FC<{ c: Ctx }> = ({ c }) => {
  const ringing = c.lt < 2.0;
  const tw = 500;
  const th = 330;
  const allSay = since(c, 3) - 0.6; // narrator: "everyone named the same rice"
  return (
    <AbsoluteFill style={{ background: "#14161C" }}>
      <div style={{ position: "absolute", top: 60, width: W, textAlign: "center", color: "#fff", fontSize: 44 }}>
        {ringing ? "📞 বন্ধুদের কল করা হচ্ছে…" : "গ্রুপ কল • ৮ জন"}
      </div>
      {CALL_ORDER.map((who, i) => {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const x = 30 + col * (tw + 20);
        const y = 140 + row * (th + 20);
        const joined = pop(c, c.lt - 0.15 - i * 0.2, 10);
        const talk = speaking(c, who);
        const ownLine = c.lines.findIndex((l) => l.who === who && l.text.includes("OWNER"));
        const bagAt = who === "rina" ? 1e9 : ownLine >= 0 ? since(c, ownLine) - 0.4 : allSay - i * 0.12;
        return (
          <div key={who} style={{
            position: "absolute", left: x, top: y, width: tw, height: th, borderRadius: 28, overflow: "hidden",
            background: TILE_BG[i], transform: `scale(${joined * (talk ? 1.03 : 1)})`,
            boxShadow: talk ? `0 0 0 8px #34D058, 0 0 40px rgba(52,208,88,.6)` : "none",
          }}>
            <Character id={who} frame={c.f} size={280} x={tw / 2} y={40} mouth={mouthOf(c, who)} />
            <div style={{ position: "absolute", left: 16, bottom: 14, padding: "4px 16px", borderRadius: 14, background: "rgba(0,0,0,.55)", color: "#fff", fontSize: 30 }}>
              {c.tl.characters[who].name}
            </div>
            {bagAt > 0 && <Bag c={c} x={tw - 80} y={th - 120} w={110} style={{ transform: `rotate(8deg) scale(${pop(c, bagAt, 10)})` }} />}
          </div>
        );
      })}
      {ringing && (
        <div style={{ position: "absolute", left: W / 2 - 90, top: 1560, width: 180, height: 180, borderRadius: "50%", background: "#34D058", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 90, transform: `rotate(${Math.sin(c.f * 1.3) * 14}deg)` }}>📞</div>
      )}
    </AbsoluteFill>
  );
};

const Street: React.FC<{ lt: number; dir?: 1 | -1; children?: React.ReactNode }> = ({ lt, dir = 1, children }) => {
  const scroll = lt * 260 * dir;
  const buildings = ["#F4B183", "#9DC3E6", "#C5E0B4", "#FFD966", "#F8CBAD", "#B4C7E7"];
  return (
    <AbsoluteFill style={{ background: "linear-gradient(#7CC8FF, #DFF3FF 60%)" }}>
      <div style={{ position: "absolute", left: 760, top: 160, width: 140, height: 140, borderRadius: "50%", background: "#FFE27A", boxShadow: "0 0 80px #FFE27A" }} />
      {Array.from({ length: 10 }).map((_, i) => {
        const x = (((i * 300 - scroll * 0.5) % 3000) + 3000) % 3000 - 300;
        const h = 500 + ((i * 137) % 300);
        return (
          <div key={i} style={{ position: "absolute", left: x, top: 1150 - h, width: 260, height: h, background: buildings[i % 6], borderRadius: "10px 10px 0 0" }}>
            {Array.from({ length: Math.floor(h / 120) }).map((__, k) => (
              <div key={k} style={{ display: "flex", gap: 30, margin: "36px 34px 0" }}>
                <div style={{ width: 70, height: 70, background: "rgba(255,255,255,.7)" }} />
                <div style={{ width: 70, height: 70, background: "rgba(255,255,255,.7)" }} />
              </div>
            ))}
          </div>
        );
      })}
      {children}
      <Floor color="#9A9A9A" y={1150} />
      <div style={{ position: "absolute", left: 0, top: 1150, width: W, height: 30, background: "#BDBDBD" }} />
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} style={{ position: "absolute", left: (((i * 200 - scroll) % 1600) + 1600) % 1600 - 200, top: 1300, width: 120, height: 20, background: "#fff", opacity: 0.7 }} />
      ))}
    </AbsoluteFill>
  );
};

const SceneWalk: React.FC<{ c: Ctx }> = ({ c }) => {
  const dur = c.scene.end - c.scene.start;
  const shop = interpolate(c.lt, [dur - 3.2, dur - 1.0], [W + 200, 190], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const walking = c.lt < dur - 1.3;
  const bob = walking ? Math.abs(Math.sin((c.lt * Math.PI) / 0.46)) * 14 : 0;
  const enter = interpolate(c.lt, [dur - 1.1, dur - 0.2], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <Street lt={Math.min(c.lt, dur - 1.3)}>
      <div style={{ position: "absolute", left: shop, top: 520, width: 700, height: 630, background: "#fff", borderRadius: "16px 16px 0 0", boxShadow: "0 10px 30px rgba(0,0,0,.2)" }}>
        <div style={{ height: 130, background: GREEN, color: "#fff", fontSize: 72, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: "16px 16px 0 0" }}>সুপারমার্কেট</div>
        <div style={{ height: 40, background: "repeating-linear-gradient(90deg,#E1306C 0 60px,#fff 60px 120px)" }} />
        <div style={{ position: "absolute", left: 250, bottom: 0, width: 200, height: 330, background: "#BFE6FF", border: "10px solid #888" }}>
          <div style={{ position: "absolute", left: 0, top: 0, width: `${50 - enter * 45}%`, height: "100%", background: "#9CD3F5", borderRight: "4px solid #888" }} />
          <div style={{ position: "absolute", right: 0, top: 0, width: `${50 - enter * 45}%`, height: "100%", background: "#9CD3F5", borderLeft: "4px solid #888" }} />
        </div>
      </div>
      <Character id="rina" frame={c.f} size={600} x={interpolate(enter, [0, 1], [420, 540])} y={560 - bob} mouth={0} look={1}
        style={{ opacity: 1 - enter * 0.9, transform: `scale(${1 - enter * 0.55})`, transformOrigin: "50% 30%" }} />
    </Street>
  );
};

const Shelf: React.FC<{ y: number; children?: React.ReactNode; colors: string[] }> = ({ y, children, colors }) => (
  <>
    <div style={{ position: "absolute", left: 0, top: y, width: W, height: 260 }}>
      {colors.map((col, i) => (
        <div key={i} style={{ position: "absolute", left: 20 + i * 150, bottom: 0, width: 120, height: 190 + ((i * 31) % 40), background: col, borderRadius: "16px 16px 6px 6px", boxShadow: "inset 0 -20px 0 rgba(0,0,0,.12)" }}>
          <div style={{ margin: "40px 16px 0", height: 40, background: "rgba(255,255,255,.75)", borderRadius: 8 }} />
        </div>
      ))}
      {children}
    </div>
    <div style={{ position: "absolute", left: 0, top: y + 260, width: W, height: 34, background: "#C9CDD3", boxShadow: "0 8px 0 #9EA3AA" }} />
  </>
);

const Cart: React.FC<{ x: number; y: number; children?: React.ReactNode }> = ({ x, y, children }) => (
  <div style={{ position: "absolute", left: x, top: y, width: 380, height: 360 }}>
    {children}
    <svg viewBox="0 0 380 360" width={380} height={360} style={{ position: "absolute", left: 0, top: 0 }}>
      <path d="M10 40 L60 40 L100 250 L330 250 L360 90 L75 90" stroke="#55606B" strokeWidth="14" fill="rgba(160,175,190,.35)" strokeLinejoin="round" />
      {[130, 180, 230, 280].map((xx) => <line key={xx} x1={xx} y1="92" x2={xx - 5} y2="248" stroke="#7D8894" strokeWidth="6" />)}
      <circle cx="130" cy="300" r="26" fill="#333" />
      <circle cx="300" cy="300" r="26" fill="#333" />
    </svg>
  </div>
);

const SceneShelf: React.FC<{ c: Ctx }> = ({ c }) => {
  const found = since(c, 0);
  const lineEnd = c.lines[0] ? c.t - c.lines[0].end : -1;
  const glow = found > -0.3 ? 0.6 + 0.4 * Math.sin(c.f / 4) : 0;
  const pan = interpolate(c.lt, [0, 2.4], [-260, 0], { extrapolateRight: "clamp", easing: (x) => 1 - (1 - x) ** 2 });
  const grab = lineEnd > 0.2; // picks up the bag and looks at it
  const toCart = interpolate(lineEnd, [1.1, 1.45], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const lift = pop(c, lineEnd - 0.2, 12);
  return (
    <AbsoluteFill style={{ background: "#F3F5F7" }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: 120, background: GREEN, color: "#fff", fontSize: 50, display: "flex", alignItems: "center", justifyContent: "center" }}>চাল • ডাল • মশলা</div>
      <div style={{ position: "absolute", left: pan, top: 0, width: W + 300, height: 820 }}>
        <Shelf y={150} colors={["#E57373", "#FFB74D", "#4DB6AC", "#9575CD", "#F06292", "#64B5F6", "#AED581", "#FFD54F", "#4DB6AC"]} />
        <Shelf y={480} colors={["#FFD54F", "#A1887F"]}>
          {[0, 1, 2, 3].map((i) => ((grab && i === 1) ? null : <Bag key={i} c={c} x={420 + i * 160} y={140} w={150} glow={glow} />))}
        </Shelf>
      </div>
      <Floor color="#DCDFE3" y={800} />
      <Character id="jashim" frame={c.f} size={300} x={130} y={860} mouth={0} look={1} />
      <Character id="rina" frame={c.f} size={600} x={560} y={790} mouth={mouthOf(c, "rina")} look={found > -0.3 && !grab ? -0.6 : 0.3}
        hand={grab && toCart < 1 ? { x: 330, y: 300, side: "right" } : undefined}>
        {grab && toCart < 1 && (
          <Bag c={c} x={interpolate(toCart, [0, 1], [500, 640])} y={interpolate(toCart, [0, 1], [interpolate(lift, [0, 1], [-260, 330]), 640])} w={200} rot={8} />
        )}
      </Character>
      <Cart x={680} y={1170}>
        {toCart >= 1 && <Bag c={c} x={210} y={120} w={170} rot={-6} />}
      </Cart>
    </AbsoluteFill>
  );
};

const ScenePayHome: React.FC<{ c: Ctx }> = ({ c }) => {
  const atCounter = c.lt < 2.3;
  if (atCounter) {
    const paid = c.lt > 1.1;
    const pay = c.lt > 0.5 && c.lt < 1.4;
    return (
      <AbsoluteFill style={{ background: "linear-gradient(#EAF6E6, #D6EBD0)" }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: W, height: 120, background: GREEN, color: "#fff", fontSize: 50, display: "flex", alignItems: "center", justifyContent: "center" }}>ক্যাশ কাউন্টার</div>
        <Character id="karim" frame={c.f} size={500} x={290} y={330} mouth={0} look={1} />
        <Character id="rina" frame={c.f} size={540} x={800} y={420} mouth={0} look={-1} hand={pay ? { x: 70, y: 380, side: "left" } : undefined}>
          {pay && (
            <div style={{ position: "absolute", left: -40, top: 470, width: 150, height: 80, background: "#7DBE6A", border: "5px solid #4E8C3E", borderRadius: 8, color: "#fff", fontSize: 44, textAlign: "center", transform: `rotate(-10deg) scale(${pop(c, c.lt - 0.5, 8)})` }}>$</div>
          )}
        </Character>
        <div style={{ position: "absolute", left: 0, top: 1000, width: W, height: 100, background: "#5B6470" }} />
        <div style={{ position: "absolute", left: 0, top: 1100, width: W, height: 820, background: "#7A8592" }} />
        <div style={{ position: "absolute", left: 60, top: 820, width: 300, height: 190, background: "#2E3440", borderRadius: 16 }}>
          <div style={{ margin: 24, height: 80, background: paid ? "#34D058" : "#88C0D0", borderRadius: 8, color: "#111", fontSize: 44, textAlign: "center", lineHeight: "80px" }}>{paid ? "PAID ✓" : "$ 0.00"}</div>
        </div>
        {paid && <div style={{ position: "absolute", left: 180, top: 700, fontSize: 70, color: "#F2C21B", transform: `scale(${pop(c, c.lt - 1.1, 8)})` }}>✦ ✦</div>}
        <Bag c={c} x={680} y={900} w={200} rot={-4} />
      </AbsoluteFill>
    );
  }
  const wl = c.lt - 2.3;
  const bob = Math.abs(Math.sin((wl * Math.PI) / 0.46)) * 14;
  return (
    <Street lt={wl} dir={-1}>
      <Character id="rina" frame={c.f} size={600} x={600} y={560 - bob} mouth={0} look={-1} flip />
      <Bag c={c} x={860} y={1060 - bob} w={240} rot={-6} />
    </Street>
  );
};

const Kitchen: React.FC<{ children?: React.ReactNode }> = ({ children }) => (
  <AbsoluteFill style={{ background: "repeating-linear-gradient(0deg,#FFF6E9 0 118px,#EADBC6 118px 122px), #FFF6E9" }}>
    <div style={{ position: "absolute", left: 60, top: 180, width: 420, height: 260, background: "#C8814A", borderRadius: 12, boxShadow: "inset 0 0 0 12px #A8683A" }} />
    <div style={{ position: "absolute", left: 600, top: 180, width: 420, height: 260, background: "#C8814A", borderRadius: 12, boxShadow: "inset 0 0 0 12px #A8683A" }} />
    {children}
  </AbsoluteFill>
);

const Stove: React.FC<{ f: number }> = ({ f }) => (
  <>
    <div style={{ position: "absolute", left: 0, top: 1250, width: W, height: 670, background: "#8C6A4F" }} />
    <div style={{ position: "absolute", left: 0, top: 1230, width: W, height: 40, background: "#D9D4CC" }} />
    <div style={{ position: "absolute", left: 280, top: 1200, width: 520, height: 50, background: "#333", borderRadius: 10 }} />
    {Array.from({ length: 7 }).map((_, i) => (
      <div key={i} style={{ position: "absolute", left: 330 + i * 60, top: 1172 - Math.abs(Math.sin(f / 3 + i)) * 14, width: 26, height: 40 + Math.abs(Math.sin(f / 3 + i)) * 14, borderRadius: "50% 50% 40% 40%", background: "linear-gradient(#FFD34D,#FF6A1A)" }} />
    ))}
  </>
);

/** A big open palm with long basmati grains on it. */
const RicePalm: React.FC<{ x: number; y: number; w: number; skin: string; grains: number }> = ({ x, y, w, skin, grains }) => (
  <svg viewBox="0 0 400 300" width={w} height={w * 0.75} style={{ position: "absolute", left: x - w / 2, top: y, overflow: "visible" }}>
    <path d="M40 300 Q30 200 90 150 L330 140 Q390 150 380 200 Q370 260 300 300Z" fill={skin} />
    <ellipse cx="210" cy="170" rx="170" ry="70" fill={skin} />
    <ellipse cx="210" cy="178" rx="130" ry="44" fill="rgba(0,0,0,.08)" />
    {[0, 1, 2, 3].map((i) => <rect key={i} x={60 + i * 75} y={70 - (i === 1 || i === 2 ? 20 : 0)} width="56" height="110" rx="28" fill={skin} />)}
    <rect x="330" y="140" width="50" height="100" rx="25" fill={skin} transform="rotate(-40 355 190)" />
    {Array.from({ length: grains }).map((_, i) => (
      <rect key={i} x={110 + ((i * 47) % 200)} y={150 + ((i * 23) % 50)} width="62" height="10" rx="5" fill="#FFFDF5" stroke="#E8E0C8" strokeWidth="1.5"
        transform={`rotate(${((i * 29) % 50) - 25} ${140 + ((i * 47) % 200)} ${155 + ((i * 23) % 50)})`} />
    ))}
  </svg>
);

const PrepPanel: React.FC<{ c: Ctx; i: number; at: number; title: string; fade?: number; children: React.ReactNode }> = ({ c, i, at, title, fade = 0, children }) => {
  const k = pop(c, at, 12) * (1 - fade);
  return (
    <div style={{ position: "absolute", left: 40 + (i % 2) * 520, top: 180 + Math.floor(i / 2) * 520, width: 480, height: 480, borderRadius: 40, background: "#fff", boxShadow: "0 14px 40px rgba(0,0,0,.18)", overflow: "hidden", transform: `scale(${k})`, opacity: k }}>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 20, textAlign: "center", fontSize: 40, color: "#5A3A1A" }}>{title}</div>
      {children}
    </div>
  );
};

const ScenePrep: React.FC<{ c: Ctx }> = ({ c }) => {
  const vo = since(c, 1); // narrator: cooking starts
  if (vo < -0.2) {
    const grains = Math.round(interpolate(c.lt, [0.3, 1.3], [0, 14], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
    return (
      <Kitchen>
        <Character id="rina" frame={c.f} size={620} x={540} y={300} mouth={mouthOf(c, "rina")} look={0} />
        <div style={{ position: "absolute", left: 0, top: 1100, width: W, height: 820, background: "#8C6A4F" }} />
        <div style={{ position: "absolute", left: 0, top: 1080, width: W, height: 40, background: "#D9D4CC" }} />
        <Bag c={c} x={880} y={960} w={230} rot={-10} />
        <div style={{ position: "absolute", left: 790, top: 740, width: 170, height: 40, background: "#FFF6DF", borderRadius: 20, transform: "rotate(-10deg)", opacity: 0.9 }} />
        <RicePalm x={500} y={830} w={560} skin={CAST.rina.skin} grains={grains} />
      </Kitchen>
    );
  }
  const knife = Math.abs(Math.sin(((vo - 1.2) * Math.PI) / 0.38)) * 40;
  const potIn = pop(c, vo - 3.0, 14);
  return (
    <Kitchen>
      <PrepPanel c={c} i={0} at={vo} title="চাল ধোয়া" fade={potIn}>
        <div style={{ position: "absolute", left: 60, top: 120, width: 360, height: 200, borderRadius: "0 0 180px 180px", background: "#7EC8E3", overflow: "hidden" }}>
          {Array.from({ length: 16 }).map((_, i) => (
            <div key={i} style={{ position: "absolute", left: 30 + ((i * 41) % 290), top: 30 + ((i * 19) % 90) + Math.sin(c.f / 5 + i) * 6, width: 50, height: 9, borderRadius: 5, background: "#fff", transform: `rotate(${(i * 23) % 50 - 25}deg)` }} />
          ))}
        </div>
      </PrepPanel>
      <PrepPanel c={c} i={1} at={vo - 1.0} title="পেঁয়াজ কাটা" fade={potIn}>
        <div style={{ position: "absolute", left: 50, top: 230, width: 380, height: 90, borderRadius: 20, background: "#C8935A" }} />
        <div style={{ position: "absolute", left: 90, top: 140, fontSize: 120 }}>🧅</div>
        <div style={{ position: "absolute", left: 250, top: 60 + knife, width: 160, height: 40, background: "#D7DCE0", borderRadius: "0 20px 20px 0", transform: "rotate(-8deg)", boxShadow: "-50px 0 0 #333" }} />
      </PrepPanel>
      <PrepPanel c={c} i={2} at={vo - 1.8} title="মসলা" fade={potIn}>
        {["#E0A030", "#C0392B", "#8E5A2B", "#F1C40F"].map((col, i) => (
          <div key={i} style={{ position: "absolute", left: 50 + (i % 2) * 200, top: 50 + Math.floor(i / 2) * 150, width: 160, height: 120, borderRadius: "50%", background: "#fff", boxShadow: "inset 0 0 0 10px #EEE" }}>
            <div style={{ margin: "26px 30px", height: 60, borderRadius: "50%", background: col }} />
          </div>
        ))}
      </PrepPanel>
      <PrepPanel c={c} i={3} at={vo - 2.4} title="মাংস" fade={potIn}>
        <div style={{ position: "absolute", left: 100, top: 90, fontSize: 200 }}>🍗</div>
      </PrepPanel>
      {potIn > 0.01 && (
        <div style={{ position: "absolute", inset: 0, transform: `translateY(${(1 - potIn) * 900}px)` }}>
          <Stove f={c.f} />
          <BiryaniPot x={540} y={900} w={560} f={c.f} lid={0} />
        </div>
      )}
    </Kitchen>
  );
};

const SceneAroma: React.FC<{ c: Ctx }> = ({ c }) => {
  const lid = interpolate(c.lt, [0.3, 1.0], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const burst = interpolate(c.lt, [0.4, 1.6], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const vo = since(c, 1);
  const inLove = c.lt > 1.2;
  return (
    <Kitchen>
      <Character id="rina" frame={c.f} size={760} x={540} y={250} mouth={mouthOf(c, "rina")} eyesClosed={lid > 0.6 && vo < 0} />
      <Stove f={c.f} />
      <BiryaniPot x={540} y={1000} w={560} f={c.f} lid={lid} steam={false} />
      {lid > 0.2 && (
        <Steam x={540} y={1060} f={c.f} n={6} scale={1.6 + burst * 0.6} color={`rgba(255,255,255,${0.55 + 0.3 * (1 - burst)})`} />
      )}
      {lid > 0.3 && (
        <svg style={{ position: "absolute", left: 0, top: 0, width: W, height: H }} viewBox={`0 0 ${W} ${H}`}>
          {[0, 1, 2].map((i) => {
            const ph = (c.f / 50 + i / 3) % 1;
            const y0 = 1050 - ph * 600;
            return (
              <path key={i} d={`M${420 + i * 120} ${y0} C ${360 + i * 120} ${y0 - 120}, ${500 + i * 120} ${y0 - 200}, ${430 + i * 120} ${y0 - 330}`}
                stroke="#F2C35C" strokeWidth={16} fill="none" strokeLinecap="round" opacity={Math.sin(ph * Math.PI) * 0.85} />
            );
          })}
        </svg>
      )}
      {inLove && Array.from({ length: 7 }).map((_, i) => {
        const ph = ((c.f + i * 13) / 60) % 1;
        return (
          <div key={i} style={{ position: "absolute", left: 120 + i * 130 + Math.sin(c.f / 10 + i) * 20, top: 1000 - ph * 800, fontSize: 70 + (i % 3) * 20, opacity: Math.sin(ph * Math.PI), color: PINK }}>❤</div>
        );
      })}
    </Kitchen>
  );
};

const SceneInvite: React.FC<{ c: Ctx }> = ({ c }) => {
  const caller = "arif";
  const reply = since(c, 1);
  return (
    <Kitchen>
      <Character id="rina" frame={c.f} size={640} x={500} y={500} mouth={mouthOf(c, "rina")} look={0.6} hand={{ x: 330, y: 220, side: "right" }}>
        <div style={{ position: "absolute", left: 0.84 * 640 * 0.98 - 20, top: 0.42 * 640, width: 70, height: 130, background: "#222", borderRadius: 14, border: "5px solid #555", transform: "rotate(15deg)" }} />
      </Character>
      <Stove f={c.f} />
      <BiryaniPot x={540} y={1000} w={480} f={c.f} />
      <div style={{ position: "absolute", left: 650, top: 120, width: 380, height: 380, borderRadius: "50%", overflow: "hidden", background: "#FFF4C8", border: "10px solid #fff", boxShadow: speaking(c, caller) ? "0 0 0 10px #34D058" : "0 10px 30px rgba(0,0,0,.2)", transform: `scale(${pop(c, c.lt - 0.2, 12)})` }}>
        <Character id={caller} frame={c.f} size={300} x={190} y={50} mouth={mouthOf(c, caller)} />
      </div>
      {reply > 0.4 && (
        <div style={{ position: "absolute", left: 640, top: 520, display: "flex", gap: 10, transform: `scale(${pop(c, reply - 0.4, 10)})` }}>
          {["mitu", "rafi", "sathi", "nadia", "lipi", "sumon"].map((w) => (
            <div key={w} style={{ width: 62, height: 62, borderRadius: "50%", background: CAST_COLORS[w], border: "4px solid #fff", color: "#fff", fontSize: 30, display: "flex", alignItems: "center", justifyContent: "center" }}>👍</div>
          ))}
        </div>
      )}
    </Kitchen>
  );
};

const DOOR_FRIENDS_BACK = ["sathi", "nadia", "lipi", "arif"];
const DOOR_FRIENDS_FRONT = ["mitu", "rafi", "sumon"];

const Door: React.FC<{ c: Ctx }> = ({ c }) => {
  const open = interpolate(c.lt, [1.3, 1.9], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ background: "#F7D9B5" }}>
      <div style={{ position: "absolute", left: 140, top: 160, width: 800, height: 1100, background: "#7FB6E8", border: "26px solid #8A5A35" }}>
        <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
          {DOOR_FRIENDS_BACK.map((w, i) => <Character key={w} id={w} frame={c.f} size={250} x={110 + i * 185} y={210} />)}
          {DOOR_FRIENDS_FRONT.map((w, i) => <Character key={w} id={w} frame={c.f} size={330} x={150 + i * 250} y={430} mouth={open > 0.5 ? 0.25 + 0.2 * Math.sin(c.f / 3 + i) : 0} />)}
        </div>
        <div style={{ position: "absolute", left: 0, top: 0, width: 748, height: 1048, background: "#B5773F", transformOrigin: "0 50%", transform: `perspective(1600px) rotateY(${-open * 80}deg)`, boxShadow: "inset 0 0 0 20px #9A6232" }}>
          <div style={{ position: "absolute", right: 50, top: 520, width: 40, height: 40, borderRadius: "50%", background: "#F2C21B" }} />
        </div>
      </div>
      <Floor color="#C99A6A" y={1260} />
      <Character id="rina" frame={c.f} size={520} x={900} y={1000} look={-1} />
    </AbsoluteFill>
  );
};

const BACK_ROW = ["lipi", "nadia", "rina", "sumon"];
const FRONT_ROW = ["sathi", "mitu", "rafi", "arif"];
const PLATES = [140, 400, 680, 940];

/** Everyone at the dining table. `laugh` makes everyone laugh; `serve` animates sharing. */
const Table: React.FC<{ c: Ctx; fill: number; laugh?: boolean; serve?: number }> = ({ c, fill, laugh, serve = 0 }) => {
  const m = (w: string, i: number) => (laugh ? 0.3 + 0.25 * Math.abs(Math.sin(c.f / 3.2 + i * 1.7)) : mouthOf(c, w));
  const spoonX = interpolate((serve * 0.7) % 3, [0, 1, 2, 3], [PLATES[0], PLATES[1], PLATES[2], PLATES[3]]);
  return (
    <AbsoluteFill style={{ background: "linear-gradient(#FBE3C5,#F3CFA3)" }}>
      <div style={{ position: "absolute", left: 440, top: 0, width: 200, height: 160, background: "#F2C21B", borderRadius: "0 0 100px 100px", boxShadow: "0 40px 120px rgba(255,210,90,.8)" }} />
      {BACK_ROW.map((w, i) => (
        <Character key={w} id={w} frame={c.f} size={250} x={160 + i * 253} y={330} mouth={m(w, i)} eyesClosed={laugh && i % 2 === 0}
          style={{ transform: `scale(${speaking(c, w) ? 1.08 : 1})` }} />
      ))}
      {FRONT_ROW.map((w, i) => (
        <Character key={w} id={w} frame={c.f} size={290} x={140 + i * 266} y={560} mouth={m(w, i + 4)} eyesClosed={laugh && i % 2 === 1}
          style={{ transform: `scale(${speaking(c, w) ? 1.08 : 1})` }} />
      ))}
      <div style={{ position: "absolute", left: -40, top: 900, width: W + 80, height: 1100, background: "#8A5A35", borderRadius: "40px 40px 0 0" }} />
      <div style={{ position: "absolute", left: 0, top: 930, width: W, height: 990, background: "#F8F1E4", borderRadius: "30px 30px 0 0" }} />
      {PLATES.map((x, i) => {
        const k = interpolate(fill, [i * 0.2, i * 0.2 + 0.2], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
        return (
          <div key={i} style={{ position: "absolute", left: x - 90, top: 1020 + (i % 2) * 40, width: 180, height: 110, borderRadius: "50%", background: "#fff", boxShadow: "0 6px 0 #DDD, inset 0 0 0 14px #F3E9D6" }}>
            <div style={{ position: "absolute", left: 30, top: 18 - k * 14, width: 120, height: 50 + k * 20, borderRadius: "50%", background: "radial-gradient(#FFF8E6 40%, #F4B24A)", transform: `scale(${k})` }} />
          </div>
        );
      })}
      <BiryaniPot x={540} y={1180} w={560} f={c.f} lid={1} />
      {serve > 0 && (
        <div style={{ position: "absolute", left: spoonX - 20, top: 960 - Math.abs(Math.sin(serve * 2.2)) * 60, width: 40, height: 170, borderRadius: 20, background: "linear-gradient(#C0C6CC,#8A9299)", transform: "rotate(25deg)" }} />
      )}
      <Bag c={c} x={900} y={1520} w={200} rot={6} />
    </AbsoluteFill>
  );
};

const SceneGather: React.FC<{ c: Ctx }> = ({ c }) => {
  if (c.lt < 3.0) return <Door c={c} />;
  const lastEnd = c.lines.length ? c.lines[c.lines.length - 1].end : 1e9;
  const after = c.t - lastEnd;
  const fill = interpolate(c.lt, [3.0, 4.6], [0, 1], { extrapolateRight: "clamp" });
  return <Table c={c} fill={fill} laugh={after > 0.2} serve={after > 0.2 ? after : c.lt < 4.8 ? c.lt - 3.0 : 0} />;
};

const SceneClosing: React.FC<{ c: Ctx }> = ({ c }) => {
  const l = c.lines[0];
  const mid = l ? (l.start + l.end) / 2 : c.scene.start + 3;
  if (c.t < mid) {
    const z = interpolate(c.t, [c.scene.start, mid], [1.15, 1.3]);
    return (
      <AbsoluteFill style={{ transform: `scale(${z})`, transformOrigin: "50% 30%" }}>
        <Table c={c} fill={1} laugh serve={c.lt} />
      </AbsoluteFill>
    );
  }
  const z = interpolate(c.t, [mid, c.scene.end], [1, 1.1]);
  return (
    <AbsoluteFill style={{ background: "radial-gradient(circle at 50% 55%, #FFE7B8, #E8A25A)", transform: `scale(${z})` }}>
      <div style={{ position: "absolute", left: 90, top: 1060, width: 900, height: 300, borderRadius: "50%", background: "#fff", boxShadow: "0 20px 0 #E6D6BC" }} />
      <BiryaniPot x={540} y={620} w={900} f={c.f} lid={1} />
    </AbsoluteFill>
  );
};

const SceneEnd: React.FC<{ c: Ctx; phone: string; website: string }> = ({ c, phone, website }) => {
  const inBag = pop(c, c.lt, 18);
  const t0 = pop(c, since(c, 0), 14);
  const t1 = pop(c, since(c, 1), 14);
  const t2 = pop(c, since(c, 2), 14);
  const shine = interpolate((c.lt * 0.6) % 1.6, [0, 1], [-400, 900], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 38%, #FFFFFF 0%, #EAF7D2 35%, ${LIME} 75%, ${GREEN} 100%)` }}>
      {Array.from({ length: 14 }).map((_, i) => (
        <div key={i} style={{ position: "absolute", left: 540, top: 640, width: 1400, height: 60, background: "rgba(255,255,255,.18)", transformOrigin: "0 50%", transform: `rotate(${i * (360 / 14) + c.lt * 8}deg)` }} />
      ))}
      <div style={{ position: "absolute", top: 70, width: W, textAlign: "center", fontSize: 56, color: "#14532D", transform: `scale(${t0})`, textShadow: "0 3px 0 #fff" }}>
        বিরিয়ানির সুবাসে, প্রিয়জনের ভালোবাসায়।
      </div>
      <BiryaniPot x={300} y={720} w={460} f={c.f} lid={1} />
      <div style={{ position: "absolute", left: 560, top: 190, width: 440, height: 440 * BAG_RATIO, transform: `scale(${inBag}) rotate(${(1 - inBag) * -12 + 4}deg)`, overflow: "hidden" }}>
        <Bag c={c} x={220} y={(440 * BAG_RATIO) / 2} w={440} />
        <div style={{ position: "absolute", left: shine, top: -200, width: 120, height: 1300, background: "linear-gradient(90deg,transparent,rgba(255,255,255,.55),transparent)", transform: "rotate(20deg)", mixBlendMode: "screen" }} />
      </div>
      <div style={{ position: "absolute", top: 1100, width: W, textAlign: "center", transform: `scale(${t1})` }}>
        <div style={{ fontFamily: LATIN, fontWeight: 900, fontSize: 96, color: "#C4161C", letterSpacing: 2, textShadow: "0 4px 0 #fff" }}>OWNER 1121</div>
        <div style={{ fontFamily: LATIN, fontWeight: 800, fontSize: 60, color: "#14532D" }}>EXTRA LONG BASMATI RICE</div>
      </div>
      <div style={{ position: "absolute", left: 60, top: 1360, width: W - 120, padding: "26px 20px", borderRadius: 30, background: PINK, color: "#fff", fontSize: 54, textAlign: "center", transform: `scale(${t2})`, boxShadow: "0 12px 30px rgba(0,0,0,.25)" }}>
        এখন পাওয়া যাচ্ছে আপনার নিকটস্থ সুপারমার্কেটে
      </div>
      <div style={{ position: "absolute", top: 1640, width: W, textAlign: "center", color: "#fff", fontFamily: LATIN, fontWeight: 700, fontSize: 34, opacity: t2, textShadow: "0 2px 6px rgba(0,0,0,.4)" }}>
        Imported & distributed by Super Fresh Distribution Inc.
        <div style={{ fontSize: 40, marginTop: 10 }}>{phone} • {website}</div>
      </div>
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ captions

const Captions: React.FC<{ c: Ctx }> = ({ c }) => {
  const line = c.tl.lines.find((l) => c.t >= l.start - 0.05 && c.t < l.end + 0.25);
  if (!line || line.scene === "endcard") return null;
  const k = pop(c, c.t - line.start + 0.05, 8);
  const color = line.who === "narrator" ? "#333" : CAST_COLORS[line.who] ?? PINK;
  return (
    <div style={{ position: "absolute", left: 40, right: 40, bottom: 110, display: "flex", flexDirection: "column", alignItems: "center", transform: `translateY(${(1 - k) * 30}px)`, opacity: k }}>
      {line.who !== "narrator" && <div style={{ alignSelf: "flex-start", marginLeft: 30, marginBottom: -12, zIndex: 2, padding: "6px 26px", borderRadius: 20, background: color, color: color === "#F2C21B" ? "#222" : "#fff", fontSize: 36, border: "4px solid #fff" }}>
        {line.name}
      </div>}
      <div style={{ width: "100%", padding: "34px 36px 28px", borderRadius: 34, background: line.who === "narrator" ? "rgba(30,30,30,.82)" : "rgba(255,255,255,.95)", color: line.who === "narrator" ? "#fff" : "#1F1F1F", fontSize: line.text.length > 70 ? 46 : 54, lineHeight: 1.35, textAlign: "center", boxShadow: "0 10px 30px rgba(0,0,0,.25)" }}>
        {line.text}
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ composition

const SCENES: Record<string, React.FC<{ c: Ctx; phone: string; website: string }>> = {
  craving: SceneCraving, call: SceneCall, walk: SceneWalk, shelf: SceneShelf, payhome: ScenePayHome,
  prep: ScenePrep, aroma: SceneAroma, invite: SceneInvite, gather: SceneGather, closing: SceneClosing, endcard: SceneEnd,
};

const SceneHost: React.FC<{ tl: Timeline; scene: TLScene; phone: string; website: string }> = ({ tl, scene, phone, website }) => {
  const local = useCurrentFrame();
  const { fps } = useVideoConfig();
  const f = local + Math.round(scene.start * fps);
  const t = f / fps;
  const c: Ctx = { tl, f, fps, scene, lines: tl.lines.filter((l) => l.scene === scene.id), t, lt: t - scene.start };
  const Comp = SCENES[scene.id];
  const durF = Math.round((scene.end - scene.start) * fps);
  const fadeIn = interpolate(local, [0, 8], [0, 1], { extrapolateRight: "clamp" });
  const zoom = interpolate(local, [0, durF], [1.0, 1.04]);
  return (
    <AbsoluteFill style={{ opacity: fadeIn, transform: `scale(${zoom})` }}>
      {Comp ? <Comp c={c} phone={phone} website={website} /> : null}
    </AbsoluteFill>
  );
};

const CaptionLayer: React.FC<{ tl: Timeline }> = ({ tl }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = f / fps;
  const scene = tl.scenes.find((s) => t >= s.start && t < s.end) ?? tl.scenes[tl.scenes.length - 1];
  return <Captions c={{ tl, f, fps, scene, lines: [], t, lt: t - scene.start }} />;
};

export const StoryAd: React.FC<StoryAdProps> = ({ timeline: tl, phone, website }) => {
  const { fps } = useVideoConfig();
  if (!tl) {
    return <AbsoluteFill style={{ background: "#222", color: "#fff", fontSize: 50, alignItems: "center", justifyContent: "center" }}>Run scripts/story_build.py first</AbsoluteFill>;
  }
  return (
    <AbsoluteFill style={{ fontFamily: FONT, fontWeight: 700, background: "#000" }}>
      <Audio src={staticFile(tl.audio)} />
      {tl.scenes.map((s) => (
        <Sequence key={s.id} from={Math.round(s.start * fps)} durationInFrames={Math.max(1, Math.round((s.end - s.start) * fps))} name={s.id}>
          <SceneHost tl={tl} scene={s} phone={phone} website={website} />
        </Sequence>
      ))}
      <CaptionLayer tl={tl} />
      {/* small brand bug, hidden on the end card */}
      <BrandBug tl={tl} />
    </AbsoluteFill>
  );
};

const BrandBug: React.FC<{ tl: Timeline }> = ({ tl }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const end = tl.scenes.find((s) => s.id === "endcard");
  if (end && f / fps >= end.start) return null;
  return (
      <div style={{ position: "absolute", right: 30, top: 30, padding: "8px 20px", borderRadius: 16, background: "rgba(255,255,255,.85)", color: "#C4161C", fontFamily: LATIN, fontWeight: 900, fontSize: 30 }}>OWNER 1121</div>
  );
};

export const storyAdDuration = (tl: Timeline | null, fps: number) => Math.max(1, Math.round((tl?.duration ?? 5) * fps));
export { W as STORY_W, H as STORY_H, CAST };
