// Running maths: pace, race equivalents, the "not too long, too soon" check, weekly distance. Pure.
import type { RunEntry } from './sportLogCore';

const DAY = 86_400_000;
export const RUN_LABEL: Record<RunEntry['type'], string> = { easy: 'Easy', long: 'Long', tempo: 'Tempo', intervals: 'Intervals', race: 'Race', other: 'Other' };

/** Seconds per km, or null when distance or time is missing. */
export const paceOf = (km: number, sec: number): number | null => (km > 0 && sec > 0 ? sec / km : null);

/** 5:12 for 312 seconds. */
export function fmtPace(secPerKm: number | null): string {
  if (secPerKm == null || !Number.isFinite(secPerKm)) return '—';
  const t = Math.round(secPerKm);
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}
/** 31:20, or 1:05:30 for an hour or more. */
export function fmtTime(sec: number): string {
  const t = Math.round(sec);
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
}
/** "31", "31:20", "1:05:30" to seconds. Null for anything else. */
export function parseTime(text: string): number | null {
  const t = text.trim();
  if (!/^\d{1,3}(:\d{1,2}){0,2}$/.test(t)) return null;
  const p = t.split(':').map(Number);
  if (p.length === 1) return p[0] * 60 || null;
  if (p.length === 2) return p[1] < 60 ? p[0] * 60 + p[1] || null : null;
  return p[1] < 60 && p[2] < 60 ? p[0] * 3600 + p[1] * 60 + p[2] : null;
}
/** Distance as typed ("5", "5.2", "5,2"). Null if it is not a sensible number. */
export function parseKm(text: string): number | null {
  const n = Number(text.trim().replace(',', '.'));
  return Number.isFinite(n) && n > 0 && n <= 300 ? Math.round(n * 100) / 100 : null;
}

/** Riegel: the time for another distance, from one race or hard run. Exponent 1.06. */
export const riegel = (sec: number, fromKm: number, toKm: number) => sec * Math.pow(toKm / fromKm, 1.06);

/** Training paces (sec per km) from one recent hard effort. Rough guides, shown as ranges of effort words first. */
export function paceGuide(km: number, sec: number): { easy: number; tempo: number; interval: number } | null {
  if (!(km >= 1.5 && sec > 0)) return null;
  const tenK = riegel(sec, km, 10) / 10;
  return { easy: Math.round(tenK * 1.25), tempo: Math.round(tenK * 1.05), interval: Math.round(tenK * 0.96) };
}

export const runs = (entries: { t: string }[]) => entries.filter((e): e is RunEntry => e.t === 'run');

/** Longest single run in the last `days` days, in km. 0 when none. */
export function longestRecent(entries: RunEntry[], now: number, days = 30): number {
  const since = now - days * DAY;
  return entries.reduce((m, e) => (new Date(`${e.date}T12:00:00`).getTime() >= since ? Math.max(m, e.km) : m), 0);
}

/**
 * Checks a planned run against the longest run of the last 30 days. More than 10 percent longer than that is
 * where injury risk rises, so we say so. With no recent runs, a first run of up to 3 km is fine.
 */
export function spikeCheck(plannedKm: number, entries: RunEntry[], now: number): { ok: boolean; capKm: number } {
  const longest = longestRecent(entries, now);
  const capKm = Math.round(Math.max(longest * 1.1, longest > 0 ? 0 : 3) * 10) / 10;
  return { ok: plannedKm <= capKm + 1e-9, capKm };
}

const dateOf = (ms: number) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const mondayOf = (date: string) => { const t = new Date(`${date}T12:00:00`); return dateOf(t.getTime() - ((t.getDay() + 6) % 7) * DAY); };

/** Km per week for the last `weeks` weeks, oldest first, the last one is the week that holds `today`. */
export function weeklyKm(entries: RunEntry[], today: string, weeks = 8): { week: string; km: number; runs: number }[] {
  const end = new Date(`${mondayOf(today)}T12:00:00`).getTime();
  const out = Array.from({ length: weeks }, (_, k) => ({ week: dateOf(end - (weeks - 1 - k) * 7 * DAY), km: 0, runs: 0 }));
  const idx = new Map(out.map((w, k) => [w.week, k]));
  for (const e of entries) {
    const k = idx.get(mondayOf(e.date));
    if (k == null) continue;
    out[k].km = Math.round((out[k].km + e.km) * 100) / 100;
    out[k].runs += 1;
  }
  return out;
}

/** Total km per shoe name, most used first. */
export function shoeKm(entries: RunEntry[]): { shoe: string; km: number }[] {
  const m = new Map<string, number>();
  for (const e of entries) if (e.shoe) m.set(e.shoe, (m.get(e.shoe) ?? 0) + e.km);
  return [...m].map(([shoe, km]) => ({ shoe, km: Math.round(km * 10) / 10 })).sort((a, b) => b.km - a.km);
}

/** A cautious next-run hint: the effort word, and a distance not past the spike cap. Never a pace for a beginner. */
export function nextRunHint(entries: RunEntry[], now: number): { text: string; km: number | null } {
  const rs = entries.filter((e) => new Date(`${e.date}T12:00:00`).getTime() >= now - 14 * DAY);
  if (!rs.length) return { text: 'Easy 20 to 30 minutes. You should be able to talk in full sentences.', km: null };
  const avg = rs.reduce((a, e) => a + e.km, 0) / rs.length;
  const cap = spikeCheck(avg * 1.1, entries, now).capKm;
  const km = Math.round(Math.min(avg * 1.1, cap) * 10) / 10;
  return { text: `Easy run, about ${km} km. You should be able to talk in full sentences.`, km };
}
