// "What to bring": a short list for today's session. Pure, so it can be tested alone.
import type { DayPlan } from './planCore';

const has = (day: DayPlan, re: RegExp) => day.lines.some((l) => re.test(l.name));

export function gearFor(day: DayPlan | null | undefined, custom: string): string[] {
  const out: string[] = [];
  const add = (x: string) => { if (!out.some((y) => y.toLowerCase() === x.toLowerCase())) out.push(x); };
  if (!day || day.kind === 'rest') return [];
  if (day.kind === 'run') { add('Running shoes'); add('Water bottle'); }
  else {
    add('Water bottle');
    add('Towel');
    if (has(day, /deadlift|squat|barbell row|t-bar|bench press/i)) add('Lifting belt, for heavy sets');
    if (has(day, /deadlift|row|pull-up|chin-up|hang|carry|shrug/i)) add('Wrist straps or chalk');
    if (has(day, /plank|crunch|bridge|bird dog|dead bug|hollow|superman|twist|kick/i)) add('Mat');
  }
  for (const c of custom.split(/[,\n]/).map((x) => x.trim()).filter(Boolean).slice(0, 12)) add(c.slice(0, 40));
  return out;
}
