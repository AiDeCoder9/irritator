/** Pure logic for the training plan. No storage and no React, so it can be tested alone. */
import type { Kind } from './kinds';

export type Experience = 'new' | 'some' | 'experienced';
export type Equipment = 'gym' | 'dumbbells' | 'none';
export type Avoid = 'knees' | 'back' | 'shoulders' | 'wrists';
export type PlanGoal = 'lose' | 'maintain' | 'build';

export type PlanInput = {
  goal: PlanGoal;
  experience: Experience;
  days: number; // sessions a week the person can really do, 2 to 6
  equipment: Equipment;
  minutes: 20 | 40 | 60;
  avoid: Avoid[];
  /** From the health and age answers. */
  minor: boolean;
  heart: boolean;
  /** Eating-disorder answer: the plan never talks about weight. */
  hideWeight: boolean;
};

export type Line = { name: string; dose: string };
export type DayPlan = { weekday: number; kind: Kind | 'rest'; title: string; minutes: number; lines: Line[] };
export type Plan = {
  days: DayPlan[]; // always seven, Sunday first like Date.getDay()
  sessions: number;
  headline: string;
  why: string[];
  notes: string[];
};

export const defaultInput: PlanInput = { goal: 'maintain', experience: 'new', days: 3, equipment: 'gym', minutes: 40, avoid: [], minor: false, heart: false, hideWeight: false };

const MAX_DAYS: Record<Experience, number> = { new: 4, some: 5, experienced: 6 };
/** Weekdays (Date.getDay, Sunday 0) for each number of sessions, spread so hard days are rarely back to back. */
const PATTERN: Record<number, number[]> = { 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 5, 6], 6: [1, 2, 3, 4, 5, 6] };

type Slot = 'squat' | 'hinge' | 'push' | 'pull' | 'press' | 'lunge' | 'glute' | 'core' | 'arms' | 'carry' | 'side';
type Pick = { name: string; hold?: boolean };

/** One exercise per slot, by equipment, with a swap for each joint the person wants to protect. */
function pick(slot: Slot, eq: Equipment, avoid: Avoid[]): Pick {
  const has = (a: Avoid) => avoid.includes(a);
  switch (slot) {
    case 'squat':
      if (has('knees')) return { name: eq === 'none' ? 'Sit to stand from a chair' : 'Box squat to a high box' };
      return { name: eq === 'gym' ? 'Goblet squat or leg press' : eq === 'dumbbells' ? 'Goblet squat' : 'Bodyweight squat' };
    case 'hinge':
      if (has('back')) return { name: 'Glute bridge' };
      return { name: eq === 'gym' ? 'Romanian deadlift' : eq === 'dumbbells' ? 'Dumbbell Romanian deadlift' : 'Hip hinge, hands behind head' };
    case 'push':
      if (has('wrists')) return { name: eq === 'none' ? 'Push-ups on fists or handles' : eq === 'gym' ? 'Machine chest press' : 'Dumbbell floor press' };
      if (has('shoulders')) return { name: eq === 'none' ? 'Incline push-up' : 'Floor press, elbows tucked' };
      return { name: eq === 'gym' ? 'Bench press or machine chest press' : eq === 'dumbbells' ? 'Dumbbell floor press' : 'Push-ups, knees down if needed' };
    case 'pull':
      if (has('back')) return { name: eq === 'gym' ? 'Chest-supported row' : eq === 'dumbbells' ? 'Chest-supported dumbbell row' : 'Prone Y raise', hold: false };
      return { name: eq === 'gym' ? 'Seated cable row or lat pulldown' : eq === 'dumbbells' ? 'One-arm dumbbell row' : 'Backpack or towel row' };
    case 'press':
      if (has('shoulders')) return { name: eq === 'none' ? 'Wall slides' : 'Lateral raise, light' };
      return { name: eq === 'none' ? 'Pike push-up' : 'Dumbbell shoulder press' };
    case 'lunge':
      if (has('knees')) return { name: 'Glute bridge, one leg' };
      return { name: eq === 'dumbbells' ? 'Split squat with dumbbells' : 'Split squat' };
    case 'glute':
      return { name: eq === 'gym' ? 'Hip thrust' : eq === 'dumbbells' ? 'Dumbbell glute bridge' : 'Glute bridge' };
    case 'core':
      if (has('back')) return { name: 'Dead bug' };
      return { name: has('wrists') ? 'Forearm plank' : 'Plank', hold: true };
    case 'side':
      return { name: 'Side plank', hold: true };
    case 'arms':
      return { name: eq === 'gym' ? 'Biceps curl and triceps pushdown' : eq === 'dumbbells' ? 'Biceps curl and triceps extension' : 'Backpack curl' };
    case 'carry':
      return { name: eq === 'none' ? 'Backpack carry, 30 seconds' : 'Farmer carry, 30 seconds', hold: true };
  }
}

