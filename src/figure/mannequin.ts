// IRRITATOR mannequin: joint-based, side-view, matte "3D dummy" figure as SVG descriptors.
// Pure TypeScript, no React. Every element maps 1:1 to a react-native-svg primitive.
//
// Conventions
// - World units are SVG px, y grows downward. `unit` = px per head height (figure is 8 heads tall).
// - Absolute segment angle a (deg): 0 = pointing straight down, +90 = pointing the way the figure faces.
// - Side "R" is the NEAR side (drawn in front), "L" is the FAR side (drawn behind, darker).
// - Pose angles are relative joint angles:
//     torso     lean of spine from vertical, + = lean forward (90 = prone, -90 = supine)
//     neck      head flexion relative to spine, + = chin down
//     shoulder  upper arm vs torso, 0 = arm along torso, 90 = arm forward, 180 = overhead
//     elbow     flexion, 0 = straight
//     wrist     hand vs forearm, + = toward palm side
//     hip       thigh vs torso, 0 = straight, 90 = seated
//     knee      flexion, 0 = straight (+ folds calf backward)
//     ankle     0 = foot square to shin, + = dorsiflexion (toes up), - = plantarflexion

export type Muscle =
  | 'chest' | 'frontDelt' | 'sideDelt' | 'rearDelt' | 'biceps' | 'triceps' | 'forearm'
  | 'abs' | 'obliques' | 'lats' | 'traps' | 'lowerBack' | 'glutes' | 'quads' | 'hamstrings' | 'calves';

export const MUSCLES: Muscle[] = [
  'chest', 'frontDelt', 'sideDelt', 'rearDelt', 'biceps', 'triceps', 'forearm', 'abs', 'obliques',
  'lats', 'traps', 'lowerBack', 'glutes', 'quads', 'hamstrings', 'calves',
];

export type Vec = { x: number; y: number };
export type HandShape = 'fist' | 'flat';
export type AnchorPart =
  | 'hip' | 'gripR' | 'gripL' | 'wristR' | 'wristL' | 'elbowR' | 'elbowL' | 'ankleR' | 'ankleL' | 'toeR' | 'toeL'
  | 'kneeR' | 'kneeL' | 'heelR' | 'heelL' | 'shoulderR' | 'shoulderL';

export interface Pose {
  root: Vec;            // hip joint, px
  facing: 1 | -1;       // 1 = faces right
  torso: number; neck: number;
  shoulderL: number; shoulderR: number;
  elbowL: number; elbowR: number;
  wristL: number; wristR: number;
  hipL: number; hipR: number;
  kneeL: number; kneeR: number;
  ankleL: number; ankleR: number;
  /** projected upper-arm length 0..1 when the arm swings out of the view plane (bench, front rack). */
  armReachL?: number; armReachR?: number;
  /** projected forearm + hand length 0..1 (arm pointing at the camera, e.g. lateral raise). */
  foreReachL?: number; foreReachR?: number;
  /** shoulder elevation along the spine, head units (shrugs). */
  shrug?: number;
  handL?: HandShape; handR?: HandShape;
  /** If set, the whole figure is translated so this part lands exactly at (x, y). */
  anchor?: { part: AnchorPart; x: number; y: number };
}

export interface Palette {
  bg: string;
  body: [string, string, string];      // near side: shadow, base, highlight
  bodyFar: [string, string];           // far side: shadow, base
  line: string;
  primary: [string, string];           // muscle red: shadow, base
  secondary: [string, string];         // light red: shadow, base
  yellow: string; yellowDeep: string; ink: string;
  steel: [string, string, string];
}

export const PALETTE: Palette = {
  bg: '#F6F6F3',
  body: ['#A3A8AF', '#C9CDD2', '#E8EAED'],
  bodyFar: ['#8C9198', '#ADB2B8'],
  line: '#868B92',
  primary: ['#C23B40', '#E5484D'],
  secondary: ['#DE8E91', '#F0A3A5'],
  yellow: '#FFD60A', yellowDeep: '#E8BE00', ink: '#14120A',
  steel: ['#7D838B', '#B9BEC5', '#E1E4E8'],
};

export const ROOSTER: Partial<Palette> = {
  body: ['#8F3D1C', '#C4602D', '#EE9A63'],
  bodyFar: ['#74301A', '#A04F26'],
  line: '#5E2812',
  primary: ['#8A1119', '#D42A33'],
  secondary: ['#E9A94F', '#F8C777'],
};
export const HUMAN: Partial<Palette> = {
  body: ['#9A6240', '#CF8E62', '#F0B890'],
  bodyFar: ['#7F4E31', '#AC7650'],
  line: '#5E3822',
  primary: ['#8A1119', '#D42A33'],
  secondary: ['#E9A94F', '#F8C777'],
};
const HAIR: [number, number][] = [[-0.44, 0.42], [-0.47, 0.76], [-0.2, 0.99], [0.18, 1.0], [0.4, 0.84], [0.44, 0.7], [0.22, 0.8], [-0.04, 0.76], [-0.26, 0.62]];
const BULK: Record<string, number> = { torso: 1.55, upperArm: 1.5, forearm: 1.32, thigh: 1.36, calf: 1.28, neck: 1.6 };
// Human look: athletic, slimmer than the rooster-man. Torso gets its own stations (narrow waist, deep chest).
const BULK_HUMAN: Record<string, number> = { upperArm: 1.18, forearm: 1.16, thigh: 1.5, calf: 1.42, neck: 1.5 };
// Human shape overrides (before bulk): rounder deltoid cap, fuller lower thigh, a higher calf belly.
const SHAPE_HUMAN: Record<string, Pick<SegDef, 'front' | 'back'>> = {
  upperArm: { front: [[0, 0.4], [0.25, 0.37], [0.55, 0.3], [0.9, 0.3], [1.2, 0.22], [1.45, 0.17]], back: [[0, 0.42], [0.3, 0.37], [0.65, 0.33], [1.1, 0.24], [1.45, 0.18]] },
  thigh: { front: [[0, 0.43], [0.45, 0.45], [1.05, 0.42], [1.6, 0.35], [2.0, 0.24]], back: [[0, 0.44], [0.5, 0.42], [1.2, 0.35], [1.7, 0.27], [2.0, 0.23]] },
  calf: { front: [[0, 0.22], [0.4, 0.19], [1.0, 0.14], [1.75, 0.1]], back: [[0, 0.22], [0.35, 0.32], [0.65, 0.31], [1.05, 0.2], [1.45, 0.12], [1.75, 0.1]] },
};
const TORSO_HUMAN: Pick<SegDef, 'front' | 'back'> = {
  front: [[-0.38, 0.2], [-0.15, 0.46], [0.1, 0.5], [0.5, 0.46], [0.9, 0.44], [1.3, 0.52], [1.6, 0.7], [1.88, 0.72], [2.2, 0.52], [2.5, 0.26]],
  back: [[-0.38, 0.4], [-0.15, 0.74], [0.08, 0.76], [0.4, 0.58], [0.85, 0.44], [1.3, 0.5], [1.7, 0.6], [2.05, 0.62], [2.32, 0.58], [2.5, 0.42]],
};

export type El = {
  tag: 'path' | 'circle' | 'ellipse' | 'rect' | 'line' | 'text' | 'g' | 'defs' | 'linearGradient' | 'radialGradient' | 'stop';
  a: Record<string, string | number>; text?: string; children?: El[];
};

