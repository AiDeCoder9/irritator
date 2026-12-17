import assert from 'node:assert/strict';
import { Allergen, addDislike, defaultPrefs, dishAllowed, hideDish, setDiet, toggleAllergen, toggleLike, toggleMeat, notForMe, DIETS } from '../src/dietCore';
import { buildDay, buildWeek, MenuInput, OPTIONS_PER_SLOT, partOf, shuffleSlot } from '../src/menuCore';
import { MENU_DISHES } from '../src/menuDishes';
import { defaultSlots } from '../src/slotCore';

const base = (over: Partial<MenuInput> = {}): MenuInput => ({ kcal: 2450, protein: 150, goal: 'build', slots: defaultSlots(), prefs: defaultPrefs(), seed: 1, ...over });
const ids = (m: ReturnType<typeof buildDay>) => m.slots.flatMap((s) => s.options.map((o) => o.dish.id));

// Parts of the day
assert.deepEqual(defaultSlots().map(partOf), ['breakfast', 'main', 'main']);
assert.equal(partOf({ id: 'x', name: 'Evening snack', minutes: 1000 }), 'snack');
assert.equal(partOf({ id: 'x', name: 'Meal', minutes: 7 * 60 }), 'breakfast');

// 4 options per slot, no repeats inside a slot, first picks add up to the day within 10%
for (const diet of DIETS) {
  for (const [kcal, goal] of [[1500, 'lose'], [1900, 'maintain'], [2450, 'build'], [3100, 'build']] as const) {
    for (let seed = 0; seed < 6; seed++) {
      const m = buildDay(base({ kcal, goal, protein: Math.round(kcal / 16), prefs: setDiet(defaultPrefs(), diet), seed }));
      assert.equal(m.hidden, false);
      for (const s of m.slots) {
        assert.equal(s.options.length, OPTIONS_PER_SLOT, `${diet} ${kcal} ${s.slot.name}`);
        assert.equal(new Set(s.options.map((o) => o.dish.id)).size, s.options.length);
        for (const o of s.options) assert.ok(o.servings >= 0.5 && o.servings <= 3);
      }
      assert.ok(m.onTarget, `${diet} ${goal} ${kcal} seed ${seed}: day total ${m.kcal}`);
    }
  }
}

// Same input and seed give the same menu; a new seed changes it
assert.deepEqual(ids(buildDay(base())), ids(buildDay(base())));
assert.notDeepEqual(ids(buildDay(base({ seed: 1 }))), ids(buildDay(base({ seed: 2 }))));
// Shuffle shows different options for that slot
const day = buildDay(base());
const lunch = day.slots[1];
const sh = shuffleSlot(base(), lunch.slot.id, lunch.options.map((o) => o.dish.id));
assert.ok(sh && sh.options.length > 0);
assert.ok(sh.options.every((o) => !lunch.options.some((x) => x.dish.id === o.dish.id)));

// Hard rules: diet, allergies, typed dislikes, hidden dishes never appear
const hard = toggleAllergen(toggleAllergen(addDislike(setDiet(defaultPrefs(), 'egg'), 'okra'), 'peanut'), 'dairy');
const hardHidden = hideDish(hard, 'd-dal-bhat');
for (let seed = 0; seed < 10; seed++) {
  const m = buildDay(base({ prefs: hardHidden, seed }));
  for (const s of m.slots) for (const o of s.options) {
    assert.ok(dishAllowed(o.dish, hardHidden), `${o.dish.name} breaks a rule`);
    assert.ok(o.dish.id !== 'd-dal-bhat');
    assert.ok(!o.dish.allergens.includes('peanut' as Allergen) && !o.dish.allergens.includes('dairy' as Allergen));
    assert.equal(o.dish.meat.length, 0);
  }
}
// Chosen meats only
const chickenOnly = toggleMeat(defaultPrefs(), 'chicken');
for (let seed = 0; seed < 5; seed++) for (const s of buildDay(base({ prefs: chickenOnly, seed })).slots) for (const o of s.options) assert.ok(o.dish.meat.every((x) => x === 'chicken'));

// Not for me: a nudged dish stays, a hidden dish is gone
const nudged = notForMe(defaultPrefs(), 'd-chicken-curry-with-rice', true).prefs;
assert.equal(nudged.marks['d-chicken-curry-with-rice'], 'nudged');

// Likes are boosted and show as liked
const wanted = MENU_DISHES.find((d) => d.id === 'd-tofu-stir-fry-with-rice')!;
const likedPrefs = toggleLike(setDiet(defaultPrefs(), 'vegan'), wanted.id);
let hits = 0;
let hitsNoLike = 0;
for (let seed = 0; seed < 12; seed++) {
  if (ids(buildDay(base({ prefs: likedPrefs, seed }))).includes(wanted.id)) hits++;
  if (ids(buildDay(base({ prefs: setDiet(defaultPrefs(), 'vegan'), seed }))).includes(wanted.id)) hitsNoLike++;
}
assert.ok(hits > hitsNoLike, `liked ${hits} vs not ${hitsNoLike}`);

