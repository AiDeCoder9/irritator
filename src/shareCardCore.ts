// The share card: what goes on it, which templates exist, and where things sit. Pure, so it can be tested alone.
import type { Muscle } from './figure/mannequin';
import { BUCKETS, muscleLoad, setCount, setsByBucket, volumeOf, type Bucket } from './muscleStats';
import type { Session } from './workoutCore';

export type Shape = '9:16' | '4:5' | '1:1';
/** Card size in the design grid, and the picture we export. */
export const FRAME_W = 390;
export const SHAPES: Record<Shape, { h: number; px: [number, number] }> = {
  '9:16': { h: 693, px: [1080, 1920] },
  '4:5': { h: 488, px: [1080, 1350] },
  '1:1': { h: 390, px: [1080, 1080] },
};
export type Size = 'S' | 'M' | 'L';
export const SIZE_SCALE: Record<Size, number> = { S: 0.85, M: 1, L: 1.15 };
export type Ink = 'white' | 'yellow' | 'black';
export type Show = { name: boolean; date: boolean; sets: boolean; kg: boolean; minutes: boolean; pr: boolean };
export const SHOW_ALL: Show = { name: true, date: true, sets: true, kg: true, minutes: true, pr: true };

export type CardData = {
  title: string;
  /** "Monday, December 7" and "Dec 7". */
  dateLong: string;
  dateShort: string;
  sets: number;
  kg: number;
  minutes: number | null;
  exercises: number;
  /** The first new record of the day, split into the lift and the numbers. */
  pr: { name: string; value: string } | null;
  records: number;
  buckets: { name: Bucket; sets: number }[];
  muscleLine: string;
  primary: Muscle[];
  secondary: Muscle[];
};

export const kgText = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export const durationText = (min: number) => (min >= 60 ? `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, '0')}m` : `${min} min`);

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function cardData(s: Session): CardData {
  const [y, m, d] = s.date.split('-').map(Number);
  const dow = new Date(y, m - 1, d, 12).getDay();
  const minutes = s.startedAt && s.finishedAt ? Math.max(1, Math.round((s.finishedAt - s.startedAt) / 60_000)) : null;
  const today = setsByBucket(s.exercises);
  const buckets = BUCKETS.map((name) => ({ name, sets: today[name] }));
  const load = muscleLoad(s.exercises);
  const first = s.newPRs[0];
  const cut = first ? first.lastIndexOf(': ') : -1;
  return {
    title: s.title,
    dateLong: `${DAYS[dow]}, ${MONTHS[m - 1]} ${d}`,
    dateShort: `${MONTHS[m - 1].slice(0, 3)} ${d}`,
    sets: setCount(s.exercises),
    kg: volumeOf(s.exercises),
    minutes,
    exercises: s.exercises.filter((e) => e.done).length,
    pr: first ? (cut > 0 ? { name: first.slice(0, cut), value: first.slice(cut + 2) } : { name: first, value: '' }) : null,
    records: s.newPRs.length,
    buckets,
    muscleLine: buckets.filter((b) => b.sets > 0).map((b) => `${b.name} ${b.sets}`).join(' · '),
    primary: load.primary,
    secondary: load.secondary,
  };
}

/** The three headline numbers, minus whatever the person switched off. */
export function statItems(d: CardData, show: Show): { label: string; value: string }[] {
  const out: { label: string; value: string }[] = [];
  if (show.sets) out.push({ label: 'Sets', value: String(d.sets) });
  if (show.kg) out.push({ label: 'kg lifted', value: kgText(d.kg) });
  if (show.minutes && d.minutes != null) out.push({ label: 'Minutes', value: String(d.minutes) });
  return out;
}

export type Group = 'stats' | 'art';
export type TemplateDef = {
  id: string;
  name: string;
  group: Group;
  /** Needs a record set today. */
  needsPR?: boolean;
  /** Draws its own solid background, so a photo would hide it. */
  solid?: string;
  /** Where its content sits by default, as a y in the 693 grid. Used for the position presets. */
  cy: number;
  /** The text colour it starts with. */
  defInk?: Ink;
};

