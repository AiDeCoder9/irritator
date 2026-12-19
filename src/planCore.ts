/** Pure logic for the training plan. No storage and no React, so it can be tested alone. */
import type { Kind } from './kinds';
import { rampLines, weekInfo } from './bbCore';
import { blockOf, bumpSets, currentCtx, deloadDose, setRange, setsIn, shiftReps, weekOf, type Block, type PlanCtx } from './planEngine';
import { targetFor, weeklySets } from './setBudget';
import { isStretch } from './stretchTag';
import type { Target } from './targetCore';

export type Style = 'strength' | 'size' | 'fitness';

export type Experience = 'new' | 'some' | 'experienced';
export type Equipment = 'gym' | 'dumbbells' | 'none';
export type Avoid = 'knees' | 'back' | 'shoulders' | 'wrists';
export type PlanGoal = 'lose' | 'maintain' | 'build';
export type SplitStyle = 'auto' | 'full' | 'ul' | 'ppl' | 'bodypart' | 'mix';
export type AbsMode = 'off' | 'some' | 'every';
export type FlexMode = 'off' | 'finisher' | 'day';

export type Focus =
  | 'fullA' | 'fullB' | 'fullC' | 'upper' | 'lower' | 'push' | 'pull' | 'legs'
  | 'chest' | 'back' | 'shoulders' | 'arms' | 'abs' | 'quads' | 'hamsglutes' | 'shouldersArms'
  | 'run' | 'mobility' | 'rest';

export type PlanInput = {
  goal: PlanGoal;
  experience: Experience;
  /** Weekdays the person trains, Date.getDay() style (0 = Sunday). They choose; the plan never moves them on its own except through tune. */
  trainDays: number[];
  equipment: Equipment;
  /** Minutes per session, 20 to 180. */
  minutes: number;
  split: SplitStyle;
  abs: AbsMode;
  flex: FlexMode;
  /** Forearms, calves, traps and rear shoulders get their own work. */
  small: boolean;
  avoid: Avoid[];
  /** The person's own choice for single weekdays. Wins over the split. */
  overrides: Partial<Record<number, Focus>>;
  /** Rotates which exercise is picked when the person asks for something different. */
  shuffle: number;
  minor: boolean;
  heart: boolean;
  /** Eating-disorder answer: the plan never talks about weight. */
  hideWeight: boolean;
  /** What the training is for. Shapes the reps. Missing means size when building, fitness otherwise. */
  style?: Style;
  /** Up to two muscle groups to bring up. They go first and get an extra exercise and set. */
  priority?: Group[];
  /** Push harder: more sets inside the same days, to meet a faster date. Never an extra day or exercise. */
  push?: boolean;
  /** A sport mode is on (see sportCore.ts). Unlocks library entries tagged for a sport. Missing means the general plan, exactly as before. */
  sport?: { id: string } | null;
  /** The physique card, size and date. The plan answers it sets (goal, style, priority) are stored as usual. */
  target?: Target | null;
};

export type Line = { name: string; dose: string };
export type DayPlan = { weekday: number; kind: Kind | 'rest'; focus: Focus; title: string; minutes: number; lines: Line[] };
/** A change the engine made on its own. Undo adds its key to `tune.dismissed`. */
export type EngineChange = { key: string; text: string };
export type Plan = { days: DayPlan[]; sessions: number; headline: string; why: string[]; notes: string[]; block?: Block; changes?: EngineChange[] };

/** Small automatic changes made after looking at how the weeks went. Level 0 is the plan as asked. */
export type Tune = {
  level: number; // -3 to +2
  moved: Record<number, number>; // weekday you kept missing -> weekday it moved to
  feedback: 'much' | 'right' | 'easy' | null;
  checkedOn: string | null;
  log: { at: number; text: string; prevLevel: number; prevMoved: Record<number, number> }[];
  /** The week number the current block of four started. */
  blockStartWeek?: number | null;
  /** The week number you said yes to an easy week for. */
  easyWeek?: number | null;
  /** A week you called an easy week yourself because you felt beat up. The block of four restarts the week after. */
  deloadWeek?: number | null;
  /** The block start before that, so going back to full sets puts the block back. */
  deloadFrom?: number | null;
  /** The week number you said no to an easy week for. */
  declinedWeek?: number | null;
  /** Changes the engine made that you undid. Weekly ones end with @week. */
  dismissed?: string[];
};
export const noTune: Tune = { level: 0, moved: {}, feedback: null, checkedOn: null, log: [] };

/**
 * What to keep of the tuning when the answers are changed ("Update my plan"): the level, easy-week state, undone changes and the log all stay.
 * A moved day stays only while it still means something: the day it moved from is still a training day and the day it moved to is free.
 */
export function keepTune(tune: Tune | undefined, next: Pick<PlanInput, 'trainDays'>): Tune {
  if (!tune) return noTune;
  const moved: Record<number, number> = {};
  for (const [from, to] of Object.entries(tune.moved ?? {})) {
    if (next.trainDays.includes(Number(from)) && !next.trainDays.includes(to)) moved[Number(from)] = to;
  }
  return { ...tune, moved };
}

export const defaultInput: PlanInput = {
  goal: 'maintain', experience: 'new', trainDays: [1, 3, 5], equipment: 'gym', minutes: 45, split: 'auto', abs: 'off', flex: 'off',
  small: false, avoid: [], overrides: {}, shuffle: 0, minor: false, heart: false, hideWeight: false,
};

/* ---------- exercise library ---------- */

export type Group = 'chest' | 'back' | 'shoulders' | 'rearDelts' | 'biceps' | 'triceps' | 'forearms' | 'quads' | 'hamstrings' | 'glutes' | 'calves' | 'abs' | 'obliques' | 'lowerBack' | 'traps';
/** `tag` marks sport-only entries: the plan engine picks them only when PlanInput.sport is set. They still show in search and swaps. */
export type ExTag = 'barbell' | 'bb';
type Ex = { name: string; group: Group; eq: Equipment[]; avoid?: Avoid[]; hold?: boolean; tag?: ExTag };
const ALL: Equipment[] = ['gym', 'dumbbells', 'none'];
const GD: Equipment[] = ['gym', 'dumbbells'];
const G: Equipment[] = ['gym'];
const D: Equipment[] = ['dumbbells'];
const N: Equipment[] = ['none'];