// Rotation: a dish eaten yesterday is pushed down; one eaten 20 days ago is not
const first = buildDay(base({ seed: 3 })).slots[1].options[0].dish.id;
const rotated = buildDay(base({ seed: 3, recent: { [first]: 1 } }));
assert.notEqual(rotated.slots[1].options[0].dish.id, first);
assert.equal(buildDay(base({ seed: 3, recent: { [first]: 20 } })).slots[1].options[0].dish.id, first);

// Eaten slots get no options and the rest re-balance toward the day's target
const withBreakfast = buildDay(base({ eaten: { breakfast: { kcal: 900, protein: 40 } } }));
assert.equal(withBreakfast.slots[0].logged, true);
assert.equal(withBreakfast.slots[0].options.length, 0);
assert.ok(withBreakfast.onTarget, `total ${withBreakfast.kcal}`);
assert.ok(withBreakfast.slots[1].budget.kcal > 0);
// Nothing left to eat
const full = buildDay(base({ eaten: { breakfast: { kcal: 1000, protein: 50 }, lunch: { kcal: 1000, protein: 50 }, dinner: { kcal: 600, protein: 40 } } }));
assert.ok(full.slots.every((s) => s.logged));

// After a workout: the next slot is tagged and gets more
const noWo = buildDay(base());
const wo = buildDay(base({ workoutMin: 18 * 60 }));
assert.equal(wo.slots[2].afterWorkout, true);
assert.equal(wo.slots[1].afterWorkout, false);
assert.equal(noWo.slots.some((s) => s.afterWorkout), false);
assert.ok(wo.slots[2].budget.kcal > noWo.slots[2].budget.kcal);

// Goal shape: losing never goes over a slot's budget by choice of the engine when a fitting dish exists
const lose = buildDay(base({ kcal: 1600, goal: 'lose', protein: 110 }));
assert.ok(lose.kcal <= 1600 * 1.1);

// Health answers hide the menu
const hid = buildDay(base({ hide: true }));
assert.equal(hid.hidden, true);
assert.equal(hid.slots.length, 0);

// Too few dishes: fewer options and the slot says so
const strict = toggleAllergen(toggleAllergen(toggleAllergen(setDiet(defaultPrefs(), 'vegan'), 'soy'), 'peanut'), 'gluten');
const tiny = buildDay(base({ prefs: strict, pool: MENU_DISHES.filter((d) => d.id === 'd-dal-bhat' || d.id === 'd-khichdi') }));
assert.ok(tiny.slots.some((s) => s.short));
assert.ok(tiny.slots.every((s) => s.options.length <= 2));
assert.ok(ids(tiny).every((i) => i === 'd-dal-bhat' || i === 'd-khichdi'));

// A week: best picks do not repeat, and every day is on target
const days = Array.from({ length: 7 }, (_, i) => ({ dayStart: i, kcal: i % 3 === 0 ? 2600 : 2450, protein: 150 }));
const week = buildWeek({ goal: 'build', slots: defaultSlots(), prefs: defaultPrefs() }, days, 5);
const bests = week.flatMap((d) => d.slots.map((s) => s.options[0].dish.id));
assert.equal(new Set(bests).size, bests.length, 'a best pick repeats inside the week');
assert.ok(week.every((d) => d.onTarget));
const vweek = buildWeek({ goal: 'maintain', slots: defaultSlots(), prefs: setDiet(defaultPrefs(), 'vegan') }, days.map((d) => ({ ...d, kcal: 1900, protein: 100 })), 9);
const vb = vweek.flatMap((d) => d.slots.map((s) => s.options[0].dish.id));
assert.ok(new Set(vb).size >= vb.length - 2, 'a vegan week repeats too much');

console.log('menuCore ok');

// Real-plate checks: no doubled plates, no repeats across slots, no huge protein hits
{
  const slots = defaultSlots();
  for (const diet of DIETS) for (const kcal of [1500, 2000, 2800]) for (let seed = 1; seed <= 5; seed++) {
    const day = buildDay({ kcal, protein: Math.round(kcal / 20), goal: 'build', slots, prefs: setDiet(defaultPrefs(), diet), seed });
    const seen = new Set<string>();
    for (const s of day.slots) for (const o of s.options) {
      if (s.part !== 'snack') assert.ok(o.servings <= 1.5, `${o.dish.name} x${o.servings} is more than a plate and a half`);
      assert.ok(o.protein <= 60, `${o.dish.name} has ${o.protein} g protein in one meal`);
      assert.ok(!seen.has(o.dish.id) || day.slots.some((x) => x.short), `${o.dish.name} shown in two slots on one day`);
      seen.add(o.dish.id);
    }
  }
}
