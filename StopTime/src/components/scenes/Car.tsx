import React from "react";
import { CROSS_FAR, CROSS_NEAR, centerLineX, depthScale, laneRightX, shoulderOuterX } from "./roadGeometry";

/**
 * A generic sedan, in one of four paint colours. Seen from behind when it is
 * in the lane ahead, and side-on when it is crossing or pulling out.
 *
 *   driving      — in the lane ahead, lights off                   → CONTINUE
 *   braking      — in the lane ahead, brake lights lit             → SLOW DOWN
 *   signal-left  — in the lane ahead, left indicator blinking      → SLOW DOWN
 *   signal-right — in the lane ahead, right indicator blinking     → SLOW DOWN
 *   hazards      — stopped in the lane ahead, both indicators on   → STOP
 *   cross        — side-on on the cross street at an intersection,
 *                  facing left; the timeline slides it in          → (set by the sign)
 *   driveway     — side-on in a driveway on the right, nose at the
 *                  edge of the road, waiting                       → (setup)
 *   pulling-out  — pulls forward out of the driveway into our lane → STOP
 *
 * Each colour is registered as its own asset name (CarRed, CarBlue, …) so two
 * cars can be on the road at once. The rear and side views are rendered under
 * different keys, so switching between them is a cut rather than a glide;
 * moves within a view transition.
 */
export type CarState =
  | "driving"
  | "braking"
  | "signal-left"
  | "signal-right"
  | "hazards"
  | "cross"
  | "driveway"
  | "pulling-out";
export type CarColor = "red" | "blue" | "white" | "purple";

interface Props {
  state: CarState;
  color: CarColor;
  /** True while the scene is still "in the distance", before the cue is shown. */
  approaching?: boolean;
}

const PAINT: Record<CarColor, { body: string; shade: string; hi: string }> = {
  red: { body: "#C62828", shade: "#8E1B1B", hi: "#E25555" },
  blue: { body: "#1F5FAF", shade: "#153F78", hi: "#4C86D0" },
  white: { body: "#ECEEF1", shade: "#BFC5CC", hi: "#FFFFFF" },
  purple: { body: "#6A3D9A", shade: "#48286B", hi: "#9068BE" },
};

const COLORS = {
  glass: "#1E2633",
  glassHi: "#3A4658",
  trim: "#15171B",
  tyre: "#0B0C0F",
  hub: "#A7AEB7",
  tailOff: "#5A1A20",
  tailOn: "#FF2B2B",
  amberOff: "#7A5414",
  amberOn: "#FFB020",
  plate: "#F2F2EE",
  head: "#FFF4C8",
  driveway: "#C9C4BA",
  drivewayEdge: "#8F8A80",
};

// Rear view: car-space (a 400 × 320 box, wheels on y 318) → scene, wheels on
// the bus's road line, a little smaller than the police SUV.
const IN_LANE = "translate(130px, 145px) scale(0.6)";

// Side view: car-space has its wheels on y 0 and runs x -210..210, nose left.
// Something 4.6 m long at depth y is this many car-space units per scene unit.
const sideScale = (y: number) => (4.6 * (depthScale(y) * 202)) / 1.8 / 420;

/** On the cross street, in its far half, centred across our road. */
const CROSS_Y = CROSS_FAR + (CROSS_NEAR - CROSS_FAR) * 0.3;
const CROSS = `translate(250px, ${CROSS_Y}px) scale(${sideScale(CROSS_Y)})`;

/** The driveway joins the right-hand shoulder between these depths. */
const DRIVE_FAR = 254;
const DRIVE_NEAR = 278;
const DRIVE_Y = 267;
const DRIVE_SCALE = sideScale(DRIVE_Y);
const DRIVE_HALF = 210 * DRIVE_SCALE;
// Waiting: nose just over the outer edge of the shoulder. Pulled out: across our lane.
const IN_DRIVEWAY = `translate(${shoulderOuterX(DRIVE_Y) + DRIVE_HALF - 18}px, ${DRIVE_Y}px) scale(${DRIVE_SCALE})`;
const IN_ROAD = `translate(${(centerLineX(DRIVE_Y) + laneRightX(DRIVE_Y)) / 2 + DRIVE_HALF * 0.35}px, ${DRIVE_Y}px) scale(${DRIVE_SCALE})`;

