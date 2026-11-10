import React from "react";
import { STOP_LINE, depthScale, shoulderOuterX } from "./roadGeometry";

/**
 * A single road sign on a post, after the MUTCD faces but simplified. One
 * component draws every face; registry.ts registers it once per face.
 *
 *   stop            — R1-1 octagon                          → STOP
 *   yield           — R1-2 inverted triangle                → SLOW DOWN (STOP if a car is coming)
 *   stop-ahead      — W3-1 diamond, octagon over an arrow   → SLOW DOWN
 *   reduced-speed   — W3-5 REDUCED SPEED LIMIT AHEAD, 35    → SLOW DOWN
 *   school-zone     — S5-1 SCHOOL SPEED LIMIT 20 WHEN FLASHING, beacons on top
 *                       flashing — beacons alternating       → SLOW DOWN
 *                       dark     — beacons off
 *   merge           — W4-1 diamond, a lane joining from the right → SLOW DOWN
 *   do-not-enter    — R5-1 red disc with a white bar        → STOP
 *   road-work-ahead — orange diamond, ROAD WORK AHEAD       → SLOW DOWN
 *   work-zone-speed — WORK ZONE plaque over SPEED LIMIT 45  → SLOW DOWN
 *   detour          — orange DETOUR with an arrow           → SLOW DOWN
 *   end-road-work   — orange END ROAD WORK                  → CONTINUE
 *
 * The sign is the cue, so it is drawn well above true scale. Stop and yield
 * stand at the near-right corner of the road-intersection scene's cross
 * street; every other face stands on the right-hand shoulder a little ahead.
 * Faces are drawn in sign space, centred on (0, 0), roughly 64 units across.
 */
export type SignState = "standing" | "flashing" | "dark";
export type SignFace =
  | "stop"
  | "yield"
  | "stop-ahead"
  | "reduced-speed"
  | "school-zone"
  | "merge"
  | "do-not-enter"
  | "road-work-ahead"
  | "work-zone-speed"
  | "detour"
  | "end-road-work";

interface Props {
  state: SignState;
  face: SignFace;
  /** True while the scene is still "in the distance", before the cue is shown. */
  approaching?: boolean;
}

const FONT = "Arial, Helvetica, sans-serif";

const COLORS = {
  red: "#C8102E",
  white: "#FFFFFF",
  black: "#1A1A1A",
  yellow: "#FFCD00",
  orange: "#F28C1B",
  schoolGreen: "#C6E83A",
  post: "#8A8F96",
  postDark: "#6E747C",
  back: "#B8BCC2",
  beaconHousing: "#2A2A2A",
  amberOn: "#FFB703",
  amberOff: "#7a5a17",
};

// Where the post meets the ground, and how much the sign is enlarged.
const CORNER_Y = STOP_LINE[1];
const CORNER = { x: shoulderOuterX(CORNER_Y) + 14, y: CORNER_Y, scale: 3.2 * depthScale(CORNER_Y) };
const SHOULDER_Y = 272;
const SHOULDER = { x: shoulderOuterX(SHOULDER_Y) + 22, y: SHOULDER_Y, scale: 3.6 * depthScale(SHOULDER_Y) };

/** Height of the face's centre above the foot of the post, in sign space. */
const POST = 78;

/** An octagon of circumradius r, flat side up. */
const octagon = (r: number) => {
  const a = r * 0.4142;
  return `${-a},${-r} ${a},${-r} ${r},${-a} ${r},${a} ${a},${r} ${-a},${r} ${-r},${a} ${-r},${-a}`;
};

/** A diamond warning sign of half-diagonal r, with its border. */
const Diamond: React.FC<{ fill: string; r?: number }> = ({ fill, r = 34 }) => (
  <>
    <polygon points={`0,${-r} ${r},0 0,${r} ${-r},0`} fill={COLORS.black} />
    <polygon points={`0,${-r + 3} ${r - 3},0 0,${r - 3} ${-r + 3},0`} fill={fill} />
    <polygon
      points={`0,${-r + 5} ${r - 5},0 0,${r - 5} ${-r + 5},0`}
      fill="none"
      stroke={COLORS.black}
      strokeWidth="1.5"
    />
  </>
);

