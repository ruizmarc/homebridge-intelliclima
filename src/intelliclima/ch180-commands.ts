/**
 * Command frames for the CH family Wi-Fi thermostats (CH180WiFi), as built by the
 * official IntelliClima app (3.9.25). Frames are 10 hex chars sent through
 * `crono/send/{serial}/{frame}`.
 */

/** CH `c_mode` values, as reported by `sync/cronos380`. */
export enum CHMode {
  MANUAL = 0,
  AUTO = 1,
  HOLIDAY = 2,
  JOLLY = 3,
  OFF = 4,
}

/** Season (`ws`): 0 winter (heating), 1 summer (cooling). */
export type CHSeason = 0 | 1;

/** Frame the app always sends before an AUTO / HOLIDAY / OFF mode change. */
export const CH_PRE_MODE_CHANGE_FRAME = '2600000000';

const toHex2 = (value: number): string => value.toString(16).toUpperCase().padStart(2, '0');

/**
 * Encodes a temperature like the app's `sCONV.numberToHex`: integer part in hex,
 * then the single tenth digit in hex (20.5 -> "1405").
 */
export function encodeTemperature(celsius: number): string {
  const [integerPart, tenths] = celsius.toFixed(1).split('.').map(Number);
  return toHex2(integerPart) + toHex2(tenths);
}

/** `1B` frame: switch mode. */
export function modeFrame(mode: CHMode, season: CHSeason, zone: number): string {
  return `1B0${mode}0${season}00${zone}0`;
}

/** `0C` frame: set manual temperature. Must be followed by `modeFrame(MANUAL)`. */
export function manualTemperatureFrame(celsius: number, season: CHSeason, zone: number): string {
  return `0C${encodeTemperature(celsius)}0${season}${zone}0`;
}
