// "What to bring": worked out from today's exercises, each with the reason. Pure, so it can be tested alone.
import type { DayPlan } from './planCore';

export type Gear = { name: string; why: string };

const RULES: { when: RegExp; item: Gear }[] = [
  { when: /deadlift|squat|barbell row|t-bar|overhead press|bench press/i, item: { name: 'Lifting belt', why: 'For heavy sets of squat, deadlift, rows and presses' } },
  { when: /deadlift|row|pull-up|chin-up|hang|carry|shrug|pulldown/i, item: { name: 'Wrist straps or chalk', why: 'Your grip tires before your back does' } },
  { when: /bench press|overhead press|shoulder press|push-up/i, item: { name: 'Wrist wraps', why: 'Optional, for heavy pressing' } },
  { when: /squat|lunge|step-up|leg press|calf|deadlift/i, item: { name: 'Flat, firm shoes', why: 'Stable feet for leg work' } },
  { when: /plank|crunch|bridge|bird dog|dead bug|hollow|superman|twist|kick|stretch/i, item: { name: 'Mat', why: 'Floor work. The gym mat is fine too' } },
  { when: /band|face pull|pull-apart/i, item: { name: 'Resistance band', why: 'Used in today\'s exercises' } },
  { when: /box|punch|shadow|bag/i, item: { name: 'Boxing gloves and hand wraps', why: 'For the bag or pad work' } },
  { when: /skip|rope|jump/i, item: { name: 'Skipping rope', why: 'Used in today\'s exercises' } },
];

/** What to bring for the day, minus anything you hid, plus your own extras. */
export function gearFor(day: DayPlan | null | undefined, custom: string, hidden: string[] = []): Gear[] {
  if (!day || day.kind === 'rest') return [];
  const out: Gear[] = [];
  const add = (g: Gear) => { if (!out.some((y) => y.name.toLowerCase() === g.name.toLowerCase())) out.push(g); };
  if (day.kind === 'run') {
    add({ name: 'Running shoes', why: 'For today\'s run' });
    add({ name: 'Water bottle', why: 'Sip before and after' });
    add({ name: 'Earphones', why: 'Keeps the pace up' });
  } else {
    add({ name: 'Water bottle', why: 'Drink between sets' });
    add({ name: 'Towel', why: 'For sweat and shared benches' });
    for (const r of RULES) if (day.lines.some((l) => r.when.test(l.name))) add(r.item);
  }
  for (const c of custom.split(/[,\n]/).map((x) => x.trim()).filter(Boolean).slice(0, 12)) add({ name: c.slice(0, 40), why: 'Your own list' });
  const off = new Set(hidden.map((x) => x.toLowerCase()));
  return out.filter((g) => !off.has(g.name.toLowerCase()));
}
