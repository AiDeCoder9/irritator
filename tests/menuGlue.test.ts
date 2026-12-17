import assert from 'node:assert/strict';
import { buildDay } from '../src/menuCore';
import { dishName, eatenBySlot, mealFromOption, recentDishes, rescale, usualDishes, workoutMinOf } from '../src/menuGlue';
import { defaultPrefs } from '../src/dietCore';
import { defaultSlots } from '../src/slotCore';

const at = (h: number, daysAgo = 0) => { const d = new Date(2026, 11, 17, h, 0, 0); d.setDate(d.getDate() - daysAgo); return d.getTime(); };
const now = at(15);
const slots = defaultSlots();

// eaten per slot, only today
const meals = [
  { t: at(8), kcal: 400, protein: 20, slot: 'breakfast' },
  { t: at(9), kcal: 100, protein: null, slot: 'breakfast' },
  { t: at(13, 1), kcal: 700, protein: 30 },
];
const startToday = new Date(2026, 11, 17).getTime();
assert.deepEqual(eatenBySlot(slots, meals, startToday), { breakfast: { kcal: 500, protein: 20 } });

// recent dishes
const logged = [
  { t: at(8, 2), kcal: 1, protein: 1, dish: 'd-dal-bhat' },
  { t: at(8, 9), kcal: 1, protein: 1, dish: 'd-dal-bhat' },
  { t: at(8, 20), kcal: 1, protein: 1, dish: 'd-khichdi' },
  { t: at(8, 1), kcal: 1, protein: 1 },
];
assert.deepEqual(recentDishes(logged, now), { 'd-dal-bhat': 2 });
assert.deepEqual(usualDishes([...logged, ...logged, { t: at(8, 3), kcal: 1, protein: 1, dish: 'd-dal-bhat' }], now), ['d-dal-bhat']);

// workout time
assert.equal(workoutMinOf(null), null);
assert.equal(workoutMinOf({ finishedAt: null }), null);
assert.equal(workoutMinOf({ startedAt: at(17), finishedAt: null }), 17 * 60);

// a pick becomes a logged meal with the dish id
const day = buildDay({ kcal: 2000, protein: 100, goal: 'maintain', slots, prefs: defaultPrefs(), seed: 3 });
const pick = day.slots[0].options[0];
const meal = mealFromOption(pick, 'breakfast', now);
assert.equal(meal.slot, 'breakfast');
assert.equal(meal.dish, pick.dish.id);
assert.equal(meal.kcal, pick.kcal);
assert.ok(meal.name.startsWith(pick.dish.name));
assert.equal(dishName(pick.dish.id), pick.dish.name);

console.log('menuGlue ok');

{
  const o = pick;
  const two = rescale(o, o.servings + 0.5);
  assert.equal(two.servings, o.servings + 0.5);
  assert.ok(two.kcal > o.kcal && two.protein > o.protein);
  assert.equal(rescale(o, o.servings).kcal, o.kcal);
  assert.equal(rescale(o, 0).servings, 0.25);
  assert.equal(rescale(o, 9).servings, 3);
}
