import React from "react";
import { depthScale, laneHalfWidth, shoulderOuterX } from "./roadGeometry";

/**
 * A young child, roughly half an adult's height, in a yellow shirt.
 *
 *   roadside — standing on the verge beside the road     → (lead-in only)
 *   running  — runs out into our lane after a ball       → STOP
 *
 * Drawn to share a depth with Ball, which it is loaded alongside: it waits
 * just beyond where the ball rests, then runs in and stops a little to the
 * right of where the ball comes to rest, so both stay in view. It keeps
 * running in place once it is in the lane, like the pedestrian keeps walking.
 */
export type ChildState = "roadside" | "running";

const COLORS = {
  shirt: "#FFC93C",
  shirtDark: "#E0A812",
  shorts: "#2F6FD6",
  shortsDark: "#2457AA",
  skin: "#E3AE86",
  hair: "#5A3A22",
  sock: "#F4F4EE",
  shoe: "#D6336C",
};

/** The depth the child stands and runs at, a step nearer than the ball. */
const CHILD_Y = 294;
const CHILD_SCALE = 1.3 * depthScale(CHILD_Y);
const VERGE_X = shoulderOuterX(CHILD_Y) + 40;
const LANE_X = 250 + laneHalfWidth(CHILD_Y) * 0.4;

interface Props {
  state: ChildState;
  /** True while the scene is still "in the distance", before the cue is shown. */
  approaching?: boolean;
}

export const Child: React.FC<Props> = ({ state, approaching }) => {
  const running = state === "running";

  return (
    <g className={approaching ? "st-subject st-subject-far" : "st-subject"}>
      <g
        style={{
          transformBox: "view-box",
          transformOrigin: "0px 0px",
          transform: `translate(${running ? LANE_X : VERGE_X}px, ${CHILD_Y}px) scale(${CHILD_SCALE})`,
          transition: "transform 1.1s cubic-bezier(0.3, 0.1, 0.4, 1)",
        }}
      >
        <ellipse cx="0" cy="0" rx="20" ry="4" fill="#000" opacity="0.2" />

        <g className={running ? "st-walk-body st-child-run-body" : undefined}>
          {/* legs: socks and sneakers under the shorts */}
          {running ? (
            <>
              <g className="st-walk-limb st-child-run st-walk-a">
                <rect x="-11" y="-40" width="9" height="36" rx="4" fill={COLORS.skin} />
                <rect x="-11" y="-12" width="9" height="8" fill={COLORS.sock} />
                <rect x="-15" y="-6" width="14" height="7" rx="3" fill={COLORS.shoe} />
              </g>
              <g className="st-walk-limb st-child-run st-walk-b">
                <rect x="2" y="-40" width="9" height="36" rx="4" fill={COLORS.skin} />
                <rect x="2" y="-12" width="9" height="8" fill={COLORS.sock} />
                <rect x="1" y="-6" width="14" height="7" rx="3" fill={COLORS.shoe} />
              </g>
            </>
          ) : (
            <>
              <rect x="-10" y="-40" width="9" height="36" rx="4" fill={COLORS.skin} />
              <rect x="1" y="-40" width="9" height="36" rx="4" fill={COLORS.skin} />
              <rect x="-10" y="-12" width="9" height="8" fill={COLORS.sock} />
              <rect x="1" y="-12" width="9" height="8" fill={COLORS.sock} />
              <rect x="-13" y="-5" width="13" height="6" rx="3" fill={COLORS.shoe} />
              <rect x="0" y="-5" width="13" height="6" rx="3" fill={COLORS.shoe} />
            </>
          )}

          {/* shorts, then the shirt over them */}
          <rect x="-13" y="-50" width="26" height="16" rx="5" fill={COLORS.shorts} />
          <rect x="-13" y="-50" width="8" height="16" rx="4" fill={COLORS.shortsDark} opacity="0.6" />
          <rect x="-14" y="-80" width="28" height="34" rx="9" fill={COLORS.shirt} />
          <rect x="-14" y="-80" width="9" height="34" rx="5" fill={COLORS.shirtDark} opacity="0.6" />

          {/* arms: pumping while running, hanging at the sides while standing */}
          {running ? (
            <>
              <g className="st-walk-limb st-child-run st-walk-b">
                <rect x="-21" y="-77" width="8" height="24" rx="4" fill={COLORS.shirtDark} />
                <circle cx="-17" cy="-52" r="4" fill={COLORS.skin} />
              </g>
              <g className="st-walk-limb st-child-run st-walk-a">
                <rect x="13" y="-77" width="8" height="24" rx="4" fill={COLORS.shirtDark} />
                <circle cx="17" cy="-52" r="4" fill={COLORS.skin} />
              </g>
            </>
          ) : (
            <>
              <rect x="-21" y="-77" width="8" height="26" rx="4" fill={COLORS.shirtDark} />
              <rect x="13" y="-77" width="8" height="26" rx="4" fill={COLORS.shirtDark} />
              <circle cx="-17" cy="-50" r="4" fill={COLORS.skin} />
              <circle cx="17" cy="-50" r="4" fill={COLORS.skin} />
            </>
          )}

          {/* head: large for the body, as a child's is, with a ponytail */}
          <circle cx="0" cy="-94" r="14" fill={COLORS.skin} />
          <path d="M-14 -96 a14 14 0 0 1 28 0 a14 7 0 0 0 -28 0 z" fill={COLORS.hair} />
          <ellipse cx="15" cy="-100" rx="5" ry="8" fill={COLORS.hair} transform="rotate(30 15 -100)" />
          <circle cx="12" cy="-104" r="3" fill={COLORS.shoe} />
        </g>
      </g>
    </g>
  );
};
