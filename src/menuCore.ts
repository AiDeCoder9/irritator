// The meal menu engine. Pure: it takes the day's targets, the user's slots and food preferences and what they ate lately,
// and returns 4 options per meal slot, sized to fit. No storage, no randomness except a seed, so it can be tested alone.
// Plan: claude/irritator-meal-feature-plan-2026-12-17.md

import { FoodPrefs, dishAllowed } from './dietCore';
import type { Goal } from './foodCore';
import { MENU_DISHES, MealPart, MenuDish } from './menuDishes';
import type { MealSlot } from './slotCore';

export const OPTIONS_PER_SLOT = 4;
/** The first pick of each slot should add up to the day's calories within this much. */
export const DAY_TOLERANCE = 0.1;

export type Eaten = { kcal: number; protein: number };
export type MenuInput = {
  /** The day's targets. protein null means no protein target. */
  kcal: number;
  protein: number | null;
  goal: Goal;
  slots: MealSlot[];
  prefs: FoodPrefs;
  /** What was already logged in each slot (by slot id). A slot with something logged gets no options and the rest re-balance. */
  eaten?: Record<string, Eaten>;
  /** Dish id to how many days ago it was eaten (0 is today). Recent dishes are pushed down. */
  recent?: Record<string, number>;
  /** Dish ids of meals the person logs again and again. A small boost. */
  usual?: string[];
  /** Dish ids already picked on other days of the same plan. The best pick never repeats them. */
  used?: string[];
  /** Dish ids that must not appear. Shuffle uses this so the new options differ from the ones shown. */
  exclude?: string[];
  /** When the workout is, in minutes after midnight, if known. The slot after it gets more protein and a tag. */
  workoutMin?: number | null;
  /** How hard the session is. A heavy day puts more into the meal after it. */
  load?: Load;
  /** Changes the choice. Shuffle adds one. */
  seed: number;
  /** True when health answers hide food numbers. Nothing is built. */
  hide?: boolean;
  /** Where the dishes come from. Only tests change this. */
  pool?: MenuDish[];
};

export type Load = 'light' | 'normal' | 'heavy';

/** Something added to a main dish to fill the meal, such as 2 rotis or a cup of rice. */
export type Side = { dish: MenuDish; count: number; kcal: number; protein: number };
/** kcal and protein include the sides. */
export type MenuOption = { dish: MenuDish; servings: number; sides: Side[]; kcal: number; protein: number; reason: string | null; liked: boolean };
export type MenuSlot = {
  slot: MealSlot;
  part: MealPart;
  afterWorkout: boolean;
  /** The meal 30 minutes to 3 hours before the workout. Smaller, so it sits well. */
  beforeWorkout: boolean;
  logged: boolean;
  budget: { kcal: number; protein: number | null };
  options: MenuOption[];
  /** Fewer than 4 dishes fit the filters. The screen says so and offers "Change filters". */
  short: boolean;
};
export type DayMenu = {
  hidden: boolean;
  slots: MenuSlot[];
  kcal: number;
  protein: number;
  onTarget: boolean;
  /** Said when there is no meal before the workout, such as an early morning session. */
  tip: string | null;
};

/* ---------- small helpers ---------- */

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hashOf = (s: string) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);

/** Which part of the day a slot is, from its name first and its time second. */
export function partOf(slot: MealSlot): MealPart {
  const n = slot.name.toLowerCase();
  if (/breakfast|morning/.test(n)) return 'breakfast';
  if (/snack|tea|supper|late night/.test(n)) return 'snack';
  return slot.minutes < 10 * 60 + 30 ? 'breakfast' : 'main';
}
const SHARE: Record<MealPart, number> = { breakfast: 0.25, main: 0.35, snack: 0.12 };
const STEP: Record<MealPart, number> = { breakfast: 0.25, main: 0.25, snack: 0.5 };
/** A plate is never doubled: a bigger meal gets a side instead. */
const RANGE: Record<MealPart, [number, number]> = { breakfast: [0.75, 1.5], main: [0.75, 1.5], snack: [1, 3] };
/** No single meal goes over this much protein. */
export const MAX_MEAL_PROTEIN = 60;
const PROTEIN_WEIGHT: Record<Goal, number> = { build: 1.2, lose: 1.2, maintain: 0.8 };

