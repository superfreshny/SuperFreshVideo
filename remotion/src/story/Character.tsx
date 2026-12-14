// Flat illustrated characters for story ads. Each character is drawn from one fixed
// spec, so the same person looks exactly the same in every scene. Mouths open with
// the loudness of the character's own voice; eyes blink on a per-character rhythm.

import React from "react";

type HairStyle = "braid" | "bob" | "pony" | "bun" | "hijab" | "short" | "spiky" | "cap" | "bald";
type Outfit = "kameez" | "saree" | "shirt" | "tshirt" | "punjabi" | "apron" | "vest";

export type CharacterSpec = {
  skin: string;
  hair: string;
  style: HairStyle;
  outfit: Outfit;
  top: string;
  accent: string;
  female: boolean;
  beard?: "stubble" | "full" | "mustache";
  glasses?: boolean;
  grey?: boolean;
  blinkOffset: number;
};

export const CAST: Record<string, CharacterSpec> = {
  rina:   { skin: "#C98B62", hair: "#1B1210", style: "braid", outfit: "kameez", top: "#E1306C", accent: "#FFC83D", female: true, blinkOffset: 0 },
  mitu:   { skin: "#E2AE86", hair: "#2A1A14", style: "bob",   outfit: "kameez", top: "#1FA39A", accent: "#F5E6C8", female: true, blinkOffset: 37 },
  sathi:  { skin: "#D9A07A", hair: "#3A2318", style: "pony",  outfit: "tshirt", top: "#FF8A2A", accent: "#FFFFFF", female: true, blinkOffset: 71 },
  nadia:  { skin: "#C99470", hair: "#000000", style: "hijab", outfit: "kameez", top: "#7E5BD6", accent: "#C9B6F2", female: true, glasses: true, blinkOffset: 19 },
  lipi:   { skin: "#B8805A", hair: "#22201E", style: "bun",   outfit: "saree",  top: "#2E8B3E", accent: "#D62F2F", female: true, grey: true, blinkOffset: 53 },
  rafi:   { skin: "#B97E58", hair: "#151010", style: "short", outfit: "shirt",  top: "#2F6FD6", accent: "#FFFFFF", female: false, beard: "stubble", blinkOffset: 11 },
  sumon:  { skin: "#A8704C", hair: "#141010", style: "short", outfit: "punjabi", top: "#F4F1E8", accent: "#C9A24A", female: false, beard: "mustache", blinkOffset: 64 },
  arif:   { skin: "#D49A72", hair: "#1E1410", style: "spiky", outfit: "tshirt", top: "#F2C21B", accent: "#1F1F1F", female: false, blinkOffset: 29 },
  jashim: { skin: "#B07650", hair: "#141010", style: "cap",   outfit: "apron",  top: "#3C8D2F", accent: "#FFFFFF", female: false, blinkOffset: 45 },
  karim:  { skin: "#9E6844", hair: "#5A5550", style: "bald",  outfit: "vest",   top: "#8A1F3A", accent: "#F4F1E8", female: false, beard: "full", glasses: true, grey: true, blinkOffset: 7 },
};

export const CAST_COLORS: Record<string, string> = Object.fromEntries(
  Object.entries(CAST).map(([k, v]) => [k, v.top === "#F4F1E8" ? "#C9A24A" : v.top]),
);

