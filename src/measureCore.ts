// Body measurements in cm, one value per site per day. Pure, so it can be tested alone.

export const SITES = [
  ['waist', 'Waist', 80],
  ['chest', 'Chest', 95],
  ['hips', 'Hips', 95],
  ['arm', 'Arm', 32],
  ['thigh', 'Thigh', 55],
  ['neck', 'Neck', 38],
] as const;
export type Site = (typeof SITES)[number][0];
export type Measures = { entries: Record<string, Partial<Record<Site, number>>> };
export const emptyMeasures: Measures = { entries: {} };

const MAX_DAYS = 800;

/** Saves one value for a date. Null removes it. Values outside 5 to 250 cm are ignored. */
export function setValue(m: Measures, date: string, site: Site, cm: number | null): Measures {
  if (cm != null && !(cm >= 5 && cm <= 250)) return m;
  const day = { ...(m.entries[date] ?? {}) };
  if (cm == null) delete day[site];
  else day[site] = Math.round(cm * 10) / 10;
  const entries = { ...m.entries, [date]: day };
  if (!Object.keys(day).length) delete entries[date];
  const keys = Object.keys(entries).sort();
  for (const k of keys.slice(0, Math.max(0, keys.length - MAX_DAYS))) delete entries[k];
  return { entries };
}

/** Oldest first. */
export function seriesOf(m: Measures, site: Site): { date: string; v: number }[] {
  return Object.keys(m.entries)
    .sort()
    .filter((d) => m.entries[d][site] != null)
    .map((d) => ({ date: d, v: m.entries[d][site] as number }));
}

export const lastOf = (m: Measures, site: Site) => seriesOf(m, site).slice(-1)[0] ?? null;

/** Change from the first to the latest value. Null with fewer than two. */
export function changeOf(series: { v: number }[]): number | null {
  return series.length < 2 ? null : Math.round((series[series.length - 1].v - series[0].v) * 10) / 10;
}
