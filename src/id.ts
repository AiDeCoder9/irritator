// Unique ids for things the user makes (meals, gyms, slots). Date.now() alone repeats for two items made in the same millisecond.

let counter = 0;

/** Like "m" + a time part + a counter + a random part. Two calls never return the same id in one run, and a restart is covered by the time and random parts. */
export function newId(prefix: string): string {
  counter = (counter + 1) % 1_679_616; // 36^4
  const rand = Math.floor(Math.random() * 1_679_616);
  return `${prefix}${Date.now().toString(36)}${counter.toString(36).padStart(4, '0')}${rand.toString(36).padStart(4, '0')}`;
}
