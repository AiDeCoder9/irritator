// Exercises that load the muscle while it is long (stretched). Research: this range adds to growth,
// so the app tags them. A tag only; plans are not changed by it.
const STRETCH = new Set<string>([
  'Dumbbell or cable fly', 'Pec deck', 'Incline dumbbell press',
  'Straight-arm pulldown', 'Lat pulldown', 'One-arm dumbbell row', 'Pull-ups or assisted pull-ups',
  'Cable lateral raise',
  'Incline dumbbell curl', 'Preacher curl',
  'Overhead triceps extension', 'Overhead cable extension',
  'Split squat', 'Reverse lunge',
  'Romanian deadlift', 'Dumbbell Romanian deadlift', 'Good morning', 'Seated leg curl',
  'Standing calf raise', 'Single-leg calf raise', 'Leg press calf raise',
  'Ab wheel rollout',
  // v5: stretched choices for dumbbell and no-equipment plans
  'Leaning lateral raise', 'Deficit pike push-up on books', 'Deficit push-up on books or chairs',
  'Backpack pullover', 'Dumbbell pullover', 'Table biceps curl', 'Backpack overhead triceps extension',
  'Single-leg Romanian deadlift', 'Bulgarian split squat',
]);
export const isStretch = (name: string) => STRETCH.has(name);
export const stretchNames = () => [...STRETCH];
export const STRETCH_WHY = 'Loads the muscle while it is long. This range adds to growth, so go slow at the bottom.';