const shade = (hex: string, amt: number) => {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v + amt * 255)));
  return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`;
};

export type CharacterProps = {
  id: string;
  /** 0..1, how far the mouth is open. */
  mouth?: number;
  frame: number;
  /** Width in px; height is 1.3x. */
  size: number;
  x: number;
  y: number;
  /** Force eyes shut (blissful smile). */
  eyesClosed?: boolean;
  smile?: boolean;
  /** Pupils look left (-1) .. right (1). */
  look?: number;
  flip?: boolean;
  /** Optional hand position in the 400x520 drawing space, with an item drawn in it. */
  hand?: { x: number; y: number; side?: "left" | "right" };
  children?: React.ReactNode;
  style?: React.CSSProperties;
};

export const Character: React.FC<CharacterProps> = ({
  id, mouth = 0, frame, size, x, y, eyesClosed, smile = true, look = 0, flip, hand, children, style,
}) => {
  const s = CAST[id];
  const cyc = (frame + s.blinkOffset) % 110;
  const blink = eyesClosed || cyc < 4;
  const hairC = s.grey ? shade(s.hair, 0.25) : s.hair;
  const skinD = shade(s.skin, -0.12);
  const m = Math.max(0, Math.min(1, mouth));
  const breathe = Math.sin(frame / 22 + s.blinkOffset) * 2;
  const px = look * 4;

  return (
    <div style={{ position: "absolute", left: x - size / 2, top: y, width: size, height: size * 1.3, ...style }}>
      <svg viewBox="0 0 400 520" width={size} height={size * 1.3} style={{ overflow: "visible", transform: flip ? "scaleX(-1)" : undefined }}>
        {/* hair behind the head */}
        {s.style === "braid" && <path d="M120 170 Q110 330 150 430 L185 425 Q150 320 160 200 Z" fill={hairC} />}
        {s.style === "pony" && <path d="M270 120 Q340 170 320 300 Q300 250 280 200 Z" fill={hairC} />}
        {s.style === "bob" && <path d="M98 190 Q95 300 140 310 L260 310 Q305 300 302 190 Q300 80 200 75 Q100 80 98 190Z" fill={hairC} />}
        {s.style === "hijab" && <path d="M85 200 Q80 60 200 55 Q320 60 315 200 L330 380 Q200 420 70 380 Z" fill={s.accent} />}

        {/* body */}
        <g transform={`translate(0 ${breathe})`}>
          <path d="M40 520 Q45 380 130 350 L270 350 Q355 380 360 520 Z" fill={s.top} />
          {s.outfit === "kameez" && (
            <>
              <path d="M40 520 Q60 400 140 352 L170 360 Q90 420 85 520Z" fill={s.accent} opacity={0.95} />
              <path d="M360 470 Q300 380 250 352 L235 365 Q300 420 320 520 L360 520Z" fill={s.accent} opacity={0.95} />
            </>
          )}
          {s.outfit === "saree" && <path d="M130 352 L195 352 Q120 440 150 520 L85 520 Q80 420 130 352Z" fill={s.accent} />}
          {s.outfit === "shirt" && (
            <>
              <path d="M170 350 L200 400 L230 350 L215 345 L200 375 L185 345Z" fill={s.accent} />
              <line x1="200" y1="400" x2="200" y2="520" stroke={shade(s.top, -0.15)} strokeWidth="4" />
            </>
          )}
          {s.outfit === "punjabi" && (
            <>
              <rect x="190" y="352" width="20" height="120" rx="6" fill={s.accent} />
              <circle cx="200" cy="385" r="5" fill={shade(s.accent, -0.25)} />
              <circle cx="200" cy="415" r="5" fill={shade(s.accent, -0.25)} />
            </>
          )}
          {s.outfit === "tshirt" && <path d="M165 350 Q200 380 235 350" stroke={shade(s.top, -0.2)} strokeWidth="8" fill="none" />}
          {s.outfit === "apron" && (
            <>
              <path d="M140 352 L150 520 L250 520 L260 352 L230 352 L230 400 L170 400 L170 352Z" fill={s.accent} />
              <rect x="170" y="400" width="60" height="120" fill={s.top} />
              <text x="200" y="455" textAnchor="middle" fontSize="20" fill="#fff" fontWeight={700}>SHOP</text>
            </>
          )}
          {s.outfit === "vest" && (
            <>
              <path d="M150 350 L200 430 L250 350Z" fill={s.accent} />
              <path d="M200 430 L200 520" stroke={shade(s.top, -0.2)} strokeWidth="5" />
              <rect x="235" y="420" width="70" height="26" rx="5" fill="#fff" />
              <text x="270" y="439" textAnchor="middle" fontSize="16" fill={s.top} fontWeight={700}>CASH</text>
            </>
          )}
          {/* neck */}
          <path d="M170 300 L170 355 Q200 372 230 355 L230 300 Z" fill={skinD} />
        </g>

        {/* head */}
        <ellipse cx="108" cy="200" rx="16" ry="24" fill={skinD} />
        <ellipse cx="292" cy="200" rx="16" ry="24" fill={skinD} />
        <ellipse cx="200" cy="190" rx="95" ry="112" fill={s.skin} />
        {s.female && s.style !== "hijab" && (
          <>
            <circle cx="104" cy="222" r="6" fill="#F2C94C" />
            <circle cx="296" cy="222" r="6" fill="#F2C94C" />
          </>
        )}

        {/* beard */}
        {s.beard === "full" && <path d="M110 210 Q115 320 200 330 Q285 320 290 210 Q270 270 200 272 Q130 270 110 210Z" fill={shade(hairC, 0.15)} />}
        {s.beard === "stubble" && <path d="M115 215 Q120 310 200 318 Q280 310 285 215 Q265 265 200 268 Q135 265 115 215Z" fill={hairC} opacity={0.28} />}

        {/* eyes */}
        {blink ? (
          <>
            <path d={`M148 190 Q165 ${eyesClosed ? 202 : 196} 182 190`} stroke="#1a1a1a" strokeWidth="5" fill="none" strokeLinecap="round" />
            <path d={`M218 190 Q235 ${eyesClosed ? 202 : 196} 252 190`} stroke="#1a1a1a" strokeWidth="5" fill="none" strokeLinecap="round" />
          </>
        ) : (
          <>
            <ellipse cx="165" cy="190" rx="17" ry="15" fill="#fff" />
            <ellipse cx="235" cy="190" rx="17" ry="15" fill="#fff" />
            <circle cx={165 + px} cy="191" r="9" fill="#2B1A10" />
            <circle cx={235 + px} cy="191" r="9" fill="#2B1A10" />
            <circle cx={168 + px} cy="187" r="3" fill="#fff" />
            <circle cx={238 + px} cy="187" r="3" fill="#fff" />
            {s.female && (
              <>
                <path d="M146 182 L141 176" stroke="#1a1a1a" strokeWidth="3" strokeLinecap="round" />
                <path d="M254 182 L259 176" stroke="#1a1a1a" strokeWidth="3" strokeLinecap="round" />
              </>
            )}
          </>
        )}
        {/* brows */}
        <path d="M145 160 Q165 148 185 157" stroke={hairC} strokeWidth={s.female ? 5 : 8} fill="none" strokeLinecap="round" />
        <path d="M215 157 Q235 148 255 160" stroke={hairC} strokeWidth={s.female ? 5 : 8} fill="none" strokeLinecap="round" />
        {s.glasses && (
          <g stroke="#222" strokeWidth="4" fill="none">
            <rect x="140" y="170" width="50" height="40" rx="12" />
            <rect x="210" y="170" width="50" height="40" rx="12" />
            <path d="M190 188 L210 188" />
          </g>
        )}
        {/* nose, cheeks */}
        <path d="M200 205 Q192 232 200 236 Q206 237 210 233" stroke={skinD} strokeWidth="4" fill="none" strokeLinecap="round" />
        <circle cx="140" cy="236" r="14" fill="#F07A7A" opacity={0.25} />
        <circle cx="260" cy="236" r="14" fill="#F07A7A" opacity={0.25} />
        {s.beard === "mustache" && <path d="M168 252 Q185 240 200 250 Q215 240 232 252 Q215 262 200 256 Q185 262 168 252Z" fill={hairC} />}
        {/* mouth */}
        {m > 0.05 ? (
          <g>
            <ellipse cx="200" cy={262 + m * 6} rx={20 + m * 6} ry={4 + m * 16} fill="#6B1D22" />
            <ellipse cx="200" cy={268 + m * 12} rx={11 + m * 3} ry={2 + m * 5} fill="#E0646A" />
            <rect x={186 - m * 3} y={258 + m * 0} width={28 + m * 6} height={4} rx="2" fill="#fff" opacity={m > 0.3 ? 1 : 0} />
          </g>
        ) : smile ? (
          <path d="M175 258 Q200 280 225 258" stroke="#7A2A2A" strokeWidth="6" fill="none" strokeLinecap="round" />
        ) : (
          <path d="M180 264 L220 264" stroke="#7A2A2A" strokeWidth="6" strokeLinecap="round" />
        )}

        {/* hair in front */}
        {(s.style === "braid" || s.style === "pony" || s.style === "bun") && (
          <path d="M103 190 Q95 70 200 68 Q305 70 297 190 Q285 120 230 110 Q200 140 150 118 Q112 135 103 190Z" fill={hairC} />
        )}
        {s.style === "bun" && <circle cx="200" cy="70" r="40" fill={hairC} />}
        {s.style === "bun" && s.grey && <path d="M150 90 Q190 75 215 95" stroke="#C9C4BD" strokeWidth="8" fill="none" strokeLinecap="round" />}
        {s.style === "bob" && <path d="M103 200 Q95 75 200 72 Q305 75 297 200 Q290 140 260 120 Q200 150 120 125 Q105 150 103 200Z" fill={hairC} />}
        {s.style === "hijab" && <path d="M95 200 Q90 70 200 66 Q310 70 305 200 Q300 110 200 105 Q100 110 95 200Z" fill={s.accent} />}
        {s.style === "short" && <path d="M105 175 Q100 75 200 72 Q300 75 295 175 Q285 115 200 112 Q120 112 105 175Z" fill={hairC} />}
        {s.style === "spiky" && (
          <path d="M105 175 L100 100 L130 115 L140 60 L170 95 L195 45 L215 92 L250 55 L258 105 L300 90 L295 175 Q285 118 200 115 Q118 118 105 175Z" fill={hairC} />
        )}
        {s.style === "cap" && (
          <>
            <path d="M102 150 Q105 70 200 66 Q295 70 298 150Z" fill={s.top} />
            <path d="M200 140 L330 150 Q320 165 200 160Z" fill={shade(s.top, -0.15)} />
            <circle cx="200" cy="72" r="8" fill={shade(s.top, -0.2)} />
          </>
        )}
        {s.style === "bald" && (
          <>
            <path d="M104 200 Q100 140 120 120 Q118 170 122 205Z" fill={hairC} />
            <path d="M296 200 Q300 140 280 120 Q282 170 278 205Z" fill={hairC} />
          </>
        )}

        {/* hand holding something */}
        {hand && (
          <g>
            <path
              d={`M${hand.side === "left" ? 120 : 280} 380 Q${hand.side === "left" ? 80 : 320} ${(380 + hand.y) / 2 + 30} ${hand.x} ${hand.y + 20}`}
              stroke={s.top} strokeWidth="46" fill="none" strokeLinecap="round"
            />
            <circle cx={hand.x} cy={hand.y + 12} r="26" fill={s.skin} />
          </g>
        )}
      </svg>
      {children}
    </div>
  );
};
