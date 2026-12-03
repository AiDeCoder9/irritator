// Rigged figure (Quaternius Universal Base Characters, CC0) with the exercise movements baked in as clips.
// Built offline in Blender: tools/body/build_glb.py.
export const MODELS = {
  male: require('../../assets/models/figure_male.glb') as number,
  female: require('../../assets/models/figure_female.glb') as number,
};

/** Exercises that have a baked clip, which props to show, and how the camera frames them (metres, side view). */
export const LIVE: Record<string, { props: string[]; centerY: number; centerZ: number; height: number; /** clip is baked end -> start of the drawn figure's direction */ reverse?: boolean }> = {
  // Bench press stays on the drawn figure: its 3D version crashed on the phone (cause not found yet).
  // 'bench-press': { props: ['bench', 'bar_bench'], centerY: 0.62, centerZ: 0.2, height: 1.9, reverse: true },
  'back-squat': { props: ['bar_squat'], centerY: 0.95, centerZ: 0, height: 2.1 },
  'biceps-curl': { props: ['db_l', 'db_r'], centerY: 0.95, centerZ: 0, height: 2.1 },
};
export const ALL_PROPS = ['bench', 'bar_bench', 'bar_squat', 'db_l', 'db_r'];
