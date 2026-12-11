// Import past workouts from a Strong or Hevy CSV that the person pastes. Pure. Nothing leaves the phone.
import { best, beats, type ExLog, type PR, type Session, type SetLog, type Workouts } from './workoutCore';

export type ImportResult =
  | { ok: false; problem: string }
  | { ok: true; workouts: Workouts; sessions: number; sets: number; skippedDays: number; exercises: number; source: 'Strong' | 'Hevy' | 'CSV'; from: string; to: string };

/** Split CSV text into rows. Handles quotes, doubled quotes, commas or semicolons, and line breaks inside quotes. */
export function parseCsv(text: string): string[][] {
  const clean = text.replace(/^﻿/, '');
  const first = clean.split(/\r?\n/, 1)[0] ?? '';
  const sep = (first.match(/;/g)?.length ?? 0) > (first.match(/,/g)?.length ?? 0) ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let q = false;
  for (let i = 0; i < clean.length; i++) {
    const c = clean[i];
    if (q) {
      if (c === '"') {
        if (clean[i + 1] === '"') { cell += '"'; i++; } else q = false;
      } else cell += c;
    } else if (c === '"') q = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && clean[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some((x) => x.trim() !== '')) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x.trim() !== '')) rows.push(row);
  return rows;
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const pad = (n: number) => String(n).padStart(2, '0');

/** YYYY-MM-DD from "2024-05-04 18:13:30", "2024-05-04T18:13", or "07 Aug 2023, 10:28". Null if it cannot be read. */
export function dayOf(raw: string): string | null {
  const t = raw.trim();
  const iso = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const nm = t.match(/(\d{1,2})\s+([A-Za-z]{3})[a-z]*\.?,?\s+(\d{4})/);
  if (nm) {
    const m = MONTHS.indexOf(nm[2].toLowerCase());
    if (m >= 0) return `${nm[3]}-${pad(m + 1)}-${pad(Number(nm[1]))}`;
  }
  const us = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (us && Number(us[1]) <= 12) return `${us[3]}-${pad(Number(us[1]))}-${pad(Number(us[2]))}`;
  return null;
}

const num = (s: string | undefined) => {
  const v = parseFloat((s ?? '').replace(',', '.'));
  return Number.isFinite(v) ? v : 0;
};

const LB = 0.45359237;
const round2 = (x: number) => Math.round(x * 100) / 100;

/** Reads a Strong or Hevy export and adds it to the workouts. Days that already have a workout are left alone. */
export function importCsv(text: string, w: Workouts, now: number): ImportResult {
  const rows = parseCsv(text);
  if (rows.length < 2) return { ok: false, problem: 'That does not look like a workout export. Paste the whole file, including the first line.' };
  const head = rows[0].map((h) => h.trim().toLowerCase());
  const col = (...names: string[]) => head.findIndex((h) => names.includes(h));
  const colStarts = (p: string) => head.findIndex((h) => h.startsWith(p));
  const iDate = col('date', 'start_time', 'start time');
  const iName = col('exercise name', 'exercise_title', 'exercise');
  const iReps = col('reps');
  const iTitle = col('workout name', 'title', 'workout');
  const iWeight = colStarts('weight');
  const iSecs = col('seconds', 'duration_seconds');
  const iType = col('set_type', 'set type');
  const iRpe = col('rpe');
  if (iDate < 0 || iName < 0 || iReps < 0) return { ok: false, problem: 'The first line needs Date, Exercise Name and Reps (Strong), or start_time, exercise_title and reps (Hevy).' };
  const source: 'Strong' | 'Hevy' | 'CSV' = head.includes('exercise_title') ? 'Hevy' : head.includes('exercise name') ? 'Strong' : 'CSV';
  const wHead = iWeight >= 0 ? head[iWeight] : '';
  const lbs = /lb/.test(wHead);

  type Acc = { title: string; order: string[]; byName: Map<string, SetLog[]> };
  const days = new Map<string, Acc>();
  let sets = 0;
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    const day = dayOf(row[iDate] ?? '');
    const name = (row[iName] ?? '').trim();
    if (!day || !name) continue;
    let reps = Math.round(num(row[iReps]));
    const secs = iSecs >= 0 ? Math.round(num(row[iSecs])) : 0;
    if (reps <= 0 && secs > 0) reps = secs; // a timed hold keeps its seconds in the reps slot, as the app does
    if (reps <= 0 || reps > 1000) continue;
    let kg = iWeight >= 0 ? num(row[iWeight]) : 0;
    if (lbs) kg *= LB;
    kg = kg > 0 && kg < 1000 ? round2(kg) : 0;
    const set: SetLog = { reps, kg, ok: true };
    const t = (iType >= 0 ? row[iType] ?? '' : '').toLowerCase();
    if (t.includes('warm')) set.type = 'warmup';
    else if (t.includes('drop')) set.type = 'drop';
    const rpe = iRpe >= 0 ? num(row[iRpe]) : 0;
    if (rpe >= 5 && rpe <= 10) set.rpe = rpe;
    let a = days.get(day);
    if (!a) { a = { title: (iTitle >= 0 ? row[iTitle] ?? '' : '').trim() || 'Imported workout', order: [], byName: new Map() }; days.set(day, a); }
    if (!a.byName.has(name)) { a.byName.set(name, []); a.order.push(name); }
    a.byName.get(name)!.push(set);
    sets++;
  }
  if (!days.size) return { ok: false, problem: 'No sets found. Check that the file has dates, exercise names and reps.' };

  const sessions = { ...w.sessions };
  const prs: Record<string, PR> = { ...w.prs };
  let added = 0;
  let skipped = 0;
  let kept = 0;
  const names = new Set<string>();
  const dates = [...days.keys()].sort();
  for (const day of dates) {
    const a = days.get(day)!;
    const exercises: ExLog[] = a.order.map((n) => {
      const ss = a.byName.get(n)!;
      return { name: n, dose: `${ss.length} × ${Math.max(...ss.map((x) => x.reps))}`, planned: false, done: true, sets: ss };
    });
    // Records are kept from every imported day, even the ones that are not stored as sessions.
    for (const e of exercises) {
      const top = best(e.sets);
      if (top && beats(top, prs[e.name])) prs[e.name] = { kg: top.kg, reps: top.reps, date: day };
    }
    if (sessions[day]) { skipped++; continue; }
    const at = new Date(`${day}T12:00:00`).getTime();
    const s: Session = { date: day, title: a.title, exercises, finishedAt: Number.isFinite(at) ? Math.min(at, now) : now, newPRs: [] };
    sessions[day] = s;
    added++;
    for (const e of exercises) names.add(e.name);
  }
  // Same limit as finishing a workout: keep about four months of sessions. Records stay for good.
  const keys = Object.keys(sessions).sort();
  for (const k of keys.slice(0, Math.max(0, keys.length - 120))) { delete sessions[k]; kept++; }
  void kept;
  return { ok: true, workouts: { ...w, sessions, prs }, sessions: added, sets, skippedDays: skipped, exercises: names.size, source, from: dates[0], to: dates[dates.length - 1] };
}