// ---------- shared gradients (drawn once per Svg, referenced by id every frame) ----------
// Each material has 8 linear gradients, one per light direction (k * 45 deg, in objectBoundingBox space):
// the stop at 0 (lit) sits on the side the light comes from. Use `grad(mat, d)` to pick one.
export const MATERIALS: Record<string, [string, string, string]> = {
  skin: ['#BFC1C5', '#9C9FA4', '#66696E'],
  skinFar: ['#8D9095', '#777A7F', '#505358'],
  shorts: ['#44444B', '#1E1E22', '#0A0A0C'],
  shortsFar: ['#2A2A2F', '#151518', '#070709'],
  hair: ['#5A4638', '#231A15', '#0D0907'],
  steel: ['#E2E5E9', '#9AA0A8', '#4E535B'],
  pad: ['#4C4C54', '#26262B', '#111114'],
};
const DIRS = Array.from({ length: 8 }, (_, k) => [Math.round(Math.cos(k * Math.PI / 4)), Math.round(Math.sin(k * Math.PI / 4))]);
export const FIGURE_DEFS: El = {
  tag: 'defs', a: {}, children: [
    ...Object.entries(MATERIALS).flatMap(([m, [lit, mid, dark]]) => DIRS.map(([ux, uy], k): El => ({
      tag: 'linearGradient', a: { id: m + k, x1: 0.5 + 0.5 * ux, y1: 0.5 + 0.5 * uy, x2: 0.5 - 0.5 * ux, y2: 0.5 - 0.5 * uy },
      children: [
        { tag: 'stop', a: { offset: 0, 'stop-color': lit } },
        { tag: 'stop', a: { offset: 0.42, 'stop-color': mid } },
        { tag: 'stop', a: { offset: 0.86, 'stop-color': dark } },
        { tag: 'stop', a: { offset: 1, 'stop-color': m.startsWith('skin') ? mid : dark } }, // soft rim light on the skin
      ],
    }))),
    // Muscle bulge overlay: lights the side facing the light, shades the far side, clear in between.
    ...DIRS.map(([ux, uy], k): El => ({
      tag: 'linearGradient', a: { id: 'bulge' + k, x1: 0.5 + 0.5 * ux, y1: 0.5 + 0.5 * uy, x2: 0.5 - 0.5 * ux, y2: 0.5 - 0.5 * uy },
      children: [
        { tag: 'stop', a: { offset: 0, 'stop-color': '#FFFFFF', 'stop-opacity': 0.26 } },
        { tag: 'stop', a: { offset: 0.5, 'stop-color': '#C8CACE', 'stop-opacity': 0 } },
        { tag: 'stop', a: { offset: 1, 'stop-color': '#1E2024', 'stop-opacity': 0.4 } },
      ],
    })),
    { tag: 'radialGradient', a: { id: 'groundShadow', cx: 0.5, cy: 0.5, r: 0.5 }, children: [
      { tag: 'stop', a: { offset: 0, 'stop-color': '#000000', 'stop-opacity': 0.55 } },
      { tag: 'stop', a: { offset: 1, 'stop-color': '#000000', 'stop-opacity': 0 } },
    ] },
    { tag: 'radialGradient', a: { id: 'plate', cx: 0.38, cy: 0.32, r: 0.75 }, children: [
      { tag: 'stop', a: { offset: 0, 'stop-color': '#3C3C43' } },
      { tag: 'stop', a: { offset: 0.6, 'stop-color': '#1B1B1F' } },
      { tag: 'stop', a: { offset: 1, 'stop-color': '#0C0C0E' } },
    ] },
  ],
};
/** Gradient fill for material m lit from direction d (world, pointing toward the light). */
export function grad(m: string, d: { x: number; y: number }): string {
  const k = ((Math.round(Math.atan2(d.y, d.x) / (Math.PI / 4)) % 8) + 8) % 8;
  return `url(#${m}${k})`;
}

export interface FigureOpts {
  unit?: number;
  primary?: Muscle[];
  secondary?: Muscle[];
  head?: 'plain' | 'rooster' | 'human';
  /** Muscular rooster-man look: orange skin, red comb, tail feathers, defined abs and chest. */
  roosterMan?: boolean;
  colors?: Partial<Palette>;
  floorY?: number;  // draws a soft contact shadow under parts touching this floor line
  /** 'clay' (default): grey sculpt with soft gradients. 'flat': flat illustration, solid fills, no outlines. */
  style?: 'clay' | 'flat';
  /** Equipment hooks: receive solved joints, return elements for each depth layer. */
  attach?: (j: Joints) => Layers;
}
export interface Layers { back?: El[]; afterTorso?: El[]; beforeNearArm?: El[]; front?: El[] }

// ---------- proportions (head heights) ----------
export const LEN = {
  torso: 2.5, shoulderAlong: 2.32, shoulderFwd: -0.02, neck: 0.45,
  upperArm: 1.45, forearm: 1.2, grip: 0.24, hand: 0.74,
  thigh: 2.0, calf: 1.75, ankleH: 0.3,
};
export const DEPTH = { x: 0.0, y: -0.06 }; // far-side offset (head units): camera sits slightly above

// ---------- vector math ----------
export const DEG = Math.PI / 180;
const V = (x: number, y: number): Vec => ({ x, y });
const add = (a: Vec, b: Vec): Vec => V(a.x + b.x, a.y + b.y);
const sub = (a: Vec, b: Vec): Vec => V(a.x - b.x, a.y - b.y);
const mul = (a: Vec, k: number): Vec => V(a.x * k, a.y * k);
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
export const dir = (a: number, f: number): Vec => V(f * Math.sin(a * DEG), Math.cos(a * DEG));
export const frontN = (a: number, f: number): Vec => V(f * Math.cos(a * DEG), -Math.sin(a * DEG));
export const angleOf = (v: Vec, f: number) => Math.atan2(f * v.x, v.y) / DEG;
const LIGHT = (() => { const l = Math.hypot(-0.45, -0.9); return V(-0.45 / l, -0.9 / l); })();

/** Two-bone IK. Returns absolute angles of both bones. bend=+1 rotates the first bone toward +angle. */
export function ik(base: Vec, target: Vec, l1: number, l2: number, bend: 1 | -1, f: number): [number, number] {
  const d0 = sub(target, base);
  const d = clamp(Math.hypot(d0.x, d0.y), Math.abs(l1 - l2) + 1e-3, l1 + l2 - 1e-3);
  const aBT = angleOf(d0, f);
  const alpha = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)) / DEG;
  const a1 = aBT + bend * alpha;
  const J = add(base, mul(dir(a1, f), l1));
  return [a1, angleOf(sub(target, J), f)];
}

// ---------- forward kinematics ----------
export interface Side {
  hip: Vec; shoulder: Vec; elbow: Vec; wrist: Vec; grip: Vec; knee: Vec; ankle: Vec; toe: Vec; heel: Vec;
  aUpper: number; aFore: number; aHand: number; aThigh: number; aCalf: number; aFoot: number; reach: number; fore: number; hand: HandShape;
}
export interface Joints {
  f: number; U: number; hip: Vec; up: Vec; front: Vec; neckBase: Vec; atlas: Vec; headUp: Vec; headFront: Vec;
  L: Side; R: Side; torsoPoint: (along: number, fwd: number) => Vec;
}

export const torsoAxes = (t: number, f: number) => ({ up: V(f * Math.sin(t * DEG), -Math.cos(t * DEG)), front: V(f * Math.cos(t * DEG), Math.sin(t * DEG)) });
export function shoulderPos(root: Vec, t: number, f: number, U: number): Vec {
  const { up, front } = torsoAxes(t, f);
  return add(root, add(mul(up, LEN.shoulderAlong * U), mul(front, LEN.shoulderFwd * U)));
}
function solveSide(p: Pose, side: 'L' | 'R', hip: Vec, shoulder: Vec, f: number, U: number): Side {
  const g = (k: string) => (p as unknown as Record<string, number>)[k + side] ?? 0;
  const reach = (side === 'L' ? p.armReachL : p.armReachR) ?? 1;
  const hand = (side === 'L' ? p.handL : p.handR) ?? 'fist';
  const fore = (side === 'L' ? p.foreReachL : p.foreReachR) ?? 1;
  const aUpper = -p.torso + g('shoulder');
  const elbow = add(shoulder, mul(dir(aUpper, f), LEN.upperArm * reach * U));
  const aFore = aUpper + g('elbow');
  const wrist = add(elbow, mul(dir(aFore, f), LEN.forearm * fore * U));
  const aHand = aFore + g('wrist');
  const grip = add(wrist, mul(dir(aHand, f), LEN.grip * fore * U));
  const aThigh = -p.torso + g('hip');
  const knee = add(hip, mul(dir(aThigh, f), LEN.thigh * U));
  const aCalf = aThigh - g('knee');
  const ankle = add(knee, mul(dir(aCalf, f), LEN.calf * U));
  const aFoot = aCalf + 90 + g('ankle');
  const fx = dir(aFoot, f), fy = dir(aFoot + 90, f);
  const toe = add(ankle, add(mul(fx, 0.8 * U), mul(fy, -0.26 * U)));
  const heel = add(ankle, add(mul(fx, -0.2 * U), mul(fy, -0.3 * U)));
  return { hip, shoulder, elbow, wrist, grip, knee, ankle, toe, heel, aUpper, aFore, aHand, aThigh, aCalf, aFoot, reach, fore, hand };
}

