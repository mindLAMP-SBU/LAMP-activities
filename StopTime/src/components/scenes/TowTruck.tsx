import React from "react";

/**
 * Rear view of a wrecker-style tow truck: the cab behind, red tool bodies on
 * either side, the boom and wheel-lift in the middle, and an amber light bar
 * on the cab roof.
 *
 *   driving     — in the lane ahead, amber lights dark             → CONTINUE
 *   pulled-over — stopped on the shoulder, amber lights flashing   → SLOW DOWN (move over)
 *
 * Laid out like PoliceCar: drawn in a 400 × 340 box and placed by a transform
 * that glides when it pulls over. The amber lamps alternate on the same
 * 1 s beat as the school bus's (.st-flash-a / .st-flash-b).
 */
export type TowTruckState = "driving" | "pulled-over";

const FONT = "Arial, Helvetica, sans-serif";

const COLORS = {
  cab: "#E9EBEE",
  cabShade: "#C3C8CF",
  body: "#B71C1C",
  bodyDark: "#861414",
  boom: "#3A3D42",
  boomHi: "#5A5E66",
  hazardYellow: "#F2C21B",
  trim: "#15171B",
  glass: "#1E2633",
  tyre: "#0B0C0F",
  tailLight: "#C8202C",
  amberOff: "#6A4A12",
  amberOn: "#FFB020",
  chrome: "#9AA1AA",
};

const IN_LANE = "translate(100px, 99px) scale(0.75)";
const ON_SHOULDER = "translate(313px, 161px) scale(0.36)";

interface Props {
  state: TowTruckState;
  /** True while the scene is still "in the distance", before the cue is shown. */
  approaching?: boolean;
}

/** An amber lamp: dim lens always, the lit lens and its glow blinking over it. */
const Amber: React.FC<{ x: number; y: number; w: number; h: number; on: boolean; beat: "a" | "b" }> = ({
  x,
  y,
  w,
  h,
  on,
  beat,
}) => (
  <>
    <rect x={x} y={y} width={w} height={h} rx="3" fill={COLORS.amberOff} />
    {on && (
      <g className={beat === "a" ? "st-flash-a" : "st-flash-b"}>
        <ellipse cx={x + w / 2} cy={y + h / 2} rx={w * 1.2} ry={h * 1.8} fill={COLORS.amberOn} opacity="0.35" />
        <rect x={x} y={y} width={w} height={h} rx="3" fill={COLORS.amberOn} />
      </g>
    )}
  </>
);

export const TowTruck: React.FC<Props> = ({ state, approaching }) => {
  const on = state === "pulled-over";

  return (
    <g className={approaching ? "st-subject st-subject-far" : "st-subject"}>
      <g
        style={{
          transformBox: "view-box",
          transformOrigin: "0px 0px",
          transform: on ? ON_SHOULDER : IN_LANE,
          transition: "transform 1.4s cubic-bezier(0.45, 0, 0.3, 1)",
        }}
      >
        <ellipse cx="200" cy="318" rx="184" ry="13" fill="#000" opacity=".4" />

        {/* dual rear wheels */}
        <rect x="52" y="266" width="76" height="52" rx="8" fill={COLORS.tyre} />
        <rect x="272" y="266" width="76" height="52" rx="8" fill={COLORS.tyre} />

        {/* the cab, seen over the bed, with its back window */}
        <rect x="92" y="44" width="216" height="130" rx="14" fill={COLORS.cab} />
        <rect x="92" y="44" width="216" height="12" rx="6" fill={COLORS.cabShade} />
        <rect x="118" y="66" width="164" height="54" rx="6" fill={COLORS.glass} />

        {/* amber light bar on the cab roof */}
        <rect x="104" y="24" width="192" height="20" rx="6" fill={COLORS.trim} />
        <Amber x={110} y={28} w={40} h={12} on={on} beat="a" />
        <Amber x={156} y={28} w={40} h={12} on={on} beat="b" />
        <Amber x={204} y={28} w={40} h={12} on={on} beat="a" />
        <Amber x={250} y={28} w={40} h={12} on={on} beat="b" />

        {/* the boom: a mast rising behind the cab, with a hook on its cable */}
        <rect x="178" y="62" width="44" height="200" fill={COLORS.boom} />
        <rect x="178" y="62" width="10" height="200" fill={COLORS.boomHi} opacity=".6" />
        <rect x="170" y="54" width="60" height="14" rx="3" fill={COLORS.boom} />
        <line x1="200" y1="68" x2="200" y2="150" stroke={COLORS.trim} strokeWidth="3" />
        <path d="M200 150 q0 14 -10 14 q-8 0 -8 -8" stroke={COLORS.chrome} strokeWidth="5" fill="none" />

        {/* tool bodies either side of the boom */}
        <rect x="36" y="148" width="132" height="120" rx="6" fill={COLORS.body} />
        <rect x="232" y="148" width="132" height="120" rx="6" fill={COLORS.body} />
        <rect x="36" y="148" width="132" height="10" fill={COLORS.bodyDark} />
        <rect x="232" y="148" width="132" height="10" fill={COLORS.bodyDark} />
        <text x="102" y="196" textAnchor="middle" fontFamily={FONT} fontWeight="900" fontSize="26" letterSpacing="2" fill={COLORS.cab}>
          TOW
        </text>
        <text x="298" y="196" textAnchor="middle" fontFamily={FONT} fontWeight="900" fontSize="26" letterSpacing="2" fill={COLORS.cab}>
          TOW
        </text>

        {/* tail lights, and amber strobes beside them */}
        <rect x="44" y="214" width="26" height="40" rx="3" fill={COLORS.tailLight} stroke={COLORS.trim} strokeWidth="1.5" />
        <rect x="330" y="214" width="26" height="40" rx="3" fill={COLORS.tailLight} stroke={COLORS.trim} strokeWidth="1.5" />
        <Amber x={78} y={226} w={30} h={14} on={on} beat="b" />
        <Amber x={292} y={226} w={30} h={14} on={on} beat="a" />

        {/* wheel-lift across the back, striped yellow and black */}
        <rect x="40" y="264" width="320" height="16" rx="4" fill={COLORS.trim} />
        <rect x="120" y="280" width="160" height="16" rx="3" fill={COLORS.hazardYellow} />
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <polygon key={i} points={`${126 + i * 22},280 ${138 + i * 22},280 ${130 + i * 22},296 ${118 + i * 22},296`} fill={COLORS.trim} />
        ))}
        <rect x="124" y="294" width="22" height="18" rx="3" fill={COLORS.boom} />
        <rect x="254" y="294" width="22" height="18" rx="3" fill={COLORS.boom} />
      </g>
    </g>
  );
};
