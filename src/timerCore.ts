// Hold timer for time-based exercises (plank, wall sit, carries). Pure helpers.

/** Exercises counted in seconds, not reps. */
export const isTimed = (name: string, dose: string) => /second|\bsec\b/i.test(dose) || /plank|hold|hang|wall sit|carry|hollow/i.test(name);

export type HoldTimer = { exercise: string; set: number; endAt: number; seconds: number; /** A rest between sets, not a hold. */ rest?: boolean };

export const timeLeft = (t: HoldTimer, now: number) => Math.max(0, Math.ceil((t.endAt - now) / 1000));
export const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