export function solveFigure(p: Pose, U = 24): Joints {
  const f = p.facing;
  const build = (root: Vec): Joints => {
    const { up, front } = torsoAxes(p.torso, f);
    const tp = (along: number, fwd: number) => add(root, add(mul(up, along * U), mul(front, fwd * U)));
    const sh = tp(LEN.shoulderAlong + (p.shrug ?? 0), LEN.shoulderFwd);
    const D = mul(DEPTH, U);
    const tn = p.torso + p.neck;
    const neckBase = tp(LEN.torso, 0.02);
    const headUp = V(f * Math.sin(tn * DEG), -Math.cos(tn * DEG));
    const headFront = V(f * Math.cos(tn * DEG), Math.sin(tn * DEG));
    return {
      f, U, hip: root, up, front, neckBase, atlas: add(neckBase, mul(headUp, LEN.neck * U)), headUp, headFront,
      R: solveSide(p, 'R', root, sh, f, U), L: solveSide(p, 'L', add(root, D), add(sh, D), f, U), torsoPoint: tp,
    };
  };
  let j = build(p.root);
  if (p.anchor) {
    const a = p.anchor.part;
    const pt = a === 'hip' ? j.hip : (j[a.slice(-1) as 'L' | 'R'] as unknown as Record<string, Vec>)[a.slice(0, -1)];
    j = build(add(p.root, sub(V(p.anchor.x, p.anchor.y), pt)));
  }
  return j;
}

// ---------- shape construction ----------
type Pt = { p: Vec; c: Vec }; // outline point + its local centre (for shading insets)
type Station = [number, number]; // [distance along (head units), half-width]
interface SegDef { len: number; front: Station[]; back: Station[]; cap0: number; cap1: number }

const SEG: Record<string, SegDef> = {
  torso: {
    len: 2.5, cap0: 0.12, cap1: 0.1,
    front: [[-0.38, 0.14], [-0.18, 0.36], [0.1, 0.45], [0.45, 0.48], [0.85, 0.49], [1.3, 0.52], [1.62, 0.58], [1.92, 0.6], [2.2, 0.47], [2.5, 0.24]],
    back: [[-0.38, 0.3], [-0.15, 0.56], [0.08, 0.63], [0.38, 0.55], [0.8, 0.41], [1.25, 0.46], [1.7, 0.52], [2.05, 0.52], [2.32, 0.45], [2.5, 0.28]],
  },
  neck: { len: 0.55, cap0: 0.05, cap1: 0.08, front: [[0, 0.24], [0.55, 0.2]], back: [[0, 0.28], [0.55, 0.23]] },
  upperArm: {
    len: 1.45, cap0: 0.3, cap1: 0.15,
    front: [[0, 0.32], [0.3, 0.27], [0.8, 0.27], [1.2, 0.2], [1.45, 0.16]],
    back: [[0, 0.32], [0.3, 0.29], [0.65, 0.28], [1.1, 0.21], [1.45, 0.17]],
  },
  forearm: {
    len: 1.2, cap0: 0.15, cap1: 0.08,
    front: [[0, 0.17], [0.3, 0.21], [0.75, 0.15], [1.2, 0.11]],
    back: [[0, 0.17], [0.3, 0.2], [0.75, 0.14], [1.2, 0.1]],
  },
  thigh: {
    len: 2.0, cap0: 0.34, cap1: 0.22,
    front: [[0, 0.43], [0.45, 0.44], [1.05, 0.4], [1.6, 0.31], [2.0, 0.23]],
    back: [[0, 0.44], [0.5, 0.41], [1.2, 0.33], [1.7, 0.26], [2.0, 0.23]],
  },
  calf: {
    len: 1.75, cap0: 0.2, cap1: 0.1,
    front: [[0, 0.22], [0.4, 0.18], [1.0, 0.14], [1.75, 0.1]],
    back: [[0, 0.21], [0.4, 0.31], [0.7, 0.3], [1.1, 0.19], [1.45, 0.12], [1.75, 0.11]],
  },
};

function widthAt(st: Station[], s: number, cap0: number, cap1: number, len: number) {
  if (s <= st[0][0]) { const d = st[0][0] - s; return st[0][1] * Math.sqrt(Math.max(0, 1 - (d / cap0) ** 2)); }
  const last = st[st.length - 1];
  if (s >= last[0]) { const d = s - last[0]; return last[1] * Math.sqrt(Math.max(0, 1 - (d / cap1) ** 2)); }
  for (let i = 1; i < st.length; i++) if (s <= st[i][0]) {
    const k = (s - st[i - 1][0]) / (st[i][0] - st[i - 1][0]); const e = k * k * (3 - 2 * k);
    return st[i - 1][1] + (st[i][1] - st[i - 1][1]) * e;
  }
  void len; return last[1];
}

/** bow: the segment's axis bends toward n by bow * sin(pi * s / len) head units (a soft spine curve). */
interface Frame { o: Vec; ax: Vec; n: Vec; U: number; bow?: number; len?: number }
const at = (fr: Frame, s: number, w: number) => {
  const b = fr.bow ? fr.bow * Math.sin(Math.PI * clamp(s / (fr.len ?? 1), 0, 1)) : 0;
  return add(fr.o, add(mul(fr.ax, s * fr.U), mul(fr.n, (w + b) * fr.U)));
};
const SPINE_BOW = 0.07;

function segOutline(fr: Frame, d: SegDef): Pt[] {
  const pts: Pt[] = [];
  const s0 = Math.min(d.front[0][0], d.back[0][0]);
  const s1 = Math.max(d.front[d.front.length - 1][0], d.back[d.back.length - 1][0]);
  const cap = (s: number, sgn: number, capLen: number) => {
    const f = widthAt(d.front, s, 1, 1, d.len), b = widthAt(d.back, s, 1, 1, d.len);
    const m = (f - b) / 2, h = (f + b) / 2;
    const c = at(fr, s, m);
    const phis = sgn > 0 ? [40, 90, 140] : [220, 270, 320];
    for (const ph of phis) {
      const r = ph * DEG;
      pts.push({ p: at(fr, s + Math.abs(Math.sin(r)) * capLen * sgn, m + Math.cos(r) * h), c });
    }
  };
  for (const [s, w] of d.front) pts.push({ p: at(fr, s, w), c: at(fr, s, 0) });
  cap(s1, 1, d.cap1);
  for (let i = d.back.length - 1; i >= 0; i--) { const [s, w] = d.back[i]; pts.push({ p: at(fr, s, -w), c: at(fr, s, 0) }); }
  cap(s0, -1, d.cap0);
  return pts;
}

function localShape(o: Vec, ax: Vec, n: Vec, U: number, pts: [number, number][]): Pt[] {
  const P = pts.map(([x, y]) => add(o, add(mul(ax, x * U), mul(n, y * U))));
  const c = mul(P.reduce((s, p) => add(s, p), V(0, 0)), 1 / P.length);
  return P.map(p => ({ p, c }));
}

