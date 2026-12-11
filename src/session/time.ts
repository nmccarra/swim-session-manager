/**
 * Time helpers shared by the session parser and the timeline.
 *
 * Intervals are written as "m:ss" (minutes unbounded, so "65:00" is fine)
 * or "h:mm:ss" for anything an hour or longer. Clock times are 24-hour "HH:MM".
 */

const INTERVAL = /^(?:(\d+):([0-5]\d)|(\d+):([0-5]\d):([0-5]\d))$/;
const CLOCK = /^([01]\d|2[0-3]):([0-5]\d)$/;
const MINUTES_PER_DAY = 24 * 60;

/** Turns "1:10" into 70 seconds. Throws on anything that isn't m:ss or h:mm:ss. */
export function parseInterval(text: string): number {
  const match = INTERVAL.exec(text.trim());
  if (!match) {
    throw new Error(`'${text}' is not m:ss`);
  }
  const [, m, s, h, hm, hs] = match;
  if (h !== undefined) {
    return Number(h) * 3600 + Number(hm) * 60 + Number(hs);
  }
  return Number(m) * 60 + Number(s);
}

/**
 * Turns 70 seconds into "1:10", and an hour or more into "h:mm:ss".
 * Fractions of a second are dropped. Throws on negative or non-finite input.
 */
export function formatSeconds(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) {
    throw new Error(`cannot format ${seconds} seconds`);
  }
  const whole = Math.floor(seconds);
  const h = Math.floor(whole / 3600);
  const m = Math.floor((whole % 3600) / 60);
  const s = String(whole % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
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
