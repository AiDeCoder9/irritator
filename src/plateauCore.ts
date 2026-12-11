// A plain-words hint when a lift has not moved for a while. Pure. The plan engine already changes reps quietly after 9 sessions; this tells the person earlier.
import { sessionScore, stallOf } from './stall';

export type PlateauHint = { stuck: number; headline: string; tip: string };

/** `hist` is newest first, as historyOf gives it. Needs about four sessions before it says anything. */
export function plateauHint(hist: { date: string; sets: { kg: number; reps: number }[] }[]): PlateauHint | null {
  if (hist.length < 4) return null;
  const scores = [...hist].reverse().map((h) => sessionScore(h.sets));
  const stuck = stallOf(scores);
  if (stuck < 3) return null;
  const headline = `No progress for ${stuck} sessions in a row`;
  let tip: string;
  if (stuck >= 6) tip = 'Take about 10% off the bar for one session and climb back, or switch to heavier and lower reps (or lighter and higher). An easy week can also reset you.';
  else if (stuck >= 4) tip = 'Check sleep and food first. Then try one more rep on your first set, or a slower lowering phase, before adding weight.';
  else tip = 'This is normal. Aim for one extra rep on your best set, and add weight only when every set hits the top of the range.';
  return { stuck, headline, tip };
}
