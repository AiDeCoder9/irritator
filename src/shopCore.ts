// The monthly shopping list. Pure: the meal engine plans the month, this file turns the plan into a list of things to buy and
// handles the edits a person makes. No storage, so it can be tested alone.
// Plan: claude/irritator-shopping-list-plan-2026-12-18.md  Design: claude/irritator-shopping-list-design-2026-12-18.md

import { Allergen, Diet, FoodPrefs, dishAllowed } from './dietCore';
import type { Goal } from './foodCore';
import { WeekDay, buildWeek, partOf } from './menuCore';
import { MENU_DISHES, MealPart, MenuDish, dishById } from './menuDishes';
import { GROUPS, Item, itemByKey, linesOf } from './shopData';
import type { MealSlot } from './slotCore';

/* ---------- the plan ---------- */

/** One dish planned for one meal slot on one day, with the sides that go with it (such as 2 rotis). */
export type Planned = { slot: string; dish: string; servings: number; sides: { dish: string; count: number }[] };
export type DayPlan = { day: number; picks: Planned[] };
/** What the person did to one line of the list. Lines are keyed by item, and fresh items by item and week: "rice", "tomato@2". */
export type Mark = { bought?: boolean; home?: boolean; removed?: boolean; qty?: number };
export type Custom = { id: string; name: string; qty: string; bought: boolean };
/** What the plan was built around, shown as chips and kept so a past month can be shown as it was. */
export type Snap = { diet: Diet; goal: Goal; gymDays: number; allergens: Allergen[] };

export type MonthPlan = {
  /** "2027-01" */
  month: string;
  /** A draft is not on the Food screen as a list yet. The person confirms it first. */
  status: 'draft' | 'confirmed';
  createdAt: number;
  days: DayPlan[];
  /** Dishes the person dropped this month. Next month's plan leaves them out. */
  dropped: string[];
  marks: Record<string, Mark>;
  custom: Custom[];
  snap: Snap;
  /** Dishes left out on purpose this month because they were eaten a lot last month. */
  resting: string[];
};

/** `remind`: a notification on the 1st of each month. Off until the person turns it on. */
export type ShopStore = { plans: Record<string, MonthPlan>; remind: boolean };
export const emptyStore = (): ShopStore => ({ plans: {}, remind: false });
/** A year of lists is kept. */
export const KEEP_MONTHS = 12;

/* ---------- months ---------- */

export const monthKeyOf = (ts: number) => {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};
export function parseMonth(key: string): { year: number; month0: number } {
  const [y, m] = key.split('-').map(Number);
  return { year: y, month0: m - 1 };
}
export const daysInMonth = (key: string) => {
  const { year, month0 } = parseMonth(key);
  return new Date(year, month0 + 1, 0).getDate();
};
export const nextMonthKey = (key: string) => {
  const { year, month0 } = parseMonth(key);
  return monthKeyOf(new Date(year, month0 + 1, 1).getTime());
};
export const prevMonthKey = (key: string) => {
  const { year, month0 } = parseMonth(key);
  return monthKeyOf(new Date(year, month0 - 1, 1).getTime());
};
export const monthName = (key: string) => {
  const { year, month0 } = parseMonth(key);
  return new Date(year, month0, 1).toLocaleDateString('en-GB', { month: 'long' });
};
/** The start of each day of the month, local time, noon-safe against clock changes. */
export function monthDayStarts(key: string): number[] {
  const { year, month0 } = parseMonth(key);
  return Array.from({ length: daysInMonth(key) }, (_, i) => new Date(year, month0, i + 1).getTime());
}
/** Weeks in the list: days 1 to 7 are week 1, and so on. The last week can be short. */
export const weeksIn = (plan: MonthPlan) => Math.max(1, Math.ceil(plan.days.length / 7));

/* ---------- building the month ---------- */

/** The plan repeats a two-week pattern, so the same few dishes come round and the list does not sprawl. */
export const TEMPLATE_DAYS = 14;
/** How many different dishes a month uses for each part of the day. A soft limit: it keeps lists short. */
export const POOL_CAP: Record<MealPart, number> = { breakfast: 3, main: 6, snack: 3 };
/** At least this many dishes rest each month. */
const REST_MIN = 3;
/** A pooled dish is only used when its calories are within this much of what the slot needs. */
const POOL_NEAR = 0.12;

