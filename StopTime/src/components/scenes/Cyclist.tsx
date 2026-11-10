import React from "react";
import { depthScale, laneHalfWidth, laneRightX } from "./roadGeometry";

/**
 * A cyclist riding along the right-hand shoulder ahead of us, seen from
 * behind: the rear wheel edge-on, a red reflector under the saddle, and the
 * rider's back, helmet and arms out to the handlebar.
 *
 *   riding — on the shoulder, same direction as us → SLOW DOWN
 *
 * The rider pedals in place, legs pushing down in turn either side of the
 * wheel (see .st-cyc-* in StopTime.css).
 */
export type CyclistState = "riding";

const COLORS = {
  tyre: "#1B1C1F",
  frame: "#2E7D32",
  metal: "#9AA0A8",
  reflector: "#E02424",
  reflectorHi: "#FF6B6B",
  jersey: "#F2C21B",
  jerseyDark: "#C99A06",
  shorts: "#23262B",
  skin: "#E0A87E",
  shoe: "#3A3D44",
  helmet: "#E63946",
  helmetDark: "#A8202B",
  vent: "#1B1C1F",
};

/** Where the bike rides: a little way ahead, in the middle of the shoulder. */
const BIKE_Y = 302;
const BIKE_X = laneRightX(BIKE_Y) + laneHalfWidth(BIKE_Y) * 0.42;
const BIKE_SCALE = 1.25 * depthScale(BIKE_Y);

interface Props {
  state: CyclistState;
  /** True while the scene is still "in the distance", before the cue is shown. */
  approaching?: boolean;
}

/** One leg from the saddle down to its pedal, on one side of the wheel. */
const Leg: React.FC<{ side: -1 | 1; phase: "a" | "b" }> = ({ side, phase }) => {
  const x = side < 0 ? -20 : 8;
  return (
    <g className={`st-cyc-leg st-cyc-${phase}`}>
      <rect x={x} y="-92" width="12" height="30" rx="5" fill={COLORS.shorts} />
      <rect x={x + 1} y="-66" width="10" height="40" rx="4" fill={COLORS.skin} />
      <rect x={x - 1} y="-30" width="14" height="8" rx="3" fill={COLORS.shoe} />
    </g>
  );
};

export const Cyclist: React.FC<Props> = ({ approaching }) => (
  <g className={approaching ? "st-subject st-subject-far" : "st-subject"}>
    <g transform={`translate(${BIKE_X} ${BIKE_Y}) scale(${BIKE_SCALE})`}>
      <ellipse cx="0" cy="0" rx="22" ry="4" fill="#000" opacity="0.22" />

      {/* handlebar and the hands on it, beyond the rider */}
      <rect x="-28" y="-104" width="56" height="5" rx="2.5" fill={COLORS.metal} />
      <circle cx="-26" cy="-101" r="4.5" fill={COLORS.skin} />
      <circle cx="26" cy="-101" r="4.5" fill={COLORS.skin} />

      {/* rear wheel edge-on, with the crank axle across it */}
      <rect x="-4" y="-68" width="8" height="68" rx="4" fill={COLORS.tyre} />
      <rect x="-16" y="-36" width="32" height="4" rx="2" fill={COLORS.metal} />
      {/* rear stays, mudguard and seat post */}
      <path d="M-7 -36 L-3 -74 M7 -36 L3 -74" stroke={COLORS.frame} strokeWidth="4" />
      <rect x="-6" y="-76" width="12" height="6" rx="2" fill={COLORS.vent} />
      <rect x="-2" y="-92" width="4" height="18" fill={COLORS.metal} />
      <rect x="-6" y="-84" width="12" height="7" rx="2" fill={COLORS.reflector} />
      <rect x="-5" y="-83" width="10" height="2" rx="1" fill={COLORS.reflectorHi} opacity="0.8" />

      <Leg side={-1} phase="a" />
      <Leg side={1} phase="b" />

      {/* saddle, then the rider's back over it */}
      <rect x="-12" y="-96" width="24" height="7" rx="3" fill={COLORS.vent} />
      {/* arms reaching forward and out to the bar */}
      <polygon points="-16,-136 -9,-134 -22,-103 -30,-105" fill={COLORS.skin} />
      <polygon points="16,-136 9,-134 22,-103 30,-105" fill={COLORS.skin} />
      <path d="M-18 -138 Q0 -146 18 -138 L16 -98 Q0 -92 -16 -98 Z" fill={COLORS.jersey} />
      <path d="M-18 -138 Q-12 -141 -8 -142 L-7 -96 Q-12 -96 -16 -98 Z" fill={COLORS.jerseyDark} opacity="0.6" />
      {/* jersey back pockets */}
      <rect x="-14" y="-110" width="28" height="9" rx="2" fill={COLORS.jerseyDark} />

      {/* helmet, low over the shoulders as the rider leans forward */}
      <path d="M-14 -142 Q-15 -162 0 -163 Q15 -162 14 -142 Z" fill={COLORS.helmet} />
      <path d="M-14 -142 Q-15 -162 0 -163 L0 -142 Z" fill={COLORS.helmetDark} opacity="0.5" />
      <rect x="-8" y="-158" width="3" height="10" rx="1.5" fill={COLORS.vent} />
      <rect x="-1.5" y="-160" width="3" height="12" rx="1.5" fill={COLORS.vent} />
      <rect x="5" y="-158" width="3" height="10" rx="1.5" fill={COLORS.vent} />
      <rect x="-6" y="-145" width="12" height="3" rx="1.5" fill={COLORS.reflector} />
    </g>
  </g>
);