const LIB: Ex[] = [
  // chest
  { name: 'Bench press', group: 'chest', eq: G, avoid: ['shoulders'] },
  { name: 'Machine chest press', group: 'chest', eq: G },
  { name: 'Incline dumbbell press', group: 'chest', eq: GD, avoid: ['shoulders'] },
  { name: 'Dumbbell floor press', group: 'chest', eq: GD },
  { name: 'Dumbbell or cable fly', group: 'chest', eq: GD, avoid: ['shoulders'] },
  { name: 'Push-ups', group: 'chest', eq: ALL, avoid: ['wrists'] },
  { name: 'Push-ups on fists or handles', group: 'chest', eq: ALL },
  { name: 'Incline push-up', group: 'chest', eq: ALL, avoid: ['wrists'] },
  { name: 'Decline push-up', group: 'chest', eq: N, avoid: ['shoulders', 'wrists'] },
  // back
  { name: 'Seated cable row', group: 'back', eq: G },
  { name: 'Lat pulldown', group: 'back', eq: G },
  { name: 'Pull-ups or assisted pull-ups', group: 'back', eq: G, avoid: ['shoulders'] },
  { name: 'One-arm dumbbell row', group: 'back', eq: GD, avoid: ['back'] },
  { name: 'Chest-supported row', group: 'back', eq: GD },
  { name: 'T-bar or barbell row', group: 'back', eq: G, avoid: ['back'] },
  { name: 'Backpack or towel row', group: 'back', eq: N },
  { name: 'Prone Y raise', group: 'back', eq: ALL },
  // shoulders
  { name: 'Dumbbell shoulder press', group: 'shoulders', eq: GD, avoid: ['shoulders'] },
  { name: 'Lateral raise, light', group: 'shoulders', eq: GD },
  { name: 'Arnold press', group: 'shoulders', eq: GD, avoid: ['shoulders'] },
  { name: 'Front raise, light', group: 'shoulders', eq: GD, avoid: ['shoulders'] },
  { name: 'Pike push-up', group: 'shoulders', eq: N, avoid: ['shoulders', 'wrists'] },
  { name: 'Wall slides', group: 'shoulders', eq: ALL },
  // rear shoulders
  { name: 'Reverse fly', group: 'rearDelts', eq: GD },
  { name: 'Face pull', group: 'rearDelts', eq: G },
  { name: 'Prone T raise', group: 'rearDelts', eq: ALL },
  // biceps
  { name: 'Biceps curl', group: 'biceps', eq: GD },
  { name: 'Hammer curl', group: 'biceps', eq: GD },
  { name: 'Cable curl', group: 'biceps', eq: G },
  { name: 'Chin-up', group: 'biceps', eq: G, avoid: ['shoulders'] },
  { name: 'Backpack curl', group: 'biceps', eq: ALL },
  // triceps
  { name: 'Triceps pushdown', group: 'triceps', eq: G },
  { name: 'Overhead triceps extension', group: 'triceps', eq: GD, avoid: ['shoulders'] },
  { name: 'Dumbbell kickback', group: 'triceps', eq: GD },
  { name: 'Bench dips', group: 'triceps', eq: ALL, avoid: ['shoulders', 'wrists'] },
  { name: 'Close-grip push-up', group: 'triceps', eq: N, avoid: ['wrists'] },
  { name: 'Table triceps press, hands on a table', group: 'triceps', eq: ALL },
  // forearms
  { name: 'Wrist curl', group: 'forearms', eq: GD, avoid: ['wrists'] },
  { name: 'Reverse wrist curl', group: 'forearms', eq: GD, avoid: ['wrists'] },
  { name: 'Reverse curl', group: 'forearms', eq: GD },
  { name: 'Dead hang', group: 'forearms', eq: G, hold: true, avoid: ['shoulders'] },
  { name: 'Farmer carry, 30 seconds', group: 'forearms', eq: GD, hold: true },
  { name: 'Towel squeeze, rolled towel', group: 'forearms', eq: ALL, hold: true },
  // quads
  { name: 'Goblet squat', group: 'quads', eq: GD, avoid: ['knees'] },
  { name: 'Leg press', group: 'quads', eq: G, avoid: ['knees'] },
  { name: 'Leg extension', group: 'quads', eq: G, avoid: ['knees'] },
  { name: 'Bodyweight squat', group: 'quads', eq: N, avoid: ['knees'] },
  { name: 'Split squat', group: 'quads', eq: ALL, avoid: ['knees'] },
  { name: 'Step-up to a low step', group: 'quads', eq: ALL, avoid: ['knees'] },
  { name: 'Box squat to a high box', group: 'quads', eq: ALL },
  { name: 'Sit to stand from a chair', group: 'quads', eq: ALL },
  { name: 'Wall sit', group: 'quads', eq: N, hold: true, avoid: ['knees'] },
  // hamstrings
  { name: 'Romanian deadlift', group: 'hamstrings', eq: G, avoid: ['back'] },
  { name: 'Dumbbell Romanian deadlift', group: 'hamstrings', eq: D, avoid: ['back'] },
  { name: 'Leg curl', group: 'hamstrings', eq: G },
  { name: 'Hip hinge, hands behind head', group: 'hamstrings', eq: N, avoid: ['back'] },
  { name: 'Single-leg glute bridge', group: 'hamstrings', eq: ALL },
  // glutes
  { name: 'Hip thrust', group: 'glutes', eq: G },
  { name: 'Dumbbell glute bridge', group: 'glutes', eq: D },
  { name: 'Glute bridge', group: 'glutes', eq: ALL },
  { name: 'Cable kickback', group: 'glutes', eq: G },
  { name: 'Donkey kick', group: 'glutes', eq: ALL },
  // calves
  { name: 'Standing calf raise', group: 'calves', eq: ALL },
  { name: 'Seated calf raise', group: 'calves', eq: G },
  { name: 'Single-leg calf raise', group: 'calves', eq: ALL },
  // abs
  { name: 'Plank', group: 'abs', eq: ALL, hold: true, avoid: ['wrists'] },
  { name: 'Forearm plank', group: 'abs', eq: ALL, hold: true },
  { name: 'Dead bug', group: 'abs', eq: ALL },
  { name: 'Crunch', group: 'abs', eq: ALL, avoid: ['back'] },
  { name: 'Reverse crunch', group: 'abs', eq: ALL },
  { name: 'Hanging knee raise', group: 'abs', eq: G, avoid: ['shoulders'] },
  { name: 'Cable crunch', group: 'abs', eq: G },
  { name: 'Bicycle crunch', group: 'abs', eq: ALL },
  { name: 'Hollow hold', group: 'abs', eq: ALL, hold: true, avoid: ['back'] },
  { name: 'Ab wheel rollout', group: 'abs', eq: G, avoid: ['back', 'shoulders', 'wrists'] },
  // obliques
  { name: 'Forearm side plank', group: 'obliques', eq: ALL, hold: true },
  { name: 'Russian twist', group: 'obliques', eq: ALL, avoid: ['back'] },
  { name: 'Cable woodchop', group: 'obliques', eq: G },
  { name: 'Suitcase carry, 30 seconds', group: 'obliques', eq: GD, hold: true },
  // lower back
  { name: 'Bird dog', group: 'lowerBack', eq: ALL },
  { name: 'Superman hold', group: 'lowerBack', eq: ALL, hold: true, avoid: ['back'] },
  { name: 'Back extension', group: 'lowerBack', eq: G, avoid: ['back'] },
  // traps
  { name: 'Dumbbell shrug', group: 'traps', eq: GD },
  { name: 'Backpack shrug', group: 'traps', eq: ALL },
  { name: 'Farmer carry, heavy, 30 seconds', group: 'traps', eq: GD, hold: true },
  // v4 additions: deeper pools for Push harder (see irritator-exercise-sets-research.md)
  { name: 'Pec deck', group: 'chest', eq: G },
  { name: 'Dumbbell bench press', group: 'chest', eq: GD, avoid: ['shoulders'] },
  { name: 'Archer push-up', group: 'chest', eq: N, avoid: ['shoulders', 'wrists'] },
  { name: 'Machine row', group: 'back', eq: G },
  { name: 'Single-arm cable row', group: 'back', eq: G },
  { name: 'Straight-arm pulldown', group: 'back', eq: G },
  { name: 'Inverted row under a table', group: 'back', eq: N },
  { name: 'Towel row on a door frame', group: 'back', eq: N },
  { name: 'Machine shoulder press', group: 'shoulders', eq: G, avoid: ['shoulders'] },
  { name: 'Cable lateral raise', group: 'shoulders', eq: G },
  { name: 'Backpack shoulder press', group: 'shoulders', eq: N, avoid: ['shoulders'] },
  { name: 'Elevated pike push-up', group: 'shoulders', eq: N, avoid: ['shoulders', 'wrists'] },
  { name: 'Reverse pec deck', group: 'rearDelts', eq: G },
  { name: 'Cable reverse fly', group: 'rearDelts', eq: G },
  { name: 'Rear delt row, elbows out', group: 'rearDelts', eq: GD, avoid: ['back'] },
  { name: 'Towel pull-apart', group: 'rearDelts', eq: ALL },
  { name: 'Incline dumbbell curl', group: 'biceps', eq: GD },
  { name: 'Preacher curl', group: 'biceps', eq: G },
  { name: 'Concentration curl', group: 'biceps', eq: GD },
  { name: 'Towel isometric curl', group: 'biceps', eq: N, hold: true },
  { name: 'Overhead cable extension', group: 'triceps', eq: G, avoid: ['shoulders'] },
  { name: 'Skull crusher', group: 'triceps', eq: GD, avoid: ['shoulders'] },
  { name: 'Diamond push-up', group: 'triceps', eq: N, avoid: ['wrists'] },
  { name: 'Seated leg curl', group: 'hamstrings', eq: G },
  { name: 'Good morning', group: 'hamstrings', eq: GD, avoid: ['back'] },
  { name: 'Single-leg Romanian deadlift', group: 'hamstrings', eq: ALL, avoid: ['back'] },
  { name: 'Slider or towel hamstring curl', group: 'hamstrings', eq: ALL },
  { name: 'Leg press calf raise', group: 'calves', eq: G },
  { name: 'Dumbbell calf raise', group: 'calves', eq: GD },
  { name: 'Calf raise on a step', group: 'calves', eq: ALL },
  { name: 'Barbell shrug', group: 'traps', eq: G },
  { name: 'Two-arm dumbbell row', group: 'back', eq: GD, avoid: ['back'] },
  { name: 'Dumbbell pullover', group: 'back', eq: GD, avoid: ['shoulders'] },
  { name: 'Prone W raise', group: 'rearDelts', eq: ALL },
  { name: 'Backpack hammer curl', group: 'biceps', eq: N },
  { name: 'Backpack wrist curl', group: 'forearms', eq: ALL, avoid: ['wrists'] },
  { name: 'Reverse lunge', group: 'glutes', eq: ALL, avoid: ['knees'] },
  { name: 'Sumo squat', group: 'glutes', eq: GD, avoid: ['knees'] },
  // v5 additions: stretched-position choices for dumbbell and no-equipment plans, and deeper pools
  { name: 'Leaning lateral raise', group: 'shoulders', eq: GD },
  { name: 'Deficit pike push-up on books', group: 'shoulders', eq: N, avoid: ['shoulders', 'wrists'] },
  { name: 'Deficit push-up on books or chairs', group: 'chest', eq: N, avoid: ['shoulders', 'wrists'] },
  { name: 'Backpack pullover', group: 'back', eq: ALL, avoid: ['shoulders'] },
  { name: 'Table biceps curl', group: 'biceps', eq: N },
  { name: 'Backpack overhead triceps extension', group: 'triceps', eq: ALL, avoid: ['shoulders'] },
  { name: 'Bulgarian split squat', group: 'glutes', eq: ALL, avoid: ['knees'] },
  { name: 'Curtsy lunge', group: 'glutes', eq: ALL, avoid: ['knees'] },
  { name: 'Cable pull-through', group: 'glutes', eq: G, avoid: ['back'] },
  { name: 'Frog pump', group: 'glutes', eq: ALL },
  { name: 'Dumbbell side bend', group: 'obliques', eq: GD, avoid: ['back'] },
  { name: 'Pallof press', group: 'obliques', eq: G },
  { name: 'Side plank with hip dip', group: 'obliques', eq: ALL, avoid: ['wrists'] },
  { name: 'Swimmer, face down', group: 'lowerBack', eq: ALL },
  { name: 'Reverse hyperextension on a bench', group: 'lowerBack', eq: GD, avoid: ['back'] },
  { name: 'Towel wring', group: 'forearms', eq: ALL, hold: true },
  { name: 'Book pinch hold', group: 'forearms', eq: ALL, hold: true },
  // sport modes: barbell strength (powerlifting and all sports). Hidden from the general plan.
  { name: 'Back squat', group: 'quads', eq: G, avoid: ['knees', 'back'], tag: 'barbell' },
  { name: 'Front squat', group: 'quads', eq: G, avoid: ['knees', 'wrists'], tag: 'barbell' },
  { name: 'Pause squat', group: 'quads', eq: G, avoid: ['knees', 'back'], tag: 'barbell' },
  { name: 'Pin squat', group: 'quads', eq: G, avoid: ['knees', 'back'], tag: 'barbell' },
  { name: 'Safety bar squat', group: 'quads', eq: G, avoid: ['knees'], tag: 'barbell' },
  { name: 'High-bar squat', group: 'quads', eq: G, avoid: ['knees', 'back'], tag: 'barbell' },
  { name: 'Deadlift', group: 'hamstrings', eq: G, avoid: ['back'], tag: 'barbell' },
  { name: 'Sumo deadlift', group: 'glutes', eq: G, avoid: ['back'], tag: 'barbell' },
  { name: 'Deficit deadlift', group: 'hamstrings', eq: G, avoid: ['back'], tag: 'barbell' },
  { name: 'Block pull', group: 'hamstrings', eq: G, avoid: ['back'], tag: 'barbell' },
  { name: 'Paused deadlift', group: 'hamstrings', eq: G, avoid: ['back'], tag: 'barbell' },
  { name: 'Trap bar deadlift', group: 'quads', eq: G, avoid: ['back'], tag: 'barbell' },
  { name: 'Overhead press', group: 'shoulders', eq: G, avoid: ['shoulders'], tag: 'barbell' },
  { name: 'Push press', group: 'shoulders', eq: G, avoid: ['shoulders'], tag: 'barbell' },
  { name: 'Close-grip bench press', group: 'triceps', eq: G, avoid: ['shoulders', 'wrists'], tag: 'barbell' },
  { name: 'Paused bench press', group: 'chest', eq: G, avoid: ['shoulders'], tag: 'barbell' },
  { name: 'Larsen press', group: 'chest', eq: G, avoid: ['shoulders'], tag: 'barbell' },
  { name: 'Spoto press', group: 'chest', eq: G, avoid: ['shoulders'], tag: 'barbell' },
  { name: 'Barbell floor press', group: 'chest', eq: G, tag: 'barbell' },
  { name: 'Pendlay row', group: 'back', eq: G, avoid: ['back'], tag: 'barbell' },
  { name: 'Weighted pull-up', group: 'back', eq: G, avoid: ['shoulders'], tag: 'barbell' },
  { name: 'Weighted dip', group: 'chest', eq: G, avoid: ['shoulders', 'wrists'], tag: 'barbell' },
  // sport modes: bodybuilding machines and cables
  { name: 'Hack squat', group: 'quads', eq: G, avoid: ['knees'], tag: 'bb' },
  { name: 'Smith machine squat', group: 'quads', eq: G, avoid: ['knees'], tag: 'bb' },
  { name: 'Pendulum squat', group: 'quads', eq: G, avoid: ['knees'], tag: 'bb' },
  { name: 'Lying leg curl', group: 'hamstrings', eq: G, tag: 'bb' },
  { name: 'Hip adductor machine', group: 'glutes', eq: G, tag: 'bb' },
  { name: 'Hip abductor machine', group: 'glutes', eq: G, tag: 'bb' },
  { name: 'Glute-ham raise', group: 'hamstrings', eq: G, avoid: ['knees'], tag: 'bb' },
  { name: 'Nordic curl', group: 'hamstrings', eq: ALL, avoid: ['knees'], tag: 'bb' },
  { name: 'Smith incline press', group: 'chest', eq: G, avoid: ['shoulders'], tag: 'bb' },
  { name: 'Cable crossover', group: 'chest', eq: G, avoid: ['shoulders'], tag: 'bb' },
  { name: 'Chest dip', group: 'chest', eq: G, avoid: ['shoulders', 'wrists'], tag: 'bb' },
  { name: 'Machine lateral raise', group: 'shoulders', eq: G, tag: 'bb' },
  { name: 'Meadows row', group: 'back', eq: G, avoid: ['back'], tag: 'bb' },
  { name: 'Machine pullover', group: 'back', eq: G, tag: 'bb' },
  { name: 'EZ-bar curl', group: 'biceps', eq: G, avoid: ['wrists'], tag: 'bb' },
  { name: 'Bayesian cable curl', group: 'biceps', eq: G, tag: 'bb' },
  { name: 'JM press', group: 'triceps', eq: G, avoid: ['shoulders', 'wrists'], tag: 'bb' },
];

