import React from "react";

/**
 * Rear view of an American box ambulance (Type III: a van cab with a square
 * patient module behind it), in a generic white-and-red scheme with
 * AMBULANCE across the top. No Star of Life or cross emblem.
 *
 *   driving     — in the lane ahead, warning lamps dark           → CONTINUE
 *   lights      — in the lane ahead, red/white lamps flashing     → STOP
 *   pulled-over — stopped on the shoulder, lamps flashing         → SLOW DOWN (move over)
 *
 * Laid out like PoliceCar: drawn in a 400 × 340 box and placed by a transform
 * that glides when it pulls over. Red lamps use the police double-burst
 * (.st-pc-red); the white lamps answer them out of phase (.st-amb-white).
 */
export type AmbulanceState = "driving" | "lights" | "pulled-over";

const FONT = "Arial, Helvetica, sans-serif";

const COLORS = {
  white: "#F4F5F7",
  whiteShade: "#D3D8DE",
  red: "#C8202C",
  redDark: "#8E1620",
  trim: "#15171B",
  glass: "#1E2633",
  tyre: "#0B0C0F",
  tailLight: "#C8202C",
  chrome: "#9AA1AA",
  amber: "#E39A1E",
};

// Same placement as the police car, so the two read at the same distance.
const IN_LANE = "translate(100px, 99px) scale(0.75)";
const ON_SHOULDER = "translate(313px, 161px) scale(0.36)";

interface Props {
  state: AmbulanceState;
  /** True while the scene is still "in the distance", before the cue is shown. */
  approaching?: boolean;
}

/** A warning lamp: a dim lens always, with the lit lens flashing over it when on. */
const Lamp: React.FC<{
  x: number;
  y: number;
  w: number;
  h: number;
  color: "red" | "white";
  on: boolean;
  alt?: boolean;
}> = ({ x, y, w, h, color, on, alt }) => (
  <>
    <rect x={x} y={y} width={w} height={h} rx="3" fill={color === "red" ? "#5a1820" : "#6d7178"} />
    {on && (
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx="3"
        className={`${color === "red" ? "st-pc-red" : "st-amb-white"}${alt ? " st-pc-alt" : ""}`}
      />
    )}
  </>
);

export const Ambulance: React.FC<Props> = ({ state, approaching }) => {
  const on = state !== "driving";

  return (
    <g className={approaching ? "st-subject st-subject-far" : "st-subject"}>
      <defs>
        <linearGradient id="st-amb-body" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={COLORS.whiteShade} />
          <stop offset="0.2" stopColor={COLORS.white} />
          <stop offset="0.8" stopColor={COLORS.white} />
          <stop offset="1" stopColor={COLORS.whiteShade} />
        </linearGradient>
      </defs>

      <g
        style={{
          transformBox: "view-box",
          transformOrigin: "0px 0px",
          transform: state === "pulled-over" ? ON_SHOULDER : IN_LANE,
          transition: "transform 1.4s cubic-bezier(0.45, 0, 0.3, 1)",
        }}
      >
        <ellipse cx="200" cy="318" rx="180" ry="13" fill="#000" opacity=".4" />

        {/* dual rear wheels */}
        <rect x="58" y="270" width="74" height="48" rx="8" fill={COLORS.tyre} />
        <rect x="268" y="270" width="74" height="48" rx="8" fill={COLORS.tyre} />

        {/* the patient module: a tall square box */}
        <rect x="56" y="14" width="288" height="262" rx="10" fill="url(#st-amb-body)" stroke={COLORS.whiteShade} strokeWidth="2" />

        {/* AMBULANCE across the top */}
        <text x="200" y="62" textAnchor="middle" fontFamily={FONT} fontWeight="900" fontSize="30" letterSpacing="2" fill={COLORS.red}>
          AMBULANCE
        </text>

        {/* rear doors, with windows */}
        <rect x="104" y="74" width="192" height="178" rx="4" fill="none" stroke={COLORS.whiteShade} strokeWidth="3" />
        <line x1="200" y1="74" x2="200" y2="252" stroke={COLORS.whiteShade} strokeWidth="3" />
        <rect x="116" y="86" width="74" height="54" rx="4" fill={COLORS.glass} />
        <rect x="210" y="86" width="74" height="54" rx="4" fill={COLORS.glass} />
        <rect x="178" y="160" width="14" height="5" rx="2" fill={COLORS.chrome} />
        <rect x="208" y="160" width="14" height="5" rx="2" fill={COLORS.chrome} />

        {/* red stripe right round the body */}
        <rect x="56" y="186" width="288" height="20" fill={COLORS.red} />
        <rect x="56" y="206" width="288" height="5" fill={COLORS.redDark} />

        {/* upper warning lamps: red at the corners, white in the middle */}
        <Lamp x={62} y={20} w={36} h={20} color="red" on={on} />
        <Lamp x={302} y={20} w={36} h={20} color="red" on={on} alt />
        <rect x="170" y="2" width="60" height="14" rx="4" fill={COLORS.trim} />
        <Lamp x={174} y={4} w={52} h={10} color="white" on={on} />

        {/* lower warning lamps beside the doors, and the tail lights below them */}
        <Lamp x={66} y={80} w={28} h={40} color="red" on={on} alt />
        <Lamp x={306} y={80} w={28} h={40} color="red" on={on} />
        <Lamp x={66} y={130} w={28} h={18} color="white" on={on} alt />
        <Lamp x={306} y={130} w={28} h={18} color="white" on={on} />
        <rect x="66" y="218" width="28" height="44" rx="3" fill={COLORS.tailLight} stroke={COLORS.trim} strokeWidth="1.5" />
        <rect x="306" y="218" width="28" height="44" rx="3" fill={COLORS.tailLight} stroke={COLORS.trim} strokeWidth="1.5" />
        <rect x="70" y="250" width="20" height="8" rx="2" fill={COLORS.amber} />
        <rect x="310" y="250" width="20" height="8" rx="2" fill={COLORS.amber} />

        {/* bumper with a diamond-plate step, and the plate */}
        <rect x="50" y="268" width="300" height="20" rx="4" fill={COLORS.trim} />
        <rect x="130" y="270" width="140" height="12" rx="3" fill={COLORS.chrome} opacity=".75" />
        <rect x="170" y="230" width="60" height="26" rx="3" fill="#F2F2EE" stroke="#9aa0a8" />
        <text x="200" y="248" textAnchor="middle" fontFamily={FONT} fontWeight="700" fontSize="11" fill="#14171c">
          EMS 31
        </text>
      </g>
    </g>
  );
};
