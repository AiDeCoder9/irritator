import assert from 'node:assert/strict';
import { ALLERGENS, DIETS, defaultPrefs, setDiet, toggleAllergen, toggleLike, type FoodPrefs } from '../src/dietCore';
import { MENU_DISHES, dishById } from '../src/menuDishes';
import { defaultSlots } from '../src/slotCore';
import { itemByKey, dietAtMost } from '../src/shopData';
import {
  BuildInput, MonthPlan, POOL_CAP, active, addCustom, addDish, atHome, buildMonthPlan, changesFrom, confirmPlan, dayKcal, daysInMonth, dishRows, dropDish, freshLines, monthDayStarts,
  nextFirsts, nextMonthKey, normalizeStore, stepFor, progressOf, qtyText, rawTotals, removeLine, savePlan, setAtHome, setBought, setQty, shareText, stapleLines, swapDish, swapOptions, weeksIn, emptyStore, KEEP_MONTHS,
} from '../src/shopCore';

const snapOf = (p: FoodPrefs) => ({ diet: p.diet, goal: 'build' as const, gymDays: 4, allergens: p.allergens });
// Gym on Mon to Thu: a little more food and a workout in the morning.
const daysOf = (month: string, kcal = 2450) => monthDayStarts(month).map((dayStart) => {
  const gym = [1, 2, 3, 4].includes(new Date(dayStart).getDay());
  return { dayStart, kcal: gym ? kcal : kcal - 150, protein: 150, workoutMin: gym ? 7 * 60 : null, load: gym ? ('normal' as const) : undefined };
});
const input = (month: string, prefs: FoodPrefs, over: Partial<BuildInput> = {}): BuildInput => ({ month, slots: defaultSlots(), prefs, goal: 'build', days: daysOf(month), now: 0, snap: snapOf(prefs), ...over });
const dishesOf = (p: MonthPlan) => new Set(p.days.flatMap((d) => d.picks.flatMap((x) => [x.dish, ...x.sides.map((s) => s.dish)])));

// Months
assert.equal(daysInMonth('2027-01'), 31);
assert.equal(daysInMonth('2027-02'), 28);
assert.equal(nextMonthKey('2027-12'), '2028-01');

// Every diet, with a peanut and a gluten allergy: every dish and every item on the list is allowed, and no month breaks a rule.
for (const diet of DIETS) {
  let prefs = toggleAllergen(toggleAllergen(setDiet(defaultPrefs(), diet), 'peanut'), 'gluten');
  const plan = buildMonthPlan(input('2027-01', prefs));
  assert.equal(plan.days.length, 31);
  for (const id of dishesOf(plan)) {
    const d = dishById(id)!;
    assert.ok(dietAtMost(d.diet, diet), `${diet}: ${d.name}`);
    assert.ok(!d.allergens.includes('peanut') && !d.allergens.includes('gluten'), `${diet}: ${d.name} has an allergen`);
  }
  const all = [...stapleLines(plan), ...Array.from({ length: weeksIn(plan) }, (_, i) => freshLines(plan, i + 1)).flat()];
  assert.ok(all.length > 8, `${diet}: list has ${all.length} lines`);
  for (const l of all) {
    assert.ok(dietAtMost(l.item.diet, diet), `${diet} list has ${l.item.name} (${l.item.diet})`);
    for (const a of l.item.allergens) assert.ok(a !== 'peanut' && a !== 'gluten', `${diet} list has ${l.item.name} (${a})`);
  }
  // Every day is planned and lands near the day's target; the month uses a short list of dishes.
  let worst = 0;
  for (const d of plan.days) {
    assert.ok(d.picks.length === 3, `${diet} day ${d.day} has ${d.picks.length} meals`);
    worst = Math.max(worst, Math.abs(dayKcal(d) - 2450) / 2450);
  }
  assert.ok(worst < 0.25, `${diet}: a day is ${Math.round(worst * 100)}% off`);
  const mains = new Set(plan.days.flatMap((d) => d.picks.map((p) => p.dish)));
  assert.ok(mains.size <= POOL_CAP.breakfast + POOL_CAP.main + POOL_CAP.snack + 4, `${diet}: ${mains.size} dishes`);
}

const veg = setDiet(defaultPrefs(), 'veg');
const jan = buildMonthPlan(input('2027-01', veg));
assert.equal(jan.status, 'draft');
assert.equal(confirmPlan(jan).status, 'confirmed');