/** A rectangular sign with a thin inset border. */
const Panel: React.FC<{ w: number; h: number; fill: string; border?: string; y?: number }> = ({
  w,
  h,
  fill,
  border = COLORS.black,
  y = 0,
}) => (
  <>
    <rect x={-w / 2} y={y - h / 2} width={w} height={h} rx="3" fill={fill} />
    <rect x={-w / 2 + 2} y={y - h / 2 + 2} width={w - 4} height={h - 4} rx="2" fill="none" stroke={border} strokeWidth="1.5" />
  </>
);

const Text: React.FC<{ y: number; size: number; fill?: string; children: React.ReactNode }> = ({
  y,
  size,
  fill = COLORS.black,
  children,
}) => (
  <text x="0" y={y} textAnchor="middle" fontFamily={FONT} fontSize={size} fontWeight="700" fill={fill}>
    {children}
  </text>
);

/** One school-zone beacon: a dim lens always, the lit lens blinking over it. */
const Beacon: React.FC<{ cx: number; cy: number; on: boolean; beat: "a" | "b" }> = ({ cx, cy, on, beat }) => (
  <g>
    <rect x={cx - 9} y={cy - 9} width="18" height="18" rx="3" fill={COLORS.beaconHousing} />
    <circle cx={cx} cy={cy} r="6.5" fill={COLORS.amberOff} />
    <circle cx={cx} cy={cy} r="6.5" fill={COLORS.amberOn} opacity="0.15" />
    <path d={`M${cx - 8} ${cy - 6} Q${cx} ${cy - 13} ${cx + 8} ${cy - 6}`} stroke={COLORS.beaconHousing} strokeWidth="3" fill="none" />
    {on && (
      <g className={beat === "a" ? "st-flash-a" : "st-flash-b"}>
        <circle cx={cx} cy={cy} r="6.5" fill={COLORS.amberOn} />
        <circle cx={cx} cy={cy} r="13" fill={COLORS.amberOn} opacity="0.3" />
      </g>
    )}
  </g>
);

