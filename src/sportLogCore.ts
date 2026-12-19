// Non-lifting sessions: runs, WODs and combat sessions. Several entries a day. Pure, no storage here.
export type RunType = 'easy' | 'long' | 'tempo' | 'intervals' | 'race' | 'other';
export type WodFormat = 'amrap' | 'fortime' | 'emom' | 'intervals' | 'strength' | 'other';
export type WodMove = { name: string; reps?: number; kg?: number; scaled?: boolean };
export type WodScore = { kind: 'time'; sec: number } | { kind: 'rounds'; rounds: number; reps: number } | { kind: 'reps'; n: number } | { kind: 'load'; kg: number } | { kind: 'cal'; n: number } | { kind: 'none' };
export type CombatType = 'class' | 'drill' | 'pads' | 'bag' | 'spar' | 'roll' | 'conditioning';

type Base = { id: string; date: string; at: number; minutes: number; rpe?: number; note?: string; src: 'manual' | 'hc' };
export type RunEntry = Base & { t: 'run'; type: RunType; km: number; sec: number; reps?: { m: number; sec: number; restSec: number }[]; hr?: number; shoe?: string };
export type WodEntry = Base & { t: 'wod'; format: WodFormat; capMin?: number; moves: WodMove[]; score: WodScore; rx: boolean; benchmark?: string };
export type CombatEntry = Base & { t: 'combat'; type: CombatType; rounds?: number; roundSec?: number; restSec?: number; hard?: boolean; tags?: string[]; headSymptoms?: boolean };
export type SportEntry = RunEntry | WodEntry | CombatEntry;
export type SportLog = { entries: SportEntry[] };

export const emptyLog = (): SportLog => ({ entries: [] });
const MAX_ENTRIES = 5000;
const RUN_TYPES: RunType[] = ['easy', 'long', 'tempo', 'intervals', 'race', 'other'];
const WOD_FORMATS: WodFormat[] = ['amrap', 'fortime', 'emom', 'intervals', 'strength', 'other'];
const COMBAT_TYPES: CombatType[] = ['class', 'drill', 'pads', 'bag', 'spar', 'roll', 'conditioning'];

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const num = (x: unknown, lo: number, hi: number): number | null => (typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi ? x : null);
const str = (x: unknown, max = 200): string | undefined => (typeof x === 'string' && x.trim() ? x.trim().slice(0, max) : undefined);

