import assert from 'node:assert/strict';
import { addDislike, clearMark, DishTags, dishAllowed, blockedBecause, defaultPrefs, hideDish, markCounts, normalizePrefs, notForMe, removeDislike, setDiet, toggleAllergen, toggleLike, toggleMeat } from '../src/dietCore';
import { foodDefaults } from '../src/foodCore';

const dish = (id: string, diet: DishTags['diet'], extra: Partial<DishTags> = {}): DishTags => ({ id, name: id, diet, meat: [], allergens: [], ingredients: [], ...extra });
const dal = dish('dal', 'vegan', { name: 'Dal bhat', ingredients: ['rice', 'lentils'] });
const paneer = dish('paneer', 'veg', { name: 'Paneer bowl', ingredients: ['paneer', 'rice'], allergens: ['dairy'] });
const omelette = dish('omelette', 'egg', { name: 'Masala omelette', ingredients: ['egg', 'onion'], allergens: ['egg'] });
const chicken = dish('chicken', 'nonveg', { name: 'Chicken curry', ingredients: ['chicken', 'okra'], meat: ['chicken'] });
const fish = dish('fish', 'nonveg', { name: 'Fish fry', meat: ['fish'], allergens: ['fish'] });

// Defaults and old saves
assert.equal(foodDefaults.prefs.diet, 'nonveg');
assert.deepEqual(normalizePrefs(undefined), defaultPrefs()); // an old save has no prefs
assert.deepEqual(normalizePrefs('junk'), defaultPrefs());
const messy = normalizePrefs({ diet: 'martian', meats: ['chicken', 'unicorn', 'chicken'], allergens: ['dairy', 5], dislikes: ['  Okra ', 'okra', '', 7], marks: { a: 'like', b: 'weird', c: 'hidden' }, askBeforeHiding: 'yes', setUp: 1 });
assert.equal(messy.diet, 'nonveg');
assert.deepEqual(messy.meats, ['chicken']);
assert.deepEqual(messy.allergens, ['dairy']);
assert.deepEqual(messy.dislikes, ['okra']);
assert.deepEqual(messy.marks, { a: 'like', c: 'hidden' });
assert.equal(messy.askBeforeHiding, true);
assert.equal(messy.setUp, false);

// Diet rules
const all = [dal, paneer, omelette, chicken, fish];
const names = (p: ReturnType<typeof defaultPrefs>) => all.filter((d) => dishAllowed(d, p)).map((d) => d.id);
assert.deepEqual(names(setDiet(defaultPrefs(), 'nonveg')), ['dal', 'paneer', 'omelette', 'chicken', 'fish']);
assert.deepEqual(names(setDiet(defaultPrefs(), 'egg')), ['dal', 'paneer', 'omelette']); // eggs yes, no meat or fish
assert.deepEqual(names(setDiet(defaultPrefs(), 'veg')), ['dal', 'paneer']);
assert.deepEqual(names(setDiet(defaultPrefs(), 'vegan')), ['dal']);

// Chosen meats only
const chickenOnly = toggleMeat(defaultPrefs(), 'chicken');
assert.deepEqual(names(chickenOnly), ['dal', 'paneer', 'omelette', 'chicken']); // fish is out
assert.deepEqual(names(toggleMeat(chickenOnly, 'chicken')), ['dal', 'paneer', 'omelette', 'chicken', 'fish']); // none chosen means all
assert.deepEqual(names(toggleMeat(setDiet(defaultPrefs(), 'veg'), 'chicken')), ['dal', 'paneer']); // meats do not matter outside Non-veg

// Allergies are hard
const peanutDairy = toggleAllergen(toggleAllergen(defaultPrefs(), 'dairy'), 'egg');
assert.deepEqual(names(peanutDairy), ['dal', 'chicken', 'fish']);
assert.equal(blockedBecause(paneer, peanutDairy), 'allergy');
assert.equal(dishAllowed(paneer, toggleLike(peanutDairy, 'paneer')), false); // a like never beats an allergy

// Typed dislikes match name and ingredients
const noOkra = addDislike(defaultPrefs(), '  Okra ');
assert.deepEqual(noOkra.dislikes, ['okra']);
assert.equal(dishAllowed(chicken, noOkra), false); // okra is an ingredient
assert.equal(blockedBecause(chicken, noOkra), 'dislike');
assert.deepEqual(addDislike(noOkra, 'OKRA').dislikes, ['okra']); // no duplicates
assert.equal(addDislike(noOkra, '   ').dislikes.length, 1);
assert.deepEqual(removeDislike(noOkra, 'okra').dislikes, []);
let many = defaultPrefs();
for (let i = 0; i < 30; i++) many = addDislike(many, `food${i}`);
assert.equal(many.dislikes.length, 20);

// Likes toggle and clear
let p = toggleLike(defaultPrefs(), 'dal');
assert.equal(p.marks.dal, 'like');
assert.equal(toggleLike(p, 'dal').marks.dal, undefined);
assert.deepEqual(markCounts(hideDish(p, 'chicken')), { liked: 1, hidden: 1 });
assert.equal(clearMark(hideDish(p, 'chicken'), 'chicken').marks.chicken, undefined);

// Not for me: a healthy dish gets one nudge, then is hidden for good
let r = notForMe(defaultPrefs(), 'dal', true);
assert.equal(r.nudge, true);
assert.equal(r.prefs.marks.dal, 'nudged');
assert.equal(dishAllowed(dal, r.prefs), true); // kept for now
r = notForMe(r.prefs, 'dal', true);
assert.equal(r.nudge, false);
assert.equal(r.prefs.marks.dal, 'hidden');
assert.equal(dishAllowed(dal, r.prefs), false);
// Not especially healthy: hidden at once
r = notForMe(defaultPrefs(), 'chicken', false);
assert.equal(r.nudge, false);
assert.equal(r.prefs.marks.chicken, 'hidden');
// Setting off: hidden at once
r = notForMe({ ...defaultPrefs(), askBeforeHiding: false }, 'dal', true);
assert.equal(r.nudge, false);
assert.equal(r.prefs.marks.dal, 'hidden');
// "No, hide it for good" after the nudge
assert.equal(hideDish(notForMe(defaultPrefs(), 'dal', true).prefs, 'dal').marks.dal, 'hidden');

console.log('diet ok');
