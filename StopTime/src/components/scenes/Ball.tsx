import React from "react";
import { depthScale, laneHalfWidth, shoulderOuterX } from "./roadGeometry";

/**
 * A child's playground ball, bright red with a yellow band.
 *
 *   roadside — resting on the verge just past the shoulder → (lead-in only)
 *   rolling  — rolls out across the shoulder into our lane → STOP
 *
 * A ball rolling into the road means a child may be right behind it. The
 * ball spins as it rolls, so the band turns over visibly.
 */
export type BallState = "roadside" | "rolling";

const COLORS = {
  red: "#E63946",
  redDark: "#B52531",
  band: "#FFD23F",
  shine: "#FFFFFF",
  shadow: "#000000",
};

/** The depth the ball rests and rolls at. */
const BALL_Y = 290;
const BALL_R = 13 * depthScale(BALL_Y) * 2;
const VERGE_X = shoulderOuterX(BALL_Y) + 14;
/** Where it comes to rest: just right of the middle of our lane. */
const LANE_X = 250 + laneHalfWidth(BALL_Y) * 0.08;

interface Props {
  state: BallState;
  /** True while the scene is still "in the distance", before the cue is shown. */
  approaching?: boolean;
}

export const Ball: React.FC<Props> = ({ state, approaching }) => {
  const rolling = state === "rolling";

  return (
    <g className={approaching ? "st-subject st-subject-far" : "st-subject"}>
      <g
        style={{
          transformBox: "view-box",
          transformOrigin: "0px 0px",
          transform: `translate(${rolling ? LANE_X : VERGE_X}px, ${BALL_Y}px)`,
          transition: "transform 1.2s cubic-bezier(0.25, 0.6, 0.4, 1)",
        }}
      >
        <ellipse cx="0" cy="0" rx={BALL_R * 1.1} ry={BALL_R * 0.25} fill={COLORS.shadow} opacity="0.22" />
        <g transform={`translate(0 ${-BALL_R})`}>
          {/* the spinning body: turned through two full turns while it rolls left */}
          <g
            style={{
              transformBox: "fill-box",
              transformOrigin: "50% 50%",
              transform: rolling ? "rotate(-720deg)" : "rotate(0deg)",
              transition: "transform 1.2s cubic-bezier(0.25, 0.6, 0.4, 1)",
            }}
          >
            <circle cx="0" cy="0" r={BALL_R} fill={COLORS.red} />
            <path
              d={`M${-BALL_R} ${-BALL_R * 0.18} Q0 ${BALL_R * 0.25} ${BALL_R} ${-BALL_R * 0.18} L${BALL_R} ${BALL_R * 0.2} Q0 ${BALL_R * 0.62} ${-BALL_R} ${BALL_R * 0.2} Z`}
              fill={COLORS.band}
            />
            <circle cx={BALL_R * 0.35} cy={-BALL_R * 0.55} r={BALL_R * 0.16} fill={COLORS.band} />
          </g>
          {/* fixed shading and highlight, so the light stays put while it turns */}
          <circle cx="0" cy="0" r={BALL_R} fill="none" stroke={COLORS.redDark} strokeWidth={BALL_R * 0.12} />
          <circle cx={-BALL_R * 0.38} cy={-BALL_R * 0.4} r={BALL_R * 0.22} fill={COLORS.shine} opacity="0.55" />
        </g>
      </g>
    </g>
  );
};