const r1 = (x: number) => Math.round(x * 10) / 10;
export function smoothPath(P: Vec[], closed = true): string {
  const n = P.length; const g = (i: number) => P[(i + n) % n];
  let d = `M${r1(P[0].x)} ${r1(P[0].y)}`;
  const m = closed ? n : n - 1;
  for (let i = 0; i < m; i++) {
    const p0 = closed ? g(i - 1) : P[Math.max(0, i - 1)], p1 = g(i), p2 = g(i + 1), p3 = closed ? g(i + 2) : P[Math.min(n - 1, i + 2)];
    const c1 = add(p1, mul(sub(p2, p0), 1 / 6)), c2 = sub(p2, mul(sub(p3, p1), 1 / 6));
    d += `C${r1(c1.x)} ${r1(c1.y)} ${r1(c2.x)} ${r1(c2.y)} ${r1(p2.x)} ${r1(p2.y)}`;
  }
  return d + (closed ? 'Z' : '');
}

/** inset/shift outline toward the light: k = scale about local centre, s = shift (px). */
const tone = (pts: Pt[], k: number, s: number) => pts.map(({ p, c }) => add(add(c, mul(sub(p, c), k)), mul(LIGHT, s)));
const path = (d: string, fill: string, extra: Record<string, string | number> = {}): El => ({ tag: 'path', a: { d, fill, ...extra } });

// ---------- muscles (segment-local: [fraction along, v]; v=+1 front edge, -1 back edge) ----------
type MDef = { m: Muscle; seg: string; pts: [number, number][] };
const MDEFS: MDef[] = [
  { m: 'chest', seg: 'torso', pts: [[0.66, 0.35], [0.7, 0.98], [0.8, 1.02], [0.88, 0.95], [0.92, 0.6], [0.86, 0.3], [0.75, 0.22]] },
  { m: 'abs', seg: 'torso', pts: [[0.12, 0.5], [0.13, 0.97], [0.4, 1.0], [0.62, 0.98], [0.64, 0.6], [0.4, 0.45]] },
  { m: 'obliques', seg: 'torso', pts: [[0.2, 0.08], [0.18, 0.42], [0.4, 0.46], [0.6, 0.55], [0.6, 0.2], [0.42, 0.02]] },
  { m: 'lats', seg: 'torso', pts: [[0.42, -0.6], [0.55, -0.15], [0.76, 0.12], [0.84, -0.3], [0.8, -0.85], [0.6, -0.98]] },
  { m: 'traps', seg: 'torso', pts: [[0.8, -0.9], [0.88, -0.35], [0.98, -0.2], [1.03, -0.6], [0.97, -1.0], [0.88, -1.02]] },
  { m: 'lowerBack', seg: 'torso', pts: [[0.16, -0.5], [0.18, -0.98], [0.35, -1.0], [0.52, -0.98], [0.5, -0.55], [0.32, -0.42]] },
  { m: 'glutes', seg: 'torso', pts: [[-0.12, -0.35], [-0.12, -0.95], [0.02, -1.02], [0.15, -0.98], [0.2, -0.6], [0.06, -0.25]] },
  { m: 'frontDelt', seg: 'upperArm', pts: [[-0.12, 0.2], [-0.05, 0.85], [0.15, 1.0], [0.38, 0.85], [0.3, 0.3], [0.1, 0.1]] },
  { m: 'sideDelt', seg: 'upperArm', pts: [[-0.17, -0.25], [-0.17, 0.22], [0.08, 0.2], [0.33, 0.0], [0.08, -0.22]] },
  { m: 'rearDelt', seg: 'upperArm', pts: [[-0.12, -0.2], [-0.05, -0.85], [0.15, -1.0], [0.38, -0.85], [0.3, -0.3], [0.1, -0.1]] },
  { m: 'biceps', seg: 'upperArm', pts: [[0.32, 0.15], [0.3, 0.8], [0.55, 1.0], [0.82, 0.9], [0.9, 0.4], [0.7, 0.12]] },
  { m: 'triceps', seg: 'upperArm', pts: [[0.25, -0.15], [0.22, -0.8], [0.5, -1.0], [0.8, -0.95], [0.9, -0.4], [0.65, -0.12]] },
  { m: 'forearm', seg: 'forearm', pts: [[0.05, -0.75], [0.05, 0.8], [0.3, 1.0], [0.62, 0.7], [0.65, -0.6], [0.3, -0.98]] },
  { m: 'quads', seg: 'thigh', pts: [[0.12, 0.1], [0.1, 0.9], [0.45, 1.0], [0.85, 0.95], [0.94, 0.5], [0.7, 0.05], [0.4, -0.05]] },
  { m: 'hamstrings', seg: 'thigh', pts: [[0.2, -0.1], [0.2, -0.9], [0.5, -1.0], [0.84, -0.95], [0.9, -0.45], [0.6, -0.05]] },
  { m: 'calves', seg: 'calf', pts: [[0.05, -0.15], [0.08, -0.85], [0.28, -1.0], [0.55, -0.85], [0.62, -0.4], [0.35, -0.05]] },
];

// Sculpted forms of the grey mannequin: soft bulges (closed) and separation grooves (open), segment-local like MDEFS.
type Sculpt = { seg: string; pts: [number, number][]; open?: boolean; op?: number };
const SCULPT: Sculpt[] = [
  // torso
  { seg: 'torso', pts: [[0.64, 0.2], [0.66, 0.95], [0.75, 1.03], [0.85, 0.98], [0.9, 0.62], [0.86, 0.25], [0.75, 0.12]] }, // pec
  { seg: 'torso', pts: [[0.28, 0.55], [0.27, 0.96], [0.45, 1.0], [0.62, 0.97], [0.63, 0.6], [0.45, 0.5]] }, // rectus abdominis
  { seg: 'torso', pts: [[0.4, -0.5], [0.52, -0.1], [0.72, 0.1], [0.82, -0.25], [0.8, -0.85], [0.6, -0.98]] }, // lats
  { seg: 'torso', pts: [[0.84, -0.85], [0.9, -0.3], [0.99, -0.2], [1.03, -0.6], [0.98, -1.0]] }, // traps
  { seg: 'torso', pts: [[0.66, 0.25], [0.64, 0.7], [0.7, 1.0]], open: true, op: 0.4 }, // under-pec groove
  { seg: 'torso', pts: [[0.39, 0.62], [0.39, 0.99]], open: true, op: 0.4 }, // ab grooves
  { seg: 'torso', pts: [[0.5, 0.6], [0.5, 1.0]], open: true, op: 0.4 },
  { seg: 'torso', pts: [[0.62, 0.3], [0.58, 0.42], [0.62, 0.48], [0.56, 0.58]], open: true, op: 0.35 }, // serratus
  { seg: 'torso', pts: [[0.3, 0.5], [0.45, 0.42], [0.62, 0.5]], open: true, op: 0.3 }, // oblique edge
  // arm
  { seg: 'upperArm', pts: [[-0.18, -0.75], [-0.22, 0.05], [-0.12, 0.88], [0.15, 1.02], [0.45, 0.55], [0.52, 0.0], [0.42, -0.6], [0.15, -1.0]] }, // deltoid
  { seg: 'upperArm', pts: [[0.42, 0.15], [0.4, 0.85], [0.62, 1.02], [0.86, 0.85], [0.92, 0.35], [0.7, 0.1]] }, // biceps
  { seg: 'upperArm', pts: [[0.36, -0.15], [0.34, -0.85], [0.6, -1.02], [0.85, -0.85], [0.9, -0.35], [0.62, -0.1]] }, // triceps
  { seg: 'forearm', pts: [[0.02, 0.0], [0.04, 0.9], [0.28, 1.02], [0.58, 0.6], [0.5, 0.0], [0.25, -0.2]] }, // brachioradialis
  // leg
  { seg: 'thigh', pts: [[0.28, 0.15], [0.3, 0.92], [0.6, 1.02], [0.88, 0.9], [0.92, 0.4], [0.7, 0.1]] }, // quads
  { seg: 'thigh', pts: [[0.4, 0.2], [0.65, 0.25], [0.9, 0.45]], open: true, op: 0.4 }, // vastus lateralis line
  { seg: 'thigh', pts: [[0.45, -0.1], [0.42, -0.9], [0.7, -1.0], [0.9, -0.8], [0.92, -0.35], [0.7, -0.05]] }, // hamstrings
  { seg: 'thigh', pts: [[0.95, 0.55], [0.96, 1.02], [1.06, 1.04], [1.1, 0.6]] }, // kneecap
  { seg: 'calf', pts: [[0.06, -0.2], [0.12, -0.95], [0.34, -1.02], [0.6, -0.75], [0.68, -0.3], [0.42, -0.02]] }, // calf diamond
  { seg: 'calf', pts: [[0.1, 0.6], [0.45, 0.75], [0.75, 0.55]], open: true, op: 0.3 }, // shin / tibialis edge
];

