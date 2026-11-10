import React from "react";
import { ROAD_CENTER, depthScale, depthToY, laneHalfWidth } from "./roadGeometry";

/**
 * A lane closure on the road-multi-lane scene: a taper of cones that starts at
 * the right-hand edge line and angles across our lane to the dashed lane
 * line, then a line of cones along it into the distance. Our (right) lane is
 * closed and traffic has to merge left.
 *
 *   closed — the lane is coned off ahead → SLOW DOWN
 */
export type ConesState = "closed";

const COLORS = {
  cone: "#F26A1B",
  coneDark: "#C24E0C",
  coneBand: "#F6F6F2",
  coneBase: "#2A2A2A",
};

interface Props {
  state: ConesState;
  /** True while the scene is still "in the distance", before the cue is shown. */
  approaching?: boolean;
}

/**
 * Screen x of a point across our lane: f = 0 on the dashed lane line, f = 1 on
 * the right-hand edge line.
 */
const across = (y: number, f: number) => ROAD_CENTER + laneHalfWidth(y) * (2 * f - 1);

// The taper, near to far: from the edge line to just inside the lane line.
const TAPER_NEAR = 0.97;
export const TAPER_FAR = 0.72;
const TAPER = Array.from({ length: 7 }, (_, i) => {
  const t = i / 6;
  const y = depthToY(TAPER_NEAR - t * (TAPER_NEAR - TAPER_FAR));
  return { x: across(y, 1.02 - t * 0.94), y };
});
// Then along the lane line, into the distance.
const LINE = Array.from({ length: 11 }, (_, i) => {
  const y = depthToY(TAPER_FAR - (i + 1) * 0.055);
  return { x: across(y, 0.08), y };
});

// Far to near, so nearer cones overlap the ones behind them.
const CONES = [...LINE, ...TAPER].sort((a, b) => a.y - b.y);

/** A traffic cone standing at (x, y), sized for its depth (as in ConstructionZone). */
const Cone: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g transform={`translate(${x} ${y}) scale(${depthScale(y)})`}>
    <ellipse cx="0" cy="0" rx="30" ry="5" fill="#000" opacity="0.18" />
    <rect x="-26" y="-7" width="52" height="8" rx="2" fill={COLORS.coneBase} />
    <polygon points="-18,-7 18,-7 5,-70 -5,-70" fill={COLORS.cone} />
    <polygon points="-18,-7 -6,-7 -2,-70 -5,-70" fill={COLORS.coneDark} opacity="0.5" />
    <polygon points="-13.5,-28 13.5,-28 11.4,-38 -11.4,-38" fill={COLORS.coneBand} />
    <polygon points="-9,-48 9,-48 7.3,-56 -7.3,-56" fill={COLORS.coneBand} />
  </g>
);

export const Cones: React.FC<Props> = ({ approaching }) => (
  <g className={approaching ? "st-subject st-subject-far" : "st-subject"}>
    {CONES.map((c) => (
      <Cone key={c.y} x={c.x} y={c.y} />
    ))}
  </g>
);
