// Physique target: the card the person picks, a size and an optional date. Pure. Spec: claude/irritator-plan-engine-v4-requirements.md
import { feasibility, STATUS_WORD, type Direction, type Feas, type Level, type Sex, type Status } from './feasibility';
import type { Group, PlanGoal, Style } from './planCore';
import { addDays } from './dateCore';

export type Unit = 'muscle' | 'fat' | 'none';
export type Card = {
  id: string;
  set: 'm' | 'w';
  name: string;
  sub: string;
  /** One honest line shown under the card. */
  hint: string;
  direction: Direction;
  goal: PlanGoal;
  style: Style;
  /** Muscle groups the plan brings up. At most two. */
  priority: Group[];
  unit: Unit;
  defaultKg: number;
  /** Silhouette: half widths of shoulders, waist and hips on a 60 wide canvas. */
  shape: [number, number, number];
};

export const CARDS: Card[] = [
  { id: 'm-lean', set: 'm', name: 'Lean and defined', sub: 'Less fat, keep your muscle', hint: 'Visible abs usually need about 10 to 15% body fat. Fat comes off slowly and unevenly.', direction: 'loss', goal: 'lose', style: 'size', priority: [], unit: 'fat', defaultKg: 4, shape: [14, 9, 11] },
  { id: 'm-hero', set: 'm', name: 'Athletic hero build', sub: 'Wide shoulders, strong back, narrow waist', hint: 'Shoulders and back give the V shape. Your bones set the limit, so expect an improvement, not a copy of someone else.', direction: 'gain', goal: 'build', style: 'size', priority: ['shoulders', 'back'], unit: 'muscle', defaultKg: 3, shape: [20, 10, 12] },
  { id: 'm-lbulk', set: 'm', name: 'Lean bulk', sub: 'Add muscle, keep fat gain small', hint: 'Gaining faster than your body can build mostly adds fat, not muscle.', direction: 'gain', goal: 'build', style: 'size', priority: [], unit: 'muscle', defaultKg: 2, shape: [18, 12, 13] },
  { id: 'm-big', set: 'm', name: 'Big and strong', sub: 'Heavy lifts and more size', hint: 'Takes years. Strength comes first, size follows with enough food and sleep.', direction: 'gain', goal: 'build', style: 'strength', priority: [], unit: 'muscle', defaultKg: 4, shape: [22, 15, 15] },
  { id: 'm-recomp', set: 'm', name: 'Recomposition', sub: 'Less fat and more muscle together', hint: 'Slow, and works best when you are new, returning, or carrying extra fat. No deadline.', direction: 'recomp', goal: 'maintain', style: 'size', priority: [], unit: 'none', defaultKg: 0, shape: [16, 11, 12] },
  { id: 'm-fast', set: 'm', name: 'Athletic and fast', sub: 'Fit, quick and strong all round', hint: 'Mixes strength with running. Good if you do not want a specific look.', direction: 'hold', goal: 'maintain', style: 'fitness', priority: [], unit: 'none', defaultKg: 0, shape: [17, 10, 13] },
  { id: 'w-lean', set: 'w', name: 'Lean and defined', sub: 'Less fat, keep your muscle', hint: 'Women often show definition at about 15 to 19% body fat. Fat comes off slowly and unevenly.', direction: 'loss', goal: 'lose', style: 'size', priority: [], unit: 'fat', defaultKg: 4, shape: [13, 9, 12] },
  { id: 'w-hour', set: 'w', name: 'Hourglass', sub: 'Glutes and shoulders, small waist', hint: 'Hip thrusts and squats build glutes about equally. Where you store fat is partly genetic.', direction: 'gain', goal: 'build', style: 'size', priority: ['glutes', 'shoulders'], unit: 'muscle', defaultKg: 1.5, shape: [15, 9, 18] },
  { id: 'w-strong', set: 'w', name: 'Strong and athletic', sub: 'Strong lifts, toned shoulders and back', hint: 'Strength gains come first and fast. The look follows.', direction: 'gain', goal: 'build', style: 'strength', priority: ['shoulders', 'back'], unit: 'muscle', defaultKg: 1, shape: [17, 11, 14] },
  { id: 'w-lgain', set: 'w', name: 'Lean muscle gain', sub: 'Add muscle, keep fat gain small', hint: 'Plan for about half the monthly gain men get, and speed up the estimate if your logs show faster.', direction: 'gain', goal: 'build', style: 'size', priority: [], unit: 'muscle', defaultKg: 1.5, shape: [16, 10, 15] },
  { id: 'w-tone', set: 'w', name: 'Tone up', sub: 'Firmer, a little leaner', hint: 'Toning is losing a little fat and gaining a little muscle. Slow and steady. No deadline.', direction: 'recomp', goal: 'maintain', style: 'size', priority: [], unit: 'none', defaultKg: 0, shape: [14, 10, 13] },
  { id: 'w-fast', set: 'w', name: 'Athletic and fast', sub: 'Fit, quick and strong all round', hint: 'Mixes strength with running. Good if you do not want a specific look.', direction: 'hold', goal: 'maintain', style: 'fitness', priority: [], unit: 'none', defaultKg: 0, shape: [15, 9, 13] },
];