/** Every library exercise with its muscle group, for the exercise guide. */
export type LibGroup = Group;
export const libraryGroups = (): [string, Group][] => LIB.map((x) => [x.name, x.group]);
const GROUP_OF = new Map<string, Group>(LIB.map((x) => [x.name, x.group]));
const GROUP_NAMES: Record<string, 1> = Object.fromEntries([...new Set(LIB.map((x) => x.group))].map((g) => [g, 1]));
export const groupOf = (name: string): Group | undefined => GROUP_OF.get(name);
export const PRIORITY_CHOICES: [Group, string][] = [['chest', 'Chest'], ['back', 'Back'], ['shoulders', 'Shoulders'], ['biceps', 'Biceps'], ['triceps', 'Triceps'], ['quads', 'Quads'], ['hamstrings', 'Hamstrings'], ['glutes', 'Glutes'], ['calves', 'Calves'], ['abs', 'Abs'], ['forearms', 'Forearms'], ['rearDelts', 'Rear shoulders']];
export const STYLE_LABEL: Record<Style, string> = { strength: 'Get stronger: heavier sets, fewer reps', size: 'Build muscle: moderate weight, 6 to 12 reps', fitness: 'General fitness: lighter weight, more reps' };
/** Library entries with what they need, for swapping one exercise for another. */
export const libraryInfo = () => LIB.map((x) => ({ name: x.name, group: x.group, eq: x.eq, avoid: x.avoid ?? [], hold: !!x.hold, tag: x.tag }));

