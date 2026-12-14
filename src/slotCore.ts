// Meal slots: your own meal names and times, a suggestion to start from, and the meals you usually eat in each. Pure, so it can be tested alone.
// Design: claude/irritator-meal-page-redesign-design.md
export type MealSlot = { id: string; name: string; minutes: number };
type MealLike = { id?: string; t: number; name: string; kcal: number; protein: number | null; slot?: string };
type SavedLike = { name: string; kcal: number; protein: number | null };

export const MAX_SLOTS = 5;
const DAY = 86_400_000;
const WEEKDAY = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];

export const minutesOf = (t: number) => {
  const d = new Date(t);
  return d.getHours() * 60 + d.getMinutes();
};

/** A name for a time of day, used when a slot has no name of its own. */
export function nameFor(minutes: number): string {
  if (minutes < 4 * 60) return 'Late night';
  if (minutes < 11 * 60) return 'Breakfast';
  if (minutes < 15 * 60 + 30) return 'Lunch';
  if (minutes < 18 * 60) return 'Evening snack';
  return 'Dinner';
}

export const defaultSlots = (): MealSlot[] => [
  { id: 'breakfast', name: 'Breakfast', minutes: 8 * 60 },
  { id: 'lunch', name: 'Lunch', minutes: 13 * 60 },
  { id: 'dinner', name: 'Dinner', minutes: 20 * 60 },
];

/** Sorted by time, at most MAX_SLOTS, names trimmed and non-empty, times inside the day. Ids stay unique. */
export function normalizeSlots(slots: MealSlot[]): MealSlot[] {
  const seen = new Set<string>();
  const out: MealSlot[] = [];
  for (const s of slots) {
    const name = s.name.trim().slice(0, 20);
    if (!name || !(s.minutes >= 0 && s.minutes < 1440)) continue;
    let id = s.id || `s${out.length}`;
    while (seen.has(id)) id += 'x';
    seen.add(id);
    out.push({ id, name, minutes: Math.round(s.minutes) });
  }
  return out.sort((a, b) => a.minutes - b.minutes).slice(0, MAX_SLOTS);
}

const round15 = (m: number) => Math.round(m / 15) * 15;

export type Suggestion = { slots: MealSlot[]; from: 'reminders' | 'meals' | 'default' };

/** Slots to offer the first time: your reminder times, else when you actually eat, else Breakfast, Lunch and Dinner. */
export function suggestSlots(meals: { t: number }[], remind: { enabled: boolean; times: number[] }, now: number): Suggestion {
  if (remind.enabled && remind.times.length) {
    const names = new Map<string, number>();
    const slots = [...remind.times].sort((a, b) => a - b).map((m, i) => {
      let name = nameFor(m);
      const n = (names.get(name) ?? 0) + 1;
      names.set(name, n);
      if (n > 1) name = `${name} ${n}`;
      return { id: `r${i}`, name, minutes: m };
    });
    return { slots: normalizeSlots(slots), from: 'reminders' };
  }
  const recent = meals.filter((m) => m.t >= now - 30 * DAY && m.t <= now);
  if (recent.length >= 6) {
    const mins = recent.map((m) => minutesOf(m.t)).sort((a, b) => a - b);
    const clusters: number[][] = [];
    for (const m of mins) {
      const last = clusters[clusters.length - 1];
      if (last && m - last[last.length - 1] <= 90) last.push(m);
      else clusters.push([m]);
    }
    const strong = clusters.filter((c) => c.length >= 3).sort((a, b) => b.length - a.length).slice(0, MAX_SLOTS);
    if (strong.length >= 2) {
      const names = new Map<string, number>();
      const slots = strong
        .map((c) => round15(c[Math.floor(c.length / 2)]))
        .sort((a, b) => a - b)
        .map((m, i) => {
          let name = nameFor(m);
          const n = (names.get(name) ?? 0) + 1;
          names.set(name, n);
          if (n > 1) name = `${name} ${n}`;
          return { id: `m${i}`, name, minutes: m };
        });
      return { slots: normalizeSlots(slots), from: 'meals' };
    }
  }
  return { slots: defaultSlots(), from: 'default' };
}

/** The slot a time of day falls in: the nearest one at or before it. Before the first slot it is the first. Null when there are no slots. */
export function slotAt(slots: MealSlot[], t: number): MealSlot | null {
  if (!slots.length) return null;
  const sorted = [...slots].sort((a, b) => a.minutes - b.minutes);
  const m = minutesOf(t);
  let hit = sorted[0];
  for (const s of sorted) if (s.minutes <= m) hit = s;
  return hit;
}

/** The slot a meal belongs to: the one it was added to, if it still exists, else the one its time falls in. */
export function slotOfMeal(slots: MealSlot[], meal: { t: number; slot?: string }): MealSlot | null {
  const own = meal.slot ? slots.find((s) => s.id === meal.slot) : null;
  return own ?? slotAt(slots, meal.t);
}

/** Meals grouped by slot id, in the order eaten. */
export function bySlot<M extends { t: number; slot?: string }>(slots: MealSlot[], meals: M[]): Record<string, M[]> {
  const out: Record<string, M[]> = {};
  for (const s of slots) out[s.id] = [];
  for (const m of [...meals].sort((a, b) => a.t - b.t)) {
    const s = slotOfMeal(slots, m);
    if (s) out[s.id].push(m);
  }
  return out;
}

export type Usual = { name: string; kcal: number; protein: number | null; count: number; sameDay: number; why: string };

/** The meals you usually have in a slot: the same weekday first, then how often. Saved meals fill the rest. */
export function usualFor(meals: MealLike[], saved: SavedLike[], slots: MealSlot[], slotId: string, now: number, limit = 6): Usual[] {
  const weekday = new Date(now).getDay();
  const map = new Map<string, { m: MealLike; count: number; sameDay: number }>();
  for (const m of [...meals].sort((a, b) => a.t - b.t)) {
    if (m.t < now - 30 * DAY || m.t > now) continue;
    if (slotOfMeal(slots, m)?.id !== slotId) continue;
    const k = m.name.trim().toLowerCase();
    const cur = map.get(k);
    const same = new Date(m.t).getDay() === weekday ? 1 : 0;
    map.set(k, { m, count: (cur?.count ?? 0) + 1, sameDay: (cur?.sameDay ?? 0) + same });
  }
  const out: Usual[] = [...map.values()]
    .sort((a, b) => (b.sameDay > 0 ? 1 : 0) - (a.sameDay > 0 ? 1 : 0) || b.count * 3 + b.sameDay * 2 - (a.count * 3 + a.sameDay * 2) || b.m.t - a.m.t)
    .map((x) => ({
      name: x.m.name,
      kcal: x.m.kcal,
      protein: x.m.protein,
      count: x.count,
      sameDay: x.sameDay,
      why: x.sameDay >= 2 ? `Often on ${WEEKDAY[weekday]}` : x.count >= 5 ? 'Most days' : x.count >= 2 ? 'Often' : 'Sometimes',
    }));
  for (const s of saved) {
    if (out.length >= limit) break;
    if (out.some((u) => u.name.trim().toLowerCase() === s.name.trim().toLowerCase())) continue;
    out.push({ name: s.name, kcal: s.kcal, protein: s.protein, count: 0, sameDay: 0, why: 'Saved' });
  }
  return out.slice(0, limit);
}

export const slotKcal = (meals: { kcal: number }[]) => meals.reduce((a, m) => a + m.kcal, 0);
