/**
 * Time helpers shared by the session parser and the timeline.
 *
 * Intervals have one format, "mm:ss": minutes and seconds, no hours, so the
 * longest is "59:59". A leading zero is optional ("1:10" and "01:10" are the
 * same). Clock times are 24-hour "HH:MM".
 */

const INTERVAL = /^([0-5]?\d):([0-5]\d)$/;
const CLOCK = /^([01]\d|2[0-3]):([0-5]\d)$/;
const MINUTES_PER_DAY = 24 * 60;

/** Turns "1:10" or "01:10" into 70 seconds. Throws on anything that isn't mm:ss. */
export function parseInterval(text: string): number {
  const match = INTERVAL.exec(text.trim());
  if (!match) {
    throw new Error(`'${text}' is not mm:ss`);
  }
  return Number(match[1]) * 60 + Number(match[2]);
}

/**
 * Turns 70 seconds into "1:10". There is no hours form: an hour or more stays
 * in minutes, so a 90-minute session total is "90:00".
 * Fractions of a second are dropped. Throws on negative or non-finite input.
 */
export function formatSeconds(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) {
    throw new Error(`cannot format ${seconds} seconds`);
  }
  const whole = Math.floor(seconds);
  const m = Math.floor(whole / 60);
  const s = String(whole % 60).padStart(2, "0");
  return `${m}:${s}`;
}

/**
 * Adds minutes to a 24-hour start time: formatClock("19:30", 75) is "20:45".
 * Fractions of a minute are dropped and the result wraps past midnight.
 */
export function formatClock(start: string, minutes: number): string {
  const match = CLOCK.exec(start);
  if (!match) {
    throw new Error(`'${start}' is not HH:MM`);
  }
  if (!Number.isFinite(minutes) || minutes < 0) {
    throw new Error(`cannot add ${minutes} minutes`);
  }
  const startMinutes = Number(match[1]) * 60 + Number(match[2]);
  const total = Math.floor(startMinutes + minutes) % MINUTES_PER_DAY;
  const hh = String(Math.floor(total / 60)).padStart(2, "0");
  const mm = String(total % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}