/** Stretches. Each is held about 30 seconds a side. */
const STRETCH: Record<'upper' | 'lower' | 'both', { name: string; avoid?: Avoid[] }[]> = {
  upper: [
    { name: 'Doorway chest stretch' }, { name: 'Cross-body shoulder stretch' }, { name: 'Overhead triceps stretch' },
    { name: 'Lat stretch, hands on a wall' }, { name: 'Forearm and wrist stretch', avoid: ['wrists'] }, { name: 'Thread the needle' },
  ],
  lower: [
    { name: 'Hip flexor stretch', avoid: ['knees'] }, { name: 'Standing hamstring stretch' }, { name: 'Quad stretch' },
    { name: 'Calf stretch against a wall' }, { name: 'Figure-four glute stretch' }, { name: 'Seated butterfly stretch' },
  ],
  both: [
    { name: "Child's pose" }, { name: 'Cat-cow' }, { name: 'Hip flexor stretch', avoid: ['knees'] }, { name: 'Standing hamstring stretch' },
    { name: 'Doorway chest stretch' }, { name: 'Thread the needle' }, { name: 'Figure-four glute stretch' }, { name: 'Cross-body shoulder stretch' },
    { name: 'Calf stretch against a wall' }, { name: 'Seated spinal twist' },
  ],
};

/* ---------- focus definitions ---------- */

const GROUPS: Record<Exclude<Focus, 'run' | 'mobility' | 'rest'>, Group[]> = {
  fullA: ['quads', 'chest', 'back', 'hamstrings', 'shoulders', 'abs', 'biceps', 'triceps'],
  fullB: ['glutes', 'back', 'chest', 'quads', 'biceps', 'triceps', 'shoulders', 'abs'],
  fullC: ['hamstrings', 'shoulders', 'back', 'quads', 'chest', 'abs', 'glutes', 'biceps'],
  upper: ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'rearDelts', 'abs'],
  lower: ['quads', 'hamstrings', 'glutes', 'calves', 'abs', 'obliques', 'lowerBack'],
  push: ['chest', 'shoulders', 'triceps', 'chest', 'shoulders', 'triceps'],
  pull: ['back', 'rearDelts', 'biceps', 'back', 'traps', 'forearms'],
  legs: ['quads', 'hamstrings', 'glutes', 'calves', 'quads', 'hamstrings'],
  chest: ['chest', 'chest', 'chest', 'chest', 'chest', 'triceps'],
  back: ['back', 'back', 'back', 'rearDelts', 'back', 'lowerBack'],
  shoulders: ['shoulders', 'shoulders', 'rearDelts', 'shoulders', 'rearDelts', 'traps'],
  arms: ['biceps', 'triceps', 'biceps', 'triceps', 'forearms', 'forearms'],
  abs: ['abs', 'obliques', 'abs', 'obliques', 'lowerBack', 'abs'],
  quads: ['quads', 'quads', 'quads', 'calves', 'quads', 'calves'],
  hamsglutes: ['hamstrings', 'glutes', 'hamstrings', 'glutes', 'calves', 'lowerBack'],
  shouldersArms: ['shoulders', 'shoulders', 'rearDelts', 'biceps', 'triceps', 'forearms'],
};
/** Extra groups for "every muscle": added from the fifth exercise on. */
const SMALL: Partial<Record<Focus, Group[]>> = {
  fullA: ['forearms', 'calves'], fullB: ['rearDelts', 'calves'], fullC: ['traps', 'forearms'],
  upper: ['forearms', 'traps'], lower: ['lowerBack'], push: ['rearDelts'], pull: [], legs: ['lowerBack'],
  chest: ['forearms'], back: ['forearms', 'traps'], shoulders: ['forearms'], arms: [], abs: [], quads: ['lowerBack'], hamsglutes: [], shouldersArms: ['traps', 'calves'],
};

export const FOCUS_LABEL: Record<Focus, string> = {
  fullA: 'Full body A', fullB: 'Full body B', fullC: 'Full body C', upper: 'Upper body', lower: 'Lower body', push: 'Push', pull: 'Pull', legs: 'Legs',
  chest: 'Chest', back: 'Back', shoulders: 'Shoulders', arms: 'Arms and forearms', abs: 'Abs and core', quads: 'Quads and calves', hamsglutes: 'Hamstrings and glutes',
  shouldersArms: 'Shoulders and arms', run: 'Run', mobility: 'Flexibility', rest: 'Rest',
};
/** Focus choices the person can give a single day. */
export const FOCUS_CHOICES: Focus[] = ['fullA', 'upper', 'lower', 'push', 'pull', 'legs', 'chest', 'back', 'shoulders', 'arms', 'abs', 'quads', 'hamsglutes', 'run', 'mobility', 'rest'];

const BODYPART: Record<number, Focus[]> = {
  1: ['fullA'], 2: ['fullA', 'fullB'], 3: ['push', 'pull', 'legs'], 4: ['chest', 'back', 'legs', 'shouldersArms'],
  5: ['chest', 'back', 'shoulders', 'arms', 'legs'], 6: ['chest', 'back', 'shoulders', 'arms', 'legs', 'abs'], 7: ['chest', 'back', 'shoulders', 'arms', 'quads', 'hamsglutes', 'abs'],
};

export function sequenceFor(split: SplitStyle, n: number): Focus[] {
  const cyc = (list: Focus[]) => Array.from({ length: n }, (_, i) => list[i % list.length]);
  if (n < 1) return [];
  switch (split) {
    case 'full': return cyc(['fullA', 'fullB', 'fullC']);
    case 'ul': return n === 1 ? ['fullA'] : cyc(['upper', 'lower']);
    case 'ppl': return n < 3 ? sequenceFor('auto', n) : cyc(['push', 'pull', 'legs']);
    case 'bodypart': return BODYPART[Math.min(7, n)];
    case 'mix': return n === 1 ? ['fullA'] : n === 2 ? ['fullA', 'fullB'] : n === 3 ? ['fullA', 'upper', 'lower'] : ['fullA', ...BODYPART[Math.min(7, n - 1)]];
    default:
      if (n <= 3) return (['fullA', 'fullB', 'fullC'] as Focus[]).slice(0, n);
      if (n === 4) return ['upper', 'lower', 'upper', 'lower'];
      if (n === 5) return ['push', 'pull', 'legs', 'upper', 'lower'];
      if (n === 6) return ['push', 'pull', 'legs', 'push', 'pull', 'legs'];
      return ['push', 'pull', 'legs', 'push', 'pull', 'legs', 'abs'];
  }
}

