// Pure food preferences: diet, meats, allergies, dislikes and liked or hidden dishes. No storage, so it can be tested alone.

export type Diet = 'nonveg' | 'egg' | 'veg' | 'vegan';
export const DIETS: Diet[] = ['nonveg', 'egg', 'veg', 'vegan'];
export const DIET_LABEL: Record<Diet, string> = { nonveg: 'Non-veg', egg: 'Eggitarian', veg: 'Vegetarian', vegan: 'Vegan' };
export const DIET_SUB: Record<Diet, string> = { nonveg: 'Meat, fish and eggs', egg: 'Eggs, but no meat or fish', veg: 'Dairy, no eggs', vegan: 'Plants only' };

export const MEATS = ['chicken', 'fish', 'goat', 'buffalo', 'pork', 'beef', 'duck', 'lamb'] as const;
export type Meat = (typeof MEATS)[number];

export const ALLERGENS = ['peanut', 'treenut', 'dairy', 'egg', 'gluten', 'soy', 'fish', 'shellfish', 'sesame'] as const;
export type Allergen = (typeof ALLERGENS)[number];
export const ALLERGEN_LABEL: Record<Allergen, string> = { peanut: 'Peanut', treenut: 'Tree nut', dairy: 'Dairy', egg: 'Egg', gluten: 'Gluten', soy: 'Soy', fish: 'Fish', shellfish: 'Shellfish', sesame: 'Sesame' };

/** What the user said about one dish. "nudged" means: not for me once, kept for now after we explained it is good for them. */
export type Mark = 'like' | 'nudged' | 'hidden';

export type FoodPrefs = {
  diet: Diet;
  /** Meats you eat when the diet is Non-veg. Empty means all of them. */
  meats: Meat[];
  allergens: Allergen[];
  /** Words for foods you do not like, lower case, such as "okra". */
  dislikes: string[];
  /** Ask once before hiding a healthy dish you said "not for me" to. */
  askBeforeHiding: boolean;
  /** Dish id to what you said about it. */
  marks: Record<string, Mark>;
  /** True once the person has answered the setup. */
  setUp: boolean;
};

export const MAX_DISLIKES = 20;
export const MAX_DISLIKE_LEN = 30;

export const defaultPrefs = (): FoodPrefs => ({ diet: 'nonveg', meats: [], allergens: [], dislikes: [], askBeforeHiding: true, marks: {}, setUp: false });

const oneOf = <T extends string>(list: readonly T[], v: unknown): v is T => typeof v === 'string' && (list as readonly string[]).includes(v);

/** Reads saved preferences safely. Anything missing or wrong falls back to the default, so old saves load unchanged. */
export function normalizePrefs(raw: unknown): FoodPrefs {
  const d = defaultPrefs();
  if (!raw || typeof raw !== 'object') return d;
  const r = raw as Record<string, unknown>;
  const list = <T extends string>(all: readonly T[], v: unknown): T[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is T => oneOf(all, x)))] : []);
  const marks: Record<string, Mark> = {};
  if (r.marks && typeof r.marks === 'object') {
    for (const [k, v] of Object.entries(r.marks as Record<string, unknown>)) if (v === 'like' || v === 'nudged' || v === 'hidden') marks[k] = v;
  }
  const dislikes = Array.isArray(r.dislikes) ? r.dislikes.filter((x): x is string => typeof x === 'string').map(cleanWord).filter(Boolean) : [];
  return {
    diet: oneOf(DIETS, r.diet) ? r.diet : d.diet,
    meats: list(MEATS, r.meats),
    allergens: list(ALLERGENS, r.allergens),
    dislikes: [...new Set(dislikes)].slice(0, MAX_DISLIKES),
    askBeforeHiding: typeof r.askBeforeHiding === 'boolean' ? r.askBeforeHiding : d.askBeforeHiding,
    marks,
    setUp: r.setUp === true,
  };
}

const cleanWord = (w: string) => w.trim().toLowerCase().replace(/\s+/g, ' ').slice(0, MAX_DISLIKE_LEN);

/* ---------- editing ---------- */

export const setDiet = (p: FoodPrefs, diet: Diet): FoodPrefs => ({ ...p, diet });
export const toggleMeat = (p: FoodPrefs, m: Meat): FoodPrefs => ({ ...p, meats: p.meats.includes(m) ? p.meats.filter((x) => x !== m) : [...p.meats, m] });
export const toggleAllergen = (p: FoodPrefs, a: Allergen): FoodPrefs => ({ ...p, allergens: p.allergens.includes(a) ? p.allergens.filter((x) => x !== a) : [...p.allergens, a] });
/** "None" in the allergy list. */
export const clearAllergens = (p: FoodPrefs): FoodPrefs => ({ ...p, allergens: [] });

