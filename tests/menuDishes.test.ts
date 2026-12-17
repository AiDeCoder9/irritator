import assert from 'node:assert/strict';
import { ALLERGENS, DIETS, defaultPrefs, dishAllowed, setDiet, toggleAllergen, Allergen } from '../src/dietCore';
import { LOCAL_DISHES } from '../src/localFoods';
import { MENU_DISHES, MealPart, dishById } from '../src/menuDishes';

// Every dish already in the Add list is tagged, with the same numbers.
for (const l of LOCAL_DISHES) {
  const d = MENU_DISHES.find((m) => m.name === l.name);
  assert.ok(d, `${l.name} has no tags`);
  assert.equal(d.kcal, l.kcal);
  assert.equal(d.protein, l.protein);
}
assert.ok(MENU_DISHES.length >= 120, `only ${MENU_DISHES.length} dishes`);

// Ids are unique and stable
assert.equal(new Set(MENU_DISHES.map((d) => d.id)).size, MENU_DISHES.length);
assert.equal(dishById('d-dal-bhat')?.name, 'Dal bhat');
assert.equal(dishById('nope'), null);

// Numbers are sane
for (const d of MENU_DISHES) {
  assert.ok(Number.isFinite(d.kcal) && d.kcal > 0 && d.kcal <= 1000, `${d.name}: kcal ${d.kcal}`);
  assert.ok(Number.isFinite(d.protein) && d.protein >= 0 && d.protein <= 60, `${d.name}: protein ${d.protein}`);
  assert.ok(d.protein * 4 <= d.kcal, `${d.name}: more protein calories than calories`);
  if (d.kind === 'meal' && !d.parts.includes('snack')) assert.ok(d.kcal >= 200, `${d.name}: too small for a meal`);
  assert.ok(d.serving.length > 0 && d.ingredients.length > 0, `${d.name}: missing serving or ingredients`);
}

// Tags agree with each other and with the ingredients (a safety net for allergies)
const has = (ing: string[], ...words: string[]) => ing.some((i) => words.some((w) => new RegExp(`\\b${w}`).test(i)));
const MEAT_WORDS = ['chicken', 'fish', 'tuna', 'beef', 'pork', 'lamb', 'goat', 'buffalo', 'duck', 'meat', 'mutton'];
for (const d of MENU_DISHES) {
  const ing = d.ingredients.map((i) => i.toLowerCase());
  const ingD = ing.map((i) => i.replace('peanut butter', 'peanut paste').replace(/(soy|oat|almond|coconut) milk/, 'plant drink'));
  const rank = DIETS.indexOf(d.diet); // nonveg 0, egg 1, veg 2, vegan 3
  if (d.diet === 'nonveg') assert.ok(d.meat.length > 0, `${d.name}: Non-veg with no meat tag`);
  else assert.equal(d.meat.length, 0, `${d.name}: meat tag on a ${d.diet} dish`);
  if (d.diet !== 'nonveg') assert.ok(!has(ing, ...MEAT_WORDS), `${d.name}: meat in a ${d.diet} dish`);
  if (rank >= 2) assert.ok(!has(ing, 'eggs?'), `${d.name}: egg in a ${d.diet} dish`);
  if (d.diet === 'vegan') assert.ok(!has(ingD, 'milk', 'curd', 'yoghurt', 'paneer', 'cheese', 'ghee', 'butter', 'cream', 'whey', 'honey'), `${d.name}: dairy or honey in a vegan dish`);
  if (d.allergens.includes('dairy')) assert.notEqual(d.diet, 'vegan', `${d.name}: dairy allergen on a vegan dish`);
  if (d.allergens.includes('egg')) assert.ok(rank <= 1, `${d.name}: egg allergen needs diet egg or non-veg`);
  if (d.allergens.includes('fish')) assert.ok(d.meat.includes('fish'), `${d.name}: fish allergen without fish`);
  const need = (a: Allergen, ...w: string[]) => has(a === 'dairy' ? ingD : ing, ...w) && assert.ok(d.allergens.includes(a), `${d.name}: ${w.join('/')} but no ${a} allergen`);
  need('dairy', 'milk', 'curd', 'yoghurt', 'paneer', 'cheese', 'ghee', 'butter', 'cream', 'whey');
  need('egg', 'eggs?', 'mayonnaise');
  need('fish', 'fish', 'tuna');
  need('peanut', 'peanut');
  need('treenut', 'almond', 'walnut', 'cashew');
  need('soy', 'soy', 'tofu');
  need('gluten', 'wheat', 'bread', 'noodles', 'semolina', 'oats', 'corn flakes');
  need('sesame', 'sesame', 'hummus', 'tahini');
}