/* ---------- building ---------- */

const rank = (wd: number) => (wd + 6) % 7; // Monday first
const byWeek = (a: number, b: number) => rank(a) - rank(b);

/** Exercises per session from its length. A long session simply gets more. */
export function countFor(minutes: number): number {
  return Math.max(4, Math.min(22, Math.round(minutes / 8)));
}

const SMALL_GROUPS: Group[] = ['abs', 'obliques', 'calves', 'forearms', 'traps', 'rearDelts', 'lowerBack'];

export function dose(i: PlanInput, ex: { group: Group; hold?: boolean }, main = false): string {
  const soft = i.experience === 'new' || i.heart || i.minor;
  if (ex.hold) return soft ? '2 × 20–30 seconds' : '3 × 30–45 seconds';
  if (SMALL_GROUPS.includes(ex.group)) return soft ? '2 × 12–15' : '3 × 15–20';
  if (i.heart || i.minor) return '2 × 12–15, easy';
  if (i.experience === 'new') return '2 × 10–12';
  const style: Style = i.style ?? (i.goal === 'build' ? 'size' : 'fitness');
  const pro = i.experience === 'experienced';
  if (style === 'strength') return main ? (pro ? '4 × 4–6' : '3 × 5–8') : '3 × 8–10';
  if (style === 'size') return main ? (pro ? '4 × 6–10' : '3 × 8–12') : '3 × 10–15';
  return i.goal === 'lose' ? '3 × 10–15' : '3 × 8–12';
}

function eligible(group: Group, i: PlanInput, ctx?: PlanCtx): Ex[] {
  const all = LIB.filter((e) => e.group === group && (!e.tag || i.sport?.id === 'bodybuilding' || i.sport?.id === 'powerlifting') && e.eq.includes(i.equipment) && !(e.avoid ?? []).some((a) => i.avoid.includes(a)));
  if (!ctx) return all;
  // Swapped away from twice, or stuck for six sessions: pick a variation instead, if there is one.
  const left = all.filter((e) => !ctx.dropped.includes(e.name) && (ctx.stall[e.name] ?? 0) < 6);
  return left.length ? left : all;
}

type Used = Partial<Record<Group, number>>;

function strength(focus: keyof typeof GROUPS, count: number, i: PlanInput, used: Used, ctx?: PlanCtx, rot = 0): Line[] {
  const base = GROUPS[focus];
  const extra = i.small ? SMALL[focus] ?? [] : [];
  const spread = extra.length && base.length > 4 ? [...base.slice(0, 4), ...extra, ...base.slice(4)] : [...base, ...extra];
  // Muscles to bring up go first, with one more exercise than usual.
  const pri = (i.priority ?? []).filter((g) => spread.includes(g));
  const groups = [...pri, ...spread];
  const lines: Line[] = [];
  const seen = new Set<string>();
  for (let round = 0; round < count * 3 && lines.length < count; round++) {
    const g = groups[round % groups.length];
    const list = eligible(g, i, ctx);
    const main = lines.length < 2;
    for (let k = 0; k < list.length; k++) {
      const at = (used[g] ?? 0) + i.shuffle + k;
      let c = list[(at + (main ? 0 : rot)) % list.length];
      // An exercise you are progressing on stays when accessories rotate.
      const stay = list[at % list.length];
      if (!main && rot && ctx?.keep.includes(stay.name) && !seen.has(stay.name)) c = stay;
      if (seen.has(c.name)) continue;
      seen.add(c.name);
      used[g] = (used[g] ?? 0) + k + 1;
      lines.push({ name: c.name, dose: dose(i, c, main) });
      break;
    }
    if (round >= groups.length * 4) break;
  }
  // A narrow day with joints to protect can run short. Fill it with core and calf work so it is never a thin session.
  for (const g of ['abs', 'obliques', 'calves', 'lowerBack'] as Group[]) {
    if (lines.length >= Math.min(count, 4)) break;
    const c = eligible(g, i, ctx).find((e) => !seen.has(e.name));
    if (c) {
      seen.add(c.name);
      lines.push({ name: c.name, dose: dose(i, c) });
    }
  }
  // One stretched-position exercise per muscle: swap an accessory of the same muscle for one. Main lifts and lifts you are progressing on stay.
  if (i.style !== 'fitness') {
    const gOf = (n: string) => LIB.find((e) => e.name === n)?.group;
    for (const g of new Set(lines.map((l) => gOf(l.name)))) {
      if (!g || ['abs', 'obliques', 'lowerBack', 'forearms', 'traps'].includes(g)) continue;
      if (lines.some((l) => gOf(l.name) === g && isStretch(l.name))) continue;
      const at = lines.map((_, ix) => ix).filter((ix) => ix >= 2 && gOf(lines[ix].name) === g && !ctx?.keep.includes(lines[ix].name));
      const c = eligible(g, i, ctx).find((e) => isStretch(e.name) && !seen.has(e.name));
      if (!at.length || !c) continue;
      const ix = at[at.length - 1];
      seen.add(c.name);
      lines[ix] = { name: c.name, dose: dose(i, c) };
    }
  }
  return lines;
}

function absBlock(count: number, i: PlanInput, used: Used, skip: Set<string>): Line[] {
  const out: Line[] = [];
  const groups: Group[] = ['abs', 'obliques', 'abs'];
  for (let r = 0; r < groups.length && out.length < count; r++) {
    const list = eligible(groups[r], i);
    for (let k = 0; k < list.length; k++) {
      const c = list[((used[groups[r]] ?? 0) + i.shuffle + k) % list.length];
      if (skip.has(c.name) || out.some((l) => l.name === c.name)) continue;
      used[groups[r]] = (used[groups[r]] ?? 0) + k + 1;
      out.push({ name: c.name, dose: dose(i, c) });
      break;
    }
  }
  return out;
}

const UPPER_F: Focus[] = ['upper', 'push', 'pull', 'chest', 'back', 'shoulders', 'arms', 'shouldersArms'];
const LOWER_F: Focus[] = ['lower', 'legs', 'quads', 'hamsglutes', 'run'];

function stretches(side: 'upper' | 'lower' | 'both', count: number, i: PlanInput): Line[] {
  const list = STRETCH[side].filter((s) => !(s.avoid ?? []).some((a) => i.avoid.includes(a)));
  return list.slice(0, count).map((s) => ({ name: s.name, dose: '2 × 30 seconds' }));
}

function runLines(i: PlanInput): Line[] {
  if (i.experience === 'new') {
    const n = Math.max(4, Math.min(10, Math.round(i.minutes / 3)));
    return [{ name: 'Walk 2 minutes, jog 1 minute', dose: `repeat ${n} times` }, { name: 'Easy walk to cool down', dose: '5 minutes' }];
  }
  const lines: Line[] = [{ name: 'Easy pace, you can still talk', dose: `${Math.min(i.minutes, 90)} minutes` }];
  if (i.experience === 'experienced' && i.minutes >= 40 && !i.heart && !i.minor) lines.push({ name: 'Strides, relaxed and fast', dose: '4 × 20 seconds' });
  return lines;
}

