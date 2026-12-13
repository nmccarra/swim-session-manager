/**
 * Beeps with Web Audio. No sound files: each tone is made on the spot, with a
 * triangle wave, which sounds brighter than a plain sine and carries further.
 *
 * Browsers (Safari on iPad most of all) only let a page play sound after the
 * person has tapped or pressed a key, so unlockAudio is called on the first
 * tap and creates the audio context then. Until it has run, beeps are silent.
 */
let context: AudioContext | undefined;

/** Creates (or wakes) the audio context. Call it from a tap or key press. */
export function unlockAudio(): void {
  if (typeof AudioContext === "undefined") return;
  context ??= new AudioContext();
  if (context.state === "suspended") void context.resume();
}

/** The countdown beep at 5, 4, 3, 2 and 1 seconds left: short, at 1000 Hz. */
export function beep(): void {
  playTone(1000, 0.12);
}

/** The send-off beep at 0:00: higher (1500 Hz) and held for 0.9 seconds. */
export function longBeep(): void {
  playTone(1500, 0.9);
}

/** One tone: a quick fade in, held, then a quick fade out so it doesn't click. */
function playTone(frequency: number, seconds: number): void {
  if (!context) return;
  const start = context.currentTime;
  const end = start + seconds;
  const tone = context.createOscillator();
  const volume = context.createGain();
  tone.type = "triangle";
  tone.frequency.value = frequency;
  volume.gain.setValueAtTime(0.0001, start);
  volume.gain.exponentialRampToValueAtTime(0.5, start + 0.01);
  volume.gain.setValueAtTime(0.5, end - 0.08);
  volume.gain.exponentialRampToValueAtTime(0.0001, end);
  tone.connect(volume).connect(context.destination);
  tone.start(start);
  tone.stop(end + 0.02);
}