type Split = 'fullA' | 'fullB' | 'fullC' | 'upper' | 'lower' | 'push' | 'pull' | 'legs';
const SLOTS: Record<Split, Slot[]> = {
  fullA: ['squat', 'push', 'pull', 'hinge', 'core', 'glute', 'arms', 'carry'],
  fullB: ['lunge', 'press', 'pull', 'glute', 'push', 'core', 'hinge', 'carry'],
  fullC: ['squat', 'pull', 'push', 'hinge', 'carry', 'core', 'press', 'glute'],
  upper: ['push', 'pull', 'press', 'arms', 'core', 'carry', 'side', 'glute'],
  lower: ['squat', 'hinge', 'lunge', 'glute', 'core', 'carry', 'side', 'arms'],
  push: ['push', 'press', 'arms', 'core', 'side', 'carry', 'glute', 'pull'],
  pull: ['pull', 'hinge', 'arms', 'core', 'carry', 'side', 'glute', 'push'],
  legs: ['squat', 'lunge', 'glute', 'hinge', 'core', 'side', 'carry', 'arms'],
};
const TITLE: Record<Split, string> = { fullA: 'Full body A', fullB: 'Full body B', fullC: 'Full body C', upper: 'Upper body', lower: 'Lower body', push: 'Push', pull: 'Pull', legs: 'Legs' };

function splitsFor(n: number): Split[] {
  if (n <= 3) return (['fullA', 'fullB', 'fullC'] as Split[]).slice(0, n);
  if (n === 4) return ['upper', 'lower', 'upper', 'lower'];
  if (n === 5) return ['push', 'pull', 'legs', 'upper', 'lower'];
  return ['push', 'pull', 'legs', 'push', 'pull', 'legs'];
}

const COUNT: Record<20 | 40 | 60, number> = { 20: 4, 40: 6, 60: 8 };

/** Sets and reps for one exercise. Gentler for new lifters, minors and a heart answer. */
export function dose(i: PlanInput, hold: boolean): string {
  if (hold) return i.experience === 'new' || i.heart || i.minor ? '2 × 20–30 seconds' : '3 × 30–45 seconds';
  if (i.heart || i.minor) return '2 × 12–15, easy';
  if (i.experience === 'new') return '2 × 10–12';
  if (i.goal === 'build') return i.experience === 'experienced' ? '4 × 6–10' : '3 × 8–12';
  if (i.goal === 'lose') return '3 × 10–15';
  return '3 × 8–12';
}

function runLines(i: PlanInput): Line[] {
  if (i.experience === 'new') {
    const n = Math.max(4, Math.min(10, Math.round(i.minutes / 3)));
    return [{ name: 'Walk 2 minutes, jog 1 minute', dose: `repeat ${n} times` }, { name: 'Easy walk to cool down', dose: '5 minutes' }];
  }
  const lines: Line[] = [{ name: 'Easy pace, you can still talk', dose: `${i.minutes} minutes` }];
  if (i.experience === 'experienced' && i.minutes >= 40 && !i.heart && !i.minor) lines.push({ name: 'Strides, relaxed and fast', dose: '4 × 20 seconds' });
  return lines;
}

export function sessionsFor(i: PlanInput): number {
  return Math.max(2, Math.min(i.days, MAX_DAYS[i.experience], 6));
}

/** How many of the sessions are runs. Strength is the base for every goal. */
export function runsFor(i: PlanInput, sessions: number): number {
  if (i.hideWeight) return sessions >= 4 ? 1 : 0;
  if (i.goal === 'lose') return sessions >= 5 && i.experience !== 'new' ? 2 : sessions >= 3 ? 1 : 0;
  if (i.goal === 'maintain') return sessions >= 4 ? 1 : 0;
  return 0;
}

