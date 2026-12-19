// Effort-based loading. A set done at a given effort (RPE 10 means nothing left, 8 means two reps left)
// tells you what that lifter could do for one rep. Pure maths, no storage.
//
// Fraction of a one-rep max you lift for `reps` reps at `rpe`: the usual Epley curve with the reps
// left in the tank (10 - rpe) added to the reps done. Practice, not a lab result: new lifters rate effort
// less accurately, so the app starts them on simple linear progression instead.

export const pct = (reps: number, rpe: number): number => 1 / (1 + (reps + (10 - rpe)) / 30);

/** Estimated one-rep max from a set. Only for 1 to 12 reps at effort 5 to 10, where the curve holds. */
export function e1rmFrom(kg: number, reps: number, rpe: number): number | null {
  if (!(kg > 0) || !(reps >= 1 && reps <= 12) || !(rpe >= 5 && rpe <= 10)) return null;
  return kg / pct(reps, rpe);
}

/** The weight for `reps` reps at `rpe`, for a lifter whose one-rep max is `e1rm`. Not snapped to real plates. */
export const loadFor = (e1rm: number, reps: number, rpe: number): number => e1rm * pct(reps, rpe);