/** How many of the sessions are runs. Strength is the base for every goal. */
export function runsFor(i: PlanInput, sessions: number): number {
  if (i.split === 'bodypart') return 0;
  if (i.hideWeight) return sessions >= 4 ? 1 : 0;
  if (i.goal === 'lose') return sessions >= 5 && i.experience !== 'new' ? 2 : sessions >= 3 ? 1 : 0;
  if (i.goal === 'maintain') return sessions >= 4 ? 1 : 0;
  return 0;
}

/* ---------- tuning ---------- */

/** The gap, in days, from this weekday to its nearest other training day. */
function gap(wd: number, days: number[]): number {
  let best = 7;
  for (const o of days) if (o !== wd) best = Math.min(best, Math.abs(rank(o) - rank(wd)), 7 - Math.abs(rank(o) - rank(wd)));
  return best;
}

/** The person's answers with the automatic changes applied. */
export function effective(input: PlanInput, tune: Tune = noTune): PlanInput {
  let days = [...new Set(input.trainDays)].sort(byWeek);
  for (const [from, to] of Object.entries(tune.moved)) {
    const f = Number(from);
    if (days.includes(f) && !days.includes(to)) days = days.map((d) => (d === f ? to : d)).sort(byWeek);
  }
  let minutes = input.minutes;
  let bump = 0;
  const lv = tune.level;
  if (lv < 0) {
    minutes = Math.max(20, Math.round((minutes * (lv === -1 ? 0.8 : lv === -2 ? 0.65 : 0.5)) / 5) * 5);
    const target = lv === -1 ? days.length : lv === -2 ? Math.max(2, days.length - 1) : Math.min(3, Math.max(2, days.length - 2));
    while (days.length > target) {
      const worst = [...days].sort((a, b) => gap(a, days) - gap(b, days) || byWeek(b, a))[0];
      days = days.filter((d) => d !== worst);
    }
  } else if (lv > 0) {
    minutes = Math.min(180, Math.round((minutes * (1 + 0.12 * lv)) / 5) * 5);
    bump = lv;
    if (lv >= 2 && days.length < 6) {
      const free = [0, 1, 2, 3, 4, 5, 6].filter((d) => !days.includes(d));
      const best = free.sort((a, b) => gap(b, days) - gap(a, days) || byWeek(a, b))[0];
      if (best != null && gap(best, days) >= 2) days = [...days, best].sort(byWeek);
    }
  }
  const out: PlanInput = { ...input, trainDays: days, minutes };
  (out as PlanInput & { bump?: number }).bump = bump;
  return out;
}

/** The logs with the changes you undid taken out, so the plan builds as if the engine had not noticed them. */
function undoneCtx(ctx: PlanCtx | undefined, tune: Tune): PlanCtx | undefined {
  const gone = tune.dismissed;
  if (!ctx || !gone?.length) return ctx;
  const wk = weekOf(ctx.now);
  const stall = { ...ctx.stall };
  for (const k of Object.keys(stall)) if (gone.includes(`stall:${k}`)) stall[k] = 0;
  const ignoreVol = Object.keys(ctx.weekly ?? {}).concat(Object.keys(GROUP_NAMES)).filter((g) => gone.includes(`vol:${g}@${wk}`));
  return { ...ctx, stall, ignoreVol, dropped: ctx.dropped.filter((n) => !gone.includes(`stall:${n}`)) };
}

/** Adjust the doses from what the logs and the calendar say. Stretches and runs are not library moves, so they pass through. */
function learn(lines: Line[], i: PlanInput, ctx: PlanCtx | undefined, block: Block, say: Map<string, string>, tweaked: Set<string>, wk: number): void {
  const pri = i.priority ?? [];
  lines.forEach((l, k) => {
    const g = groupOf(l.name);
    if (!g) return;
    let d = l.dose;
    const stuck = ctx?.stall[l.name] ?? 0;
    if (stuck >= 9) { d = shiftReps(d); say.set(`stall:${l.name}`, `${l.name} has not moved in ${stuck} sessions, so the reps changed.`); }
    if (pri.includes(g)) d = bumpSets(d, 1);
    // One set up or down per muscle for the week, on its first exercise, so the total moves by one.
    if (ctx?.weekly && !block.deload && !tweaked.has(g) && !ctx.ignoreVol?.includes(g)) {
      tweaked.add(g);
      const { lo, hi } = setRange(g);
      const n = ctx.weekly[g] ?? 0;
      if (n < lo) { d = bumpSets(d, 1); say.set(`vol:${g}@${wk}`, `Added a set for ${g.replace('rearDelts', 'rear shoulder')}: ${n} sets a week lately, aim for ${lo} to ${hi}.`); }
      else if (n > hi) { d = bumpSets(d, -1); say.set(`vol:${g}@${wk}`, `Took a set off ${g.replace('rearDelts', 'rear shoulder')}: ${n} sets a week lately, aim for ${lo} to ${hi}.`); }
    }
    if (block.deload) d = deloadDose(d);
    lines[k] = { ...l, dose: d };
  });
}


/** The most direct sets one muscle gets in a single session. */
const SESSION_CAP = 10;

/**
 * Push harder. Adds a set to the two main lifts of each session, then (size style) brings muscles under their weekly
 * range up toward it, one set at a time, never past 5 sets an exercise, 10 a muscle a session, or the weekly ceiling.
 * It never adds a day or an exercise. Returns the weekdays that changed.
 */
function pushUp(days: DayPlan[], style: Style): Set<number> {
  const changed = new Set<number>();
  const gym = days.filter((d) => d.kind === 'gym' && d.focus !== 'mobility' && d.focus !== 'abs');
  for (const d of gym) {
    d.lines.forEach((l, k) => {
      if (k > 1 || !groupOf(l.name)) return;
      const nd = bumpSets(l.dose, 1);
      if (nd !== l.dose) { d.lines[k] = { ...l, dose: nd }; changed.add(d.weekday); }
    });
  }
  if (style !== 'size') return changed;
  for (let pass = 0; pass < 4; pass++) {
    const w = weeklySets({ days }, groupOf);
    let moved = false;
    for (const [gk, v] of Object.entries(w)) {
      const g = gk as Group;
      const r = targetFor(g, style, true);
      let have = v?.direct ?? 0;
      if (have >= r.floor) continue;
      for (const d of gym) {
        const here = d.lines.filter((l) => groupOf(l.name) === g).reduce((a, l) => a + setsIn(l.dose), 0);
        if (here >= SESSION_CAP) continue;
        const k = d.lines.findIndex((l) => groupOf(l.name) === g && setsIn(l.dose) > 0 && setsIn(l.dose) < 5);
        if (k < 0 || have + 1 > r.ceil) continue;
        d.lines[k] = { ...d.lines[k], dose: bumpSets(d.lines[k].dose, 1) };
        changed.add(d.weekday);
        have += 1;
        moved = true;
        if (have >= r.floor) break;
      }
    }
    if (!moved) break;
  }
  return changed;
}

const emptyDay = (wd: number): DayPlan => ({ weekday: wd, kind: 'rest', focus: 'rest', title: 'Rest', minutes: 0, lines: [{ name: 'Walk 20 minutes if you feel like it', dose: 'optional' }] });