export function makePlan(input: PlanInput): Plan {
  // The eating-disorder answer removes every weight framing: train for general fitness.
  const i: PlanInput = input.hideWeight ? { ...input, goal: 'maintain' } : input;
  const sessions = sessionsFor(i);
  const weekdays = PATTERN[sessions];
  const splits = splitsFor(sessions);
  const runs = runsFor(i, sessions);
  const days: DayPlan[] = Array.from({ length: 7 }, (_, d) => ({ weekday: d, kind: 'rest' as const, title: 'Rest', minutes: 0, lines: [{ name: 'Walk 20 minutes if you feel like it', dose: 'optional' }] }));
  const count = COUNT[i.minutes];
  let strength = 0;
  weekdays.forEach((wd, idx) => {
    const fromEnd = sessions - 1 - idx;
    if (fromEnd < runs) {
      days[wd] = { weekday: wd, kind: 'run', title: 'Run', minutes: i.minutes, lines: runLines(i) };
      return;
    }
    const sp = splits[strength++ % splits.length];
    const seen = new Set<string>();
    const lines: Line[] = [];
    for (const slot of SLOTS[sp]) {
      const p = pick(slot, i.equipment, i.avoid);
      if (seen.has(p.name)) continue;
      seen.add(p.name);
      lines.push({ name: p.name, dose: dose(i, !!p.hold) });
      if (lines.length >= count) break;
    }
    if (i.goal === 'lose' && !i.hideWeight) lines.push({ name: 'Brisk walk or bike to finish', dose: '10 minutes' });
    days[wd] = { weekday: wd, kind: 'gym', title: TITLE[sp], minutes: i.minutes, lines };
  });

  const names = weekdays.map((wd) => days[wd].title.toLowerCase());
  const why: string[] = [];
  if (sessions < i.days) why.push(`${sessions} days is plenty for ${i.experience === 'new' ? 'someone starting out' : 'your level'}. More days would cut into recovery.`);
  if (i.goal === 'lose') why.push(runs ? 'Strength keeps your muscle while you lose fat. The run adds steady effort on top.' : 'Strength keeps your muscle while you lose fat. Add walking on rest days.');
  else if (i.goal === 'build') why.push('Heavier sets with enough rest build muscle. Sleep and protein do the rest.');
  else why.push('A balanced week that keeps you strong and fit.');
  if (!input.hideWeight) why.push('Weight changes come mostly from food. Training protects muscle and fitness. Use Daily targets for calories.');

  const notes = ['This is a general plan, not medical advice. Stop if anything hurts, and start lighter than you think.', 'Add a little weight or one rep only when every set feels easy two sessions in a row.'];
  if (i.heart) notes.unshift('You listed a heart condition. Ask your doctor before starting, and keep every session easy.');
  if (i.minor) notes.unshift('Under 18: use light weights and good form, and ask a coach or doctor first.');
  if (i.avoid.length) notes.push(`Moves were swapped to go easier on your ${i.avoid.join(', ')}.`);

  return { days, sessions, headline: `${sessions} days a week: ${names.join(', ')}`, why, notes };
}

/** The schedule this plan implies: which weekdays ring the alarm, and whether each is a gym or run day. Index like Date.getDay(). */
export function scheduleOf(plan: Plan): { days: boolean[]; kinds: Kind[] } {
  return { days: plan.days.map((d) => d.kind !== 'rest'), kinds: plan.days.map((d) => (d.kind === 'run' ? 'run' : 'gym')) };
}

export const EXPERIENCE_LABEL: Record<Experience, string> = { new: 'New to training', some: 'Some experience', experienced: 'Experienced' };
export const EQUIPMENT_LABEL: Record<Equipment, string> = { gym: 'A full gym', dumbbells: 'Dumbbells at home', none: 'No equipment' };
export const AVOID_LABEL: Record<Avoid, string> = { knees: 'Knees', back: 'Lower back', shoulders: 'Shoulders', wrists: 'Wrists' };

/** Today's planned workout for a Today card, or null on a rest day. */
export function todayOf(plan: Plan | null | undefined, now: number): { title: string; minutes: number; lines: string[] } | null {
  if (!plan) return null;
  const d = plan.days[new Date(now).getDay()];
  if (!d || d.kind === 'rest') return null;
  return { title: d.title, minutes: d.minutes, lines: d.lines.slice(0, 3).map((l) => l.name) };
}