/** Clean one saved entry. Anything that does not make sense is dropped (null). */
export function normalizeEntry(x: unknown): SportEntry | null {
  if (!isObj(x)) return null;
  const date = typeof x.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x.date) ? x.date : null;
  const id = str(x.id, 60);
  const minutes = num(x.minutes, 0, 1440);
  if (!date || !id || minutes == null) return null;
  const base: Base = { id, date, at: num(x.at, 0, 1e14) ?? 0, minutes, src: x.src === 'hc' ? 'hc' : 'manual' };
  const rpe = num(x.rpe, 1, 10);
  if (rpe != null) base.rpe = rpe;
  const note = str(x.note, 500);
  if (note) base.note = note;
  if (x.t === 'run') {
    const km = num(x.km, 0, 500), sec = num(x.sec, 0, 86400 * 3);
    if (km == null || sec == null) return null;
    const e: RunEntry = { ...base, t: 'run', type: RUN_TYPES.includes(x.type as RunType) ? (x.type as RunType) : 'other', km, sec };
    const hr = num(x.hr, 30, 230);
    if (hr != null) e.hr = hr;
    const shoe = str(x.shoe, 40);
    if (shoe) e.shoe = shoe;
    if (Array.isArray(x.reps)) {
      const reps = x.reps.filter(isObj).map((r) => ({ m: num(r.m, 0, 100000), sec: num(r.sec, 0, 86400), restSec: num(r.restSec, 0, 86400) ?? 0 })).filter((r): r is { m: number; sec: number; restSec: number } => r.m != null && r.sec != null).slice(0, 60);
      if (reps.length) e.reps = reps;
    }
    return e;
  }
  if (x.t === 'wod') {
    const moves = (Array.isArray(x.moves) ? x.moves : []).filter(isObj).map((m) => {
      const name = str(m.name, 60);
      if (!name) return null;
      const mv: WodMove = { name };
      const reps = num(m.reps, 0, 10000), kg = num(m.kg, 0, 1000);
      if (reps != null) mv.reps = reps;
      if (kg != null) mv.kg = kg;
      if (m.scaled === true) mv.scaled = true;
      return mv;
    }).filter((m): m is WodMove => m != null).slice(0, 30);
    const e: WodEntry = { ...base, t: 'wod', format: WOD_FORMATS.includes(x.format as WodFormat) ? (x.format as WodFormat) : 'other', moves, score: normalizeScore(x.score), rx: x.rx === true };
    const cap = num(x.capMin, 1, 180);
    if (cap != null) e.capMin = cap;
    const b = str(x.benchmark, 40);
    if (b) e.benchmark = b;
    return e;
  }
  if (x.t === 'combat') {
    const e: CombatEntry = { ...base, t: 'combat', type: COMBAT_TYPES.includes(x.type as CombatType) ? (x.type as CombatType) : 'class' };
    const rounds = num(x.rounds, 0, 100), rs = num(x.roundSec, 10, 3600), rest = num(x.restSec, 0, 3600);
    if (rounds != null) e.rounds = rounds;
    if (rs != null) e.roundSec = rs;
    if (rest != null) e.restSec = rest;
    if (x.hard === true) e.hard = true;
    if (x.headSymptoms === true) e.headSymptoms = true;
    if (Array.isArray(x.tags)) e.tags = x.tags.map((t) => str(t, 30)).filter((t): t is string => !!t).slice(0, 10);
    return e;
  }
  return null;
}

function normalizeScore(s: unknown): WodScore {
  if (!isObj(s)) return { kind: 'none' };
  if (s.kind === 'time') { const v = num(s.sec, 0, 86400); return v != null ? { kind: 'time', sec: v } : { kind: 'none' }; }
  if (s.kind === 'rounds') { const r = num(s.rounds, 0, 1000), p = num(s.reps, 0, 10000); return r != null ? { kind: 'rounds', rounds: r, reps: p ?? 0 } : { kind: 'none' }; }
  if (s.kind === 'reps') { const v = num(s.n, 0, 100000); return v != null ? { kind: 'reps', n: v } : { kind: 'none' }; }
  if (s.kind === 'load') { const v = num(s.kg, 0, 1000); return v != null ? { kind: 'load', kg: v } : { kind: 'none' }; }
  if (s.kind === 'cal') { const v = num(s.n, 0, 10000); return v != null ? { kind: 'cal', n: v } : { kind: 'none' }; }
  return { kind: 'none' };
}

/** Clean the whole saved log. Duplicate ids keep the first. Newest last by day, then time. */
export function normalizeLog(raw: unknown): SportLog {
  if (!isObj(raw) || !Array.isArray(raw.entries)) return emptyLog();
  const seen = new Set<string>();
  const out: SportEntry[] = [];
  for (const r of raw.entries) {
    const e = normalizeEntry(r);
    if (!e || seen.has(e.id)) continue;
    seen.add(e.id);
    out.push(e);
  }
  out.sort(byTime);
  return { entries: out.slice(-MAX_ENTRIES) };
}
const byTime = (a: SportEntry, b: SportEntry) => (a.date === b.date ? a.at - b.at : a.date < b.date ? -1 : 1);

/** Add an entry, or replace the one with the same id. */
export function addEntry(log: SportLog, e: SportEntry): SportLog {
  const clean = normalizeEntry(e);
  if (!clean) return log;
  const rest = log.entries.filter((x) => x.id !== clean.id);
  return { entries: [...rest, clean].sort(byTime).slice(-MAX_ENTRIES) };
}
export const removeEntry = (log: SportLog, id: string): SportLog => ({ entries: log.entries.filter((x) => x.id !== id) });
export const entriesOn = (log: SportLog, date: string) => log.entries.filter((x) => x.date === date);
export const newId = (now: number) => `${now.toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
