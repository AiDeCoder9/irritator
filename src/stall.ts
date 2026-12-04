// Spotting an exercise that has stopped progressing. Pure and tiny, so both the weight suggestions and the plan can use it.

/** One number for how a session went: heavier or more reps both raise it. */
export function sessionScore(sets: { kg: number; reps: number }[]): number {
  let best = 0;
  for (const s of sets) {
    const v = s.kg > 0 ? s.kg * (1 + s.reps / 30) : s.reps;
    if (v > best) best = v;
  }
  return best;
}

/**
 * Sessions in a row without beating the best so far, oldest first. A drop of 7 percent or more counts as a
 * deliberate reset, so counting starts again from that session and the climb back is not called a stall.
 */
export function stallOf(scores: number[]): number {
  if (scores.length < 2) return 0;
  let best = scores[0];
  let stalls = 0;
  for (let i = 1; i < scores.length; i++) {
    if (scores[i] < scores[i - 1] * 0.93) {
      best = scores[i];
      stalls = 0;
    } else if (scores[i] > best * 1.005) {
      best = scores[i];
      stalls = 0;
    } else stalls++;
  }
  return stalls;
}