/** An indicator lens: dim always, the lit lens blinking over it when on. */
const Indicator: React.FC<{ x: number; y: number; w: number; h: number; on: boolean }> = ({ x, y, w, h, on }) => (
  <>
    <rect x={x} y={y} width={w} height={h} rx="3" fill={COLORS.amberOff} />
    {on && (
      <g className="st-flash-a">
        <rect x={x} y={y} width={w} height={h} rx="3" fill={COLORS.amberOn} />
        <ellipse cx={x + w / 2} cy={y + h / 2} rx={w * 1.1} ry={h * 1.6} fill={COLORS.amberOn} opacity="0.35" />
      </g>
    )}
  </>
);

const Rear: React.FC<{ state: CarState; color: CarColor }> = ({ state, color }) => {
  const p = PAINT[color];
  const braking = state === "braking";
  const left = state === "signal-left" || state === "hazards";
  const right = state === "signal-right" || state === "hazards";
  const tail = braking ? COLORS.tailOn : COLORS.tailOff;
  const bodyFill = `url(#st-car-body-${color})`;

  return (
    <g style={{ transformBox: "view-box", transformOrigin: "0px 0px", transform: IN_LANE }}>
      <defs>
        <linearGradient id={`st-car-body-${color}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.hi} />
          <stop offset="0.45" stopColor={p.body} />
          <stop offset="1" stopColor={p.shade} />
        </linearGradient>
      </defs>

      <ellipse cx="200" cy="318" rx="186" ry="12" fill="#000" opacity=".4" />

      {/* tyres under the body */}
      <rect x="52" y="266" width="54" height="52" rx="10" fill={COLORS.tyre} />
      <rect x="294" y="266" width="54" height="52" rx="10" fill={COLORS.tyre} />

      {/* cabin, narrower than the body, rear glass raked */}
      <path d="M112 74 Q116 62 132 62 L268 62 Q284 62 288 74 L328 164 L72 164 Z" fill={bodyFill} />
      <path d="M124 80 L276 80 L310 156 L90 156 Z" fill={COLORS.glass} />
      <path d="M124 80 L170 80 L132 156 L90 156 Z" fill={COLORS.glassHi} opacity=".45" />
      {/* high-mounted brake light along the top of the rear glass */}
      <rect x="168" y="82" width="64" height="6" rx="3" fill={braking ? COLORS.tailOn : COLORS.tailOff} />

      {/* body: wide at the hips, trunk lid across the top */}
      <path
        d="M58 160 L342 160 Q368 164 372 198 L376 262 Q376 280 358 280 L42 280 Q24 280 24 262 L28 198 Q32 164 58 160 Z"
        fill={bodyFill}
      />
      <path d="M50 172 L350 172" stroke={p.shade} strokeWidth="2.5" />

      {/* tail lamps, with an amber indicator under each */}
      <path d="M32 186 L130 182 L130 212 L30 218 Z" fill={tail} stroke={COLORS.trim} strokeWidth="2" />
      <path d="M368 186 L270 182 L270 212 L370 218 Z" fill={tail} stroke={COLORS.trim} strokeWidth="2" />
      {braking && (
        <>
          <ellipse cx="80" cy="200" rx="70" ry="30" fill={COLORS.tailOn} opacity=".3" />
          <ellipse cx="320" cy="200" rx="70" ry="30" fill={COLORS.tailOn} opacity=".3" />
          <ellipse cx="200" cy="85" rx="50" ry="12" fill={COLORS.tailOn} opacity=".3" />
        </>
      )}
      <Indicator x={36} y={222} w={50} h={13} on={left} />
      <Indicator x={314} y={222} w={50} h={13} on={right} />

      {/* plate */}
      <rect x="160" y="214" width="80" height="38" rx="4" fill={COLORS.trim} />
      <rect x="166" y="218" width="68" height="30" rx="3" fill={COLORS.plate} stroke="#9aa0a8" />
      <text x="200" y="238" textAnchor="middle" fontFamily="Arial, Helvetica, sans-serif" fontWeight="700" fontSize="13" fill="#14171c">
        7KR 204
      </text>

      {/* bumper */}
      <path d="M28 262 L372 262 L366 292 Q364 300 354 300 L46 300 Q36 300 34 292 Z" fill={p.shade} />
      <rect x="40" y="284" width="320" height="10" rx="4" fill={COLORS.trim} opacity=".7" />
    </g>
  );
};

/** One wheel, side-on, centred on its axle. */
const Wheel: React.FC<{ x: number }> = ({ x }) => (
  <g>
    <circle cx={x} cy="-26" r="26" fill={COLORS.tyre} />
    <circle cx={x} cy="-26" r="13" fill={COLORS.hub} />
    <circle cx={x} cy="-26" r="4" fill="#5A6068" />
  </g>
);

const Side: React.FC<{ color: CarColor }> = ({ color }) => {
  const p = PAINT[color];
  const bodyFill = `url(#st-car-side-${color})`;
  return (
    <>
      <defs>
        <linearGradient id={`st-car-side-${color}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.hi} />
          <stop offset="0.5" stopColor={p.body} />
          <stop offset="1" stopColor={p.shade} />
        </linearGradient>
      </defs>
      <ellipse cx="0" cy="0" rx="205" ry="9" fill="#000" opacity=".35" />

      {/* cabin, then the windows in it */}
      <path d="M-112 -70 L-62 -114 Q-52 -122 -36 -122 L72 -122 Q92 -122 106 -108 L142 -70 Z" fill={bodyFill} />
      <path d="M-98 -74 L-58 -110 L-10 -110 L-10 -74 Z" fill={COLORS.glass} />
      <path d="M-2 -74 L-2 -110 L68 -110 Q84 -110 94 -100 L120 -74 Z" fill={COLORS.glass} />
      <path d="M-98 -74 L-58 -110 L-44 -110 L-80 -74 Z" fill={COLORS.glassHi} opacity=".5" />

      {/* body: long hood on the left, trunk on the right */}
      <path
        d="M-206 -32 Q-208 -60 -178 -64 L-112 -72 L142 -72 Q194 -70 206 -52 L210 -26 Q210 -14 196 -14 L-194 -14 Q-208 -14 -206 -32 Z"
        fill={bodyFill}
      />
      {/* door seams, handles, sill */}
      <path d="M-10 -72 L-10 -20 M-112 -72 L-116 -24 M96 -72 L100 -24" stroke={p.shade} strokeWidth="2.5" />
      <rect x="-60" y="-58" width="20" height="5" rx="2" fill={p.shade} />
      <rect x="36" y="-58" width="20" height="5" rx="2" fill={p.shade} />
      <rect x="-150" y="-22" width="300" height="6" rx="3" fill={COLORS.trim} opacity=".55" />
      {/* lamps: headlamp at the nose, tail lamp at the back */}
      <path d="M-204 -50 L-182 -56 L-180 -44 L-205 -40 Z" fill={COLORS.head} />
      <rect x="198" y="-58" width="10" height="16" rx="2" fill={COLORS.tailOff} />
      {/* bumpers */}
      <rect x="-212" y="-30" width="22" height="12" rx="4" fill={COLORS.trim} />
      <rect x="190" y="-30" width="22" height="12" rx="4" fill={COLORS.trim} />

      <Wheel x={-128} />
      <Wheel x={128} />
    </>
  );
};

/** The driveway, a concrete apron off the right-hand shoulder. */
const Driveway: React.FC = () => (
  <g>
    <polygon
      points={[
        [shoulderOuterX(DRIVE_FAR) - 6, DRIVE_FAR],
        [520, DRIVE_FAR],
        [520, DRIVE_NEAR],
        [shoulderOuterX(DRIVE_NEAR) - 8, DRIVE_NEAR],
      ]
        .map((pt) => pt.join(","))
        .join(" ")}
      fill={COLORS.driveway}
    />
    <rect x={shoulderOuterX(DRIVE_FAR)} y={DRIVE_FAR} width="520" height="1.5" fill={COLORS.drivewayEdge} />
    <rect x={shoulderOuterX(DRIVE_NEAR)} y={DRIVE_NEAR - 2} width="520" height="2" fill={COLORS.drivewayEdge} />
  </g>
);

export const Car: React.FC<Props> = ({ state, color, approaching }) => {
  const view = state === "cross" ? "cross" : state === "driveway" || state === "pulling-out" ? "drive" : "rear";

  return (
    <g className={approaching ? "st-subject st-subject-far" : "st-subject"}>
      {view === "rear" && <Rear key="rear" state={state} color={color} />}
      {view === "cross" && (
        <g key="cross" style={{ transformBox: "view-box", transformOrigin: "0px 0px", transform: CROSS }}>
          <Side color={color} />
        </g>
      )}
      {view === "drive" && (
        <g key="drive">
          <Driveway />
          <g
            style={{
              transformBox: "view-box",
              transformOrigin: "0px 0px",
              transform: state === "pulling-out" ? IN_ROAD : IN_DRIVEWAY,
              transition: "transform 1.4s cubic-bezier(0.45, 0, 0.3, 1)",
            }}
          >
            <Side color={color} />
          </g>
        </g>
      )}
    </g>
  );
};