export function addDislike(p: FoodPrefs, word: string): FoodPrefs {
  const w = cleanWord(word);
  if (!w || p.dislikes.includes(w) || p.dislikes.length >= MAX_DISLIKES) return p;
  return { ...p, dislikes: [...p.dislikes, w] };
}
export const removeDislike = (p: FoodPrefs, word: string): FoodPrefs => ({ ...p, dislikes: p.dislikes.filter((x) => x !== word) });

/* ---------- what a dish may be ---------- */

/** The tags every dish carries. `diet` is the lightest diet that still allows it. */
export type DishTags = { id: string; name: string; diet: Diet; meat: Meat[]; allergens: Allergen[]; ingredients: string[] };

const ALLOWS: Record<Diet, Diet[]> = { vegan: ['vegan'], veg: ['vegan', 'veg'], egg: ['vegan', 'veg', 'egg'], nonveg: ['vegan', 'veg', 'egg', 'nonveg'] };

/** True when a dish breaks a hard rule: diet, meats, allergies, typed dislikes or a hidden mark. Likes never override these. */
export function dishBlocked(d: DishTags, p: FoodPrefs): boolean {
  if (p.marks[d.id] === 'hidden') return true;
  if (!ALLOWS[p.diet].includes(d.diet)) return true;
  if (p.diet === 'nonveg' && p.meats.length > 0 && d.meat.some((m) => !p.meats.includes(m))) return true;
  if (d.allergens.some((a) => p.allergens.includes(a))) return true;
  const hay = [d.name, ...d.ingredients].join(' ').toLowerCase();
  return p.dislikes.some((w) => hay.includes(w));
}
export const dishAllowed = (d: DishTags, p: FoodPrefs) => !dishBlocked(d, p);

/** Why a dish is hidden, for the "Foods you marked" list. null when it is not hidden. */
export function blockedBecause(d: DishTags, p: FoodPrefs): 'allergy' | 'diet' | 'dislike' | 'hidden' | null {
  if (d.allergens.some((a) => p.allergens.includes(a))) return 'allergy';
  if (!ALLOWS[p.diet].includes(d.diet) || (p.diet === 'nonveg' && p.meats.length > 0 && d.meat.some((m) => !p.meats.includes(m)))) return 'diet';
  const hay = [d.name, ...d.ingredients].join(' ').toLowerCase();
  if (p.dislikes.some((w) => hay.includes(w))) return 'dislike';
  return p.marks[d.id] === 'hidden' ? 'hidden' : null;
}

/* ---------- liking and hiding dishes ---------- */

const withMark = (p: FoodPrefs, id: string, m: Mark | null): FoodPrefs => {
  const marks = { ...p.marks };
  if (m) marks[id] = m;
  else delete marks[id];
  return { ...p, marks };
};

/** "I like this". Tapping it again takes the like back. */
export const toggleLike = (p: FoodPrefs, id: string): FoodPrefs => withMark(p, id, p.marks[id] === 'like' ? null : 'like');

/** Hide a dish for good: "No, hide it for good". */
export const hideDish = (p: FoodPrefs, id: string): FoodPrefs => withMark(p, id, 'hidden');

/** Take back a like or a hide. */
export const clearMark = (p: FoodPrefs, id: string): FoodPrefs => withMark(p, id, null);

/**
 * "Not for me". A healthy dish gets one more chance with an explanation (nudge: true, the dish stays for now).
 * If it was already nudged, the setting is off, or the dish is not especially good for the person, it is hidden at once.
 * Allergies never come here: those dishes are filtered out before they can be shown.
 */
export function notForMe(p: FoodPrefs, id: string, beneficial: boolean): { prefs: FoodPrefs; nudge: boolean } {
  if (beneficial && p.askBeforeHiding && p.marks[id] !== 'nudged') return { prefs: withMark(p, id, 'nudged'), nudge: true };
  return { prefs: withMark(p, id, 'hidden'), nudge: false };
}

/** Counts for the "Foods you marked" row. */
export function markCounts(p: FoodPrefs) {
  let liked = 0;
  let hidden = 0;
  for (const m of Object.values(p.marks)) {
    if (m === 'like') liked++;
    else if (m === 'hidden') hidden++;
  }
  return { liked, hidden };
}