function musclePts(fr: Frame, d: SegDef, pts: [number, number][]): Pt[] {
  const P = pts.map(([u, v]) => {
    const s = u * d.len;
    const w = v >= 0 ? widthAt(d.front, s, d.cap0, d.cap1, d.len) * v : widthAt(d.back, s, d.cap0, d.cap1, d.len) * v;
    return at(fr, s, w * 0.97);
  });
  const c = mul(P.reduce((s, p) => add(s, p), V(0, 0)), 1 / P.length);
  return P.map(p => ({ p, c }));
}

// ---------- local shapes ----------
const HEAD: [number, number][] = [
  [-0.3, 0.06], [-0.45, 0.33], [-0.43, 0.7], [-0.17, 0.94], [0.17, 0.95], [0.39, 0.79], [0.46, 0.57],
  [0.47, 0.47], [0.53, 0.37], [0.47, 0.3], [0.46, 0.19], [0.43, 0.06], [0.3, -0.06], [0.1, -0.03],
];
const COMB: [number, number][] = [[-0.3, 0.86], [-0.36, 1.07], [-0.2, 1.04], [-0.1, 1.2], [0.03, 1.07], [0.14, 1.18], [0.22, 1.0], [0.33, 0.96], [0.3, 0.84], [0.0, 0.92]];
const COMB_BIG: [number, number][] = [[-0.34, 0.8], [-0.46, 1.1], [-0.28, 1.08], [-0.26, 1.36], [-0.08, 1.14], [0.0, 1.42], [0.14, 1.16], [0.28, 1.2], [0.28, 0.98], [0.36, 0.88], [0.0, 0.88]];
const FOOT: [number, number][] = [
  [-0.17, 0.16], [-0.27, -0.08], [-0.23, -0.27], [0.1, -0.3], [0.55, -0.3], [0.8, -0.27], [0.84, -0.18],
  [0.62, -0.1], [0.3, 0.0], [0.13, 0.15],
];
// trainer: a little taller than the bare foot, with a rounded toe
const SHOE: [number, number][] = [
  [-0.22, 0.22], [-0.32, -0.06], [-0.3, -0.33], [0.1, -0.37], [0.6, -0.37], [0.88, -0.32], [0.92, -0.16],
  [0.7, -0.04], [0.36, 0.08], [0.16, 0.24],
];
const FIST: [number, number][] = [[-0.02, 0.15], [0.12, 0.2], [0.32, 0.19], [0.42, 0.11], [0.43, -0.03], [0.36, -0.16], [0.18, -0.19], [0.0, -0.14]];
const FLAT: [number, number][] = [[-0.02, 0.12], [0.3, 0.11], [0.6, 0.07], [0.77, 0.03], [0.76, -0.05], [0.45, -0.09], [0.05, -0.12]];