// Coverage: whatever the diet and whichever single allergy, every part of the day has enough choices to build 4 options
const parts: MealPart[] = ['breakfast', 'main', 'snack'];
const need = (diet: (typeof DIETS)[number], allergen: Allergen | null, part: MealPart) => {
  let p = setDiet(defaultPrefs(), diet);
  if (allergen) p = toggleAllergen(p, allergen);
  return MENU_DISHES.filter((d) => dishAllowed(d, p) && d.parts.includes(part) && (part === 'snack' ? d.kind === 'snack' || d.kind === 'drink' : d.kind === 'meal'));
};
for (const diet of DIETS) {
  for (const part of parts) {
    assert.ok(need(diet, null, part).length >= 6, `${diet} ${part}: only ${need(diet, null, part).length} dishes`);
    for (const a of ALLERGENS) assert.ok(need(diet, a, part).length >= 4, `${diet} ${part} without ${a}: only ${need(diet, a, part).length}`);
  }
}

// A vegan menu never contains meat, egg or dairy
const vegan = setDiet(defaultPrefs(), 'vegan');
assert.ok(MENU_DISHES.filter((d) => dishAllowed(d, vegan)).every((d) => d.diet === 'vegan'));


// Anchors checked against USDA FoodData Central and published Nepali and Indian plate data (Dec 2026).
// Ranges are wide on purpose: a dish is a typical plate, not a lab value.
{
  const anchors: [string, number, number, number, number][] = [
    // name, kcal min, kcal max, protein min, protein max
    ['Dal bhat', 460, 700, 12, 25],
    ['Cooked rice', 180, 230, 3.5, 5],
    ['Roti or chapati', 85, 125, 2.5, 4.5],
    ['Boiled egg', 70, 80, 5.5, 6.5],
    ['Steamed chicken momo', 350, 460, 15, 30],
    ['Two boiled eggs', 140, 160, 11, 13],
    ['Paneer cubes', 120, 170, 8, 11],
    ['Boiled eggs with fruit', 280, 360, 17, 21],
    ['Tofu stir fry with rice', 420, 600, 18, 30],
    ['Paneer rice bowl', 480, 650, 22, 32],
    ['Grilled fish with rice and veg', 400, 520, 28, 38],
    ['Chicken curry with rice', 520, 700, 30, 45],
    ['Lentil soup with 3 rotis', 450, 600, 18, 30],
    ['Chickpea curry with rice', 450, 620, 15, 22],
  ];
  for (const [name, kmin, kmax, pmin, pmax] of anchors) {
    const d = MENU_DISHES.find((x) => x.name === name);
    assert.ok(d, `missing ${name}`);
    assert.ok(d!.kcal >= kmin && d!.kcal <= kmax, `${name} kcal ${d!.kcal} outside ${kmin}-${kmax}`);
    assert.ok(d!.protein >= pmin && d!.protein <= pmax, `${name} protein ${d!.protein} outside ${pmin}-${pmax}`);
  }
}

{
  for (const d of MENU_DISHES) {
    // pure lean protein is about 0.19 g per kcal (chicken breast 31 g / 165 kcal); nothing real goes above 0.22
    assert.ok(d.protein / d.kcal <= 0.22, `${d.name}: ${d.protein} g in ${d.kcal} kcal is too protein dense`);
  }
}

console.log(`menuDishes ok: ${MENU_DISHES.length} dishes`);
