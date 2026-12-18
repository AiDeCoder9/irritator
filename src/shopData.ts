// What to buy for each dish. Pure data and parsing, no storage, so it can be tested alone.
// Plan: claude/irritator-shopping-list-plan-2026-12-18.md
// All amounts are estimates for ONE serving of the dish (as in menuDishes.ts) in raw weight (g), liquid (ml) or pieces (pc).
// Real recipes and pack sizes vary, so the app labels the list as an estimate and lets people edit every amount.

import { ALLERGENS, Allergen, DIETS, Diet } from './dietCore';
import { MENU_DISHES } from './menuDishes';

export type Unit = 'g' | 'ml' | 'pc';
export type Group = 'grains' | 'pulses' | 'veg' | 'fruit' | 'dairy' | 'meat' | 'nuts' | 'pantry';
export const GROUPS: Group[] = ['grains', 'pulses', 'veg', 'fruit', 'dairy', 'meat', 'nuts', 'pantry'];
export const GROUP_LABEL: Record<Group, string> = { grains: 'Grains and flour', pulses: 'Dal, beans and soy', veg: 'Vegetables', fruit: 'Fruit', dairy: 'Milk, eggs and dairy', meat: 'Meat and fish', nuts: 'Nuts, seeds and dry fruit', pantry: 'Oil, spices and sauces' };
/** staple: keeps well, bought once a month. fresh: bought every week. */
export type Keeps = 'staple' | 'fresh';

/** One thing you can buy. diet and allergens say what it is, so a dish can never pull in something its tags do not allow. */
export type Item = { key: string; name: string; group: Group; unit: Unit; /** The smallest amount you would buy, in the same unit. Amounts are rounded up to a multiple of it. */ step: number; keeps: Keeps; diet: Diet; allergens: Allergen[] };