/** The first slot that starts at or after the workout, when there is one. */
function afterWorkoutId(slots: MealSlot[], workoutMin: number | null | undefined): string | null {
  if (workoutMin == null) return null;
  const s = slots.filter((x) => partOf(x) !== 'snack').find((x) => x.minutes >= workoutMin);
  return s ? s.id : null;
}
/** The slot 30 minutes to 3 hours before the workout. A real meal wins over a snack, and the closest one wins. */
export function beforeWorkoutId(slots: MealSlot[], workoutMin: number | null | undefined): string | null {
  if (workoutMin == null) return null;
  const inWindow = slots.filter((x) => x.minutes <= workoutMin - 30 && x.minutes >= workoutMin - 180);
  const pick = (list: MealSlot[]) => list.sort((a, b) => b.minutes - a.minutes)[0];
  const meal = pick(inWindow.filter((x) => partOf(x) !== 'snack'));
  const any = meal ?? pick(inWindow);
  return any ? any.id : null;
}
/** More goes into the meal after the workout when the session was hard. */
const AFTER_SHARE: Record<Load, number> = { light: 1.1, normal: 1.15, heavy: 1.3 };
const AFTER_PROTEIN: Record<Load, number> = { light: 1.15, normal: 1.3, heavy: 1.5 };
/** Within 90 minutes of training the meal is kept small. */
const PRE_SMALL_MIN = 90;
const PRE_TIP = 'Have something small 45 to 60 minutes before you train, such as a banana, toast or a few dates. Eat your full meal after.';

/** How much to push a dish down for being eaten lately. */
function recencyPenalty(days: number | undefined): number {
  if (days == null) return 0;
  if (days <= 1) return 0.6;
  if (days <= 3) return 0.4;
  if (days <= 7) return 0.2;
  if (days <= 14) return 0.08;
  return 0;
}
/** The main thing a dish is built on, so four options are not all chicken. */
const mainOf = (d: MenuDish) => d.meat[0] ?? d.ingredients[0] ?? d.name;

type Cand = { dish: MenuDish; servings: number; sides: Side[]; kcal: number; protein: number; score: number };

const hasAny = (d: MenuDish, words: string[]) => d.ingredients.some((i) => words.some((w) => i.includes(w)));
/** A side that would double up on what the main already has (rice with rice) is skipped. */
const NO_SIDE = ['yoghurt', 'yogurt', 'curd', 'milk', 'oats', 'fruit', 'mixed fruit', 'honey', 'banana', 'berries', 'granola', 'semolina', 'flattened rice', 'wheat wrap', 'sprouts'];
function sideFits(side: MenuDish, main: MenuDish): boolean {
  // Sweet, dairy and light breakfast bowls stand alone, and idli or dosa never go next to a curry or a plate of rice.
  if (hasAny(main, NO_SIDE)) return false;
  if (side.id === 'd-dosa' || side.id === 'd-idli') return false;
  if (hasAny(side, ['rice']) && hasAny(main, ['rice', 'noodles', 'penne', 'quinoa', 'beaten rice'])) return false;
  if (hasAny(side, ['wheat flour']) && hasAny(main, ['wheat', 'bread', 'noodles', 'flour'])) return false;
  if (hasAny(side, ['lentils']) && hasAny(main, ['lentils', 'chickpeas', 'beans', 'dal'])) return false;
  if ((side.id === 'd-dosa' || side.id === 'd-idli') && hasAny(main, ['rice', 'lentils', 'wheat', 'bread'])) return false;
  return true;
}
const SIDE_MAX: Record<string, number> = { 'd-roti-or-chapati': 3, 'd-cooked-rice': 2, 'd-dosa': 2, 'd-idli': 2 };

/** When the main dish is smaller than the slot, add the side that closes the gap best. */
function withSide(input: MenuInput, main: MenuDish, kcal: number, protein: number, budgetKcal: number, part: MealPart, r: () => number): { sides: Side[]; kcal: number; protein: number } {
  const gap = budgetKcal - kcal;
  if (part === 'snack' || gap < budgetKcal * 0.2) return { sides: [], kcal, protein };
  const pool = (input.pool ?? MENU_DISHES).filter((d) => d.kind === 'side' && d.parts.includes(part) && dishAllowed(d, input.prefs) && sideFits(d, main));
  let best: { side: Side; miss: number } | null = null;
  for (const d of pool) {
    for (let n = 1; n <= (SIDE_MAX[d.id] ?? 1); n++) {
      const miss = Math.abs(gap - d.kcal * n) + r() * 25;
      if (!best || miss < best.miss) best = { side: { dish: d, count: n, kcal: d.kcal * n, protein: Math.round(d.protein * n * 10) / 10 }, miss };
    }
  }
  if (!best || best.miss >= gap) return { sides: [], kcal, protein };
  return { sides: [best.side], kcal: kcal + best.side.kcal, protein: Math.round((protein + best.side.protein) * 10) / 10 };
}

