import { solveFigure, type Pose } from './mannequin';

/**
 * Which way is the lift? true: start -> end is the lifting (concentric) half, false: it is the lowering half,
 * null: cannot tell (sideways or tiny movement), so the loop stays symmetric.
 * The load is the hand when the hand travels up or down, else the shoulders (push-up, pull-up), else the hips (bridge).
 */
export function liftFirst(id: string, start: Pose, end: Pose, unit: number): boolean | null {
  const a = solveFigure(start, unit), b = solveFigure(end, unit);
  const MIN = 8;
  const dGrip = b.R.grip.y - a.R.grip.y, dNeck = b.neckBase.y - a.neckBase.y, dHip = b.hip.y - a.hip.y;
  // Mostly sideways hand travel (rows, woodchops) says nothing about up and down.
  const sideways = Math.abs(b.R.grip.x - a.R.grip.x) > Math.abs(dGrip) * 1.5;
  const dy = Math.abs(dGrip) >= MIN && !sideways ? dGrip : Math.abs(dNeck) >= MIN ? dNeck : Math.abs(dHip) >= MIN ? dHip : 0;
  if (!dy) return null;
  // Cable pull-downs lift the weight while the hands travel down.
  const up = /pulldown|pull-down|pushdown|push-down|straight-arm/.test(id) ? dy > 0 : dy < 0;
  return up;
}

export const TEMPO = { lift: 900, lower: 1800, top: 350, bottom: 250 } as const;
export const CYCLE_TEMPO = TEMPO.lift + TEMPO.lower + TEMPO.top + TEMPO.bottom;

/** Progress 0..1 from start -> end at time ms into the loop. Start holds first, then goes to end and back. */
export function tempoAt(ms: number, lift: boolean | null): number {
  const T = TEMPO;
  const go = lift === null ? (T.lift + T.lower) / 2 : lift ? T.lift : T.lower; // start -> end
  const back = lift === null ? (T.lift + T.lower) / 2 : lift ? T.lower : T.lift; // end -> start
  // hold at the start, move, hold at the end, move back; the held ends are the top/bottom of the lift
  const h0 = lift === false || lift === null ? T.top : T.bottom;
  const h1 = lift === false || lift === null ? T.bottom : T.top;
  const total = h0 + go + h1 + back;
  const x = ms % total;
  if (x < h0) return 0;
  if (x < h0 + go) return (x - h0) / go;
  if (x < h0 + go + h1) return 1;
  return 1 - (x - h0 - go - h1) / back;
}

/** Ease-in-out sine: zero speed at both ends, so each move starts and stops softly. */
export const easeSine = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, x)));

/**
 * Smooth progress 0..1 for the drawn figure at time ms into the loop: the same timing as tempoAt
 * (pauses at the top and bottom, slow lowering, quicker lift), with every move sine-eased.
 * Speed is zero at each pause and at the loop seam, so the motion never jumps.
 */
export function smoothTempoAt(ms: number, lift: boolean | null): number {
  const T = TEMPO;
  const go = lift === null ? (T.lift + T.lower) / 2 : lift ? T.lift : T.lower;
  const back = lift === null ? (T.lift + T.lower) / 2 : lift ? T.lower : T.lift;
  const h0 = lift === false || lift === null ? T.top : T.bottom;
  const h1 = lift === false || lift === null ? T.bottom : T.top;
  const total = h0 + go + h1 + back;
  const x = ((ms % total) + total) % total;
  if (x < h0) return 0;
  if (x < h0 + go) return easeSine((x - h0) / go);
  if (x < h0 + go + h1) return 1;
  return 1 - easeSine((x - h0 - go - h1) / back);
}

/** Length of one loop in ms (the same whichever way the lift goes). */
export const LOOP_MS = TEMPO.lift + TEMPO.lower + TEMPO.top + TEMPO.bottom;
