// Powerlifting progression for the main lifts: what to put on the bar next time. Pure.
// Two methods. Linear adds a little weight after every good session (for new lifters).
// RPE works out the next top set from how hard the last one felt, then drops back for the rest of the sets.
import { e1rmFrom, loadFor } from './rpeCore';
import type { Level, LiftId } from './sportCore';

export type StrengthMode = { method: 'linear' | 'rpe'; level: Level; minor: boolean };
export type Hist = { date: string; sets: { reps: number; kg: number; rpe?: number }[] }[];
export type Suggest = { kgs: number[]; reps?: number[]; why: string };

// The app reads the person's mode through a provider (like the plan context), so the workout core stays pure.
let provider: () => StrengthMode | null = () => null;
export const setStrengthProvider = (f: () => StrengthMode | null) => { provider = f; };
export const strengthMode = (): StrengthMode | null => provider();

/** "Recommended" is linear for new lifters and effort-based for everyone else. "Wave" is not built yet, so it uses effort. */
export const resolveMethod = (m: 'recommended' | 'linear' | 'rpe' | 'wave', level: Level): 'linear' | 'rpe' => (m === 'linear' ? 'linear' : m === 'recommended' ? (level === 'new' ? 'linear' : 'rpe') : 'rpe');

const LOWER: LiftId[] = ['squat', 'deadlift', 'frontSquat', 'clean', 'snatch'];
export const isLower = (id: LiftId) => LOWER.includes(id);
/** Weight added after a good session, in kg. Lower body lifts move faster. */
export const linearStep = (id: LiftId) => (isLower(id) ? 5 : 2.5);
/** The effort the top set aims for: 8, two reps left. Everyone, including new lifters and under-18s, stays at 8 for now; nobody is asked for more than 9 outside a test week. */
export const TARGET_RPE = 8;

const parse = (dose: string) => {
  const sets = Number(dose.match(/^(\d+)\s*×/)?.[1] ?? 3);
  const r = dose.match(/×\s*(\d+)(?:\s*[–-]\s*(\d+))?/);
  return { sets: Math.min(8, Math.max(1, sets)), min: Number(r?.[1] ?? 5), max: Number(r?.[2] ?? r?.[1] ?? 5) };
};
const top = (sets: Hist[number]['sets']) => [...sets].sort((a, b) => b.kg - a.kg || b.reps - a.reps)[0];

/**
 * Next session's weights for a main lift, or null to let the general rule decide.
 * `snap` and `real` come from the workout core (the weights that exist), passed in so this file stays free of it.
 */
export function strengthSuggest(hist: Hist, dose: string, lift: LiftId, mode: StrengthMode, snap: (kg: number) => number, real: (kg: number) => number): Suggest | null {
  const last = hist[0]?.sets;
  if (!last || !last.some((x) => x.kg > 0)) return null;
  const { sets, min, max } = parse(dose);
  const n = Array.from({ length: sets });

  if (mode.method === 'linear') {
    const failed = (s: typeof last) => s.some((x) => x.reps < min);
    const t = real(top(last).kg);
    if (failed(last) && hist[1] && failed(hist[1].sets)) {
      const cut = snap(t * 0.9);
      return { kgs: n.map(() => cut), reps: n.map(() => max), why: 'You missed reps two sessions in a row. Take 10% off and build back up.' };
    }
    if (!failed(last) && last.every((x) => x.reps >= max)) {
      const up = snap(t + linearStep(lift));
      return { kgs: n.map(() => up), reps: n.map(() => max), why: `You got every rep last time. Add ${linearStep(lift)} kg.` };
    }
    return { kgs: n.map(() => t), reps: n.map(() => max), why: 'Same weight again. Get every rep on every set, then add weight.' };
  }

  // Effort-based. A set with no effort logged counts as the target effort, so the weight holds.
  const goal = TARGET_RPE;
  const es = hist.slice(0, 2).map((h) => { const s = top(h.sets); return e1rmFrom(s.kg, s.reps, s.rpe ?? goal); }).filter((x): x is number => x != null);
  if (!es.length) return null;
  const e = es.reduce((a, b) => a + b, 0) / es.length;
  const t = top(last);
  let next = loadFor(e, min, goal);
  const cap = t.kg * (isLower(lift) ? 1.05 : 1.025);
  const capped = next > cap;
  if (capped) next = cap;
  next = Math.max(next, t.kg * 0.9);
  const topKg = snap(next);
  const back = snap(topKg * 0.9);
  const why = capped ? `Top set: about ${min} reps at effort ${goal}. Your last one felt easy, but the jump is held to ${isLower(lift) ? 5 : 2.5}% a session.` : topKg > real(t.kg) ? `Top set: about ${min} reps at effort ${goal}. The last one felt easier than that, so a little more weight.` : topKg < real(t.kg) ? `Top set: about ${min} reps at effort ${goal}. The last one felt harder, so a little less.` : `Top set: about ${min} reps at effort ${goal}. Same weight as last time.`;
  return { kgs: n.map((_, i) => (i === 0 ? topKg : back)), reps: n.map(() => min), why: `${why} The other sets drop back 10%.` };
}

/** The lift id when this exercise is a main lift and a strength mode is on, else null. The workout screen asks for effort on these. */
export function modeLift(name: string, liftOf: (n: string) => LiftId | null): LiftId | null {
  return provider() ? liftOf(name) : null;
}