export type BuildInput = {
  month: string;
  slots: MealSlot[];
  prefs: FoodPrefs;
  goal: Goal;
  /** One entry per day of the month, in order: that day's calories and protein, and when and how hard the training is. */
  days: WeekDay[];
  /** Last month's plan. Its most-eaten dishes rest and what the person dropped stays off. */
  prev?: MonthPlan | null;
  recent?: Record<string, number>;
  usual?: string[];
  /** True when health answers hide food numbers. Nothing is planned. */
  hide?: boolean;
  now: number;
  snap: Snap;
};

/** How many days each dish is on in a plan, for the main dishes only. */
function dishCounts(plan: MonthPlan): Map<string, number> {
  const n = new Map<string, number>();
  for (const d of plan.days) for (const p of d.picks) n.set(p.dish, (n.get(p.dish) ?? 0) + 1);
  return n;
}

/** Dishes that rest this month: the half of last month's dishes that were eaten most, unless the person likes them. */
function restFrom(prev: MonthPlan | null | undefined, prefs: FoodPrefs): string[] {
  if (!prev) return [];
  const counts = [...dishCounts(prev)];
  const take = Math.max(REST_MIN, Math.ceil(counts.length / 2));
  return counts
    .filter(([id]) => prefs.marks[id] !== 'like')
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
    .slice(0, take)
    .map(([id]) => id);
}

/**
 * Plans a month with the meal engine: the same sizing, diet, allergy and training rules as the Food menu, for a two-week pattern
 * that is repeated. The month seeds the choice, so every month differs, and what rested or was dropped last month stays out of the way.
 */
export function buildMonthPlan(inp: BuildInput): MonthPlan {
  const plan: MonthPlan = { month: inp.month, status: 'draft', createdAt: inp.now, days: [], dropped: [], marks: {}, custom: [], snap: inp.snap, resting: [] };
  const n = inp.days.length;
  if (inp.hide || n === 0) return plan;
  const { year, month0 } = parseMonth(inp.month);
  const seed = year * 12 + month0;
  const rest = restFrom(inp.prev, inp.prefs);
  const recent = { ...(inp.recent ?? {}) };
  for (const id of rest) recent[id] = Math.min(recent[id] ?? 1, 1);
  const tpl = inp.days.slice(0, Math.min(TEMPLATE_DAYS, n));
  const make = (exclude: string[]) => buildWeek({ goal: inp.goal, slots: inp.slots, prefs: inp.prefs, recent, usual: inp.usual, exclude }, tpl, seed * 31 + 7);
  const gap = (ms: ReturnType<typeof make>) => ms.some((m) => m.slots.some((s) => !s.logged && s.options.length === 0 && s.budget.kcal >= 80));
  const dropped = inp.prev?.dropped ?? [];
  // Resting dishes are left out. If that leaves a meal with nothing to eat (a strict diet and many allergies), they come back.
  let menus = make([...dropped, ...rest]);
  let resting = rest;
  if (gap(menus)) {
    menus = make(dropped);
    resting = [];
  }

  // Rotate through a small pool of dishes per part of the day, so the list stays short and no single dish is every day.
  const pool: Record<MealPart, Map<string, number>> = { breakfast: new Map(), main: new Map(), snack: new Map() };
  const patterns: Planned[][] = menus.map((m) => {
    const picks: Planned[] = [];
    for (const s of m.slots) {
      if (s.logged || s.options.length === 0) continue;
      const pl = pool[s.part];
      const top = s.options[0];
      const near = (o: (typeof s.options)[number]) => Math.abs(o.kcal - s.budget.kcal) <= s.budget.kcal * POOL_NEAR;
      let o = top;
      if (pl.size >= POOL_CAP[s.part] || pl.has(top.dish.id)) {
        // The pool is full, or the best option is already in it: use the pooled option eaten least so far that still fits the slot.
        const fits = s.options.filter((x) => pl.has(x.dish.id) && near(x)).sort((a, b) => (pl.get(a.dish.id) ?? 0) - (pl.get(b.dish.id) ?? 0));
        if (fits.length) o = fits[0];
      }
      pl.set(o.dish.id, (pl.get(o.dish.id) ?? 0) + 1);
      picks.push({ slot: s.slot.id, dish: o.dish.id, servings: o.servings, sides: o.sides.map((x) => ({ dish: x.dish.id, count: x.count })) });
    }
    return picks;
  });
  plan.days = Array.from({ length: n }, (_, i) => ({ day: i + 1, picks: patterns[i % patterns.length].map((p) => ({ ...p, sides: p.sides.map((s) => ({ ...s })) })) }));
  const used = new Set(plan.days.flatMap((d) => d.picks.map((p) => p.dish)));
  plan.resting = resting.filter((id) => !used.has(id));
  return plan;
}

