// The dishes a menu can be built from. Every dish carries tags (diet, meat, allergens, ingredients, which meal it fits).
// All numbers are estimates for one typical serving: real recipes and portions vary a lot, so the app labels them as estimates and lets people edit them.
// The first block tags the dishes already in localFoods.ts (their numbers come from there). The second block adds more, from many cuisines.

import { ALLERGENS, Allergen, DIETS, Diet, DishTags, Meat, MEATS } from './dietCore';
import { LOCAL_DISHES } from './localFoods';

export type MealPart = 'breakfast' | 'main' | 'snack';
/** meal: can be a whole meal. side: goes with a meal. snack: small. drink: a glass. */
export type DishKind = 'meal' | 'side' | 'snack' | 'drink';
export type MenuDish = DishTags & { serving: string; kcal: number; protein: number; parts: MealPart[]; kind: DishKind; /** Why it is good for you, in a few words. null when nothing stands out. */ good: string | null };

const PART: Record<string, MealPart> = { b: 'breakfast', m: 'main', s: 'snack' };
const KINDS: DishKind[] = ['meal', 'side', 'snack', 'drink'];
const slug = (s: string) => 'd-' + s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const split = (s: string) => (s ? s.split(',').map((x) => x.trim()).filter(Boolean) : []);

function tags(name: string, diet: string, meat: string, allergens: string, ing: string, parts: string, kind: string, good: string) {
  if (!(DIETS as string[]).includes(diet)) throw new Error(`${name}: bad diet ${diet}`);
  const m = split(meat);
  if (m.some((x) => !(MEATS as readonly string[]).includes(x))) throw new Error(`${name}: bad meat ${meat}`);
  const a = split(allergens);
  if (a.some((x) => !(ALLERGENS as readonly string[]).includes(x))) throw new Error(`${name}: bad allergen ${allergens}`);
  if (!KINDS.includes(kind as DishKind)) throw new Error(`${name}: bad kind ${kind}`);
  const p = parts.split('').map((c) => PART[c]);
  if (!p.length || p.some((x) => !x)) throw new Error(`${name}: bad parts ${parts}`);
  return { id: slug(name), name, diet: diet as Diet, meat: m as Meat[], allergens: a as Allergen[], ingredients: split(ing), parts: p, kind: kind as DishKind, good: good || null };
}

// name | diet | meat | allergens | ingredients | parts (b breakfast, m main, s snack) | kind | good
const TAGGED = `
Dal bhat|vegan|||rice,lentils,vegetables|m|meal|Rice and lentils together give a full set of proteins
Cooked rice|vegan|||rice|m|side|
Dal|vegan|||lentils,onion,spices|m|side|Lentils give protein, iron and fibre
Aloo tarkari|vegan|||potato,spices|m|side|
Saag|vegan|||spinach,garlic|m|side|Greens give iron and folate
Gundruk soup|vegan|||fermented greens|m|side|
Dhido|vegan|||maize flour,millet flour,gundruk|m|meal|Whole grain and filling
Roti or chapati|vegan||gluten|wheat flour|bm|side|
Paratha|veg||gluten,dairy|wheat flour,ghee|b|meal|
Aloo paratha|veg||gluten,dairy|wheat flour,potato,ghee|b|meal|
Steamed chicken momo|nonveg|chicken|gluten|chicken,wheat flour,onion|m|meal|Lean protein, steamed and not fried
Steamed veg momo|vegan||gluten|cabbage,carrot,wheat flour|m|meal|
Fried chicken momo|nonveg|chicken|gluten|chicken,wheat flour,oil|m|meal|
Chicken chow mein|nonveg|chicken|gluten,soy|noodles,chicken,cabbage,soy sauce|m|meal|
Thukpa|nonveg|chicken|gluten|noodles,chicken,vegetables|m|meal|Warm soup with lean protein
Chicken curry|nonveg|chicken||chicken,onion,tomato,spices|m|meal|High in protein
Paneer curry|veg||dairy|paneer,tomato,onion|m|meal|Dairy protein
Chicken biryani|nonveg|chicken|dairy|rice,chicken,yoghurt,spices|m|meal|
Khichdi|vegan|||rice,lentils|m|meal|Gentle on the stomach
Boiled egg|egg||egg|egg|bs|snack|Complete protein
Omelette|egg||egg|egg,onion,oil|b|meal|Complete protein
Chiura with curd|veg||dairy|beaten rice,curd|b|meal|
Curd|veg||dairy|curd|bs|snack|Protein and gut-friendly bacteria
Lassi|veg||dairy|curd|s|drink|
Milk tea with sugar|veg||dairy|milk,tea,sugar|b|drink|
Samosa|vegan||gluten|wheat flour,potato,oil|s|snack|
Pakora|vegan|||gram flour,onion,oil|s|snack|
Sel roti|veg||dairy|rice flour,sugar,ghee|bs|snack|
Chatamari|nonveg|buffalo|egg|rice flour,minced meat,egg|m|snack|
Choila|nonveg|buffalo||buffalo meat,mustard oil,spices|m|meal|High protein and iron
Sukuti|nonveg|buffalo||dried buffalo meat|s|snack|Very high protein
Dosa|vegan|||rice,lentils|b|side|
Idli|vegan|||rice,lentils|b|side|Light and steamed
Fried rice|egg||egg,soy|rice,egg,vegetables,soy sauce|m|meal|
Pani puri|vegan||gluten|semolina,chickpeas,tamarind|s|snack|
`;

