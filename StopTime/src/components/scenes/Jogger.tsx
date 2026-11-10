import React from "react";
import { depthScale, laneHalfWidth, laneRightX } from "./roadGeometry";

/**
 * A jogger running along the right-hand shoulder ahead of us, seen from
 * behind.
 *
 *   jogging — running on the shoulder, same direction as us → SLOW DOWN
 *
 * The jogger runs in place: the scene is about passing someone at the edge
 * of the lane, so they hold their depth while their feet kick up behind them
 * and their arms pump (see .st-jog-* in StopTime.css).
 */
export type JoggerState = "jogging";

const COLORS = {
  top: "#17A2B8",
  topDark: "#11798A",
  shorts: "#23262B",
  skin: "#C68B62",
  skinDark: "#A87252",
  hair: "#2B1D14",
  band: "#F4F4EE",
  shoe: "#F4F4EE",
  sole: "#FF6B35",
};

/** Where the jogger runs: a little way ahead, in the middle of the shoulder. */
const JOG_Y = 300;
const JOG_X = laneRightX(JOG_Y) + laneHalfWidth(JOG_Y) * 0.46;
const JOG_SCALE = 1.25 * depthScale(JOG_Y);

interface Props {
  state: JoggerState;
  /** True while the scene is still "in the distance", before the cue is shown. */
  approaching?: boolean;
}

/** One leg from the hip down, with the shoe's sole showing as it kicks back. */
const Leg: React.FC<{ x: number; phase: "a" | "b" }> = ({ x, phase }) => (
  <g className={`st-jog-leg st-jog-${phase}`}>
    <rect x={x} y="-64" width="12" height="60" rx="5" fill={COLORS.skin} />
    <rect x={x} y="-64" width="4" height="60" rx="2" fill={COLORS.skinDark} opacity="0.5" />
    <rect x={x - 1} y="-8" width="14" height="9" rx="3" fill={COLORS.shoe} />
    <rect x={x - 1} y="-2" width="14" height="4" rx="2" fill={COLORS.sole} />
  </g>
);

export const Jogger: React.FC<Props> = ({ approaching }) => (
  <g className={approaching ? "st-subject st-subject-far" : "st-subject"}>
    <g transform={`translate(${JOG_X} ${JOG_Y}) scale(${JOG_SCALE})`}>
      <ellipse cx="0" cy="0" rx="24" ry="4.5" fill="#000" opacity="0.2" />

      <g className="st-walk-body st-jog-body">
        <Leg x={-14} phase="a" />
        <Leg x={2} phase="b" />

        {/* running shorts */}
        <path d="M-16 -82 L16 -82 L17 -60 L1 -58 L0 -64 L-1 -58 L-17 -60 Z" fill={COLORS.shorts} />

        {/* arms, bent at the elbow, pumping from the shoulder */}
        <g className="st-jog-arm st-jog-b">
          <rect x="-25" y="-122" width="9" height="24" rx="4" fill={COLORS.skin} />
          <rect x="-25" y="-104" width="9" height="18" rx="4" fill={COLORS.skin} transform="rotate(-35 -20.5 -100)" />
        </g>
        <g className="st-jog-arm st-jog-a">
          <rect x="16" y="-122" width="9" height="24" rx="4" fill={COLORS.skin} />
          <rect x="16" y="-104" width="9" height="18" rx="4" fill={COLORS.skin} transform="rotate(35 20.5 -100)" />
        </g>

        {/* back: a running top with a reflective band across it */}
        <rect x="-17" y="-126" width="34" height="46" rx="10" fill={COLORS.top} />
        <rect x="-17" y="-126" width="10" height="46" rx="5" fill={COLORS.topDark} opacity="0.5" />
        <rect x="-17" y="-100" width="34" height="4" fill={COLORS.band} opacity="0.9" />

        {/* back of the head, a headband and a short ponytail */}
        <rect x="-4" y="-132" width="8" height="8" fill={COLORS.skin} />
        <circle cx="0" cy="-142" r="12" fill={COLORS.hair} />
        <rect x="-12" y="-146" width="24" height="4" rx="2" fill={COLORS.band} />
        <ellipse cx="0" cy="-128" rx="4" ry="8" fill={COLORS.hair} />
      </g>
    </g>
  </g>
);