/** Calories in one planned day, from the dishes' own numbers. */
export function dayKcal(day: DayPlan): number {
  let k = 0;
  for (const p of day.picks) {
    k += (dishById(p.dish)?.kcal ?? 0) * p.servings;
    for (const s of p.sides) k += (dishById(s.dish)?.kcal ?? 0) * s.count;
  }
  return Math.round(k);
}

/* ---------- the list ---------- */

export type ShopLine = {
  /** "rice" for a staple, "tomato@2" for a fresh item in week 2. */
  key: string;
  item: Item;
  /** What to buy: the suggestion rounded up to a size you can buy, or the amount the person set. */
  qty: number;
  suggested: number;
  /** The dishes that use it, most often first. times is the number of days. */
  dishes: { dish: string; times: number }[];
  /** The week of a fresh item, or null for a staple. */
  week: number | null;
  mark: Mark;
};

const roundUp = (qty: number, step: number) => Math.ceil(qty / step - 1e-9) * step;

type Tally = Map<string, { qty: number; dishes: Map<string, number> }>;
/** Raw amounts of every item for the days from to to (inclusive). */
function tally(plan: MonthPlan, from: number, to: number): Tally {
  const t: Tally = new Map();
  const add = (dish: string, mult: number, counted: boolean) => {
    for (const l of linesOf(dish)) {
      const e = t.get(l.item) ?? { qty: 0, dishes: new Map<string, number>() };
      e.qty += l.qty * mult;
      if (counted) e.dishes.set(dish, (e.dishes.get(dish) ?? 0) + 1);
      t.set(l.item, e);
    }
  };
  for (const d of plan.days) {
    if (d.day < from || d.day > to) continue;
    for (const p of d.picks) {
      add(p.dish, p.servings, true);
      for (const s of p.sides) add(s.dish, s.count, true);
    }
  }
  return t;
}

/** The unrounded amount of every item over the days from to to. For tests and for the share text. */
export const rawTotals = (plan: MonthPlan, from: number, to: number): Record<string, number> => Object.fromEntries([...tally(plan, from, to)].map(([k, v]) => [k, v.qty]));

function linesFrom(plan: MonthPlan, t: Tally, week: number | null): ShopLine[] {
  const out: ShopLine[] = [];
  for (const [key, e] of t) {
    const item = itemByKey(key);
    if (!item || (week == null) !== (item.keeps === 'staple')) continue;
    const lineKey = week == null ? key : `${key}@${week}`;
    const suggested = roundUp(e.qty, item.step);
    const mark = plan.marks[lineKey] ?? {};
    const dishes = [...e.dishes].map(([dish, times]) => ({ dish, times })).sort((a, b) => b.times - a.times);
    out.push({ key: lineKey, item, qty: mark.qty ?? suggested, suggested, dishes, week, mark });
  }
  return out.sort((a, b) => GROUPS.indexOf(a.item.group) - GROUPS.indexOf(b.item.group) || (a.item.name < b.item.name ? -1 : 1));
}

/** Staples for the whole month: rice, flour, dal, oil and anything else that keeps. */
export const stapleLines = (plan: MonthPlan): ShopLine[] => linesFrom(plan, tally(plan, 1, 31), null);
/** Fresh food for one week of the month (1 is the first). */
export const freshLines = (plan: MonthPlan, week: number): ShopLine[] => linesFrom(plan, tally(plan, (week - 1) * 7 + 1, week * 7), week);
/** Lines still to buy: not taken off the list and not already at home. */
export const active = (lines: ShopLine[]) => lines.filter((l) => !l.mark.removed && !l.mark.home);
/** Lines taken off because they are already at home. */
export const atHome = (lines: ShopLine[]) => lines.filter((l) => l.mark.home && !l.mark.removed);