// key | shown name | group | unit | step | keeps | diet | allergens | other names used in dish tags
const MASTER = `
rice|Rice|grains|g|250|staple|vegan||
wheat flour|Whole-wheat flour (atta)|grains|g|250|staple|vegan|gluten|
rice flour|Rice flour|grains|g|250|staple|vegan||
maize flour|Maize flour|grains|g|250|staple|vegan||
millet flour|Millet flour|grains|g|250|staple|vegan||
finger millet|Finger millet|grains|g|250|staple|vegan||
semolina|Semolina (suji)|grains|g|250|staple|vegan|gluten|
gram flour|Gram flour (besan)|grains|g|250|staple|vegan||
beaten rice|Beaten rice (chiura, poha)|grains|g|250|staple|vegan||flattened rice
oats|Rolled oats|grains|g|250|staple|vegan|gluten|
corn flakes|Corn flakes|grains|g|250|staple|vegan|gluten|
noodles|Noodles|grains|g|250|staple|vegan|gluten|
quinoa|Quinoa|grains|g|250|staple|vegan||
chickpea penne|Chickpea pasta|grains|g|250|staple|vegan||
bread|Bread (slices)|grains|pc|10|fresh|vegan|gluten|
wheat wrap|Wheat wraps|grains|pc|4|fresh|vegan|gluten|
lentils|Lentils (dal)|pulses|g|250|staple|vegan||
black lentils|Black lentils (urad)|pulses|g|250|staple|vegan||
moong dal|Moong dal|pulses|g|250|staple|vegan||
chickpeas|Chickpeas, dried|pulses|g|250|staple|vegan||
kidney beans|Kidney beans (rajma), dried|pulses|g|250|staple|vegan||
black beans|Black beans, dried|pulses|g|250|staple|vegan||
soya chunks|Soya chunks|pulses|g|250|staple|vegan|soy|
tofu|Tofu|pulses|g|200|fresh|vegan|soy|
onion|Onions|veg|g|250|fresh|vegan||
tomato|Tomatoes|veg|g|250|fresh|vegan||
potato|Potatoes|veg|g|500|fresh|vegan||
sweet potato|Sweet potatoes|veg|g|250|fresh|vegan||
cabbage|Cabbage|veg|g|250|fresh|vegan||
carrot|Carrots|veg|g|250|fresh|vegan||
cauliflower|Cauliflower|veg|g|250|fresh|vegan||
spinach|Spinach and greens|veg|g|250|fresh|vegan||
cucumber|Cucumber|veg|g|250|fresh|vegan||
lettuce|Lettuce|veg|g|100|fresh|vegan||
garlic|Garlic|veg|g|50|fresh|vegan||
ginger|Ginger|veg|g|50|fresh|vegan||
green chilli|Green chilli|veg|g|50|fresh|vegan||
corn|Sweet corn|veg|g|100|fresh|vegan||
sprouts|Sprouts|veg|g|100|fresh|vegan||mixed sprouts
gundruk|Gundruk (fermented greens)|veg|g|100|staple|vegan||fermented greens
vegetables|Mixed vegetables|veg|g|250|fresh|vegan||mixed vegetables
salad|Salad vegetables|veg|g|250|fresh|vegan||
banana|Bananas|fruit|pc|1|fresh|vegan||
apple|Apples|fruit|pc|1|fresh|vegan||
berries|Berries|fruit|g|100|fresh|vegan||
fruit|Seasonal fruit|fruit|g|250|fresh|vegan||mixed fruit
lemon|Lemons|fruit|pc|1|fresh|vegan||
milk|Milk|dairy|ml|500|fresh|veg|dairy|
curd|Curd|dairy|g|250|fresh|veg|dairy|
yoghurt|Yoghurt|dairy|g|250|fresh|veg|dairy|
greek yoghurt|Greek yoghurt|dairy|g|250|fresh|veg|dairy|
paneer|Paneer|dairy|g|200|fresh|veg|dairy|
cheese|Cheese|dairy|g|100|fresh|veg|dairy|
butter|Butter|dairy|g|100|staple|veg|dairy|
cream|Cream|dairy|ml|100|fresh|veg|dairy|
ghee|Ghee|dairy|g|100|staple|veg|dairy|
eggs|Eggs|dairy|pc|6|fresh|egg|egg|egg
soy milk|Soy milk|dairy|ml|500|staple|vegan|soy|
chicken|Chicken|meat|g|250|fresh|nonveg||
chicken breast|Chicken breast|meat|g|250|fresh|nonveg||
buffalo meat|Buffalo meat|meat|g|250|fresh|nonveg||
dried buffalo meat|Dried buffalo meat (sukuti)|meat|g|100|staple|nonveg||
minced meat|Minced meat|meat|g|250|fresh|nonveg||
goat meat|Goat meat|meat|g|250|fresh|nonveg||
lamb|Lamb|meat|g|250|fresh|nonveg||
pork|Pork|meat|g|250|fresh|nonveg||
beef|Beef|meat|g|250|fresh|nonveg||
duck|Duck|meat|g|250|fresh|nonveg||
fish|Fish|meat|g|250|fresh|nonveg|fish|
tuna|Tuna, tinned|meat|g|100|staple|nonveg|fish|
almonds|Almonds|nuts|g|100|staple|vegan|treenut|
cashews|Cashews|nuts|g|100|staple|vegan|treenut|
walnuts|Walnuts|nuts|g|100|staple|vegan|treenut|
peanuts|Peanuts|nuts|g|100|staple|vegan|peanut|
peanut butter|Peanut butter|nuts|g|250|staple|vegan|peanut|
dates|Dates|nuts|g|100|staple|vegan||
chia seeds|Chia seeds|nuts|g|100|staple|vegan||
fox nuts|Fox nuts (makhana)|nuts|g|50|staple|vegan||
honey|Honey|nuts|g|250|staple|veg||
oil|Cooking oil|pantry|ml|500|staple|vegan||
olive oil|Olive oil|pantry|ml|250|staple|vegan||
mustard oil|Mustard oil|pantry|ml|250|staple|vegan||
spices|Spice mix (masala)|pantry|g|50|staple|vegan||
cumin|Cumin|pantry|g|50|staple|vegan||
turmeric|Turmeric|pantry|g|50|staple|vegan||
mustard seeds|Mustard seeds|pantry|g|50|staple|vegan||
tamarind|Tamarind|pantry|g|100|staple|vegan||
soy sauce|Soy sauce|pantry|ml|250|staple|vegan|soy|
peanut sauce|Peanut sauce|pantry|ml|250|staple|vegan|peanut|
mayonnaise|Mayonnaise|pantry|g|250|staple|egg|egg|
hummus|Hummus|pantry|g|200|fresh|vegan|sesame|
sugar|Sugar|pantry|g|500|staple|vegan||
tea|Tea leaves|pantry|g|100|staple|vegan||
salt|Salt|pantry|g|500|staple|vegan||
whey protein|Whey protein|pantry|g|250|staple|veg|dairy|
`;