function candidates(input: MenuInput, part: MealPart, budgetKcal: number, budgetProtein: number | null, afterWorkout: boolean, small: boolean, r: () => number, taken: Set<string>): Cand[] {
  const pool = input.pool ?? MENU_DISHES;
  const [lo, hiFull] = RANGE[part];
  const hi = small ? Math.min(hiFull, 1) : hiFull;
  const step = STEP[part];
  const w = PROTEIN_WEIGHT[input.goal] * (afterWorkout ? AFTER_PROTEIN[input.load ?? 'normal'] : small ? 0.7 : 1);
  const out: Cand[] = [];
  for (const dish of pool) {
    if (!dish.parts.includes(part)) continue;
    if (part === 'snack' ? !(dish.kind === 'snack' || dish.kind === 'drink') : dish.kind !== 'meal') continue;
    if (!dishAllowed(dish, input.prefs)) continue;
    if (taken.has(dish.id) || input.exclude?.includes(dish.id)) continue;
    const servings = Math.min(hi, Math.max(lo, Math.round(budgetKcal / dish.kcal / step) * step));
    const mainKcal = Math.round(dish.kcal * servings);
    const mainProt = Math.round(dish.protein * servings * 10) / 10;
    const { sides, kcal, protein } = withSide(input, dish, mainKcal, mainProt, budgetKcal, part, r);
    const miss = Math.abs(kcal - budgetKcal) / Math.max(budgetKcal, 1);
    if (miss > 0.3) continue; // too far from what this slot needs, even with a side
    if (protein > MAX_MEAL_PROTEIN) continue;
    let score = 1 - miss;
    if (budgetProtein && budgetProtein > 0) {
      score += w * Math.min(1, protein / budgetProtein);
      if (protein > budgetProtein * 1.5) score -= 0.2; // far more protein than the slot needs
    }
    if (input.goal === 'lose' && kcal > budgetKcal) score -= 0.15; // never nudge over the budget when losing
    if (input.prefs.marks[dish.id] === 'like') score += 0.25;
    if (input.usual?.includes(dish.id)) score += 0.1;
    score -= recencyPenalty(input.recent?.[dish.id]);
    score += (r() - 0.5) * 0.16; // a little variety, steady for a given seed
    out.push({ dish, servings, sides, kcal, protein, score });
  }
  return out.sort((a, b) => b.score - a.score);
}

/** Take the top options, but do not let them all be built on the same main thing. */
function pickOptions(c: Cand[], n: number, preferNot: Set<string>): Cand[] {
  const chosen: Cand[] = [];
  const rest = [...c];
  const mains = new Map<string, number>();
  while (chosen.length < n && rest.length) {
    let bi = 0;
    let bs = -Infinity;
    rest.forEach((x, i) => {
      const s = x.score - 0.15 * (mains.get(mainOf(x.dish)) ?? 0) - (chosen.length === 0 && preferNot.has(x.dish.id) ? 0.5 : 0);
      if (s > bs) {
        bs = s;
        bi = i;
      }
    });
    const [x] = rest.splice(bi, 1);
    chosen.push(x);
    mains.set(mainOf(x.dish), (mains.get(mainOf(x.dish)) ?? 0) + 1);
  }
  return chosen;
}

/* ---------- the day ---------- */

