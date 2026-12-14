// Body numbers worked out from weight and tape measurements. Pure, so it can be tested alone.
// Spec: claude/irritator-progress-v2-design.md. Every body fat figure is an estimate and is labelled as one.
import type { Goal, Sex } from './foodCore';
import type { Measures, Site } from './measureCore';
import { seriesOf } from './measureCore';
import { ymd } from './progressCore';
import { weightRate, type WeightEntry } from './weightCore';

const DAY = 86_400_000;
const r1 = (x: number) => Math.round(x * 10) / 10;

/** Weigh-ins with a smoothed line. Each weigh-in pulls the trend toward it, more when there was a longer gap. */
export function trendSeries(log: WeightEntry[]): { t: number; kg: number; trend: number }[] {
  const e = [...log].sort((a, b) => a.t - b.t);
  const out: { t: number; kg: number; trend: number }[] = [];
  let trend = 0;
  e.forEach((p, i) => {
    if (i === 0) trend = p.kg;
    else {
      const days = Math.max(0.25, (p.t - e[i - 1].t) / DAY);
      const a = 1 - Math.exp(-days / 3.5);
      trend = trend + (p.kg - trend) * a;
    }
    out.push({ t: p.t, kg: p.kg, trend: r1(trend * 10) / 10 });
  });
  return out;
}

/** The trend weight at a moment: the smoothed value of the last weigh-in on or before it. Null before the first. */
export function trendAt(log: WeightEntry[], t: number): number | null {
  const s = trendSeries(log).filter((x) => x.t <= t);
  return s.length ? s[s.length - 1].trend : null;
}

export type BodyFatInput = { sex: Sex | null; heightCm: number | null; waist?: number | null; neck?: number | null; hips?: number | null };

/** What is missing before a body fat estimate can be made. Empty when it can. */
export function bodyFatNeeds(i: BodyFatInput): string[] {
  const need: string[] = [];
  if (i.heightCm == null) need.push('height');
  if (i.sex == null) need.push('sex');
  if (i.waist == null) need.push('waist');
  if (i.neck == null) need.push('neck');
  if (i.sex === 'female' && i.hips == null) need.push('hips');
  return need;
}

/** US Navy tape method, metric. A rough guide, often off by a few points. Null when inputs are missing or give a nonsense result. */
export function bodyFatNavy(i: BodyFatInput): number | null {
  if (bodyFatNeeds(i).length) return null;
  const h = i.heightCm as number;
  const waist = i.waist as number;
  const neck = i.neck as number;
  let v: number;
  if (i.sex === 'female') {
    const x = waist + (i.hips as number) - neck;
    if (x <= 0) return null;
    v = 495 / (1.29579 - 0.35004 * Math.log10(x) + 0.221 * Math.log10(h)) - 450;
  } else {
    const x = waist - neck;
    if (x <= 0) return null;
    v = 495 / (1.0324 - 0.19077 * Math.log10(x) + 0.15456 * Math.log10(h)) - 450;
  }
  return v >= 3 && v <= 60 ? r1(v) : null;
}

export function massSplit(kg: number, bodyFatPct: number): { lean: number; fat: number } {
  const fat = r1((kg * bodyFatPct) / 100);
  return { fat, lean: r1(kg - fat) };
}

/** Under 0.5 is the usual mark. */
export const waistToHeight = (waist: number | null, heightCm: number | null) => (waist == null || heightCm == null ? null : Math.round((waist / heightCm) * 100) / 100);
/** Higher means a broader V. */
export const chestToWaist = (chest: number | null, waist: number | null) => (chest == null || waist == null ? null : Math.round((chest / waist) * 100) / 100);

/** The latest value on or before a date (yyyy-mm-dd). Null before the first entry. */
export function valueOn(series: { date: string; v: number }[], date: string): number | null {
  let out: number | null = null;
  for (const p of series) if (p.date <= date) out = p.v;
  return out;
}

export type Dir = 'down' | 'up' | null;
/** Which way counts as good for each site, given where the goal is heading. Neck and thigh are neutral. */
export function goodWay(site: Site, goal: Goal): Dir {
  if (site === 'neck') return null;
  if (goal === 'lose') return site === 'waist' || site === 'hips' ? 'down' : site === 'thigh' ? null : 'up';
  if (goal === 'build') return site === 'waist' ? null : 'up';
  return null;
}
export type Tone = 'good' | 'flat';
export const toneOf = (delta: number, want: Dir): Tone => (Math.abs(delta) < 0.05 || want == null ? 'flat' : (delta < 0) === (want === 'down') ? 'good' : 'flat');

