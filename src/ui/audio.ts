/**
 * Short beeps with Web Audio. No sound files: a tone is made on the spot.
 *
 * Browsers (Safari on iPad most of all) only let a page play sound after the
 * person has tapped or pressed a key, so unlockAudio is called on the first
 * tap and creates the audio context then. Until it has run, beep is silent.
 */
let context: AudioContext | undefined;

/** Creates (or wakes) the audio context. Call it from a tap or key press. */
export function unlockAudio(): void {
  if (typeof AudioContext === "undefined") return;
  context ??= new AudioContext();
  if (context.state === "suspended") void context.resume();
}

/** A short 880 Hz beep that fades out over 0.15 seconds. */
export function beep(): void {
  if (!context) return;
  const start = context.currentTime;
  const end = start + 0.15;
  const tone = context.createOscillator();
  const volume = context.createGain();
  tone.frequency.value = 880;
  volume.gain.setValueAtTime(0.4, start);
  volume.gain.exponentialRampToValueAtTime(0.001, end);
  tone.connect(volume).connect(context.destination);
  tone.start(start);
  tone.stop(end);
}
