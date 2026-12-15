import { existsSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { FIGURE_FOR } from '../src/figure/figureMap';

// Read the generated clip list as text so the test does not need Metro's require().
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../src/clipMap.ts', import.meta.url), 'utf8');
const rows = [...src.matchAll(/^  ("(?:[^"\\]|\\.)*"): require\('\.\.\/(assets\/clips\/[^']+)'\),$/gm)];
assert.ok(rows.length > 50, 'clip list is not empty');
const names = new Set<string>();
for (const [, quoted, file] of rows) {
  const name = JSON.parse(quoted) as string;
  assert.ok(FIGURE_FOR[name], `clip name is a library exercise: ${name}`);
  assert.ok(existsSync(new URL(`../${file}`, import.meta.url)), `clip file exists: ${file}`);
  assert.ok(!names.has(name), `no duplicate clip for ${name}`);
  names.add(name);
}
console.log(`clips ok: ${rows.length}`);