/** How many lines are bought out of how many, counting the staples, every week of fresh food and the person's own items. */
export function progressOf(plan: MonthPlan): { bought: number; total: number } {
  const all = [...stapleLines(plan)];
  for (let w = 1; w <= weeksIn(plan); w++) all.push(...freshLines(plan, w));
  const a = active(all);
  return { bought: a.filter((l) => l.mark.bought).length + plan.custom.filter((c) => c.bought).length, total: a.length + plan.custom.length };
}

/** "5 kg", "750 g", "1.5 L", "12 pcs". */
export function qtyText(item: Item, qty: number, imperial = false): string {
  const num = (n: number) => String(Math.round(n * 100) / 100);
  const one = (n: number) => String(Math.round(n * 10) / 10);
  if (item.unit === 'pc') return `${num(qty)} pcs`;
  if (imperial) {
    if (item.unit === 'g') return qty >= 453.6 ? `${one(qty / 453.592)} lb` : `${Math.max(1, Math.round(qty / 28.3495))} oz`;
    return qty >= 946 ? `${one(qty / 946.353)} qt` : `${Math.max(1, Math.round(qty / 29.5735))} fl oz`;
  }
  if (qty >= 1000) return `${num(qty / 1000)} ${item.unit === 'g' ? 'kg' : 'L'}`;
  return `${num(qty)} ${item.unit}`;
}

/** How much the + and - buttons change an amount. Imperial steps are whole pounds, quarter pounds, pints and 4 fl oz. */
export function stepFor(item: Item, imperial = false): number {
  if (!imperial || item.unit === 'pc') return item.step;
  if (item.unit === 'g') return item.step >= 500 ? 453.592 : 113.398;
  return item.step >= 500 ? 473.176 : 118.294;
}

/** The 1st of each of the next months at `hour`, always in the future. Used for the new-month reminder. */
export function nextFirsts(now: number, count: number, hour = 9): number[] {
  const out: number[] = [];
  const d = new Date(now);
  let y = d.getFullYear();
  let m = d.getMonth();
  for (let i = 0; out.length < count && i < 14; i++) {
    const t = new Date(y, m, 1, hour, 0, 0, 0).getTime();
    if (t > now + 60_000) out.push(t);
    m++;
    if (m > 11) { m = 0; y++; }
  }
  return out;
}

/* ---------- editing (every change returns a new plan) ---------- */

export const confirmPlan = (p: MonthPlan): MonthPlan => ({ ...p, status: 'confirmed' });

export function markLine(p: MonthPlan, key: string, patch: Mark): MonthPlan {
  const next: Mark = { ...(p.marks[key] ?? {}), ...patch };
  const marks = { ...p.marks };
  if (!next.bought && !next.home && !next.removed && next.qty == null) delete marks[key];
  else marks[key] = next;
  return { ...p, marks };
}
export const setBought = (p: MonthPlan, key: string, bought: boolean) => markLine(p, key, { bought: bought || undefined });
export const setAtHome = (p: MonthPlan, key: string, home: boolean) => markLine(p, key, { home: home || undefined });
export const removeLine = (p: MonthPlan, key: string) => markLine(p, key, { removed: true });
export const setQty = (p: MonthPlan, key: string, qty: number | null) => markLine(p, key, { qty: qty ?? undefined });

export const addCustom = (p: MonthPlan, id: string, name: string, qty = ''): MonthPlan => {
  const n = name.trim().slice(0, 40);
  return n ? { ...p, custom: [...p.custom, { id, name: n, qty: qty.trim().slice(0, 20), bought: false }] } : p;
};
export const toggleCustom = (p: MonthPlan, id: string): MonthPlan => ({ ...p, custom: p.custom.map((c) => (c.id === id ? { ...c, bought: !c.bought } : c)) });
export const removeCustom = (p: MonthPlan, id: string): MonthPlan => ({ ...p, custom: p.custom.filter((c) => c.id !== id) });

