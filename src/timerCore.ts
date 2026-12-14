// Hold timer for time-based exercises (plank, wall sit, carries). Pure helpers.

/** Names of exercises held for time. "Hang" alone is not here: "Hanging knee raise" and "Hang clean" are counted in reps. */
const TIMED_NAME = /plank|hold|\b(dead|bar|passive|active) hang\b|wall sit|carry|hollow/i;

/** Exercises counted in seconds, not reps. */
export const isTimed = (name: string, dose: string) => /second|\bsec\b/i.test(dose) || TIMED_NAME.test(name);

export type HoldTimer = { exercise: string; set: number; endAt: number; seconds: number; /** A rest between sets, not a hold. */ rest?: boolean; /** What comes next, shown while resting. */ next?: string };

export const timeLeft = (t: HoldTimer, now: number) => Math.max(0, Math.ceil((t.endAt - now) / 1000));
export const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

/** Add or take away seconds. The end time moves, so the countdown and the notification stay in step. Never ends before now. */
export const adjustTimer = (t: HoldTimer, deltaSec: number, now: number): HoldTimer => {
  const endAt = Math.max(now + 1000, t.endAt + deltaSec * 1000);
  return { ...t, endAt, seconds: Math.max(1, t.seconds + deltaSec) };
};
/** Seconds past the end of a timer, counting up. Zero until it ends. */
export const overBy = (t: HoldTimer, now: number) => Math.max(0, Math.floor((now - t.endAt) / 1000));