export function makePlan(raw: PlanInput, tune: Tune = noTune, rawCtx: PlanCtx | undefined = currentCtx()): Plan {
  const ctx = undoneCtx(rawCtx, tune);
  // The eating-disorder answer removes every weight framing: train for general fitness.
  const input: PlanInput = raw.hideWeight ? { ...raw, goal: 'maintain' } : raw;
  const i = effective(input, tune);
  const bump = (i as PlanInput & { bump?: number }).bump ?? 0;
  const count = countFor(i.minutes) + bump;
  const days: DayPlan[] = Array.from({ length: 7 }, (_, d) => emptyDay(d));

  const over = (wd: number) => i.overrides[wd];
  const planned = [...i.trainDays].filter((d) => over(d) == null).sort(byWeek);
  const seq = sequenceFor(i.split, planned.length);
  const runs = runsFor(i, planned.length);
  const used: Used = {};
  const built: { wd: number; focus: Focus }[] = [];

  planned.forEach((wd, idx) => {
    const fromEnd = planned.length - 1 - idx;
    built.push({ wd, focus: fromEnd < runs ? 'run' : seq[idx - 0] });
  });
  // Runs take the last slots, so the strength sequence runs over the days that are left.
  const strengthDays = built.filter((b) => b.focus !== 'run');
  const sseq = sequenceFor(i.split, strengthDays.length);
  strengthDays.forEach((b, k) => (b.focus = sseq[k]));
  for (const [k, f] of Object.entries(i.overrides)) {
    const wd = Number(k);
    if (f && f !== 'rest') built.push({ wd, focus: f });
  }
  built.sort((a, b) => byWeek(a.wd, b.wd));

  // Which strength sessions get an abs block when the person wants "some".
  const strengthOnly = built.filter((b) => b.focus !== 'run' && b.focus !== 'mobility' && b.focus !== 'abs');
  const absAt = new Set<number>();
  if (i.abs === 'every') strengthOnly.forEach((b) => absAt.add(b.wd));
  if (i.abs === 'some' && strengthOnly.length) {
    absAt.add(strengthOnly[Math.min(1, strengthOnly.length - 1)].wd);
    if (strengthOnly.length >= 4) absAt.add(strengthOnly[strengthOnly.length - 1].wd);
  }
  const block = blockOf(ctx?.now ?? Date.now(), tune);
  const engine = new Map<string, string>();
  const wk = weekOf(ctx?.now ?? Date.now());
  const tweaked = new Set<string>();
  const absCount = i.minutes <= 45 ? 2 : 3;
  const flexCount = i.minutes <= 45 ? 3 : i.minutes <= 90 ? 4 : 5;

  for (const b of built) {
    const { wd, focus } = b;
    if (focus === 'run') {
      const lines = runLines(i);
      if (i.flex === 'finisher') lines.push(...stretches('lower', 3, i));
      days[wd] = { weekday: wd, kind: 'run', focus, title: FOCUS_LABEL.run, minutes: i.minutes, lines };
      continue;
    }
    if (focus === 'mobility') {
      days[wd] = { weekday: wd, kind: 'gym', focus, title: FOCUS_LABEL.mobility, minutes: 30, lines: stretches('both', 10, i) };
      continue;
    }
    const lines = strength(focus as keyof typeof GROUPS, count, i, used, ctx, block.round);
    if (absAt.has(wd)) {
      const have = new Set(lines.map((l) => l.name));
      lines.push(...absBlock(absCount, i, used, have));
    }
    learn(lines, i, ctx, block, engine, tweaked, wk);
    // Bodybuilding mode: a small set ramp through the block. Gentle plans (new, heart, under 18) skip it.
    if (i.sport?.id === 'bodybuilding' && !block.deload && !i.heart && !i.minor && i.experience !== 'new') lines.splice(0, lines.length, ...rampLines(lines, groupOf, block.week));
    if (i.goal === 'lose' && !i.hideWeight && focus !== 'abs') lines.push({ name: 'Brisk walk or bike to finish', dose: '10 minutes' });
    if (i.flex === 'finisher') lines.push(...stretches(UPPER_F.includes(focus) ? 'upper' : LOWER_F.includes(focus) ? 'lower' : 'both', flexCount, i));
    days[wd] = { weekday: wd, kind: 'gym', focus, title: FOCUS_LABEL[focus], minutes: i.minutes, lines };
  }

  // Push harder. An easy week wins, and so do the gentle plans (new, heart, under 18, eating-disorder answer).
  const style: Style = i.style ?? (i.goal === 'build' ? 'size' : 'fitness');
  let pushed = false;
  if (i.push && !block.deload && !i.heart && !i.minor && !input.hideWeight && i.experience !== 'new' && style !== 'fitness') {
    const changed = pushUp(days, style);
    for (const wd of changed) days[wd] = { ...days[wd], minutes: days[wd].minutes + 5 };
    pushed = changed.size > 0;
  }

  // A flexibility day goes on a rest day, best after a leg day.
  let flexDayNote = false;
  if (i.flex === 'day') {
    const rest = days.filter((d) => d.kind === 'rest' && over(d.weekday) == null).map((d) => d.weekday).sort(byWeek);
    const after = rest.find((d) => ['legs', 'lower', 'quads', 'hamsglutes', 'run'].includes(days[(d + 6) % 7].focus));
    const wd = after ?? rest.find((d) => days[(d + 6) % 7].kind !== 'rest') ?? rest[0];
    if (wd != null) days[wd] = { weekday: wd, kind: 'gym', focus: 'mobility', title: FOCUS_LABEL.mobility, minutes: 30, lines: stretches('both', 10, i) };
    else flexDayNote = true;
  }

  const trainingDays = days.filter((d) => d.kind !== 'rest');
  const sessions = trainingDays.length;
  const order = [1, 2, 3, 4, 5, 6, 0].filter((d) => days[d].kind !== 'rest');
  const headline = sessions ? `${sessions} day${sessions === 1 ? '' : 's'} a week: ${order.map((d) => days[d].title.toLowerCase()).join(', ')}` : 'No training days chosen';

  const why: string[] = [];
  if (sessions && block.deload) why.push('Easy week: same exercises, about 40% fewer sets. You come back stronger.');
  else if (sessions && block.week > 1 && !block.due) why.push(`Week ${block.week} of 4. Add a little weight or a rep when it feels easy.`);
  if ((i.priority ?? []).length) why.push(`Bringing up: ${(i.priority ?? []).map((g) => PRIORITY_CHOICES.find((p) => p[0] === g)?.[1].toLowerCase() ?? g).join(' and ')}.`);
  // A stuck or swapped-away exercise that the plan replaced with a variation.
  if (ctx) {
    const inPlan = new Set(days.flatMap((d) => d.lines.map((l) => l.name)));
    const gone = new Set<string>();
    for (const [name, n] of Object.entries(ctx.stall)) if (n >= 6 && n < 9) gone.add(name);
    for (const name of ctx.dropped) gone.add(name);
    for (const name of gone) {
      const g = groupOf(name);
      if (!g || inPlan.has(name)) continue;
      const alt = days.some((d) => d.lines.some((l) => groupOf(l.name) === g));
      if (alt) engine.set(`stall:${name}`, ctx.skipped?.includes(name) ? `Left out ${name}: you skipped it three times.` : ctx.dropped.includes(name) ? `Left out ${name}: you swapped it out twice.` : `Swapped ${name} for a variation: no progress in ${ctx.stall[name]} sessions.`);
    }
  }
  if (pushed) why.push('Push harder is on: one more set on your main lifts and more sets for muscles under their weekly range, about 5 minutes longer per session. Same days, same exercises. Turn it off any time.');
  if (tune.level !== 0 || Object.keys(tune.moved).length) why.push('This plan was adjusted from how your weeks went. You can undo it under small changes.');
  if (i.experience === 'new' && sessions > 5) why.push('That is a lot of days for someone starting out. Keep a day or two light and listen to your body.');
  if (i.goal === 'lose') why.push(runs ? 'Strength keeps your muscle while you lose fat. The run adds steady effort on top.' : 'Strength keeps your muscle while you lose fat. Add walking on rest days.');
  else if (i.goal === 'build') why.push('Heavier sets with enough rest build muscle. Sleep and protein do the rest.');
  else why.push('A balanced week that keeps you strong and fit.');
  if (i.minutes > 90) why.push('Long sessions: drink and snack during them, and cut a few exercises on a tired day. Quality beats volume.');
  if (sessions && i.sport?.id === 'bodybuilding') why.push(`Bodybuilding: ${weekInfo(block.week, block.deload).hint}`);
  if (!input.hideWeight) why.push('Weight changes come mostly from food. Training protects muscle and fitness. Use Daily targets for calories.');

  const notes = ['This is a general plan, not medical advice. Stop if anything hurts, and start lighter than you think.', 'Add a little weight or one rep only when every set feels easy two sessions in a row.'];
  if (i.heart) notes.unshift('You listed a heart condition. Ask your doctor before starting, and keep every session easy.');
  if (i.minor) notes.unshift('Under 18: use light weights and good form, and ask a coach or doctor first.');
  if (i.avoid.length) notes.push(`Moves were swapped to go easier on your ${i.avoid.join(', ')}.`);
  if (flexDayNote) notes.push('Every day is a training day, so stretching is added at the end of sessions instead.');

  return { days, sessions, headline, why, notes, block, changes: [...engine].map(([key, text]) => ({ key, text })) };
}

