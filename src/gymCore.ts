// Pure gym helpers: distance, duplicate removal and unique names. No location or storage, so they can be tested alone.

export type Point = { lat: number; lng: number };

/** Straight-line distance in meters (haversine). */
export function distanceM(a: Point, b: Point) {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

/** Two saved gyms with the same name this close together are the same place saved twice. */
export const SAME_GYM_M = 50;

type G = { id: string; label: string; lat: number; lng: number };

/** Removes a gym only when an earlier one has the same name AND is within about 50 m. Two different places that share a name both stay. */
export function dedupeGyms<T extends G>(gyms: T[]): T[] {
  const out: T[] = [];
  for (const g of gyms) {
    const k = String(g.label).trim().toLowerCase();
    const same = out.some((o) => String(o.label).trim().toLowerCase() === k && distanceM(o, g) <= SAME_GYM_M);
    if (!same) out.push(g);
  }
  return out;
}

/** "My gym", then "My gym 2", "My gym 3": the first name nobody else uses. */
export function uniqueGymLabel(gyms: { label: string }[], base = 'My gym'): string {
  const taken = new Set(gyms.map((g) => String(g.label).trim().toLowerCase()));
  if (!taken.has(base.toLowerCase())) return base;
  for (let n = 2; ; n++) if (!taken.has(`${base} ${n}`.toLowerCase())) return `${base} ${n}`;
}
