import React from "react";
import { ROAD_CENTER, depthScale, laneHalfWidth } from "./roadGeometry";

/**
 * A fallen tree limb lying across most of our lane, still in leaf, with its
 * broken end toward the shoulder and a few leaves scattered round it.
 *
 *   in-lane — blocking the lane ahead → STOP
 *
 * Drawn in lane coordinates: x runs -1..1 across our lane at its depth, and
 * the drawing is flattened in y the way something lying on the road is.
 */
export type DebrisState = "in-lane";

const COLORS = {
  bark: "#5B4632",
  barkDark: "#3F3022",
  barkLight: "#7A6048",
  heartwood: "#E4C79A",
  leaf: "#4E7A3A",
  leafLight: "#6E9A4A",
  leafDark: "#3A5E2A",
  leafDead: "#A8873A",
};

/** The depth the limb lies at. */
const DEBRIS_Y = 326;
const HALF = laneHalfWidth(DEBRIS_Y);
const S = depthScale(DEBRIS_Y) * 1.6;

/** Lane-relative x (-1 = centre line, 1 = edge line) to screen x. */
const lx = (f: number) => ROAD_CENTER + f * HALF;

// Leaf clusters along the branch: lane x, height above the road, radius.
const CLUSTERS = [
  { f: -0.92, h: 12, r: 15 },
  { f: -0.78, h: 22, r: 17 },
  { f: -0.62, h: 10, r: 15 },
  { f: -0.48, h: 26, r: 18 },
  { f: -0.3, h: 14, r: 15 },
  { f: -0.12, h: 24, r: 14 },
  { f: 0.06, h: 12, r: 12 },
  { f: 0.22, h: 20, r: 11 },
];

// Loose leaves on the tarmac: lane x, offset in y, rotation.
const LOOSE = [
  { f: -0.66, dy: 18, a: 20 },
  { f: -0.2, dy: 22, a: -35 },
  { f: 0.34, dy: 14, a: 60 },
  { f: 0.52, dy: 26, a: -10 },
  { f: -0.98, dy: -8, a: 45 },
  { f: 0.1, dy: -10, a: 80 },
];

interface Props {
  state: DebrisState;
  /** True while the scene is still "in the distance", before the cue is shown. */
  approaching?: boolean;
}

export const Debris: React.FC<Props> = ({ approaching }) => {
  const y = DEBRIS_Y;
  const s = S;
  return (
    <g className={approaching ? "st-subject st-subject-far" : "st-subject"}>
      {/* shadow under the whole limb */}
      <ellipse cx={lx(-0.2)} cy={y + 3 * s} rx={HALF * 0.95} ry={9 * s} fill="#000" opacity="0.22" />

      {/* loose leaves already blown off it */}
      {LOOSE.map((l) => (
        <ellipse
          key={l.f}
          cx={lx(l.f)}
          cy={y + l.dy * s}
          rx={6 * s}
          ry={2.6 * s}
          fill={l.a > 40 ? COLORS.leafDead : COLORS.leafLight}
          transform={`rotate(${l.a} ${lx(l.f)} ${y + l.dy * s})`}
        />
      ))}

      {/* back leaves, behind the wood */}
      {CLUSTERS.map((c) => (
        <ellipse key={`b${c.f}`} cx={lx(c.f) + 6 * s} cy={y - (c.h + 6) * s} rx={c.r * 1.3 * s} ry={c.r * 0.85 * s} fill={COLORS.leafDark} />
      ))}

      {/* the limb: thick at the broken end on the right, tapering left */}
      <path
        d={`M${lx(0.62)} ${y - 26 * s}
            Q${lx(0.2)} ${y - 22 * s} ${lx(-0.3)} ${y - 13 * s}
            Q${lx(-0.7)} ${y - 8 * s} ${lx(-0.98)} ${y - 12 * s}
            L${lx(-0.97)} ${y - 7 * s}
            Q${lx(-0.7)} ${y - 1 * s} ${lx(-0.3)} ${y - 2 * s}
            Q${lx(0.2)} ${y - 2 * s} ${lx(0.62)} ${y - 2 * s} Z`}
        fill={COLORS.bark}
      />
      <path
        d={`M${lx(0.62)} ${y - 26 * s} Q${lx(0.2)} ${y - 22 * s} ${lx(-0.3)} ${y - 13 * s} L${lx(-0.3)} ${y - 10 * s} Q${lx(0.2)} ${y - 17 * s} ${lx(0.62)} ${y - 20 * s} Z`}
        fill={COLORS.barkLight}
        opacity="0.7"
      />
      {/* side branches forking up off the limb */}
      <path
        d={`M${lx(0.05)} ${y - 14 * s} L${lx(-0.15)} ${y - 40 * s}
            M${lx(-0.35)} ${y - 10 * s} L${lx(-0.55)} ${y - 36 * s}
            M${lx(-0.6)} ${y - 8 * s} L${lx(-0.85)} ${y - 30 * s}
            M${lx(0.3)} ${y - 18 * s} L${lx(0.2)} ${y - 36 * s}`}
        stroke={COLORS.barkDark}
        strokeWidth={4 * s}
        strokeLinecap="round"
      />
      {/* broken end: torn, pale wood */}
      <ellipse cx={lx(0.62)} cy={y - 14 * s} rx={5 * s} ry={12 * s} fill={COLORS.heartwood} />
      <path
        d={`M${lx(0.62)} ${y - 26 * s} l${8 * s} ${4 * s} l${-4 * s} ${4 * s} l${9 * s} ${5 * s} l${-7 * s} ${4 * s} l${6 * s} ${6 * s} L${lx(0.62)} ${y - 2 * s}`}
        fill={COLORS.heartwood}
        stroke={COLORS.barkDark}
        strokeWidth={1.2 * s}
      />

      {/* front leaves, over the wood */}
      {CLUSTERS.map((c, i) => (
        <g key={`f${c.f}`}>
          <ellipse cx={lx(c.f)} cy={y - c.h * s} rx={c.r * s} ry={c.r * 0.7 * s} fill={i % 2 ? COLORS.leaf : COLORS.leafLight} />
          <ellipse cx={lx(c.f) - 4 * s} cy={y - (c.h + 4) * s} rx={c.r * 0.45 * s} ry={c.r * 0.3 * s} fill={COLORS.leafLight} opacity="0.8" />
        </g>
      ))}
    </g>
  );
};
