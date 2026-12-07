/** Steering sensitivity levels offered in the pause menu, least to most sensitive. */
export const STEERING_LEVELS = [
  { key: "SENSITIVITY_VERY_LOW", multiplier: 0.5 },
  { key: "SENSITIVITY_LOW", multiplier: 0.75 },
  { key: "SENSITIVITY_NORMAL", multiplier: 1 },
  { key: "SENSITIVITY_HIGH", multiplier: 1.5 },
  { key: "SENSITIVITY_VERY_HIGH", multiplier: 2 },
];

/** Index into STEERING_LEVELS used until the player changes it ("Normal"). */
export const DEFAULT_STEERING_LEVEL = 2;
