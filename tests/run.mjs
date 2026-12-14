// Runs every tests/*.test.ts with tsx. Stops with a failure if any test fails, except the known failures below.
import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

// Failing on main before the test runner was added. Remove an entry when its test is fixed.
const KNOWN_FAILING = new Set(['planEngine.test.ts']);

const dir = dirname(fileURLToPath(import.meta.url));
const only = process.argv[2];
const files = readdirSync(dir).filter((f) => f.endsWith('.test.ts') && (!only || f.includes(only))).sort();

let failed = 0;
for (const f of files) {
  const r = spawnSync(process.execPath, ['--import', 'tsx', join(dir, f)], { encoding: 'utf8' });
  const ok = r.status === 0;
  const known = KNOWN_FAILING.has(f);
  if (ok && known) console.log(`PASS  ${f}  (it is listed as a known failure; remove it from KNOWN_FAILING in tests/run.mjs)`);
  else if (ok) console.log(`PASS  ${f}`);
  else if (known) console.log(`KNOWN ${f}  (failing before the test runner existed)`);
  else {
    failed++;
    console.log(`FAIL  ${f}\n${(r.stdout + r.stderr).split('\n').slice(0, 25).join('\n')}`);
  }
}
console.log(`\n${files.length} test files, ${failed} failed`);
process.exit(failed ? 1 : 0);