export function buildDay(input: MenuInput): DayMenu {
  if (input.hide) return { hidden: true, slots: [], kcal: 0, protein: 0, onTarget: false, tip: null };
  const slots = [...input.slots].sort((a, b) => a.minutes - b.minutes);
  const eaten = input.eaten ?? {};
  const awId = afterWorkoutId(slots, input.workoutMin);
  const bwId = beforeWorkoutId(slots, input.workoutMin);
  const smallPre = (s: MealSlot) => s.id === bwId && (input.workoutMin ?? 0) - s.minutes <= PRE_SMALL_MIN;
  const eatenKcal = Object.values(eaten).reduce((a, e) => a + e.kcal, 0);
  const eatenProt = Object.values(eaten).reduce((a, e) => a + e.protein, 0);
  let remKcal = input.kcal - eatenKcal;
  let remProt = input.protein == null ? null : input.protein - eatenProt;
  const open = slots.filter((s) => !eaten[s.id]);
  const shareOf = (s: MealSlot) => SHARE[partOf(s)] * (s.id === awId ? AFTER_SHARE[input.load ?? 'normal'] : smallPre(s) ? 0.6 : 1);
  let shareLeft = open.reduce((a, s) => a + shareOf(s), 0);

  const used = new Set(input.used ?? []);
  const takenToday = new Set<string>();
  const out: MenuSlot[] = [];
  let pickedKcal = eatenKcal;
  let pickedProt = eatenProt;

  for (const slot of slots) {
    const part = partOf(slot);
    const afterWorkout = slot.id === awId;
    const beforeWorkout = slot.id === bwId;
    const e = eaten[slot.id];
    if (e) {
      out.push({ slot, part, afterWorkout, beforeWorkout, logged: true, budget: { kcal: e.kcal, protein: e.protein }, options: [], short: false });
      continue;
    }
    const share = shareOf(slot) / (shareLeft || 1);
    const budgetKcal = Math.max(0, Math.round(remKcal * share));
    const budgetProt = remProt == null ? null : Math.max(0, Math.round(remProt * share));
    shareLeft -= shareOf(slot);
    if (budgetKcal < 80) {
      out.push({ slot, part, afterWorkout, beforeWorkout, logged: false, budget: { kcal: budgetKcal, protein: budgetProt }, options: [], short: true });
      continue;
    }
    const r = rng(input.seed * 7919 + hashOf(slot.id));
    // A dish shown in one slot is not shown again in another slot the same day, unless that leaves too few.
    let cands = candidates(input, part, budgetKcal, budgetProt, afterWorkout, smallPre(slot), r, takenToday);
    if (cands.length < OPTIONS_PER_SLOT) cands = candidates(input, part, budgetKcal, budgetProt, afterWorkout, smallPre(slot), r, new Set());
    const picks = pickOptions(cands, OPTIONS_PER_SLOT, used);
    const options: MenuOption[] = picks.map((p) => ({ dish: p.dish, servings: p.servings, sides: p.sides, kcal: p.kcal, protein: p.protein, reason: p.dish.good, liked: input.prefs.marks[p.dish.id] === 'like' }));
    for (const o of options) takenToday.add(o.dish.id);
    if (options[0]) {
      remKcal -= options[0].kcal;
      if (remProt != null) remProt -= options[0].protein;
      pickedKcal += options[0].kcal;
      pickedProt += options[0].protein;
    }
    out.push({ slot, part, afterWorkout, beforeWorkout, logged: false, budget: { kcal: budgetKcal, protein: budgetProt }, options, short: options.length < OPTIONS_PER_SLOT });
  }
  return { hidden: false, slots: out, kcal: Math.round(pickedKcal), protein: Math.round(pickedProt), onTarget: Math.abs(pickedKcal - input.kcal) <= input.kcal * DAY_TOLERANCE, tip: input.workoutMin != null && !bwId && input.workoutMin < 11 * 60 ? PRE_TIP : null };
}

/** Another set of options for one slot: the same budget with a new seed, leaving out what is shown now. */
export function shuffleSlot(input: MenuInput, slotId: string, shownIds: string[]): MenuSlot | null {
  const find = (i: MenuInput) => buildDay(i).slots.find((s) => s.slot.id === slotId) ?? null;
  const next = { ...input, seed: input.seed + 1 };
  const fresh = find({ ...next, exclude: [...(input.exclude ?? []), ...shownIds] });
  // Too few new dishes left: start over with the full list rather than show fewer options.
  return fresh && fresh.options.length >= OPTIONS_PER_SLOT ? fresh : find(next);
}

/* ---------- the week ---------- */

export type WeekDay = { dayStart: number; kcal: number; protein: number | null; workoutMin?: number | null; load?: Load; eaten?: Record<string, Eaten> };
/** Days in order. The best pick of one day is not the best pick of another, so the week does not repeat itself. */
export function buildWeek(base: Omit<MenuInput, 'kcal' | 'protein' | 'workoutMin' | 'load' | 'eaten' | 'seed'>, days: WeekDay[], seed: number): DayMenu[] {
  const used = [...(base.used ?? [])];
  return days.map((d, i) => {
    const menu = buildDay({ ...base, kcal: d.kcal, protein: d.protein, workoutMin: d.workoutMin ?? null, load: d.load, eaten: d.eaten, seed: seed + i * 13, used });
    for (const s of menu.slots) if (s.options[0]) used.push(s.options[0].dish.id);
    return menu;
  });
}