// ---------- flat illustration style ----------
/** Flat style colours: [base, shade] pairs; shade is the one darker tone on the side away from the light. */
export const FLAT_STYLE = {
  bg: '#DDF1FA', floorShadow: '#C2E1EE',
  skin: ['#E7AD84', '#CF9068'], skinFar: ['#C98C64', '#B87C56'],
  hair: '#2E2520',
  top: ['#17B3C2', '#119AA8'], topFar: ['#0F8F9C', '#0F8F9C'],
  shorts: ['#26375F', '#1D2B4C'], shortsFar: ['#1B2846', '#1B2846'], shortsLine: '#3A4C7C',
  shoe: ['#FFFFFF', '#D3DAE3'], shoeFar: ['#DCE2EA', '#DCE2EA'],
};
function lum(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}
/** Equipment in flat greys: plates dark grey, pads/frames light grey, no outlines or gradients. */
function flatColour(c: string, isStroke: boolean): string {
  if (c === 'none') return c;
  if (c.startsWith('url(#plate')) return '#4E545D';
  if (c.startsWith('url(#steel')) return '#B9BFC8';
  if (c.startsWith('url(#pad')) return '#A3AAB5';
  if (c.startsWith('url(')) return '#B9BFC8';
  if (!/^#[0-9a-fA-F]{6}$/.test(c)) return c;
  if (isStroke) return lum(c) < 0.2 ? '#3E434B' : '#8E96A1';
  const l = lum(c);
  return l < 0.12 ? '#8C939E' : l < 0.3 ? '#A3AAB5' : l < 0.6 ? '#B9BFC8' : '#D3D8DF';
}
function flatEquip(els: El[] | undefined): El[] {
  return (els ?? []).map(e => {
    const a = { ...e.a };
    if (typeof a.fill === 'string') a.fill = flatColour(a.fill, false);
    if (typeof a.stroke === 'string') {
      // plate rims and cables keep a line; other outlines go
      const keep = e.tag === 'line' || (e.tag === 'circle' && a.fill === 'none') || e.tag === 'circle';
      if (keep) a.stroke = flatColour(a.stroke, true); else { delete a.stroke; delete a['stroke-width']; delete a['stroke-opacity']; }
    }
    return { ...e, a };
  });
}

// ---------- renderer ----------
export function renderFigure(pose: Pose, opts: FigureOpts = {}): El[] {
  const U = opts.unit ?? 24;
  const C = { ...PALETTE, ...(opts.roosterMan ? (opts.head === 'human' ? HUMAN : ROOSTER) : {}), ...(opts.colors ?? {}) };
  const RM = !!opts.roosterMan;
  const j = solveFigure(pose, U);
  const f = j.f;
  // The drawn figure carries no muscle tint (the app shows a separate muscle map); primary/secondary are ignored here.
  const prim = new Set<Muscle>(), sec = new Set<Muscle>();
  const flat = opts.style === 'flat';
  const lay0 = opts.attach ? opts.attach(j) : {};
  const lay: Layers = flat ? { back: flatEquip(lay0.back), afterTorso: flatEquip(lay0.afterTorso), beforeNearArm: flatEquip(lay0.beforeNearArm), front: flatEquip(lay0.front) } : lay0;
  const out: El[] = [];

  // soft contact shadow
  if (flat && opts.floorY !== undefined) {
    // one soft flat ellipse under the figure and its equipment
    const xs = [j.R.toe, j.R.heel, j.L.toe, j.L.heel, j.hip, j.R.wrist, j.R.knee, j.neckBase].map(p => p.x);
    // equipment feet standing on the floor widen the shadow too
    for (const e of [...(lay.back ?? []), ...(lay.afterTorso ?? []), ...(lay.beforeNearArm ?? []), ...(lay.front ?? [])]) {
      if (e.tag !== 'rect' || e.a.transform) continue;
      const x = +e.a.x, w = +e.a.width, y = +e.a.y, h = +e.a.height;
      if (Math.abs(y + h - opts.floorY) < 0.3 * U && w < 4 * U) xs.push(x + 0.6 * U, x + w - 0.6 * U);
    }
    const x0 = Math.min(...xs) - 1.2 * U, x1 = Math.max(...xs) + 1.2 * U;
    out.push({ tag: 'ellipse', a: { cx: r1((x0 + x1) / 2), cy: r1(opts.floorY), rx: r1((x1 - x0) / 2), ry: r1(0.32 * U), fill: FLAT_STYLE.floorShadow } });
  } else if (opts.floorY !== undefined) {
    const fy = opts.floorY;
    const cands = [j.R.toe, j.R.heel, j.L.toe, j.L.heel, j.R.wrist, j.L.wrist, j.R.elbow, j.R.knee, j.R.grip].filter(p => Math.abs(p.y - fy) < 0.5 * U);
    if (cands.length) {
      const xs = cands.map(p => p.x);
      const x0 = Math.min(...xs) - 0.4 * U, x1 = Math.max(...xs) + 0.4 * U;
      out.push({ tag: 'ellipse', a: { cx: r1((x0 + x1) / 2), cy: r1(fy), rx: r1((x1 - x0) / 2 + 0.3 * U), ry: r1(0.22 * U), fill: 'url(#groundShadow)' } });
    }
  }
  out.push(...(lay.back ?? []));
  if (RM && opts.head !== 'human') {
    const base = j.torsoPoint(0.25, -0.5);
    const bk = mul(j.front, -1);
    // lying on the back (or leaning far back): the tail folds away under the body instead of poking through the floor
    const tailK = clamp((0.5 - bk.y) / 0.3, 0, 1);
    const feather = (th: number, L0: number, wd: number, droop: number, c1: string, c2: string) => {
      if (tailK < 0.05) return;
      const L = L0 * tailK;
      const d = add(mul(bk, Math.cos(th * DEG)), mul(j.up, Math.sin(th * DEG)));
      const nrm = V(-d.y, d.x);
      const tip = add(add(base, mul(d, L * U)), V(0, droop * U));
      const m = add(base, mul(d, L * 0.55 * U));
      const a = add(m, mul(nrm, wd * U)), b = add(m, mul(nrm, -wd * U));
      out.push(path(`M${r1(base.x)} ${r1(base.y)}Q${r1(a.x)} ${r1(a.y)} ${r1(tip.x)} ${r1(tip.y)}Q${r1(b.x)} ${r1(b.y)} ${r1(base.x)} ${r1(base.y)}Z`, c1));
      const m2 = add(base, mul(d, L * 0.5 * U)), tip2 = add(add(base, mul(d, L * 0.9 * U)), V(0, droop * 0.9 * U));
      const a2 = add(m2, mul(nrm, wd * 0.45 * U));
      out.push(path(`M${r1(base.x)} ${r1(base.y)}Q${r1(a2.x)} ${r1(a2.y)} ${r1(tip2.x)} ${r1(tip2.y)}`, 'none', { stroke: c2, 'stroke-width': r1(0.07 * U), 'stroke-linecap': 'round', opacity: 0.75 }));
    };
    feather(8, 3.4, 0.6, 1.5, '#12261D', '#3E8C68');
    feather(24, 3.8, 0.68, 1.1, '#1B3A2B', '#4FA77C');
    feather(42, 3.6, 0.62, 0.8, '#7A3417', '#D9803F');
    feather(60, 3.2, 0.58, 0.6, '#1F4A36', '#58B78A');
    feather(76, 2.7, 0.52, 0.4, '#B14A1D', '#F0A05A');
  }

  type Part = { pts: Pt[]; muscles: { pts: Pt[]; m: string; open?: boolean; op?: number }[]; hw: number; n: Vec; shoe?: boolean };
  const human = RM && opts.head === 'human';
  const segDef = (name: string): SegDef => {
    const d0 = SEG[name];
    if (human && name === 'torso') return { ...d0, ...TORSO_HUMAN };
    const base = human && SHAPE_HUMAN[name] ? { ...d0, ...SHAPE_HUMAN[name] } : d0;
    const k = human ? (BULK_HUMAN[name] ?? 1) : RM ? (BULK[name] ?? 1) : 1;
    return k === 1 ? base : { ...base, front: base.front.map(([a, b]) => [a, b * k]), back: base.back.map(([a, b]) => [a, b * k]) };
  };
  const seg = (name: string, o: Vec, a: number, n: Vec, muscles = true): Part => {
    const d = segDef(name);
    const fr: Frame = { o, ax: dir(a, f), n, U, ...(human && name === 'torso' ? { bow: SPINE_BOW, len: d.len } : {}) };
    const ms: Part['muscles'] = !muscles || flat ? [] : human
      ? SCULPT.filter(m => m.seg === name).map(m => ({ m: name, pts: musclePts(fr, d, m.pts), open: m.open, op: m.op }))
      : MDEFS.filter(m => m.seg === name && (prim.has(m.m) || sec.has(m.m))).map(m => ({ m: m.m, pts: musclePts(fr, d, m.pts) }));
    const hw = (d.front.reduce((s, x) => s + x[1], 0) / d.front.length + d.back.reduce((s, x) => s + x[1], 0) / d.back.length) / 2;
    return { pts: segOutline(fr, d), muscles: ms, hw: hw * U, n };
  };
  const shapeAt = (o: Vec, ax: Vec, n: Vec, pts: [number, number][], hw: number): Part => ({ pts: localShape(o, ax, n, U, pts), muscles: [], hw: hw * U, n });

  // light side of a part: its normal, flipped toward the light, nudged up a little
  const litDir = (n: Vec) => { const k = n.x * LIGHT.x + n.y * LIGHT.y >= 0 ? 1 : -1; return add(mul(n, k), mul(LIGHT, 0.35)); };
  const edge = (far: boolean) => ({ stroke: '#1B1C20', 'stroke-width': r1(0.035 * U), 'stroke-opacity': far ? 0.75 : 0.65 });
  /** Flat style: base colour, plus the shade tone as a crescent on the side away from the light (near side only). */
  const flatPart = (pts: Pt[], hw: number, cols: string[], far: boolean, k = 0.9) => {
    if (far) { out.push(path(smoothPath(pts.map(q => q.p)), cols[0])); return; }
    out.push(path(smoothPath(pts.map(q => q.p)), cols[1]));
    out.push(path(smoothPath(tone(pts, k, 0.22 * hw)), cols[0]));
  };
  const chain = (parts: Part[], far: boolean, mat = far ? 'skinFar' : 'skin') => {
    if (flat) {
      for (const p of parts) flatPart(p.pts, p.hw, p.shoe ? (far ? FLAT_STYLE.shoeFar : FLAT_STYLE.shoe) : far ? FLAT_STYLE.skinFar : FLAT_STYLE.skin, far);
      return;
    }
    for (const p of parts) out.push(path(smoothPath(p.pts.map(q => q.p)), grad(mat, litDir(p.n)), edge(far)));
    if (!far) for (const p of parts) out.push(path(smoothPath(tone(p.pts, 0.42, 0.42 * p.hw)), '#FFFFFF', { opacity: 0.06 }));
    for (const p of parts) for (const m of p.muscles) {
      const P = m.pts.map(q => q.p);
      if (far) { if (!m.open) out.push(path(smoothPath(P), grad('bulge', litDir(p.n)), { opacity: 0.6 })); continue; }
      if (m.open) out.push(path(smoothPath(P, false), 'none', { stroke: '#3C3F44', 'stroke-width': r1(0.03 * U), 'stroke-linecap': 'round', opacity: m.op ?? 0.35 }));
      else out.push(path(smoothPath(P), grad('bulge', litDir(p.n)), {}));
    }
  };
  const wAt = (d: SegDef, sv: number, side: 1 | -1) => widthAt(side > 0 ? d.front : d.back, sv, d.cap0, d.cap1, d.len);
  const HEM = 0.85; // shorts end a little above mid-thigh
  /** Far-leg shorts: a short close-fitting tube, drawn behind the body. */
  const farShorts = (s: Side) => {
    const d = segDef('thigh'), fr: Frame = { o: s.hip, ax: dir(s.aThigh, f), n: frontN(s.aThigh, f), U };
    const F: Vec[] = [], B: Vec[] = [];
    for (const sv of [-0.2, 0.3, 0.65, HEM]) { const fl = sv > 0.6 ? 0.04 : 0; F.push(at(fr, sv, wAt(d, sv, 1) + 0.04 + fl)); B.push(at(fr, sv, -(wAt(d, sv, -1) + 0.04 + fl))); }
    out.push(path(smoothPath([...F, ...B.reverse()]), flat ? FLAT_STYLE.shortsFar[0] : grad('shortsFar', litDir(fr.n)), flat ? {} : { stroke: '#000000', 'stroke-width': r1(0.03 * U), 'stroke-opacity': 0.6 }));
  };
  /** Near side shorts: one smooth shape from the waistband round the seat and down the near thigh to the hem. */
  const nearShorts = (s: Side, torsoA: number) => {
    const dT = segDef('torso'), dH = segDef('thigh');
    const T: Frame = { o: j.hip, ax: dir(torsoA, f), n: j.front, U };
    const H: Frame = { o: s.hip, ax: dir(s.aThigh, f), n: frontN(s.aThigh, f), U };
    T.bow = SPINE_BOW; T.len = dT.len;
    const g = 0.05, WAIST = 0.6, fw = (v: number) => wAt(dH, v, 1), bw = (v: number) => wAt(dH, v, -1);
    const pts: Vec[] = [
      at(T, WAIST, wAt(dT, WAIST, 1) + 0.02), at(T, 0.3, wAt(dT, 0.3, 1) + g),
      at(H, 0.4, fw(0.4) + g), at(H, 0.72, fw(0.72) + g),
      // rounded hem, fitting a little closer than the top
      at(H, HEM - 0.06, fw(HEM) + 0.035), at(H, HEM, fw(HEM) * 0.45), at(H, HEM, -bw(HEM) * 0.45), at(H, HEM - 0.06, -(bw(HEM) + 0.035)),
      at(H, 0.55, -(bw(0.55) + g)),
    ];
    // The seat: follow the buttock only where it sticks out past the back of the thigh (hip flexed), else go straight up.
    const seat = at(T, -0.3, -(wAt(dT, -0.3, -1) + g));
    const rel = sub(seat, s.hip), along = (rel.x * H.ax.x + rel.y * H.ax.y) / U, across = (rel.x * H.n.x + rel.y * H.n.y) / U;
    if (along < 0.2 || across < -(wAt(dH, Math.max(0, along), -1) + g + 0.05)) pts.push(seat);
    pts.push(at(T, 0.1, -(wAt(dT, 0.1, -1) + g)), at(T, WAIST, -(wAt(dT, WAIST, -1) + 0.02)));
    if (flat) flatPart(pts.map(p => ({ p, c: at(H, 0.3, 0) })), 0.35 * U, FLAT_STYLE.shorts, false, 0.97);
    else out.push(path(smoothPath(pts), grad('shorts', litDir(H.n)), { stroke: '#000000', 'stroke-width': r1(0.03 * U), 'stroke-opacity': 0.6 }));
    // waistband and a soft fold at the hip crease
    const wf = at(T, WAIST - 0.08, wAt(dT, WAIST, 1)), wb = at(T, WAIST - 0.08, -wAt(dT, WAIST, -1));
    out.push(path(`M${r1(wf.x)} ${r1(wf.y)}L${r1(wb.x)} ${r1(wb.y)}`, 'none', { stroke: flat ? FLAT_STYLE.shorts[1] : '#3A3A42', 'stroke-width': r1(0.05 * U), 'stroke-linecap': 'round' }));
    const c0 = at(T, 0.32, wAt(dT, 0.32, 1) - 0.12), c1 = at(H, 0.3, fw(0.3) * 0.2), c2 = at(H, 0.62, -bw(0.62) * 0.3);
    out.push(path(smoothPath([c0, c1, c2], false), 'none', { stroke: flat ? FLAT_STYLE.shortsLine : '#44444C', 'stroke-width': r1(0.035 * U), 'stroke-linecap': 'round', opacity: 0.75 }));
  };

  const arm = (s: Side): Part[] => {
    const up = seg('upperArm', s.shoulder, s.aUpper, frontN(s.aUpper, f));
    if (s.reach !== 1) { // foreshortened: squash along axis around the shoulder
      const k = s.reach;
      const sq = (q: Vec) => { const d = sub(q, s.shoulder); const ax = dir(s.aUpper, f); const along = d.x * ax.x + d.y * ax.y; return add(q, mul(ax, along * (k - 1))); };
      up.pts = up.pts.map(q => ({ p: sq(q.p), c: sq(q.c) }));
      up.muscles = up.muscles.map(m => ({ ...m, pts: m.pts.map(q => ({ p: sq(q.p), c: sq(q.c) })) }));
    }
    const fo = seg('forearm', s.elbow, s.aFore, frontN(s.aFore, f));
    const hk = human ? 1.05 : RM ? 1.2 : 1;
    const hand = shapeAt(s.wrist, dir(s.aHand, f), frontN(s.aHand, f), (s.hand === 'fist' ? FIST : FLAT).map(([x, y]) => [x * hk, y * hk] as [number, number]), 0.16);
    if (s.fore !== 1) { // forearm and hand foreshortened too
      const k = s.fore;
      const sq = (o: Vec, a: number) => (q: Vec) => { const d = sub(q, o); const ax = dir(a, f); const along = d.x * ax.x + d.y * ax.y; return add(q, mul(ax, along * (k - 1))); };
      const sf = sq(s.elbow, s.aFore), sh = sq(s.wrist, s.aHand);
      fo.pts = fo.pts.map(q => ({ p: sf(q.p), c: sf(q.c) }));
      fo.muscles = fo.muscles.map(m => ({ ...m, pts: m.pts.map(q => ({ p: sf(q.p), c: sf(q.c) })) }));
      hand.pts = hand.pts.map(q => ({ p: sh(q.p), c: sh(q.c) }));
    }
    return [up, fo, hand];
  };
  const leg = (s: Side): Part[] => [
    seg('thigh', s.hip, s.aThigh, frontN(s.aThigh, f)),
    seg('calf', s.knee, s.aCalf, frontN(s.aCalf, f)),
    { ...shapeAt(s.ankle, dir(s.aFoot, f), dir(s.aFoot + 90, f), flat ? SHOE : FOOT, 0.2), shoe: flat },
  ];

  chain(arm(j.L), true);
  chain(leg(j.L), true);
  if (human) farShorts(j.L);

  // torso + neck
  const torsoA = 180 - pose.torso, neckA = 180 - (pose.torso + pose.neck);
  const neck = seg('neck', j.neckBase, neckA, j.headFront, false);
  const torso = seg('torso', j.hip, torsoA, j.front);
  chain([neck, torso], false);
  if (flat) {
    // fitted sleeveless top: torso from the waistband up to a scoop neckline
    const dT = segDef('torso'), T: Frame = { o: j.hip, ax: dir(torsoA, f), n: j.front, U, bow: SPINE_BOW, len: dT.len };
    const g = 0.03, Fp: Vec[] = [], Bp: Vec[] = [];
    for (const sv of [0.5, 1.0, 1.5, 1.9, 2.2]) {
      Fp.push(at(T, sv, widthAt(dT.front, sv, dT.cap0, dT.cap1, dT.len) + g));
      Bp.push(at(T, sv, -(widthAt(dT.back, sv, dT.cap0, dT.cap1, dT.len) + g)));
    }
    const neckF = at(T, 2.3, 0.1), neckB = at(T, 2.5, -0.3);
    const top = [...Fp, neckF, neckB, ...Bp.reverse()];
    flatPart(top.map(p => ({ p, c: at(T, 1.3, 0) })), 0.4 * U, FLAT_STYLE.top, false, 0.96);
  }
  if (RM && opts.head !== 'human') {
    const ln = (a: [number, number], b: [number, number], c?: [number, number], w = 0.045, op = 0.6) => {
      const A = j.torsoPoint(a[0], a[1]), B = j.torsoPoint(b[0], b[1]);
      const d = c ? (() => { const Cc = j.torsoPoint(c[0], c[1]); return `M${r1(A.x)} ${r1(A.y)}Q${r1(Cc.x)} ${r1(Cc.y)} ${r1(B.x)} ${r1(B.y)}`; })() : `M${r1(A.x)} ${r1(A.y)}L${r1(B.x)} ${r1(B.y)}`;
      out.push(path(d, 'none', { stroke: C.line, 'stroke-width': r1(w * 1.5 * U), 'stroke-linecap': 'round', opacity: Math.min(1, op + 0.25) }));
    };
    const fw = (x: number) => x * 1.55;
    ln([0.25, fw(0.4)], [1.2, fw(0.5)], [0.75, fw(0.37)], 0.04, 0.5);
    for (const a of [0.45, 0.7, 0.95]) ln([a, fw(0.2)], [a + 0.02, fw(0.4)], undefined, 0.045, 0.55);
    ln([1.5, fw(0.26)], [1.46, fw(0.5)], [1.42, fw(0.4)], 0.05, 0.6);
    ln([1.72, fw(0.5)], [1.92, fw(0.62)], [1.8, fw(0.62)], 0.04, 0.4);
    ln([1.2, fw(0.52)], [1.4, fw(0.62)], undefined, 0.035, 0.4);
  }

  // head
  const HS = human ? 1.02 : RM ? 1.25 : 1;
  const sc = (a: [number, number][]) => a.map(([x, y]) => [x * HS, y * HS] as [number, number]);
  const head = shapeAt(j.atlas, j.headFront, j.headUp, sc(HEAD), 0.46);
  if (flat) {
    flatPart(head.pts, head.hw, FLAT_STYLE.skin, false);
  } else if (opts.head === 'human') {
    out.push(path(smoothPath(head.pts.map(q => q.p)), grad('skin', add(mul(j.headFront, 0.6), mul(LIGHT, 1))), edge(false)));
    out.push(path(smoothPath(tone(head.pts, 0.45, 0.4 * head.hw)), '#FFFFFF', { opacity: 0.1 }));
  } else {
    out.push(path(smoothPath(head.pts.map(q => q.p)), C.body[0], { stroke: C.line, 'stroke-width': r1(0.03 * U), 'stroke-opacity': 0.7 }));
    out.push(path(smoothPath(tone(head.pts, 0.86, 0.15 * head.hw)), C.body[1]));
    out.push(path(smoothPath(tone(head.pts, 0.5, 0.4 * head.hw)), C.body[2], { opacity: 0.55 }));
  }
  const hp = (x: number, y: number) => add(j.atlas, add(mul(j.headFront, x * HS * U), mul(j.headUp, y * HS * U)));
  const ear = hp(-0.1, 0.44);
  if (!flat) out.push({ tag: 'ellipse', a: { cx: r1(ear.x), cy: r1(ear.y), rx: r1(0.07 * U), ry: r1(0.11 * U), fill: opts.head === 'human' ? '#7E8186' : C.body[0], stroke: 'none', 'stroke-width': r1(0.025 * U), opacity: opts.head === 'human' ? 0.6 : 0.55, transform: `rotate(${r1(-(pose.torso + pose.neck) * f)} ${r1(ear.x)} ${r1(ear.y)})` } });
  if (opts.head === 'rooster') {
    const comb = localShape(j.atlas, j.headFront, j.headUp, U, sc(RM ? COMB_BIG : COMB));
    out.push(path(smoothPath(comb.map(q => q.p)), RM ? '#A8121C' : C.yellowDeep));
    out.push(path(smoothPath(tone(comb, 0.8, 0.05 * U)), RM ? '#E0303A' : C.yellow));
    const beak = [hp(0.47, 0.42), hp(0.72, 0.33), hp(0.47, 0.26)];
    out.push(path(`M${r1(beak[0].x)} ${r1(beak[0].y)}L${r1(beak[1].x)} ${r1(beak[1].y)}L${r1(beak[2].x)} ${r1(beak[2].y)}Z`, RM ? '#FFC93C' : C.yellowDeep));
    const w = localShape(j.atlas, j.headFront, j.headUp, U, sc(RM ? [[0.4, 0.24], [0.5, -0.12], [0.4, -0.22], [0.3, 0.06]] : [[0.42, 0.22], [0.5, 0.05], [0.43, -0.02], [0.37, 0.12]]));
    out.push(path(smoothPath(w.map(q => q.p)), RM ? '#D42A33' : C.primary[1]));
    const eye = hp(0.28, 0.52);
    if (RM) out.push({ tag: 'circle', a: { cx: r1(eye.x), cy: r1(eye.y), r: r1(0.085 * U), fill: '#F2A93B' } });
    out.push({ tag: 'circle', a: { cx: r1(eye.x), cy: r1(eye.y), r: r1(0.055 * U), fill: C.ink } });
  }

  if (flat) {
    const hair = localShape(j.atlas, j.headFront, j.headUp, U, sc(HAIR));
    out.push(path(smoothPath(hair.map(q => q.p)), FLAT_STYLE.hair));
  } else if (opts.head === 'human') {
    // faceless sculpt head: soft brow-to-nose ridge, jaw line and a neck (sternocleidomastoid) groove
    const ln = (pts: Vec[], op: number) => out.push(path(smoothPath(pts, false), 'none', { stroke: '#3C3F44', 'stroke-width': r1(0.03 * U), 'stroke-linecap': 'round', opacity: op }));
    ln([hp(-0.1, 0.25), hp(0.12, 0.08), hp(0.34, 0.02)], 0.2);
    const n0 = add(j.neckBase, mul(j.headFront, 0.15 * U)), n1 = add(j.atlas, mul(j.headFront, -0.05 * U));
    ln([n0, add(mul(add(n0, n1), 0.5), mul(j.headFront, -0.05 * U)), n1], 0.3);
  }

  out.push(...(lay.afterTorso ?? []));
  chain(leg(j.R), false);
  if (human) nearShorts(j.R, torsoA);
  out.push(...(lay.beforeNearArm ?? []));
  chain(arm(j.R), false);
  out.push(...(lay.front ?? []));
  return out;
}

function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(x => Math.round(x * k));
  return '#' + c.map(x => x.toString(16).padStart(2, '0')).join('');
}