/** Each main dish in the month, with the days it is on and the servings it usually is. */
export type DishRow = { dish: MenuDish; times: number; servings: number };
export function dishRows(plan: MonthPlan): DishRow[] {
  const by = new Map<string, { times: number; servings: number[] }>();
  for (const d of plan.days) for (const p of d.picks) {
    const e = by.get(p.dish) ?? { times: 0, servings: [] };
    e.times++;
    e.servings.push(p.servings);
    by.set(p.dish, e);
  }
  const rows: DishRow[] = [];
  for (const [id, e] of by) {
    const dish = dishById(id);
    if (dish) rows.push({ dish, times: e.times, servings: Math.round((e.servings.reduce((a, b) => a + b, 0) / e.servings.length) * 4) / 4 });
  }
  return rows.sort((a, b) => b.times - a.times || (a.dish.name < b.dish.name ? -1 : 1));
}

/** Takes a dish out of every day. Its ingredients leave the list, and next month's plan leaves it out too. */
export function dropDish(p: MonthPlan, dishId: string): MonthPlan {
  return {
    ...p,
    days: p.days.map((d) => ({ ...d, picks: d.picks.filter((x) => x.dish !== dishId) })),
    dropped: p.dropped.includes(dishId) ? p.dropped : [...p.dropped, dishId],
  };
}
/** Brings a dropped dish back (the plan has the days it was on in `before`). */
export function undoDrop(p: MonthPlan, before: MonthPlan): MonthPlan {
  return { ...p, days: before.days, dropped: before.dropped };
}

const clampServings = (s: number) => Math.min(3, Math.max(0.5, Math.round(s * 4) / 4));

/** Other dishes the person could swap one for: allowed, the same kind and part of the day, not already in the plan, closest in calories first. */
export function swapOptions(p: MonthPlan, dishId: string, prefs: FoodPrefs, limit = 6): MenuDish[] {
  const from = dishById(dishId);
  if (!from) return [];
  const inPlan = new Set(p.days.flatMap((d) => d.picks.map((x) => x.dish)));
  return MENU_DISHES.filter((d) => d.kind === from.kind && d.parts.some((x) => from.parts.includes(x)) && !inPlan.has(d.id) && !p.dropped.includes(d.id) && dishAllowed(d, prefs))
    .sort((a, b) => Math.abs(a.kcal - from.kcal) - Math.abs(b.kcal - from.kcal) || (a.id < b.id ? -1 : 1))
    .slice(0, limit);
}

/** Replaces a dish on every day it is on. The servings change so the calories stay about the same. */
export function swapDish(p: MonthPlan, fromId: string, toId: string): MonthPlan {
  const from = dishById(fromId);
  const to = dishById(toId);
  if (!from || !to || fromId === toId) return p;
  return { ...p, days: p.days.map((d) => ({ ...d, picks: d.picks.map((x) => (x.dish === fromId ? { ...x, dish: toId, servings: clampServings((from.kcal * x.servings) / to.kcal) } : x)) })) };
}

/** Adds a dish on about one day a week, in place of what the slot had. */
export function addDish(p: MonthPlan, dishId: string, slots: MealSlot[]): MonthPlan {
  const dish = dishById(dishId);
  if (!dish || slots.length === 0) return p;
  const sorted = [...slots].sort((a, b) => a.minutes - b.minutes);
  const want = dish.parts[0];
  const slot = (want === 'snack' ? [...sorted].reverse() : sorted).find((s) => partOf(s) === want) ?? sorted[sorted.length - 1];
  const dayNums = new Set([3, 10, 17, 24, 31]);
  return {
    ...p,
    dropped: p.dropped.filter((x) => x !== dishId),
    days: p.days.map((d) => {
      if (!dayNums.has(d.day)) return d;
      const old = d.picks.find((x) => x.slot === slot.id);
      const oldKcal = old ? (dishById(old.dish)?.kcal ?? 0) * old.servings : dish.kcal;
      const pick: Planned = { slot: slot.id, dish: dishId, servings: clampServings(oldKcal / dish.kcal), sides: [] };
      return { ...d, picks: [...d.picks.filter((x) => x.slot !== slot.id), pick] };
    }),
  };
}