export function signed(x: number, unit = ''): string {
  const a = Math.abs(r1(x));
  if (a < 0.05) return 'same';
  return `${x > 0 ? '+' : '−'}${a}${unit ? ' ' + unit : ''}`;
}

/** Weekly pace the plan is aiming for, in kg a week. Not a promise. */
export function paceGuide(goal: Goal): { lo: number; hi: number } {
  if (goal === 'lose') return { lo: 0.4, hi: 0.7 };
  if (goal === 'build') return { lo: 0.25, hi: 0.5 };
  return { lo: 0, hi: 0.3 };
}

export type Pace = { perWeek: number; verdict: 'on' | 'slow' | 'fast'; line: string };
/** How the last 4 weeks compare with the guide. Null with too little data. Direction is in the sign of perWeek. */
export function paceOf(log: WeightEntry[], goal: Goal, now: number): Pace | null {
  const r = weightRate(log, now);
  if (!r) return null;
  const g = paceGuide(goal);
  const moved = goal === 'lose' ? -r.perWeek : goal === 'build' ? r.perWeek : Math.abs(r.perWeek);
  const perWeek = r1(r.perWeek * 10) / 10;
  const abs = Math.abs(r1(r.perWeek * 10) / 10);
  if (goal === 'maintain') {
    return { perWeek, verdict: abs <= g.hi ? 'on' : 'fast', line: abs <= g.hi ? `Steady. ${abs} kg a week.` : `Moving ${abs} kg a week. The guide is under ${g.hi}.` };
  }
  if (moved < g.lo - 0.05) return { perWeek, verdict: 'slow', line: `${Math.max(0, r1(moved * 10) / 10)} kg a week. The guide is ${g.lo} to ${g.hi}.` };
  if (moved > g.hi + 0.05) return { perWeek, verdict: 'fast', line: `${r1(moved * 10) / 10} kg a week. The guide is ${g.lo} to ${g.hi}.` };
  return { perWeek, verdict: 'on', line: `${r1(moved * 10) / 10} kg a week. The guide is ${g.lo} to ${g.hi}.` };
}

/** First and latest value of a series, for "since you started". Null with fewer than one entry. */
export function sinceStart(series: { date: string; v: number }[]): { first: { date: string; v: number }; last: { date: string; v: number }; delta: number } | null {
  if (!series.length) return null;
  const first = series[0];
  const last = series[series.length - 1];
  return { first, last, delta: r1(last.v - first.v) };
}

export type BodyNow = {
  weight: number | null;
  trend: number | null;
  waist: number | null;
  neck: number | null;
  hips: number | null;
  chest: number | null;
  bodyFat: number | null;
  lean: number | null;
  fat: number | null;
  waistToHeight: number | null;
  chestToWaist: number | null;
};

/** Everything worked out for one date, from whatever has been logged on or before it. */
export function bodyOn(date: string, log: WeightEntry[], m: Measures, p: { sex: Sex | null; heightCm: number | null }): BodyNow {
  const endOfDay = new Date(`${date}T23:59:59`).getTime();
  const wl = log.filter((x) => x.t <= endOfDay);
  const last = [...wl].sort((a, b) => a.t - b.t).slice(-1)[0] ?? null;
  const tr = trendAt(log, endOfDay);
  const v = (s: Site) => valueOn(seriesOf(m, s), date);
  const waist = v('waist');
  const neck = v('neck');
  const hips = v('hips');
  const chest = v('chest');
  const bodyFat = bodyFatNavy({ sex: p.sex, heightCm: p.heightCm, waist, neck, hips });
  const ref = tr ?? last?.kg ?? null;
  const split = bodyFat != null && ref != null ? massSplit(ref, bodyFat) : null;
  return { weight: last?.kg ?? null, trend: tr, waist, neck, hips, chest, bodyFat, lean: split?.lean ?? null, fat: split?.fat ?? null, waistToHeight: waistToHeight(waist, p.heightCm), chestToWaist: chestToWaist(chest, waist) };
}

/** Today's date as yyyy-mm-dd. */
export const todayStr = (now: number) => ymd(now);
