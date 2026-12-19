// Session-RPE load: minutes times how hard it felt (1 to 10). A simple, well-studied load number. Pure.
import type { SportEntry } from './sportLogCore';

/** Load of one entry, in arbitrary units. No rating counts as a moderate 5. */
export const loadOf = (e: Pick<SportEntry, 'minutes' | 'rpe'>) => Math.round(e.minutes * (e.rpe ?? 5));

const dayMs = 86_400_000;
const atNoon = (d: string) => new Date(`${d}T12:00:00`).getTime();
export const dateOf = (ms: number) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/** Monday of the week that holds `date`. */
export function weekStart(date: string): string {
  const t = new Date(`${date}T12:00:00`);
  const back = (t.getDay() + 6) % 7;
  return dateOf(t.getTime() - back * dayMs);
}

/** Load per week for the last `weeks` weeks, oldest first, ending with the week that holds `today`. */
export function weeklyLoad(entries: SportEntry[], today: string, weeks = 8): { week: string; load: number; minutes: number; n: number }[] {
  const end = atNoon(weekStart(today));
  const out = Array.from({ length: weeks }, (_, k) => ({ week: dateOf(end - (weeks - 1 - k) * 7 * dayMs), load: 0, minutes: 0, n: 0 }));
  const idx = new Map(out.map((w, k) => [w.week, k]));
  for (const e of entries) {
    const k = idx.get(weekStart(e.date));
    if (k == null) continue;
    out[k].load += loadOf(e);
    out[k].minutes += e.minutes;
    out[k].n += 1;
  }
  return out;
}

/** This week against the average of the 4 weeks before it. Shown as a trend only: no alarms. */
export function loadTrend(entries: SportEntry[], today: string): { thisWeek: number; avg4: number; change: number | null } {
  const w = weeklyLoad(entries, today, 5);
  const thisWeek = w[4].load;
  const avg4 = Math.round(w.slice(0, 4).reduce((a, x) => a + x.load, 0) / 4);
  return { thisWeek, avg4, change: avg4 > 0 ? Math.round(((thisWeek - avg4) / avg4) * 100) : null };
}
