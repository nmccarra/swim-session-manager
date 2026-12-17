/** A row of progress circles, used for reps (green) and rounds (purple). */
import type { RepDotsProps } from "../types";

/**
 * One circle per rep or round. Circles before `done` are filled, the circle
 * at `done` is the one being swum and gets a thicker outline, and the rest
 * are empty. During a rest no circle is being swum. Screen readers get `label` instead of the circles.
 */
export function RepDots({
  total,
  done,
  resting = false,
  colour,
  label,
}: RepDotsProps) {
  const circles = Array.from({ length: total }, (_, index) => {
    if (index < done) return "dot filled";
    if (index === done && !resting) return "dot current";
    return "dot";
  });
  return (
    <div class={`dots ${colour}`} role="img" aria-label={label}>
      {circles.map((className, index) => (
        <span key={index} class={className} />
      ))}
    </div>
  );
}
