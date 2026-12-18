import assert from 'node:assert/strict';
import { LOAD_KCAL, targetFor } from '../src/foodCore';
import { foodDefaults } from '../src/foodCore';

const t = { ...foodDefaults.targets, restKcal: 2000 };
assert.equal(targetFor(t, 70, 'gym').kcal, 2150);
assert.equal(targetFor(t, 70, 'gym', 'heavy').kcal, 2150 + LOAD_KCAL.heavy);
assert.equal(targetFor(t, 70, 'gym', 'light').kcal, 2150 + LOAD_KCAL.light);
assert.equal(targetFor(t, 70, 'run', 'heavy').kcal, 2250 + LOAD_KCAL.heavy);
// Rest days never change, whatever load is passed
assert.equal(targetFor(t, 70, 'rest', 'heavy').kcal, 2000);
assert.equal(targetFor(t, 70, 'rest').kcal, 2000);
console.log('ok session kcal');
