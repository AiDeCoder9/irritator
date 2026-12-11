// Plate maths and progress-chart points. Pure, so they can be tested alone.
import type { SetLog } from './workoutCore';

export const BAR_KG = 20;
const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];

/** Plates for each side of the bar, heaviest first. Null when the weight is not above the bar. */
export function platesFor(kg: number, bar = BAR_KG, plates: number[] = PLATES): { side: number[]; left: number } | null {
  if (!(kg > bar)) return null;
  let rest = Math.round(((kg - bar) / 2) * 100) / 100;
  const side: number[] = [];
  for (const p of plates) {
    while (rest + 1e-9 >= p) {
      side.push(p);
      rest = Math.round((rest - p) * 100) / 100;
    }
  }
  return { side, left: rest };
}

export function plateText(kg: number, bar = BAR_KG): string | null {
  const r = platesFor(kg, bar);
  if (!r || !r.side.length) return null;
  const counts = new Map<number, number>();
  for (const p of r.side) counts.set(p, (counts.get(p) ?? 0) + 1);
  const parts = [...counts].map(([p, n]) => (n > 1 ? `${n} × ${p}` : `${p}`));
  return `Each side: ${parts.join(' + ')} (bar ${bar} kg)${r.left > 0 ? `. ${r.left * 2} kg short of exact` : ''}`;
}

export type ChartPoint = { date: string; v: number; pr: boolean };

/** Oldest first. Heaviest weight per session, or most reps when the exercise has no weight. */
export function chartPoints(hist: { date: string; sets: SetLog[] }[]): { unit: 'kg' | 'reps'; points: ChartPoint[] } {
  const asc = [...hist].sort((a, b) => (a.date < b.date ? -1 : 1));
  const weighted = asc.some((h) => h.sets.some((s) => s.kg > 0));
  const unit = weighted ? 'kg' : 'reps';
  let top = -Infinity;
  const points = asc.map((h) => {
    const v = Math.max(...h.sets.map((s) => (weighted ? s.kg : s.reps)));
    const pr = v > top;
    if (pr) top = v;
    return { date: h.date, v, pr };
  });
  return { unit, points };
}

/** Bar and plate set the person lifts with. Weights stay in kg everywhere else; this only changes the plate line. */
export type PlateCfg = { unit: 'kg' | 'lb'; bar: number };
export const DEFAULT_PLATES: PlateCfg = { unit: 'kg', bar: BAR_KG };
export const PLATE_CHOICES: PlateCfg[] = [{ unit: 'kg', bar: 20 }, { unit: 'kg', bar: 15 }, { unit: 'lb', bar: 45 }, { unit: 'lb', bar: 35 }];
export const plateLabel = (c: PlateCfg) => `${c.bar} ${c.unit} bar`;
const LB_PER_KG = 2.20462;
const LB_PLATES = [45, 35, 25, 10, 5, 2.5];

/** The plate line for a weight in kg, using the person's bar and plate set. */
export function plateLine(kg: number, cfg: PlateCfg = DEFAULT_PLATES): string | null {
  if (cfg.unit === 'kg') return plateText(kg, cfg.bar);
  const lb = Math.round(kg * LB_PER_KG * 2) / 2;
  const r = platesFor(lb, cfg.bar, LB_PLATES);
  if (!r || !r.side.length) return null;
  const counts = new Map<number, number>();
  for (const p of r.side) counts.set(p, (counts.get(p) ?? 0) + 1);
  const parts = [...counts].map(([p, n]) => (n > 1 ? `${n} × ${p}` : `${p}`));
  return `Each side: ${parts.join(' + ')} lb (bar ${cfg.bar} lb)${r.left > 0 ? `. ${r.left * 2} lb short of exact` : ''}`;
}