const Face: React.FC<{ face: SignFace; state: SignState }> = ({ face, state }) => {
  switch (face) {
    case "stop":
      return (
        <>
          <polygon points={octagon(32)} fill={COLORS.white} />
          <polygon points={octagon(29.5)} fill={COLORS.red} />
          <Text y={6} size={16} fill={COLORS.white}>
            STOP
          </Text>
        </>
      );
    case "yield":
      return (
        <>
          {/* point down; red border band around a white triangle */}
          <polygon points="-38,-26 38,-26 0,38" fill={COLORS.white} />
          <polygon points="-35,-24.5 35,-24.5 0,35" fill={COLORS.red} />
          <polygon points="-24,-18 24,-18 0,20" fill={COLORS.white} />
          <Text y={-6} size={11} fill={COLORS.red}>
            YIELD
          </Text>
        </>
      );
    case "stop-ahead":
      return (
        <>
          <Diamond fill={COLORS.yellow} />
          {/* a small stop sign at the head of an arrow pointing up the road */}
          <rect x="-3" y="-2" width="6" height="20" fill={COLORS.black} />
          <polygon points="-8,0 8,0 0,-9" fill={COLORS.black} />
          <g transform="translate(0 -14)">
            <polygon points={octagon(10)} fill={COLORS.white} />
            <polygon points={octagon(9)} fill={COLORS.red} />
            <Text y={2} size={5} fill={COLORS.white}>
              STOP
            </Text>
          </g>
        </>
      );
    case "reduced-speed":
      return (
        <>
          <Panel w={56} h={78} fill={COLORS.yellow} />
          <Text y={-28} size={7.5}>
            REDUCED
          </Text>
          {/* the speed limit panel set into it */}
          <rect x="-21" y="-22" width="42" height="44" rx="2" fill={COLORS.white} stroke={COLORS.black} strokeWidth="1.2" />
          <Text y={-14} size={7.5}>
            SPEED
          </Text>
          <Text y={-4.5} size={7.5}>
            LIMIT
          </Text>
          <Text y={16} size={20}>
            35
          </Text>
          <Text y={33} size={7.5}>
            AHEAD
          </Text>
        </>
      );
    case "school-zone": {
      const on = state === "flashing";
      return (
        <>
          {/* the beacons, on a bar above the sign */}
          <rect x="-26" y="-58" width="52" height="4" fill={COLORS.postDark} />
          <Beacon cx={-17} cy={-62} on={on} beat="a" />
          <Beacon cx={17} cy={-62} on={on} beat="b" />
          <Panel w={56} h={84} fill={COLORS.white} />
          <rect x="-26" y="-40" width="52" height="15" fill={COLORS.schoolGreen} />
          <Text y={-29} size={9}>
            SCHOOL
          </Text>
          <Text y={-17} size={7.5}>
            SPEED
          </Text>
          <Text y={-8} size={7.5}>
            LIMIT
          </Text>
          <Text y={15} size={22}>
            20
          </Text>
          <Text y={27} size={7}>
            WHEN
          </Text>
          <Text y={36} size={7}>
            FLASHING
          </Text>
        </>
      );
    }
    case "merge":
      return (
        <>
          <Diamond fill={COLORS.yellow} />
          {/* the through lane, and a lane curving in to join it from the right */}
          <rect x="-8" y="-12" width="6" height="34" fill={COLORS.black} />
          <polygon points="-14,-11 4,-11 -5,-23" fill={COLORS.black} />
          <path d="M16 20 Q16 4 -2 -2" stroke={COLORS.black} strokeWidth="5.5" fill="none" />
        </>
      );
    case "do-not-enter":
      return (
        <>
          <rect x="-32" y="-32" width="64" height="64" rx="3" fill={COLORS.white} stroke={COLORS.back} strokeWidth="1" />
          <circle cx="0" cy="0" r="28" fill={COLORS.red} />
          <rect x="-22" y="-5" width="44" height="10" fill={COLORS.white} />
          <Text y={-11} size={8} fill={COLORS.white}>
            DO NOT
          </Text>
          <Text y={18} size={8} fill={COLORS.white}>
            ENTER
          </Text>
        </>
      );
    case "road-work-ahead":
      return (
        <>
          <Diamond fill={COLORS.orange} />
          <Text y={-7} size={8.5}>
            ROAD
          </Text>
          <Text y={3} size={8.5}>
            WORK
          </Text>
          <Text y={13} size={8.5}>
            AHEAD
          </Text>
        </>
      );
    case "work-zone-speed":
      return (
        <>
          {/* WORK ZONE plaque mounted above the speed limit */}
          <Panel w={54} h={18} fill={COLORS.orange} y={-38} />
          <Text y={-35.5} size={7}>
            WORK ZONE
          </Text>
          <Panel w={46} h={56} fill={COLORS.white} y={2} />
          <Text y={-15} size={8}>
            SPEED
          </Text>
          <Text y={-5} size={8}>
            LIMIT
          </Text>
          <Text y={21} size={22}>
            45
          </Text>
        </>
      );
    case "detour":
      return (
        <>
          <Panel w={68} h={40} fill={COLORS.orange} />
          <Text y={-5} size={12}>
            DETOUR
          </Text>
          <rect x="-20" y="5" width="32" height="6" fill={COLORS.black} />
          <polygon points="10,0 24,8 10,16" fill={COLORS.black} />
        </>
      );
    case "end-road-work":
      return (
        <>
          <Panel w={70} h={40} fill={COLORS.orange} />
          <Text y={-4} size={10}>
            END
          </Text>
          <Text y={10} size={10}>
            ROAD WORK
          </Text>
        </>
      );
  }
};

export const RoadSign: React.FC<Props> = ({ state, face, approaching }) => {
  const at = face === "stop" || face === "yield" ? CORNER : SHOULDER;
  // Tall faces sit a little higher so their bottom edge clears the post's foot.
  const lift = face === "school-zone" || face === "reduced-speed" || face === "work-zone-speed" ? 10 : 0;

  return (
    <g className={approaching ? "st-subject st-subject-far" : "st-subject"}>
      <g transform={`translate(${at.x} ${at.y}) scale(${at.scale})`}>
        <ellipse cx="0" cy="0" rx="9" ry="2" fill="#000" opacity="0.2" />
        <rect x="-2" y={-POST - lift} width="4" height={POST + lift} fill={COLORS.post} />
        <rect x="-2" y={-POST - lift} width="1.4" height={POST + lift} fill={COLORS.postDark} opacity="0.6" />
        <g transform={`translate(0 ${-POST - lift})`}>
          <Face face={face} state={state} />
        </g>
      </g>
    </g>
  );
};