export const cardsFor = (set: 'm' | 'w') => CARDS.filter((c) => c.set === set);
export const cardById = (id: string | undefined | null) => CARDS.find((c) => c.id === id) ?? null;

export type Target = {
  card: string;
  /** Muscle or fat in kg. Null for cards without a size. */
  sizeKg: number | null;
  /** Date as YYYY-MM-DD, or null for no deadline. */
  date: string | null;
  startedAt: number;
  /** When the 4-week check-in was last answered. */
  checkedAt?: number;
  /** The calorie goal before this target changed it, so removing the target can put it back. */
  foodBefore?: 'lose' | 'maintain' | 'build';
};

/** Silhouette path on a 60 by 70 canvas: shoulders, waist, hips as half widths. */
export function silhouette(shape: [number, number, number]): string {
  const [sw, ww, hw] = shape;
  const l = 30 - sw, r = 30 + sw, wl = 30 - ww, wr = 30 + ww, hl = 30 - hw, hr = 30 + hw;
  return `M${l} 28 Q${l} 22 ${l + 6} 22 L${r - 6} 22 Q${r} 22 ${r} 28 L${wr} 44 L${hr} 56 L${hr - 1} 68 L${hl + 1} 68 L${hl} 56 L${wl} 44 Z`;
}

const DAY = 86_400_000;
const pad = (n: number) => String(n).padStart(2, '0');
export const ymdOf = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
/** Whole days from now to the date, at least 0. Null when there is no valid date. */
export function daysUntil(date: string | null, now: number): number | null {
  if (!date) return null;
  const [y, m, d] = date.split('-').map(Number);
  if (!y || !m || !d) return null;
  const end = new Date(y, m - 1, d, 23, 59).getTime();
  return Math.max(0, Math.ceil((end - now) / DAY));
}
export const dateAfter = (months: number, now: number) => ymdOf(addDays(now, Math.round(months * 30.44)));

export const DATE_CHOICES: { label: string; months: number | null }[] = [
  { label: '1 week', months: 0.25 }, { label: '1 month', months: 1 }, { label: '1.5 months', months: 1.5 }, { label: '2 months', months: 2 },
  { label: '3 months', months: 3 }, { label: '6 months', months: 6 }, { label: 'No deadline', months: null },
];

export type Verdict = { feas: Feas; status: Status; word: string; line: string };

/** A paced target (a size and a date) cannot be judged without your weight. We do not guess 70 kg. */
export function needsWeight(t: Pick<Target, 'card' | 'sizeKg' | 'date'>, p: { weightKg: number | null; blocked: boolean }): boolean {
  const card = cardById(t.card);
  return !!card && p.weightKg == null && !p.blocked && (card.direction === 'gain' || card.direction === 'loss') && !!t.sizeKg && !!t.date;
}

/** Everything the plan card and Target screen say about a target. */
export function verdictFor(t: Pick<Target, 'card' | 'sizeKg' | 'date'>, p: { weightKg: number | null; sex: Sex; level: Level; blocked: boolean }, now: number): Verdict | null {
  const card = cardById(t.card);
  if (!card) return null;
  if (needsWeight(t, p)) return null;
  const weightKg = p.weightKg ?? 70; // only reached for targets with no pace to judge (no size or date), where it is not used
  const feas = feasibility({ direction: card.direction, sizeKg: t.sizeKg ?? 0, days: daysUntil(t.date, now), weightKg, sex: p.sex, level: p.level, blocked: p.blocked });
  const kg = (x: number) => `${Math.round(x * 100) / 100}`;
  const unit = card.unit === 'fat' ? 'fat' : 'muscle';
  const mo = (x: number) => (x === 1 ? '1 month' : `${x} months`);
  let line: string;
  switch (feas.status) {
    case 'blocked': line = 'We do not show pace numbers for you. The plan still works toward this card.'; break;
    case 'open': line = card.unit === 'none' ? card.hint : feas.typicalMonths ? `About ${mo(Math.max(0.5, feas.typicalMonths))} at a normal pace. We update it from your logs.` : 'No deadline. We update it from your logs.'; break;
    case 'comfortable': line = 'Well inside your pace. A relaxed plan works.'; break;
    case 'on-track': line = 'About what your body does at a normal pace.'; break;
    case 'stretch': line = feas.pushHelps ? 'Faster than typical, still possible. Push harder adds the sets to try for it.' : `Faster than typical, still possible if you stay on plan. Needs ${kg(feas.needed)} kg of ${unit} a month.`; break;
    default: line = `Your body cannot do this by then. The earliest realistic date is ${mo(feas.earliestMonths)} from now.`;
  }
  return { feas, status: feas.status, word: STATUS_WORD[feas.status], line };
}

/** The plan answers a card sets. The person can still change style and priority muscles afterwards. */
export function planAnswersFor(card: Card): { goal: PlanGoal; style: Style; priority: Group[] } {
  return { goal: card.goal, style: card.style, priority: card.priority.slice(0, 2) };
}