// Amounts are sensible: a month of rice is some kilos, never absurd, and rounded to a size you can buy.
for (const l of stapleLines(jan)) assert.ok(l.qty >= l.item.step && l.qty % l.item.step === 0 && l.qty < 20000, `${l.item.name} ${l.qty}`);
const rice = stapleLines(jan).find((l) => l.item.key === 'rice');
assert.ok(rice && rice.qty >= 2000 && rice.qty <= 9000, `rice ${rice?.qty}`);
assert.ok(rice!.dishes.length > 0 && rice!.dishes[0].times >= rice!.dishes[rice!.dishes.length - 1].times);
// Staples are only things that keep; fresh lines carry their week.
assert.ok(stapleLines(jan).every((l) => l.item.keeps === 'staple' && l.week === null));
assert.ok(freshLines(jan, 2).every((l) => l.item.keeps === 'fresh' && l.week === 2 && l.key.endsWith('@2')));
// Weeks add up: every day is counted once.
assert.equal(weeksIn(jan), 5);
assert.equal(weeksIn(buildMonthPlan(input('2027-02', veg))), 4);
const raw = rawTotals(jan, 1, 31);
const byWeek: Record<string, number> = {};
for (let w = 1; w <= 5; w++) for (const [k, v] of Object.entries(rawTotals(jan, (w - 1) * 7 + 1, w * 7))) byWeek[k] = (byWeek[k] ?? 0) + v;
for (const k of Object.keys(raw)) assert.ok(Math.abs(raw[k] - byWeek[k]) < 1e-6, k);

// Different every month, from the same person. What rested stays out of the way, what was dropped stays off.
const dropId = [...dishesOf(jan)].map((id) => dishById(id)!).find((d) => d.kind === 'meal')!.id;
const janEdited = dropDish(jan, dropId);
const feb = buildMonthPlan(input('2027-02', veg, { prev: janEdited }));
const mar = buildMonthPlan(input('2027-03', veg, { prev: feb }));
const common = (a: MonthPlan, b: MonthPlan) => [...dishesOf(a)].filter((x) => dishesOf(b).has(x)).length / Math.max(1, Math.min(dishesOf(a).size, dishesOf(b).size));
assert.ok(common(jan, feb) < 0.8, `Feb shares ${Math.round(common(jan, feb) * 100)}% of its dishes with Jan`);
assert.ok(common(feb, mar) < 0.8, `Mar shares ${Math.round(common(feb, mar) * 100)}% with Feb`);
assert.ok(!dishesOf(feb).has(dropId), 'a dropped dish stays off next month');
assert.ok(feb.resting.length > 0 && feb.resting.every((id) => !dishesOf(feb).has(id)), 'resting dishes are not in the plan');
const ch = changesFrom(janEdited, feb);
assert.deepEqual(ch.stayOff, [dropId]);
assert.ok(ch.added.length > 0);
// The same month, the same person, the same inputs: the same plan.
assert.deepEqual(buildMonthPlan(input('2027-01', veg)).days, jan.days);
// A liked dish does not rest.
const likedTop = toggleLike(veg, [...dishesOf(jan)][0]);
assert.ok(!buildMonthPlan(input('2027-02', likedTop, { prev: jan })).resting.includes([...dishesOf(jan)][0]));
// Health answers hide the plan.
assert.equal(buildMonthPlan(input('2027-01', veg, { hide: true })).days.length, 0);
// A heavier training month buys more.
const heavy = buildMonthPlan(input('2027-01', veg, { days: daysOf('2027-01', 3100) }));
const kcalSum = (p: MonthPlan) => p.days.reduce((a, d) => a + dayKcal(d), 0);
assert.ok(kcalSum(heavy) > kcalSum(jan) * 1.1);

// Editing
const before = rawTotals(jan, 1, 31);
const dropped = dropDish(jan, dropId);
const lost = Object.entries(rawTotals(dropped, 1, 31)).some(([k, v]) => v < before[k] - 1e-9) || Object.keys(before).some((k) => !(k in rawTotals(dropped, 1, 31)));
assert.ok(lost, 'dropping a dish takes its ingredients off the list');
assert.ok(dropped.dropped.includes(dropId) && !dishesOf(dropped).has(dropId));
const opts = swapOptions(jan, dropId, veg);
assert.ok(opts.length > 0 && opts.every((d) => !dishesOf(jan).has(d.id)));
const swapped = swapDish(jan, dropId, opts[0].id);
assert.ok(dishesOf(swapped).has(opts[0].id) && !dishesOf(swapped).has(dropId));
const target = jan.days.find((d) => d.picks.some((p) => p.dish === dropId))!;
const was = dayKcal(target);
const now = dayKcal(swapped.days.find((d) => d.day === target.day)!);
assert.ok(Math.abs(now - was) / was < 0.2, 'a swap keeps the calories about the same');
const extra = MENU_DISHES.find((d) => d.kind === 'meal' && d.parts.includes('main') && !dishesOf(jan).has(d.id) && dietAtMost(d.diet, 'veg'))!;
const added = addDish(jan, extra.id, defaultSlots());
assert.ok(dishRows(added).find((r) => r.dish.id === extra.id)!.times >= 4);
assert.ok(dishRows(jan).every((r) => r.times >= 1));

// Marks: bought, at home, removed, a changed amount, own items. Progress counts what is still to buy.
const first = stapleLines(jan)[0];
let p = setBought(jan, first.key, true);
assert.equal(stapleLines(p)[0].mark.bought, true);
const total = progressOf(jan).total;
assert.equal(progressOf(p).bought, 1);
p = setAtHome(p, stapleLines(p)[1].key, true);
assert.equal(progressOf(p).total, total - 1);
assert.equal(atHome(stapleLines(p)).length, 1);
assert.equal(active(stapleLines(p)).length, stapleLines(p).length - 1);
p = setQty(p, first.key, 7000);
assert.equal(stapleLines(p)[0].qty, 7000);
assert.equal(stapleLines(p)[0].suggested, first.suggested);
p = setQty(p, first.key, null);
assert.equal(stapleLines(p)[0].qty, first.suggested);
p = removeLine(p, stapleLines(p)[2].key);
assert.equal(progressOf(p).total, total - 2);
p = addCustom(p, 'c1', ' Dish soap ', '2');
assert.equal(progressOf(p).total, total - 1);
assert.equal(addCustom(p, 'c2', '   ').custom.length, 1);