export const TEMPLATES: TemplateDef[] = [
  { id: 'T1', name: 'Big numbers', group: 'stats', cy: 560 },
  { id: 'T2', name: 'Muscle figure', group: 'stats', cy: 340 },
  { id: 'T3', name: 'Stats row', group: 'stats', cy: 340 },
  { id: 'T4', name: 'Stats grid', group: 'stats', cy: 340 },
  { id: 'T5', name: 'PR badge', group: 'stats', needsPR: true, cy: 330 },
  { id: 'T6', name: 'Photo and strip', group: 'stats', cy: 590 },
  { id: 'A1', name: 'Poster number', group: 'art', cy: 340 },
  { id: 'A2', name: 'Glow figure', group: 'art', cy: 340 },
  { id: 'A3', name: 'Barbell plates', group: 'art', cy: 340 },
  { id: 'A4', name: 'Contour lines', group: 'art', cy: 340 },
  { id: 'A5', name: 'Halftone', group: 'art', solid: '#FFD60A', defInk: 'black', cy: 340 },
  { id: 'A6', name: 'Rings', group: 'art', cy: 340 },
  { id: 'A7', name: 'Neon figure', group: 'art', cy: 340 },
  { id: 'A8', name: 'Sunburst', group: 'art', cy: 340 },
  { id: 'A9', name: 'Caution tape', group: 'art', cy: 340 },
  { id: 'A10', name: 'Pulse line', group: 'art', cy: 340 },
  { id: 'A11', name: 'Muscle skyline', group: 'art', cy: 340 },
  { id: 'A12', name: 'Blueprint', group: 'art', cy: 340 },
  { id: 'A13', name: 'Stamp', group: 'art', cy: 340 },
  { id: 'A14', name: 'Scoreboard', group: 'art', cy: 340 },
  { id: 'A15', name: 'Peaks', group: 'art', cy: 340 },
  { id: 'A16', name: 'Ticket stub', group: 'art', cy: 340 },
  { id: 'A17', name: 'Bold type', group: 'art', cy: 340 },
  { id: 'A18', name: 'Honeycomb', group: 'art', cy: 340 },
  { id: 'A19', name: 'Target', group: 'art', cy: 340 },
  { id: 'A20', name: 'LED board', group: 'art', solid: '#050505', defInk: 'yellow', cy: 340 },
  { id: 'A21', name: 'Lightning', group: 'art', cy: 340 },
];

/** Templates that make sense for this workout: the record badge only when a record was set. */
export const templatesFor = (d: CardData, group: Group) => TEMPLATES.filter((t) => t.group === group && (!t.needsPR || d.pr));

export type Place = 'top' | 'middle' | 'bottom';
const PLACE_Y: Record<Place, number> = { top: 190, middle: 346, bottom: 520 };
/** How far to move a template's content so its centre lands at the preset. */
export const placeDy = (t: TemplateDef, p: Place) => Math.round(PLACE_Y[p] - t.cy);
/** Keeps the dragged content on the card, with a margin so it can never be lost. */
export function clampOffset(dx: number, dy: number, cy: number, frameH: number) {
  const mx = 140;
  return { dx: Math.max(-mx, Math.min(mx, dx)), dy: Math.max(-cy + 60, Math.min(frameH - cy - 60, dy)) };
}

export type Palette = { ink: string; accent: string; dim: string };
/** Main text, the highlight, and softer text. Yellow text gets a white highlight so the two never match. */
export function palette(ink: Ink): Palette {
  if (ink === 'yellow') return { ink: '#FFD60A', accent: '#FFFFFF', dim: '#FFD60A' };
  if (ink === 'black') return { ink: '#0A0A0B', accent: '#0A0A0B', dim: '#2A2A2F' };
  return { ink: '#FFFFFF', accent: '#FFD60A', dim: '#D8D8DC' };
}

export const fileName = (s: Session) => `irritator-${s.date}.png`;
