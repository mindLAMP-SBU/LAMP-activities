/**
 * Round definitions. The game plays through an array of rounds in order; each
 * round's `type` decides what the gameplay loop does during that round.
 */

export enum RoundType {
    /** Catch up to a slower lead car and pass it on a dashed section. */
    Pass = "pass",
    /** Follow a winding stretch of road, keeping to the middle of the right lane. */
    Winding = "winding",
}

/** Shape of a winding stretch of road. */
export interface CurveParams {
    /** Largest sideways shift of the road, in px. */
    amplitude: number;
    /** World distance of one full left-and-right bend. */
    wavelength: number;
    /** World distance of the whole winding stretch (the length of the round). */
    length: number;
}

export interface PassParams {
    /** World-distance range for each double yellow section, randomised per section. */
    doubleLength: [number, number];
    /** World-distance range for each dashed (passing) section, randomised per section. */
    dashedLength: [number, number];
    /** Speed of the car the player has to pass. Used by Pass rounds. */
    leadSpeed: number; 
}

export interface Round {
    type: RoundType;
    parameters: PassParams | CurveParams
}

export const DEFAULT_ROUND: Round = {
    type: RoundType.Pass,
    parameters: {
        doubleLength: [400, 900],
        dashedLength: [900, 1500],
        leadSpeed: 1.2, // Slightly slower than BASE_SPEED so the player catches up
    }
};

export const WINDING_ROUND: Round = {
    type: RoundType.Winding,
    parameters: { 
        amplitude: 50, 
        wavelength: 800, 
        length: 2400 
    },
};

/** `count` rounds alternating Pass, Winding, Pass, ... */
export const buildRounds = (count: number): Round[] =>
    Array.from({ length: count }, (_, i) => ({ ...(i % 2 === 0 ? DEFAULT_ROUND : WINDING_ROUND) }));

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** `v` if it is a finite number, otherwise `fallback`. */
const num = (v: unknown, fallback: number): number =>
    typeof v === "number" && Number.isFinite(v) ? v : fallback;

/** A copy of `v` if it is a [min, max] pair of finite numbers, otherwise a copy of `fallback`. */
const range = (v: unknown, fallback: [number, number]): [number, number] =>
    Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === "number" && Number.isFinite(n))
        ? [v[0], v[1]]
        : [fallback[0], fallback[1]];

/** One round from settings, with missing or invalid parameters filled from the type's defaults. Null if malformed. */
const parseRound = (raw: unknown): Round | null => {
    if (!isObject(raw)) return null;
    const p = isObject(raw.parameters) ? raw.parameters : {};
    switch (raw.type) {
        case RoundType.Pass: {
            const d = DEFAULT_ROUND.parameters as PassParams;
            return {
                type: RoundType.Pass,
                parameters: {
                    doubleLength: range(p.doubleLength, d.doubleLength),
                    dashedLength: range(p.dashedLength, d.dashedLength),
                    leadSpeed: num(p.leadSpeed, d.leadSpeed),
                },
            };
        }
        case RoundType.Winding: {
            const d = WINDING_ROUND.parameters as CurveParams;
            return {
                type: RoundType.Winding,
                parameters: {
                    amplitude: num(p.amplitude, d.amplitude),
                    wavelength: num(p.wavelength, d.wavelength),
                    length: num(p.length, d.length),
                },
            };
        }
        default:
            return null;
    }
};

/**
 * Rounds from the activity's `rounds` setting. A positive integer (the old format) gives
 * that many default rounds. An empty or malformed array, or any other value, gives 3.
 */
export const parseRounds = (raw: unknown): Round[] => {
    if (typeof raw === "number" && Number.isInteger(raw) && raw > 0) return buildRounds(raw);
    if (!Array.isArray(raw) || raw.length === 0) return buildRounds(3);
    const rounds = raw.map(parseRound);
    return rounds.every((r): r is Round => r !== null) ? rounds : buildRounds(3);
};