const DIET_RANK: Record<Diet, number> = { vegan: 0, veg: 1, egg: 2, nonveg: 3 };
/** True when a diet allows everything that a lighter diet allows. */
export const dietAtMost = (item: Diet, dish: Diet) => DIET_RANK[item] <= DIET_RANK[dish];

const split = (s: string) => (s ? s.split(',').map((x) => x.trim()).filter(Boolean) : []);
const ALIAS: Record<string, string> = {};

export const ITEMS: Item[] = MASTER.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
  const [key, name, group, unit, step, keeps, diet, allergens, aliases] = l.split('|');
  if (!(GROUPS as string[]).includes(group)) throw new Error(`${key}: bad group ${group}`);
  if (unit !== 'g' && unit !== 'ml' && unit !== 'pc') throw new Error(`${key}: bad unit ${unit}`);
  if (keeps !== 'staple' && keeps !== 'fresh') throw new Error(`${key}: bad keeps ${keeps}`);
  if (!(DIETS as string[]).includes(diet)) throw new Error(`${key}: bad diet ${diet}`);
  const al = split(allergens);
  if (al.some((a) => !(ALLERGENS as readonly string[]).includes(a))) throw new Error(`${key}: bad allergen ${allergens}`);
  for (const a of split(aliases)) ALIAS[a] = key;
  const st = Number(step);
  if (!(st > 0)) throw new Error(`${key}: bad step ${step}`);
  return { key, name, group: group as Group, unit, step: st, keeps, diet: diet as Diet, allergens: al as Allergen[] };
});
const ITEM_MAP = new Map(ITEMS.map((i) => [i.key, i]));
export const itemByKey = (k: string) => ITEM_MAP.get(k) ?? null;
/** The item a name from a dish tag stands for, or null when it is unknown. */
export const itemOfName = (name: string): Item | null => ITEM_MAP.get(ALIAS[name] ?? name) ?? null;

/** Added to a dish marked +cook: the oil and salt that go into cooking it. Per serving. */
export const COOK = [{ item: 'oil', qty: 8 }, { item: 'salt', qty: 2 }];