// ---------- interpolation ----------
const KEYS = ['torso', 'neck', 'shoulderL', 'shoulderR', 'elbowL', 'elbowR', 'wristL', 'wristR', 'hipL', 'hipR', 'kneeL', 'kneeR', 'ankleL', 'ankleR'] as const;
export const ease = (t: number) => t * t * (3 - 2 * t);
export function lerpPose(a: Pose, b: Pose, t: number): Pose {
  const L = (x: number, y: number) => x + (y - x) * t;
  const o: Pose = { ...a, root: V(L(a.root.x, b.root.x), L(a.root.y, b.root.y)) };
  for (const k of KEYS) (o as unknown as Record<string, number>)[k] = L(a[k], b[k]);
  o.armReachL = L(a.armReachL ?? 1, b.armReachL ?? 1);
  o.armReachR = L(a.armReachR ?? 1, b.armReachR ?? 1);
  o.foreReachL = L(a.foreReachL ?? 1, b.foreReachL ?? 1);
  o.foreReachR = L(a.foreReachR ?? 1, b.foreReachR ?? 1);
  o.shrug = L(a.shrug ?? 0, b.shrug ?? 0);
  if (a.anchor && b.anchor) o.anchor = { part: a.anchor.part, x: L(a.anchor.x, b.anchor.x), y: L(a.anchor.y, b.anchor.y) };
  return o;
}

// ---------- serialisation ----------
export function toSvg(els: El[], w: number, h: number, scale = 1, bg = PALETTE.bg): string {
  const body = els.map(e => {
    const attrs = Object.entries(e.a).map(([k, v]) => `${k}="${v}"`).join(' ');
    return e.tag === 'text' ? `<text ${attrs}>${e.text ?? ''}</text>` : `<${e.tag} ${attrs}/>`;
  }).join('\n');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w * scale}" height="${h * scale}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="${bg}"/>\n${body}\n</svg>`;
}