// Text
assert.equal(qtyText(itemByKey('rice')!, 5000), '5 kg');
assert.equal(qtyText(itemByKey('rice')!, 750), '750 g');
assert.equal(qtyText(itemByKey('milk')!, 1500), '1.5 L');
assert.equal(qtyText(itemByKey('eggs')!, 12), '12 pcs');
const text = shareText(p, 'staples');
assert.ok(text.startsWith('January shopping list, monthly staples (estimate)') && text.includes('Dish soap: 2') && !text.includes(first.item.name), 'bought items are not shared');
assert.ok(shareText(p, 2).includes('fresh food week 2'));

// Storage
let store = emptyStore();
for (let m = 1; m <= 14; m++) store = savePlan(store, { ...jan, month: `${2026 + Math.floor((m - 1) / 12)}-${String(((m - 1) % 12) + 1).padStart(2, '0')}` });
assert.equal(Object.keys(store.plans).length, KEEP_MONTHS);
assert.ok(!('2026-01' in store.plans) && '2027-02' in store.plans);
assert.deepEqual(normalizeStore(JSON.parse(JSON.stringify(store))), store);
assert.deepEqual(normalizeStore(null), emptyStore());
assert.deepEqual(normalizeStore({ plans: { bad: 1, '2027-01': { days: 'x' } } }), emptyStore());
assert.equal(ALLERGENS.length > 0, true);

// Calorie fit: over a month, each day lands close to its own target, for small and large targets and every diet.
for (const diet of DIETS) {
  for (const base of [1800, 2450, 3000]) {
    const days = daysOf('2027-01', base);
    const plan = buildMonthPlan(input('2027-01', setDiet(defaultPrefs(), diet), { days }));
    const ratios = plan.days.map((d, i) => dayKcal(d) / days[i].kcal);
    const avg = ratios.reduce((a, b) => a + b, 0) / ratios.length;
    assert.ok(avg > 0.95 && avg < 1.05, `${diet} ${base}: average ${avg.toFixed(2)}`);
    assert.ok(Math.min(...ratios) > 0.86 && Math.max(...ratios) < 1.16, `${diet} ${base}: day ${Math.min(...ratios).toFixed(2)} to ${Math.max(...ratios).toFixed(2)}`);
  }
}

// Units: metric is the default, imperial rounds to sensible pounds, ounces, quarts and fluid ounces.
const riceI = itemByKey('rice')!;
const oilI = itemByKey('oil')!;
const eggsI = itemByKey('eggs')!;
assert.equal(qtyText(riceI, 5000), '5 kg');
assert.equal(qtyText(riceI, 5000, true), '11 lb');
assert.equal(qtyText(riceI, 250, true), '9 oz');
assert.equal(qtyText(oilI, 1500), '1.5 L');
assert.equal(qtyText(oilI, 1000, true), '1.1 qt');
assert.equal(qtyText(oilI, 100, true), '3 fl oz');
assert.equal(qtyText(eggsI, 12, true), '12 pcs');
assert.ok(stepFor(riceI, true) > 100 && stepFor(riceI, false) === riceI.step && stepFor(eggsI, true) === eggsI.step);
assert.ok(shareText(jan, 'staples', true).includes(' lb'));
assert.ok(!shareText(jan, 'staples').includes(' lb'));

// Reminders: the 1st of the next months, always in the future, at the chosen hour.
const mid = new Date(2027, 0, 15, 10).getTime();
const firsts = nextFirsts(mid, 3);
assert.deepEqual(firsts.map((t) => new Date(t).toISOString().slice(0, 7) === '' ? '' : `${new Date(t).getFullYear()}-${new Date(t).getMonth() + 1}-${new Date(t).getDate()}-${new Date(t).getHours()}`), ['2027-2-1-9', '2027-3-1-9', '2027-4-1-9']);
const earlyFirst = new Date(2027, 0, 1, 7).getTime();
assert.equal(new Date(nextFirsts(earlyFirst, 1)[0]).getMonth(), 0, 'the 1st at 9 still counts when it is 7am on the 1st');
assert.equal(new Date(nextFirsts(new Date(2027, 11, 20).getTime(), 2)[1]).getFullYear(), 2028);
// The reminder switch survives saving and loading, and is off by default.
assert.equal(emptyStore().remind, false);
assert.equal(normalizeStore({ plans: {}, remind: true }).remind, true);
assert.equal(normalizeStore({ plans: {}, remind: 'yes' }).remind, false);
assert.equal(savePlan({ ...emptyStore(), remind: true }, jan).remind, true);

console.log('shopCore ok');
