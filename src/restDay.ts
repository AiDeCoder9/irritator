// What to do on a rest day, and a careful resting heart rate hint. Pure, no native calls.

export type RestStep = { title: string; detail: string };

/** A short, no-equipment rest day routine. The same for everyone so it stays simple. */
export const REST_DAY: RestStep[] = [
  { title: 'Easy walk', detail: '20 to 30 minutes at a pace where you can talk. Outside is better.' },
  { title: 'Loosen up', detail: 'Hip flexor stretch 30 s a side, doorway chest stretch 30 s a side, child pose 45 s, cat-cow 10 slow reps.' },
  { title: 'Sleep', detail: 'Keep your usual bedtime. Most of your recovery happens asleep.' },
  { title: 'Food and water', detail: 'Eat your normal protein and drink as on a training day. Rest days are not for cutting.' },
];

const median = (a: number[]) => {
  const s = [...a].sort((x, y) => x - y);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const ymd = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/**
 * `nightHr` is the lowest heart rate overnight per date (YYYY-MM-DD). Compares the last 7 nights with the 21 before.
 * Only speaks up when the last week runs 5 bpm or more above the usual, and says so with plain caution. Null otherwise.
 */
export function restingHrHint(nightHr: Record<string, number>, now: number): { up: number; text: string } | null {
  const DAY = 86_400_000;
  const recent: number[] = [];
  const base: number[] = [];
  for (let i = 0; i < 28; i++) {
    const v = nightHr[ymd(now - i * DAY)];
    if (!(v >= 30 && v <= 120)) continue;
    (i < 7 ? recent : base).push(v);
  }
  if (recent.length < 4 || base.length < 8) return null;
  const up = Math.round(median(recent) - median(base));
  if (up < 5) return null;
  return { up, text: `Your night-time heart rate has run about ${up} bpm above your usual this week. Poor sleep, stress, illness or hard training can do that. An easier day is an option. This is not medical advice.` };
}
