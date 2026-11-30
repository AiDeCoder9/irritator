// Core work is done as a circuit: one round of every move, then repeat. Pure helpers.
import { libraryGroups, type Line } from './planCore';

const CORE = new Set(['abs', 'obliques', 'lowerBack']);
let groups: Map<string, string> | null = null;

export function isCore(name: string): boolean {
  if (!groups) groups = new Map(libraryGroups().map(([n, g]) => [n, g as string]));
  const g = groups.get(name);
  return g != null && CORE.has(g);
}

/** What one round asks for: "30 sec" or "12 reps". */
export function perRound(dose: string): string {
  const m = dose.match(/(\d+)\s*×\s*(\d+)/);
  if (!m) return dose;
  return /second|\bsec\b/i.test(dose) ? `${m[2]} sec` : `${m[2]} reps`;
}

export function roundsOf(lines: Line[]): number {
  const n = Math.max(...lines.map((l) => Number((l.dose.match(/(\d+)\s*×/) ?? [])[1] ?? 2)));
  return Math.max(2, Math.min(3, n));
}

/** Two or more core moves in a day become one circuit, shown after the other work. */
export function splitCircuit(lines: Line[]): { main: Line[]; core: Line[]; rounds: number } {
  const core = lines.filter((l) => isCore(l.name));
  if (core.length < 2) return { main: lines, core: [], rounds: 0 };
  return { main: lines.filter((l) => !isCore(l.name)), core, rounds: roundsOf(core) };
}
