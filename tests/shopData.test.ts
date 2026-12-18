import assert from 'node:assert/strict';
import { MENU_DISHES } from '../src/menuDishes';
import { COOK, ITEMS, dietAtMost, itemByKey, itemOfName, linesOf } from '../src/shopData';

// The master list
assert.equal(new Set(ITEMS.map((i) => i.key)).size, ITEMS.length, 'item keys are unique');
for (const i of ITEMS) assert.ok(i.step > 0 && i.name.length > 0);
for (const c of COOK) assert.ok(itemByKey(c.item), `cook item ${c.item}`);

// Every dish has amounts, and every item in them is allowed by that dish's own tags,
// so a shopping list can never contain something a person's diet or allergies rule out.
for (const d of MENU_DISHES) {
  const lines = linesOf(d.id);
  assert.ok(lines.length > 0, `${d.name} has no amounts`);
  const keys = new Set(lines.map((l) => l.item));
  for (const ing of d.ingredients) {
    const it = itemOfName(ing);
    assert.ok(it, `${d.name}: "${ing}" is not a known ingredient`);
    assert.ok(keys.has(it.key), `${d.name}: "${ing}" is tagged but missing from the amounts`);
  }
  let grams = 0;
  for (const l of lines) {
    const it = itemByKey(l.item);
    assert.ok(it, `${d.name}: item ${l.item}`);
    assert.ok(l.qty > 0, `${d.name}: ${l.item} amount`);
    assert.ok(dietAtMost(it.diet, d.diet), `${d.name} (${d.diet}) lists ${it.name}, which is ${it.diet}`);
    for (const a of it.allergens) assert.ok(d.allergens.includes(a), `${d.name} lists ${it.name} (${a}) but is not tagged ${a}`);
    if (it.unit === 'g' || it.unit === 'ml') grams += l.qty;
  }
  if (grams > 0) assert.ok(grams >= 8 && grams <= 700, `${d.name}: ${grams} g in one serving looks wrong`);
}
// Unknown dish
assert.deepEqual(linesOf('d-nope'), []);

console.log('shopData ok', MENU_DISHES.length, 'dishes', ITEMS.length, 'items');
