// The records share card: what goes on it and which styles exist. Pure, so it can be tested alone.
import { est1rm, FRESH_DAYS } from './prCore';
import { prText, type PR } from './workoutCore';

export type RecordLift = { name: string; value: string; kg: number; reps: number; date: string; dateShort: string; est1rm: number | null; fresh: boolean };
export type BigThree = { label: 'Squat' | 'Bench' | 'Deadlift'; lift: RecordLift | null; kg: number | null };

export type RecordsData = {
  /** "December 16, 2026". */
  dateLong: string;
  total: number;
  fresh: number;
  /** The five heaviest lifts, for the list style. */
  top: RecordLift[];
  /** The lift shown big: the one asked for, else the newest record. */
  hero: RecordLift | null;
  bigThree: BigThree[];
  /** Sum of the best weight on each big lift found, or null with fewer than two. */
  bigTotal: number | null;
  /** The name that was asked for, so the card can say when it was not found. */
  asked: string | null;
};

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAY = 86_400_000;

const shortDate = (d: string) => { const m = d.match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${MONTHS[Number(m[2]) - 1].slice(0, 3)} ${Number(m[3])}` : d; };

/** "Squat (Barbell)" and "Back squat" both count as the squat; Romanian, front or split variants do not. */
const norm = (n: string) => n.toLowerCase().replace(/\(.*?\)/g, '').replace(/\s+/g, ' ').trim();
const BIG: { label: BigThree['label']; re: RegExp }[] = [
  { label: 'Squat', re: /^(barbell |back )?squat$/ },
  { label: 'Bench', re: /^(barbell |flat )?bench press$/ },
  { label: 'Deadlift', re: /^(barbell |conventional )?deadlift$/ },
];

/** Heavier first; a lift with no weight ranks by reps, after every weighted lift. */
const strength = (l: RecordLift) => (l.kg > 0 ? (l.est1rm ?? l.kg) * 1000 + l.kg : l.reps);

export function recordsData(prs: Record<string, PR>, now: number, ask?: string | null): RecordsData {
  const lifts: RecordLift[] = [];
  for (const [name, p] of Object.entries(prs)) {
    if (!(p.reps > 0)) continue;
    const at = new Date(`${p.date}T12:00:00`).getTime();
    const fresh = Number.isFinite(at) && now - at <= FRESH_DAYS * DAY && now >= at - DAY;
    lifts.push({ name, value: prText(p), kg: p.kg, reps: p.reps, date: p.date, dateShort: shortDate(p.date), est1rm: est1rm(p.kg, p.reps), fresh });
  }
  const top = [...lifts].sort((a, b) => strength(b) - strength(a) || a.name.localeCompare(b.name)).slice(0, 5);
  const newest = [...lifts].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : strength(b) - strength(a)))[0] ?? null;
  const picked = ask ? lifts.find((l) => l.name === ask) ?? null : null;

  const bigThree = BIG.map(({ label, re }) => {
    const best = lifts.filter((l) => l.kg > 0 && re.test(norm(l.name))).sort((a, b) => strength(b) - strength(a))[0] ?? null;
    return { label, lift: best, kg: best ? best.kg : null };
  });
  const found = bigThree.filter((b) => b.kg != null);
  const nd = new Date(now);
  return {
    dateLong: `${MONTHS[nd.getMonth()]} ${nd.getDate()}, ${nd.getFullYear()}`,
    total: lifts.length,
    fresh: lifts.filter((l) => l.fresh).length,
    top,
    hero: picked ?? newest,
    bigThree,
    bigTotal: found.length >= 2 ? found.reduce((s, b) => s + (b.kg as number), 0) : null,
    asked: ask ?? null,
  };
}

export type RecordTemplate = { id: string; name: string; /** Where its content sits in the 693 grid, for the position presets. */ cy: number };
export const RECORD_TEMPLATES: RecordTemplate[] = [
  { id: 'R1', name: 'Top lifts', cy: 340 },
  { id: 'R2', name: 'One lift', cy: 340 },
  { id: 'R3', name: 'Big three', cy: 340 },
  { id: 'R4', name: 'Record count', cy: 340 },
];

/** Only styles that have something to show. With a lift asked for, that lift's own card comes first. */
export function recordTemplatesFor(r: RecordsData): RecordTemplate[] {
  const out = RECORD_TEMPLATES.filter((t) => {
    if (r.total === 0) return false;
    if (t.id === 'R3') return r.bigTotal != null;
    return true;
  });
  return r.asked && r.hero?.name === r.asked ? [out.find((t) => t.id === 'R2')!, ...out.filter((t) => t.id !== 'R2')] : out;
}

export const recordsFileName = (now: number) => {
  const d = new Date(now);
  const p = (n: number) => String(n).padStart(2, '0');
  return `irritator-records-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.png`;
};
