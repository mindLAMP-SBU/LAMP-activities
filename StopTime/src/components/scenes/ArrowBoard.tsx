import React from "react";
import { ROAD_CENTER, depthScale, depthToY, laneHalfWidth } from "./roadGeometry";
import { TAPER_FAR } from "./Cones";

/**
 * A trailer-mounted arrow board standing in the closed right-hand lane just
 * beyond the end of the cone taper (see Cones), on the road-multi-lane scene.
 *
 *   merge-left — a left-pointing arrow of amber lamps, flashing → SLOW DOWN
 *
 * Every lamp position on the panel is always drawn as a dark lens; only the
 * lamps that make up the arrow light, and they flash together.
 */
export type ArrowBoardState = "merge-left";

const COLORS = {
  panel: "#121316",
  panelEdge: "#2C2E33",
  lensOff: "#3A3320",
  amber: "#FFB21A",
  trailer: "#F2B705",
  trailerDark: "#B98A00",
  mast: "#6E747C",
  tyre: "#1A1B1E",
};

interface Props {
  state: ArrowBoardState;
  /** True while the scene is still "in the distance", before the cue is shown. */
  approaching?: boolean;
}

// Just past the taper's far end, in the middle of the closed lane.
const BOARD_Y = depthToY(TAPER_FAR - 0.05);
const BOARD_X = ROAD_CENTER + laneHalfWidth(BOARD_Y) * 0.2;
// Enlarged a little over true size: it is the cue.
const BOARD_SCALE = 2.4 * depthScale(BOARD_Y);

// The lamp grid, 13 × 5 at 7-unit pitch, and the lamps lit for the arrow.
const GRID = Array.from({ length: 13 * 5 }, (_, i) => ({ x: -42 + (i % 13) * 7, y: -14 + Math.floor(i / 13) * 7 }));
const ARROW = new Set(
  [
    ...Array.from({ length: 11 }, (_, i) => [-35 + i * 7, 0]),
    [-28, -7],
    [-21, -14],
    [-28, 7],
    [-21, 14],
  ].map(([x, y]) => `${x},${y}`)
);

export const ArrowBoard: React.FC<Props> = ({ approaching }) => (
  <g className={approaching ? "st-subject st-subject-far" : "st-subject"}>
    <g transform={`translate(${BOARD_X} ${BOARD_Y}) scale(${BOARD_SCALE})`}>
      <ellipse cx="0" cy="0" rx="44" ry="4" fill="#000" opacity="0.2" />

      {/* trailer: tongue, box, wheels */}
      <rect x="-40" y="-14" width="80" height="12" rx="2" fill={COLORS.trailer} />
      <rect x="-40" y="-5" width="80" height="3" fill={COLORS.trailerDark} />
      <rect x="-36" y="-8" width="12" height="9" rx="2" fill={COLORS.tyre} />
      <rect x="24" y="-8" width="12" height="9" rx="2" fill={COLORS.tyre} />

      {/* mast */}
      <rect x="-3" y="-34" width="6" height="22" fill={COLORS.mast} />

      {/* panel */}
      <g transform="translate(0 -56)">
        <rect x="-50" y="-22" width="100" height="44" rx="3" fill={COLORS.panel} stroke={COLORS.panelEdge} strokeWidth="2" />
        {GRID.map((l) => (
          <circle key={`${l.x},${l.y}`} cx={l.x} cy={l.y} r="2.6" fill={COLORS.lensOff} />
        ))}
        <g className="st-flash-a">
          {GRID.filter((l) => ARROW.has(`${l.x},${l.y}`)).map((l) => (
            <g key={`${l.x},${l.y}`}>
              <circle cx={l.x} cy={l.y} r="5" fill={COLORS.amber} opacity="0.3" />
              <circle cx={l.x} cy={l.y} r="2.8" fill={COLORS.amber} />
            </g>
          ))}
        </g>
      </g>
    </g>
  </g>
);