/** The schedule this plan implies. Index like Date.getDay(). */
export function scheduleOf(plan: Plan): { days: boolean[]; kinds: Kind[] } {
  return { days: plan.days.map((d) => d.kind !== 'rest'), kinds: plan.days.map((d) => (d.kind === 'run' ? 'run' : 'gym')) };
}

/* ---------- automatic adjustment ---------- */

export type CellLike = { date: string; state: string };

const weekdayOf = (ymd: string) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d).getDay();
};

/** Done and missed planned days in the cells, overall and by weekday. Excused and untracked days are ignored. */
export function adherence(cells: CellLike[]) {
  const by: Record<number, { done: number; missed: number }> = {};
  let done = 0;
  let missed = 0;
  for (const c of cells) {
    if (c.state !== 'done' && c.state !== 'skipped' && c.state !== 'missed' && c.state !== 'empty') continue;
    const wd = weekdayOf(c.date);
    by[wd] ??= { done: 0, missed: 0 };
    if (c.state === 'done') {
      done++;
      by[wd].done++;
    } else {
      missed++;
      by[wd].missed++;
    }
  }
  return { done, missed, planned: done + missed, by };
}

const dayName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** Looks at the last two weeks and returns a small change, or null. Runs at most once a day and at most once a week for an actual change. */
export function autoAdjust(input: PlanInput, tune: Tune, cells: CellLike[], now: number, today: string): { tune: Tune; text: string } | null {
  if (tune.checkedOn === today) return null;
  const last = tune.log[tune.log.length - 1];
  const recent = last && now - last.at < 7 * 86_400_000;
  const stamp = (t: Tune): Tune => ({ ...t, checkedOn: today });
  if (recent) return { tune: stamp(tune), text: '' };
  const a = adherence(cells);
  if (a.planned < 4) return { tune: stamp(tune), text: '' };
  const rate = a.done / a.planned;
  const eff = effective(input, tune);
  const entry = (text: string, t: Partial<Tune>) => ({ ...tune, ...t, checkedOn: today, log: [...tune.log, { at: now, text, prevLevel: tune.level, prevMoved: tune.moved }].slice(-10) });

  if (rate < 0.5 && tune.level > -3) {
    const text = `You made ${a.done} of ${a.planned} planned sessions in two weeks, so I made the plan lighter.`;
    return { tune: entry(text, { level: tune.level - 1, feedback: null }), text };
  }
  // One weekday that keeps getting missed while the rest go well: move it.
  const bad = Object.entries(a.by).find(([wd, v]) => v.missed >= 2 && v.done === 0 && eff.trainDays.includes(Number(wd)));
  if (bad && rate >= 0.6) {
    const from = Number(bad[0]);
    const free = [0, 1, 2, 3, 4, 5, 6].filter((d) => !eff.trainDays.includes(d) && d !== from);
    const to = free.sort((x, y) => gap(y, eff.trainDays.filter((d) => d !== from)) - gap(x, eff.trainDays.filter((d) => d !== from)) || Math.abs(rank(x) - rank(from)) - Math.abs(rank(y) - rank(from)))[0];
    if (to != null) {
      const origin = Object.entries(tune.moved).find(([, v]) => v === from);
      const key = origin ? Number(origin[0]) : from;
      const text = `You skipped ${dayName[from]} twice, so training moves to ${dayName[to]}.`;
      return { tune: entry(text, { moved: { ...tune.moved, [key]: to } }), text };
    }
  }
  if (rate >= 0.9 && a.planned >= 6 && tune.level < 2 && tune.feedback !== 'much') {
    const text = `You made ${a.done} of ${a.planned} planned sessions, so I made the plan a little harder.`;
    return { tune: entry(text, { level: tune.level + 1 }), text };
  }
  return { tune: stamp(tune), text: '' };
}

export function undoTune(tune: Tune): Tune {
  const last = tune.log[tune.log.length - 1];
  if (!last) return tune;
  return { ...tune, level: last.prevLevel, moved: last.prevMoved, log: tune.log.slice(0, -1), checkedOn: tune.checkedOn };
}

/** What a person can say when the plan does not work. Each returns the change to their answers and tune. */
export type Trouble = 'time' | 'tired' | 'bored' | 'hurts' | 'easy';
export function applyTrouble(input: PlanInput, tune: Tune, why: Trouble, joint?: Avoid): { input: PlanInput; tune: Tune; text: string } {
  const lvl = (n: number) => Math.max(-3, Math.min(2, tune.level + n));
  switch (why) {
    case 'time': return { input, tune: { ...tune, level: lvl(-1), feedback: 'much' }, text: 'Shorter sessions and fewer days. Add or remove days under Change my answers if you want it your way.' };
    case 'tired': return { input, tune: { ...tune, level: lvl(-1), feedback: 'much' }, text: 'Lighter week. Sleep and food matter as much as the plan.' };
    case 'bored': return { input: { ...input, shuffle: input.shuffle + 1 }, tune, text: 'Swapped in different exercises for the same muscles.' };
    case 'hurts': {
      const j = joint ?? 'back';
      return { input: { ...input, avoid: input.avoid.includes(j) ? input.avoid : [...input.avoid, j] }, tune, text: `Swapped moves that load your ${j}. If the pain stays, see a doctor or physio.` };
    }
    case 'easy': return { input, tune: { ...tune, level: lvl(1), feedback: 'easy' }, text: 'Made the plan a little harder.' };
  }
}

export const EXPERIENCE_LABEL: Record<Experience, string> = { new: 'New to training', some: 'Some experience', experienced: 'Experienced' };
export const EQUIPMENT_LABEL: Record<Equipment, string> = { gym: 'A full gym', dumbbells: 'Dumbbells at home', none: 'No equipment' };
export const AVOID_LABEL: Record<Avoid, string> = { knees: 'Knees', back: 'Lower back', shoulders: 'Shoulders', wrists: 'Wrists' };
export const SPLIT_LABEL: Record<SplitStyle, string> = {
  auto: 'Let the app choose',
  full: 'Full body every session',
  ul: 'Upper body and lower body',
  ppl: 'Push, pull, legs',
  bodypart: 'One muscle group a day',
  mix: 'One full body day, then muscle groups',
};
export const ABS_LABEL: Record<AbsMode, string> = { off: 'No extra abs', some: 'Abs on two days', every: 'Abs at the end of every session' };
export const FLEX_LABEL: Record<FlexMode, string> = { off: 'No stretching, thanks', finisher: 'Stretch at the end of sessions', day: 'A flexibility day on a rest day' };

/** Today's planned workout for a Today card, or null on a rest day. */
export function todayOf(plan: Plan | null | undefined, now: number): { title: string; minutes: number; lines: string[]; all: Line[] } | null {
  if (!plan) return null;
  const d = plan.days[new Date(now).getDay()];
  if (!d || d.kind === 'rest') return null;
  return { title: d.title, minutes: d.minutes, lines: d.lines.slice(0, 3).map((l) => l.name), all: d.lines };
}
