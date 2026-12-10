/** Pure logic for the first-run setup. No storage and no React. */
import { defaultInput, type Experience, makePlan, type Plan, type PlanInput, scheduleOf } from './planCore';
import type { Goal, Sex } from './foodCore';
import { type Card, cardById } from './targetCore';
import type { Kind } from './kinds';

export type Doing = 'gym' | 'run' | 'both';
export const STEPS = 8;
/** Step numbers: 0 what you do, 1 goal and body, 2 health, 3 training days, 4 plan and alarm, 5 gym, 6 permissions, 7 all set. */
export const STEP = { doing: 0, goal: 1, health: 2, days: 3, plan: 4, gym: 5, allow: 6, done: 7 } as const;

/** Health and permissions are never skipped. The last step has nothing to skip. */
export const canSkip = (step: number) => step === STEP.goal || step === STEP.days || step === STEP.plan || step === STEP.gym;

/** The next step. Run-only people have no gym to add, so that step is passed over in both directions. */
export function nextStep(step: number, dir: 1 | -1, doing: Doing): number {
  let s = step + dir;
  if (s === STEP.gym && doing === 'run') s += dir;
  return Math.max(0, Math.min(STEPS - 1, s));
}

export type Answers = {
  doing: Doing;
  goal: Goal;
  age: number | null;
  trainDays: number[];
  minutes: number;
  experience: Experience;
  heart: boolean;
  hideWeight: boolean;
  /** Optional: picks the look cards and the estimates. Null means not said. */
  sex?: Sex | null;
  /** The look card picked in setup, or null for none. */
  card?: string | null;
};

export const answerDefaults: Answers = { doing: 'gym', goal: 'maintain', age: null, trainDays: [1, 3, 5], minutes: 45, experience: 'new', heart: false, hideWeight: false };

/** The picked card, unless this person should not see it: a fat-loss card under 18 or with the eating-disorder answer. */
export function safeCard(a: Answers): Card | null {
  const c = cardById(a.card);
  if (!c) return null;
  if (c.direction === 'loss' && ((a.age != null && a.age < 18) || a.hideWeight)) return null;
  return c;
}

export function planInputFor(a: Answers): PlanInput {
  const card = safeCard(a);
  // Run-only: every training day is a run. Gym and both: let the plan choose, and "both" keeps whatever runs the goal calls for.
  const overrides: PlanInput['overrides'] = a.doing === 'run' ? Object.fromEntries(a.trainDays.map((d) => [d, 'run' as const])) : {};
  return {
    ...defaultInput,
    goal: card ? card.goal : a.goal,
    ...(card ? { style: card.style, priority: card.priority.slice(0, 2), target: { card: card.id, sizeKg: card.unit === 'none' ? null : card.defaultKg, date: null, startedAt: Date.now() } } : {}),
    experience: a.experience,
    trainDays: a.trainDays,
    minutes: a.minutes,
    overrides,
    minor: a.age != null && a.age < 18,
    heart: a.heart,
    hideWeight: a.hideWeight,
  };
}

/** The alarm schedule for these answers: which weekdays ring and what each one is. */
export function scheduleFor(a: Answers, plan: Plan): { days: boolean[]; kinds: Kind[] } {
  const s = scheduleOf(plan);
  if (a.doing === 'gym') return { days: s.days, kinds: s.kinds.map(() => 'gym' as Kind) };
  return s;
}

/** Weekdays in the order the design shows them, with Date.getDay() numbers. */
export const WEEK = [
  { n: 1, letter: 'M', name: 'Monday' },
  { n: 2, letter: 'T', name: 'Tuesday' },
  { n: 3, letter: 'W', name: 'Wednesday' },
  { n: 4, letter: 'T', name: 'Thursday' },
  { n: 5, letter: 'F', name: 'Friday' },
  { n: 6, letter: 'S', name: 'Saturday' },
  { n: 0, letter: 'S', name: 'Sunday' },
];

export const MINUTE_CHOICES = [30, 45, 60, 90, 120, 180];
export const minuteLabel = (m: number) => (m >= 120 ? `${m / 60} h` : String(m));

export function daysNote(days: number[]): string {
  if (!days.length) return 'Pick at least one day.';
  const rest = WEEK.filter((d) => !days.includes(d.n)).map((d) => d.name);
  return `${days.length} day${days.length === 1 ? '' : 's'} a week.${rest.includes('Saturday') ? ' Saturday rests.' : ''}`;
}

/** The one-line plan for the yellow card. */
export const planLine = (plan: Plan) => plan.headline;

export const alarmShift = (hour: number, minute: number, delta: number): { h: number; m: number } => {
  const t = (((hour * 60 + minute + delta) % 1440) + 1440) % 1440;
  return { h: Math.floor(t / 60), m: t % 60 };
};

export const clampStep = (v: number, lo: number, hi: number, d: number) => Math.max(lo, Math.min(hi, v + d));
export const makeOnboardPlan = (a: Answers): Plan => makePlan(planInputFor(a));
