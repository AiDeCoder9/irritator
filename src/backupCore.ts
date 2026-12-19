// Backup and restore: one block of text holding everything saved on the phone. Pure logic, no storage.

export type Parts = { state: Record<string, unknown>; water: Record<string, unknown>; food: Record<string, unknown>; starter: Record<string, unknown> | null; plan?: Record<string, unknown> | null; workouts?: Record<string, unknown> | null; challenges?: Record<string, unknown> | null; measure?: Record<string, unknown> | null; bodyprefs?: Record<string, unknown> | null; shop?: Record<string, unknown> | null; sport?: Record<string, unknown> | null; sportlog?: Record<string, unknown> | null };

export const BACKUP_VERSION = 1;

/** Fields that only make sense on the phone and moment they were saved. A restore clears them so nothing stale rings. */
const TRANSIENT = ['alarmAt', 'dismissedAt', 'checkedInAt', 'clearedClosedAt', 'leftHomeAt'] as const;

/** The backup text. The USDA key is left out so it is not shared by accident. */
export function makeBackup(p: Parts, now: number): string {
  const { fdcKey: _key, ...food } = p.food as Record<string, unknown> & { fdcKey?: unknown };
  return JSON.stringify({ app: 'irritator', v: BACKUP_VERSION, at: now, state: p.state, water: p.water, food, starter: p.starter, plan: p.plan ?? null, workouts: p.workouts ?? null, measure: p.measure ?? null, challenges: p.challenges ?? null, bodyprefs: p.bodyprefs ?? null, shop: p.shop ?? null, sport: p.sport ?? null, sportlog: p.sportlog ?? null });
}

export type Parsed = { ok: true; parts: Parts; at: number; lines: string[] } | { ok: false; message: string };

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const count = (x: unknown) => (Array.isArray(x) ? x.length : 0);

/** Checks pasted text. Extra words around the backup (from a chat app) are ignored. */
export function parseBackup(text: string): Parsed {
  const a = text.indexOf('{');
  const b = text.lastIndexOf('}');
  if (a < 0 || b <= a) return { ok: false, message: 'That does not look like a backup. Paste the whole text you shared.' };
  let j: unknown;
  try {
    j = JSON.parse(text.slice(a, b + 1));
  } catch {
    return { ok: false, message: 'The backup text is cut off or changed. Paste the whole text again.' };
  }
  if (!isObj(j) || j.app !== 'irritator') return { ok: false, message: 'This is not an IRRITATOR backup.' };
  if (j.v !== BACKUP_VERSION) return { ok: false, message: 'This backup is from a different version of the app and cannot be read.' };
  if (typeof j.at !== 'number') return { ok: false, message: 'The backup has no date, so it may be damaged.' };
  const { state, water, food, starter, plan, workouts, measure, challenges, bodyprefs, shop, sport, sportlog } = j;
  if (!isObj(state) || !Array.isArray(state.days) || state.days.length !== 7 || !Array.isArray(state.history)) return { ok: false, message: 'The schedule and history in this backup are damaged.' };
  if (!isObj(water) || !isObj(food) || !Array.isArray(food.meals)) return { ok: false, message: 'The water or food data in this backup is damaged.' };
  const cleaned: Record<string, unknown> = { ...state };
  for (const k of TRANSIENT) cleaned[k] = null;
  const parts: Parts = { state: cleaned, water, food, starter: isObj(starter) ? starter : null, plan: isObj(plan) ? plan : null, workouts: isObj(workouts) ? workouts : null, measure: isObj(measure) ? measure : null, challenges: isObj(challenges) ? challenges : null, bodyprefs: isObj(bodyprefs) ? bodyprefs : null, shop: isObj(shop) ? shop : null, sport: isObj(sport) ? sport : null, sportlog: isObj(sportlog) ? sportlog : null };
  const lines = [
    `${count(state.history)} gym days in your history`,
    `${count(food.meals)} meals and ${count(water.drinks)} drinks`,
    ...(parts.starter ? [`${count(parts.starter.log)} Starter walks`] : []),
    ...(parts.plan ? ['Your training plan'] : []),
    ...(parts.workouts ? [`${Object.keys((parts.workouts.sessions as object) ?? {}).length} logged workouts and your records`] : []),
    ...(parts.challenges ? [`${count(parts.challenges.done)} challenge badges`] : []),
    ...(parts.bodyprefs ? ['Your units and weigh-in reminder'] : []),
    ...(parts.shop ? [`${Object.keys((parts.shop.plans as object) ?? {}).length} months of shopping lists`] : []),
    ...(parts.sport?.profile ? ['Your sport mode'] : []),
    ...(Array.isArray(parts.sportlog?.entries) && parts.sportlog.entries.length ? [`${parts.sportlog.entries.length} runs, WODs and combat sessions`] : []),
    ...(parts.measure ? [`${Object.keys((parts.measure.entries as object) ?? {}).length} days of body measurements`] : []),
  ];
  return { ok: true, parts, at: j.at, lines };
}