// dish | ingredient qty ; ingredient qty ; ... | +cook (adds oil and salt)
const AMOUNTS = `
Dal bhat|rice 90;lentils 40;vegetables 120;spices 3|+cook
Cooked rice|rice 70|
Dal|lentils 40;onion 30;spices 3|+cook
Aloo tarkari|potato 150;spices 3|+cook
Saag|spinach 150;garlic 5|+cook
Gundruk soup|gundruk 20|+cook
Dhido|maize flour 80;millet flour 40;gundruk 20|
Roti or chapati|wheat flour 35|
Paratha|wheat flour 60;ghee 10|
Aloo paratha|wheat flour 60;potato 80;ghee 10|
Steamed chicken momo|chicken 100;wheat flour 70;onion 30|
Steamed veg momo|cabbage 80;carrot 30;wheat flour 70|
Fried chicken momo|chicken 100;wheat flour 70;oil 25|
Chicken chow mein|noodles 90;chicken 80;cabbage 60;soy sauce 10|+cook
Thukpa|noodles 80;chicken 70;vegetables 100|+cook
Chicken curry|chicken 150;onion 50;tomato 60;spices 4|+cook
Paneer curry|paneer 100;tomato 80;onion 40|+cook
Chicken biryani|rice 100;chicken 120;yoghurt 40;spices 5|+cook
Khichdi|rice 60;lentils 40|+cook
Boiled egg|egg 1|
Omelette|egg 2;onion 20;oil 8|
Chiura with curd|beaten rice 60;curd 150|
Curd|curd 150|
Lassi|curd 150|
Milk tea with sugar|milk 100;tea 3;sugar 10|
Samosa|wheat flour 40;potato 60;oil 20|
Pakora|gram flour 40;onion 50;oil 25|
Sel roti|rice flour 70;sugar 15;ghee 10|
Chatamari|rice flour 60;minced meat 50;egg 1|+cook
Choila|buffalo meat 120;mustard oil 10;spices 4|+cook
Sukuti|dried buffalo meat 40|
Dosa|rice 40;lentils 15|+cook
Idli|rice 40;lentils 15|
Fried rice|rice 90;egg 1;vegetables 60;soy sauce 8|+cook
Pani puri|semolina 30;chickpeas 30;tamarind 5|
Oats with banana and peanut butter|oats 50;banana 1;peanut butter 15|
Oats with milk and berries|oats 50;milk 200;berries 50|
Overnight oats with chia|oats 45;yoghurt 100;chia seeds 10|
Greek yoghurt with fruit and honey|greek yoghurt 200;fruit 100;honey 10|
Poha with peanuts|flattened rice 60;peanuts 20;onion 40;turmeric 1|+cook
Upma with vegetables|semolina 60;vegetables 80;mustard seeds 2|+cook
Besan chilla|gram flour 60;onion 40;tomato 40|+cook
Moong dal chilla|moong dal 60;ginger 5;green chilli 5|+cook
Tofu scramble on toast|tofu 150;bread 2;turmeric 1|+cook
Egg bhurji with roti|eggs 3;onion 40;tomato 40;wheat flour 50|+cook
Masala omelette with 2 rotis|eggs 3;onion 40;wheat flour 70|+cook
Egg and veg wrap|eggs 2;wheat wrap 1;vegetables 80|
Scrambled eggs on toast|eggs 2;bread 2;butter 10|
Boiled eggs with fruit|eggs 3;banana 1|
Peanut butter banana toast|bread 2;peanut butter 20;banana 1|
Banana milk smoothie|milk 250;banana 1;oats 20|
Soy milk fruit smoothie|soy milk 250;banana 1;berries 50|
Idli with sambar|rice 80;lentils 50;vegetables 80|+cook
Masala dosa|rice 60;lentils 20;potato 100|+cook
Chiura with banana and peanuts|beaten rice 60;banana 1;peanuts 20|
Vegetable sandwich|bread 2;vegetables 80;cheese 20|
Chicken and egg sandwich|bread 2;eggs 1;chicken 60|
Millet porridge with fruit|finger millet 60;banana 1|
Corn flakes with milk|corn flakes 50;milk 200|
Paneer paratha|wheat flour 60;paneer 60;ghee 8|
Mixed fruit bowl with nuts|fruit 200;almonds 15;walnuts 10|
Chickpea curry with rice|chickpeas 60;rice 90;tomato 80;onion 50|+cook
Rajma with jeera rice|kidney beans 60;rice 90;cumin 2|+cook
Tofu stir fry with rice|tofu 150;rice 90;vegetables 100;soy sauce 10|+cook
Lentil soup with 3 rotis|lentils 60;wheat flour 105|+cook
Vegetable pulao|rice 100;vegetables 120|+cook
Chana saag with rotis|chickpeas 50;spinach 120;wheat flour 70|+cook
Soya chunk curry with rice|soya chunks 50;rice 90;tomato 80|+cook
Mixed veg curry with rice|vegetables 200;rice 90|+cook
Black lentil dal with rice|black lentils 60;rice 90|+cook
Quinoa vegetable bowl|quinoa 70;vegetables 120;chickpeas 40|
Chickpea penne in tomato sauce|chickpea penne 90;tomato 150|+cook
Vegetable thukpa|noodles 80;vegetables 150|+cook
Vegetable chow mein|noodles 100;cabbage 80;soy sauce 10|+cook
Sweet potato and bean bowl|sweet potato 150;black beans 50;rice 70;corn 50|
Peanut noodle stir fry|noodles 100;peanut sauce 30;vegetables 120|+cook
Hummus and veg wrap|hummus 60;wheat wrap 1;vegetables 80|
Aloo gobi with rotis|potato 120;cauliflower 120;wheat flour 70|+cook
Sprouts salad bowl|mixed sprouts 150;cucumber 60;lemon 0.5|
Chickpea salad bowl|chickpeas 60;cucumber 80;tomato 80;olive oil 10|
Paneer rice bowl|paneer 100;rice 90;vegetables 100|+cook
Paneer bhurji with rotis|paneer 120;onion 50;wheat flour 70|+cook
Palak paneer with rotis|spinach 150;paneer 100;wheat flour 70|+cook
Dal makhani with rice|black lentils 60;butter 15;rice 90|+cook
Curd rice|rice 80;curd 150|
Paneer tikka with salad|paneer 120;yoghurt 40;vegetables 100|
Paneer and veg wrap|paneer 80;wheat wrap 1;vegetables 80|
Veg khichdi with curd|rice 60;lentils 40;curd 120|+cook
Egg curry with rice|eggs 2;rice 90;onion 50;tomato 80|+cook
Egg fried rice with salad|rice 90;eggs 2;vegetables 100;soy sauce 8|+cook
Dal bhat with egg curry|rice 90;lentils 40;eggs 2|+cook
Egg chow mein|noodles 100;eggs 2;cabbage 80;soy sauce 10|+cook
Egg and sprouts bowl|eggs 3;sprouts 100;cucumber 60|
Shakshuka with bread|eggs 2;tomato 200;bread 2|+cook
Chicken curry with rice|chicken 170;rice 90;onion 50;tomato 60|+cook
Grilled chicken with rice and salad|chicken breast 180;rice 90;salad 120|+cook
Chicken and veg stir fry with rice|chicken 150;vegetables 120;rice 90;soy sauce 10|+cook
Chicken wrap|chicken 120;wheat wrap 1;vegetables 80|
Chicken soup with 2 rotis|chicken 120;wheat flour 70;vegetables 100|+cook
Tandoori chicken with salad|chicken 200;yoghurt 60;spices 5;salad 100|
Butter chicken with rice|chicken 150;butter 15;cream 30;rice 90|+cook
Chicken salad bowl|chicken 150;lettuce 80;cucumber 60;olive oil 10|
Chicken fried rice|rice 90;chicken 100;eggs 1;soy sauce 8|+cook
Fish curry with rice|fish 150;rice 90;tomato 80;onion 50|+cook
Grilled fish with rice and veg|fish 170;rice 90;vegetables 120|+cook
Tuna sandwich|tuna 80;bread 2;mayonnaise 15;eggs 1|
Goat curry with rice|goat meat 170;rice 90;onion 60|+cook
Buffalo momo steamed|buffalo meat 100;wheat flour 80;onion 30|
Buffalo sekuwa with rice|buffalo meat 180;rice 90;spices 5|+cook
Pork curry with rice|pork 170;rice 90;onion 60|+cook
Beef stir fry with rice|beef 160;vegetables 120;rice 90;soy sauce 10|+cook
Duck roast with rice|duck 200;rice 90;spices 5|+cook
Lamb curry with rice|lamb 170;rice 90;onion 60|+cook
Roasted chana|chickpeas 40|
Peanuts|peanuts 30|
Mixed nuts|almonds 12;walnuts 10;cashews 8|
Banana|banana 1|
Apple with peanut butter|apple 1;peanut butter 15|
Fruit chaat|fruit 150|
Boiled sweet potato|sweet potato 150|
Sprouts chaat|sprouts 100;onion 30;tomato 40;lemon 0.5|
Roasted makhana|fox nuts 25|
Hummus with carrot sticks|hummus 60;carrot 100|
Whey protein shake with milk|whey protein 30;milk 250|
Two boiled eggs|eggs 2|
Boiled chicken breast slices|chicken breast 100|
Peanut butter on roti|wheat flour 40;peanut butter 20|
Greek yoghurt cup|greek yoghurt 150|
Paneer cubes|paneer 50|
Dates and almonds|dates 45;almonds 10|
Masala corn|corn 100;lemon 0.25|
Glass of milk|milk 250|
Glass of soy milk|soy milk 250|
Steamed vegetables|vegetables 150|
Green salad with lemon|lettuce 40;cucumber 60;tomato 50;lemon 0.25|
`;

