// Glue between the logged food and the menu engine: what was eaten, which dishes were eaten lately, and the meal a menu pick becomes.
import type { Eaten, MenuOption } from './menuCore';
import { dishById } from './menuDishes';
import { bySlot, type MealSlot } from './slotCore';

const DAY = 86_400_000;
type M = { t: number; kcal: number; protein: number | null; slot?: string; dish?: string };

const startOfDay = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };

/** What is already logged in each slot on the day of `dayStart`. Slots with nothing logged are left out. */
export function eatenBySlot(slots: MealSlot[], meals: M[], dayStart: number): Record<string, Eaten> {
  const day = meals.filter((m) => m.t >= dayStart && m.t < dayStart + DAY);
  const out: Record<string, Eaten> = {};
  for (const [id, list] of Object.entries(bySlot(slots, day))) {
    if (!list.length) continue;
    out[id] = { kcal: list.reduce((a, m) => a + m.kcal, 0), protein: Math.round(list.reduce((a, m) => a + (m.protein ?? 0), 0)) };
  }
  return out;
}

/** Dish id to how many days ago it was last eaten (0 is today). Only meals logged from the menu carry a dish id. */
export function recentDishes(meals: M[], now: number, days = 14): Record<string, number> {
  const out: Record<string, number> = {};
  const today = startOfDay(now);
  for (const m of meals) {
    if (!m.dish || m.t > now) continue;
    const ago = Math.round((today - startOfDay(m.t)) / DAY);
    if (ago < 0 || ago > days) continue;
    if (!(m.dish in out) || ago < out[m.dish]) out[m.dish] = ago;
  }
  return out;
}

/** Dishes logged 3 or more times in the last 30 days. They get a small boost. */
export function usualDishes(meals: M[], now: number): string[] {
  const n: Record<string, number> = {};
  for (const m of meals) if (m.dish && m.t <= now && m.t > now - 30 * DAY) n[m.dish] = (n[m.dish] ?? 0) + 1;
  return Object.keys(n).filter((k) => n[k] >= 3);
}

/** When today's workout started, in minutes after midnight. null when there is none yet. */
export function workoutMinOf(session: { startedAt?: number; finishedAt: number | null } | undefined | null): number | null {
  const t = session?.startedAt ?? session?.finishedAt ?? null;
  if (t == null) return null;
  const d = new Date(t);
  return d.getHours() * 60 + d.getMinutes();
}

/** How much to eat, in words: "1.5 × 1 plate, plus 2 rotis". */
export function portionText(o: MenuOption): string {
  const base = o.servings === 1 ? o.dish.serving : `${o.servings} × ${o.dish.serving}`;
  const sides = o.sides.map((s) => `${s.count} ${s.dish.name.toLowerCase()}`);
  return sides.length ? `${base}, plus ${sides.join(' and ')}` : base;
}
/** The meal that gets logged when you tap "Log this" on a pick. */
export function mealFromOption(o: MenuOption, slotId: string, t: number): { id: string; t: number; name: string; kcal: number; protein: number; slot: string; dish: string } {
  const sideNames = o.sides.map((s) => (s.count > 1 ? `${s.count} ${s.dish.name.toLowerCase()}` : s.dish.name.toLowerCase()));
  const name = `${o.dish.name}${o.servings !== 1 ? ` ×${o.servings}` : ''}${sideNames.length ? ` + ${sideNames.join(', ')}` : ''}`;
  return { id: `m${t}`, t, name, kcal: o.kcal, protein: Math.round(o.protein), slot: slotId, dish: o.dish.id };
}

export const dishName = (id: string) => dishById(id)?.name ?? id;

/** The same pick with a different number of servings of the main dish. Sides stay as they are. */
export function rescale(o: MenuOption, servings: number): MenuOption {
  const sv = Math.min(3, Math.max(0.25, Math.round(servings * 4) / 4));
  const sideKcal = o.sides.reduce((a, s) => a + s.kcal, 0);
  const sideProt = o.sides.reduce((a, s) => a + s.protein, 0);
  return { ...o, servings: sv, kcal: Math.round(o.dish.kcal * sv + sideKcal), protein: Math.round((o.dish.protein * sv + sideProt) * 10) / 10 };
}