// name | serving | kcal | protein g | diet | meat | allergens | ingredients | parts | kind | good
const MORE = `
Oats with banana and peanut butter|1 bowl|420|14|vegan||peanut,gluten|oats,banana,peanut butter|b|meal|Slow carbs and healthy fats for the morning
Oats with milk and berries|1 bowl|350|13|veg||dairy,gluten|oats,milk,berries|b|meal|Fibre that keeps you full
Overnight oats with chia|1 jar|380|14|veg||dairy,gluten|oats,yoghurt,chia seeds|b|meal|Fibre and omega-3 from chia
Greek yoghurt with fruit and honey|1 bowl|260|20|veg||dairy|greek yoghurt,fruit,honey|bs|meal|High in protein
Poha with peanuts|1 plate|330|8|vegan||peanut|flattened rice,peanuts,onion,turmeric|b|meal|
Upma with vegetables|1 bowl|300|8|vegan||gluten|semolina,vegetables,mustard seeds|b|meal|
Besan chilla|2 pieces|280|14|vegan|||gram flour,onion,tomato|b|meal|Chickpea flour gives plant protein and no gluten
Moong dal chilla|2 pieces|260|15|vegan|||moong dal,ginger,green chilli|b|meal|Plant protein and no gluten
Tofu scramble on toast|1 plate|350|22|vegan||soy,gluten|tofu,bread,turmeric|b|meal|High plant protein
Egg bhurji with roti|1 plate|380|20|egg||egg,gluten|eggs,onion,tomato,wheat flour|b|meal|Protein to start the day
Masala omelette with 2 rotis|1 plate|470|23|egg||egg,gluten|eggs,onion,wheat flour|b|meal|Protein to start the day
Egg and veg wrap|1 wrap|380|19|egg||egg,gluten|eggs,wheat wrap,vegetables|b|meal|
Scrambled eggs on toast|2 eggs and 2 slices|400|22|egg||egg,gluten,dairy|eggs,bread,butter|b|meal|
Boiled eggs with fruit|3 eggs and 1 fruit|320|19|egg||egg|eggs,banana|b|meal|Protein with quick energy
Peanut butter banana toast|2 slices|380|13|vegan||peanut,gluten|bread,peanut butter,banana|b|meal|
Banana milk smoothie|1 large glass|320|14|veg||dairy,gluten|milk,banana,oats|b|meal|
Soy milk fruit smoothie|1 glass|280|10|vegan||soy|soy milk,banana,berries|b|meal|
Idli with sambar|3 idli and sambar|290|11|vegan|||rice,lentils,vegetables|b|meal|Fermented and light
Masala dosa|1 dosa|350|8|vegan|||rice,lentils,potato|b|meal|
Chiura with banana and peanuts|1 plate|380|10|vegan||peanut|beaten rice,banana,peanuts|b|meal|
Vegetable sandwich|1 sandwich|320|11|veg||gluten,dairy|bread,vegetables,cheese|b|meal|
Chicken and egg sandwich|1 sandwich|420|27|nonveg|chicken|egg,gluten|bread,eggs,chicken|b|meal|High in protein
Millet porridge with fruit|1 bowl|300|9|vegan|||finger millet,banana|b|meal|Finger millet gives fibre and calcium
Corn flakes with milk|1 bowl|300|9|veg||dairy,gluten|corn flakes,milk|b|meal|
Paneer paratha|1 piece|380|14|veg||dairy,gluten|wheat flour,paneer,ghee|b|meal|
Mixed fruit bowl with nuts|1 bowl|300|8|vegan||treenut|fruit,almonds,walnuts|bs|meal|Vitamins, fibre and healthy fats
Chickpea curry with rice|1 plate|560|18|vegan|||chickpeas,rice,tomato,onion|m|meal|Plant protein and fibre
Rajma with jeera rice|1 plate|580|20|vegan|||kidney beans,rice,cumin|m|meal|Beans give protein, iron and fibre
Tofu stir fry with rice|1 plate|520|24|vegan||soy|tofu,rice,vegetables,soy sauce|m|meal|High plant protein
Lentil soup with 3 rotis|1 bowl and 3 rotis|520|22|vegan||gluten|lentils,wheat flour|m|meal|Plant protein and iron
Vegetable pulao|1 plate|450|10|vegan|||rice,vegetables|m|meal|
Chana saag with rotis|1 plate|480|19|vegan||gluten|chickpeas,spinach,wheat flour|m|meal|Iron from greens, protein from chickpeas
Soya chunk curry with rice|1 plate|540|32|vegan||soy|soya chunks,rice,tomato|m|meal|Very high plant protein
Mixed veg curry with rice|1 plate|480|11|vegan|||vegetables,rice|m|meal|
Black lentil dal with rice|1 plate|520|19|vegan|||black lentils,rice|m|meal|Iron and fibre
Quinoa vegetable bowl|1 bowl|450|17|vegan|||quinoa,vegetables,chickpeas|m|meal|Quinoa is a complete plant protein
Chickpea penne in tomato sauce|1 plate|500|24|vegan|||chickpea penne,tomato|m|meal|High protein and no gluten
Vegetable thukpa|1 bowl|380|10|vegan||gluten|noodles,vegetables|m|meal|
Vegetable chow mein|1 plate|470|12|vegan||gluten,soy|noodles,cabbage,soy sauce|m|meal|
Sweet potato and bean bowl|1 bowl|520|18|vegan|||sweet potato,black beans,rice,corn|m|meal|Slow carbs and fibre
Peanut noodle stir fry|1 plate|540|18|vegan||peanut,gluten,soy|noodles,peanut sauce,vegetables|m|meal|
Hummus and veg wrap|1 wrap|430|14|vegan||sesame,gluten|hummus,wheat wrap,vegetables|m|meal|
Aloo gobi with rotis|1 plate|450|12|vegan||gluten|potato,cauliflower,wheat flour|m|meal|
Sprouts salad bowl|1 bowl|320|18|vegan|||mixed sprouts,cucumber,lemon|m|meal|Sprouted beans give protein and vitamin C
Chickpea salad bowl|1 bowl|400|17|vegan|||chickpeas,cucumber,tomato,olive oil|m|meal|Protein and fibre
Paneer rice bowl|1 bowl|560|26|veg||dairy|paneer,rice,vegetables|m|meal|High in protein
Paneer bhurji with rotis|1 plate|560|27|veg||dairy,gluten|paneer,onion,wheat flour|m|meal|High in protein
Palak paneer with rotis|1 plate|560|26|veg||dairy,gluten|spinach,paneer,wheat flour|m|meal|Iron from spinach, protein from paneer
Dal makhani with rice|1 plate|600|20|veg||dairy|black lentils,butter,rice|m|meal|
Curd rice|1 bowl|350|11|veg||dairy|rice,curd|m|meal|
Paneer tikka with salad|1 plate|380|26|veg||dairy|paneer,yoghurt,vegetables|m|meal|High in protein
Paneer and veg wrap|1 wrap|450|20|veg||dairy,gluten|paneer,wheat wrap,vegetables|m|meal|
Veg khichdi with curd|1 bowl|380|14|veg||dairy|rice,lentils,curd|m|meal|
Egg curry with rice|1 plate|560|24|egg||egg|eggs,rice,onion,tomato|m|meal|Protein and iron
Egg fried rice with salad|1 plate|520|18|egg||egg,soy|rice,eggs,vegetables,soy sauce|m|meal|
Dal bhat with egg curry|1 plate|720|32|egg||egg|rice,lentils,eggs|m|meal|Lentils and egg give plenty of protein
Egg chow mein|1 plate|520|18|egg||egg,gluten,soy|noodles,eggs,cabbage,soy sauce|m|meal|
Egg and sprouts bowl|1 bowl|350|28|egg||egg|eggs,sprouts,cucumber|m|meal|High in protein
Shakshuka with bread|1 plate|420|20|egg||egg,gluten|eggs,tomato,bread|m|meal|
Chicken curry with rice|1 plate|620|38|nonveg|chicken||chicken,rice,onion,tomato|m|meal|High in protein
Grilled chicken with rice and salad|1 plate|560|45|nonveg|chicken||chicken breast,rice,salad|m|meal|Lean protein for muscle recovery
Chicken and veg stir fry with rice|1 plate|540|38|nonveg|chicken|soy|chicken,vegetables,rice,soy sauce|m|meal|High in protein
Chicken wrap|1 wrap|480|32|nonveg|chicken|gluten|chicken,wheat wrap,vegetables|m|meal|
Chicken soup with 2 rotis|1 bowl and 2 rotis|450|35|nonveg|chicken|gluten|chicken,wheat flour,vegetables|m|meal|Warm, high in protein
Tandoori chicken with salad|1 plate|430|42|nonveg|chicken|dairy|chicken,yoghurt,spices,salad|m|meal|Lean and very high in protein
Butter chicken with rice|1 plate|720|36|nonveg|chicken|dairy|chicken,butter,cream,rice|m|meal|
Chicken salad bowl|1 bowl|400|38|nonveg|chicken||chicken,lettuce,cucumber,olive oil|m|meal|Lean protein
Chicken fried rice|1 plate|580|26|nonveg|chicken|egg,soy|rice,chicken,eggs,soy sauce|m|meal|
Fish curry with rice|1 plate|520|34|nonveg|fish|fish|fish,rice,tomato,onion|m|meal|Omega-3 fats for the heart
Grilled fish with rice and veg|1 plate|460|34|nonveg|fish|fish|fish,rice,vegetables|m|meal|Lean protein and omega-3
Tuna sandwich|1 sandwich|380|28|nonveg|fish|fish,gluten,egg|tuna,bread,mayonnaise,eggs|m|meal|High in protein
Goat curry with rice|1 plate|640|36|nonveg|goat||goat meat,rice,onion|m|meal|Iron and protein
Buffalo momo steamed|10 pieces|420|24|nonveg|buffalo|gluten|buffalo meat,wheat flour,onion|m|meal|
Buffalo sekuwa with rice|1 plate|560|36|nonveg|buffalo||buffalo meat,rice,spices|m|meal|High in protein and iron
Pork curry with rice|1 plate|650|34|nonveg|pork||pork,rice,onion|m|meal|
Beef stir fry with rice|1 plate|600|38|nonveg|beef|soy|beef,vegetables,rice,soy sauce|m|meal|Iron and protein
Duck roast with rice|1 plate|650|34|nonveg|duck||duck,rice,spices|m|meal|
Lamb curry with rice|1 plate|660|35|nonveg|lamb||lamb,rice,onion|m|meal|Iron and protein
Roasted chana|40 g|150|9|vegan|||chickpeas|s|snack|Protein and fibre
Peanuts|30 g|170|8|vegan||peanut|peanuts|s|snack|Healthy fats and protein
Mixed nuts|30 g|180|5|vegan||treenut|almonds,walnuts,cashews|s|snack|Healthy fats
Banana|1 medium|105|1|vegan|||banana|bs|snack|Quick energy and potassium
Apple with peanut butter|1 apple and 1 tbsp|190|4|vegan||peanut|apple,peanut butter|s|snack|
Fruit chaat|1 bowl|120|2|vegan|||mixed fruit|s|snack|
Boiled sweet potato|1 medium|110|2|vegan|||sweet potato|s|snack|Slow carbs and fibre
Sprouts chaat|1 bowl|180|10|vegan|||sprouts,onion,tomato,lemon|s|snack|Protein and vitamin C
Roasted makhana|1 cup|100|3|vegan|||fox nuts|s|snack|
Hummus with carrot sticks|1 serving|160|6|vegan||sesame|hummus,carrot|s|snack|
Whey protein shake with milk|1 shake|220|27|veg||dairy|whey protein,milk|s|drink|High in protein, easy after training
Two boiled eggs|2 eggs|150|12|egg||egg|eggs|s|snack|Protein
Boiled chicken breast slices|100 g|165|31|nonveg|chicken||chicken breast|s|snack|Very high protein
Peanut butter on roti|1 roti|230|8|vegan||peanut,gluten|wheat flour,peanut butter|s|snack|
Greek yoghurt cup|1 cup|130|15|veg||dairy|greek yoghurt|s|snack|High in protein
Paneer cubes|50 g|140|10|veg||dairy|paneer|s|snack|Protein
Dates and almonds|3 dates and 8 almonds|200|5|vegan||treenut|dates,almonds|s|snack|
Masala corn|1 cup|130|4|vegan|||corn,lemon|s|snack|
Glass of milk|1 glass|120|8|veg||dairy|milk|s|drink|Protein and calcium
Glass of soy milk|1 glass|100|7|vegan||soy|soy milk|s|drink|Plant protein
Steamed vegetables|1 cup|60|3|vegan|||mixed vegetables|m|side|Fibre and vitamins
Green salad with lemon|1 bowl|45|2|vegan|||lettuce,cucumber,tomato,lemon|m|side|Fibre and vitamins
`;

const rows = (txt: string) => txt.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => l.split('|'));
const base = new Map(LOCAL_DISHES.map((d) => [d.name, d]));

const fromTagged = rows(TAGGED).map((r): MenuDish => {
  const [name, diet, meat, allergens, ing, parts, kind, good] = r;
  const d = base.get(name);
  if (!d) throw new Error(`${name} is not in localFoods`);
  return { ...tags(name, diet, meat, allergens, ing, parts, kind, good), serving: d.serving, kcal: d.kcal, protein: d.protein };
});

const fromMore = rows(MORE).map((r): MenuDish => {
  const [name, serving, kcal, protein, diet, meat, allergens, ing, parts, kind, good] = r;
  return { ...tags(name, diet, meat, allergens, ing, parts, kind, good), serving, kcal: Number(kcal), protein: Number(protein) };
});

export const MENU_DISHES: MenuDish[] = [...fromTagged, ...fromMore];
export const dishById = (id: string) => MENU_DISHES.find((d) => d.id === id) ?? null;