/** One ingredient of a dish: the item to buy and how much goes into one serving. */
export type Line = { item: string; qty: number };

const dishIdOf = (name: string) => 'd-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const BY_DISH = new Map<string, Line[]>();
for (const l of AMOUNTS.split('\n').map((x) => x.trim()).filter(Boolean)) {
  const [name, parts, flag] = l.split('|');
  const merged = new Map<string, number>();
  for (const p of split(parts.replace(/;/g, ','))) {
    const m = /^(.*\D)\s+(\d+(?:\.\d+)?)$/.exec(p);
    if (!m) throw new Error(`${name}: bad amount "${p}"`);
    const it = itemOfName(m[1].trim());
    if (!it) throw new Error(`${name}: unknown ingredient "${m[1]}"`);
    merged.set(it.key, (merged.get(it.key) ?? 0) + Number(m[2]));
  }
  if (flag === '+cook') for (const c of COOK) merged.set(c.item, (merged.get(c.item) ?? 0) + c.qty);
  BY_DISH.set(dishIdOf(name), [...merged].map(([item, qty]) => ({ item, qty })));
}

/** What to buy for one serving of a dish. Empty for an unknown dish id. */
export const linesOf = (dishId: string): Line[] => BY_DISH.get(dishId) ?? [];
export const dishesWithAmounts = () => MENU_DISHES.filter((d) => BY_DISH.has(d.id));