/* ---------- what changed since last month ---------- */

export type Changes = { added: string[]; kept: string[]; resting: string[]; stayOff: string[] };
/** Dish ids of what is new this month, what stayed, what rests and what the person dropped last month. */
export function changesFrom(prev: MonthPlan | null | undefined, plan: MonthPlan): Changes {
  const now = new Set(dishCounts(plan).keys());
  const before = new Set(prev ? dishCounts(prev).keys() : []);
  return { added: [...now].filter((x) => !before.has(x)), kept: [...now].filter((x) => before.has(x)), resting: plan.resting, stayOff: prev?.dropped ?? [] };
}

/* ---------- sharing ---------- */

/** Plain text for WhatsApp or notes: the staples, or one week of fresh food. Only what is still to buy. */
export function shareText(plan: MonthPlan, tab: 'staples' | number, imperial = false): string {
  const lines = active(tab === 'staples' ? stapleLines(plan) : freshLines(plan, tab)).filter((l) => !l.mark.bought);
  const title = `${monthName(plan.month)} shopping list${tab === 'staples' ? ', monthly staples' : `, fresh food week ${tab}`} (estimate)`;
  const out = [title, ''];
  let group = '';
  for (const l of lines) {
    if (l.item.group !== group) {
      group = l.item.group;
      out.push(group.toUpperCase());
    }
    out.push(`- ${l.item.name}: ${qtyText(l.item, l.qty, imperial)}`);
  }
  if (tab === 'staples') for (const c of plan.custom.filter((x) => !x.bought)) out.push(`- ${c.name}${c.qty ? `: ${c.qty}` : ''}`);
  return out.join('\n');
}

/* ---------- keeping the store tidy ---------- */

export function savePlan(store: ShopStore, plan: MonthPlan): ShopStore {
  const plans = { ...store.plans, [plan.month]: plan };
  const keys = Object.keys(plans).sort();
  for (const k of keys.slice(0, Math.max(0, keys.length - KEEP_MONTHS))) delete plans[k];
  return { plans, remind: store.remind };
}

/** Reads a saved store safely. Anything wrong is dropped, so an old or damaged save never crashes the app. */
export function normalizeStore(raw: unknown): ShopStore {
  const out = emptyStore();
  if (!raw || typeof raw !== 'object') return out;
  out.remind = (raw as { remind?: unknown }).remind === true;
  const plans = (raw as { plans?: unknown }).plans;
  if (!plans || typeof plans !== 'object') return out;
  for (const [k, v] of Object.entries(plans as Record<string, unknown>)) {
    const p = v as Partial<MonthPlan> | null;
    if (!p || typeof p !== 'object' || !/^\d{4}-\d{2}$/.test(k) || !Array.isArray(p.days) || !p.snap) continue;
    out.plans[k] = {
      month: k,
      status: p.status === 'confirmed' ? 'confirmed' : 'draft',
      createdAt: typeof p.createdAt === 'number' ? p.createdAt : 0,
      days: p.days.filter((d) => d && typeof d.day === 'number' && Array.isArray(d.picks)).map((d) => ({ day: d.day, picks: d.picks.filter((x) => x && typeof x.dish === 'string' && typeof x.servings === 'number').map((x) => ({ slot: String(x.slot), dish: x.dish, servings: x.servings, sides: Array.isArray(x.sides) ? x.sides.filter((s) => s && typeof s.dish === 'string' && typeof s.count === 'number') : [] })) })),
      dropped: Array.isArray(p.dropped) ? p.dropped.filter((x): x is string => typeof x === 'string') : [],
      marks: p.marks && typeof p.marks === 'object' ? p.marks : {},
      custom: Array.isArray(p.custom) ? p.custom.filter((c) => c && typeof c.id === 'string' && typeof c.name === 'string').map((c) => ({ id: c.id, name: c.name, qty: typeof c.qty === 'string' ? c.qty : '', bought: c.bought === true })) : [],
      snap: p.snap,
      resting: Array.isArray(p.resting) ? p.resting.filter((x): x is string => typeof x === 'string') : [],
    };
  }
  return out;
}
