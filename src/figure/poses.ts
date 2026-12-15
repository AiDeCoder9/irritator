// IRRITATOR exercise library: start/end poses + equipment + muscles.
// Frame: 320 x 280 px, unit (head height) 24 px, floor at y = 262. Figure faces right.
import { lerpPose, Pose, Muscle, Joints, Layers, Vec, El, AnchorPart, LEN, DEPTH, ik, dir, frontN, angleOf, torsoAxes, shoulderPos, solveFigure } from './mannequin';
import { barbell, dumbbell, flatBench, inclineBench, squatRack, pullUpBar, mat, pad, post, strut, box, table, chair, wall, roller, dumbbellSide, backpack, towelRoll, abWheel, cable, tower, barEnd, pushHandle } from './equipment';

export const FRAME = { w: 320, h: 280, unit: 24, floor: 262, cx: 160 };
const U = FRAME.unit, FLOOR = FRAME.floor, CX = FRAME.cx, F = 1 as const;
/** head units, y measured UP from the floor -> px */
const w = (x: number, y: number): Vec => ({ x: CX + x * U, y: FLOOR - y * U });
const addv = (a: Vec, b: Vec): Vec => ({ x: a.x + b.x, y: a.y + b.y });
const D: Vec = { x: DEPTH.x * U, y: DEPTH.y * U };
const ARM = LEN.upperArm + LEN.forearm + LEN.grip; // shoulder -> grip, straight

export interface Exercise {
  id: string; name: string; primary: Muscle[]; secondary: Muscle[];
  start: Pose; end: Pose;
  /** optional mid key (e.g. keeps the deadlift bar path vertical); see poseAt() */
  mid?: Pose;
  attach: (j: Joints) => Layers;
}

type Fk = { reach?: number; fore?: number; flat?: boolean };
type ArmSpec =
  | ({ angles: [number, number, number?] } & Fk)
  /** absolute segment angles (0 = down, 90 = forward, 180 = up): upper arm, forearm, hand (defaults to forearm) */
  | ({ abs: [number, number, number?] } & Fk)
  | { target: Vec; bend: 1 | -1; reach?: number; flat?: number /* desired abs hand angle */; fist?: number /* target is the wrist, abs fist angle */ };
type LegSpec = { angles: [number, number, number] } | { abs: [number, number, number] } | { ankle: Vec; foot: number; bend?: 1 | -1 };
type ArmIn = ArmSpec | ((S: Vec, root: Vec) => ArmSpec);

function armAngles(S: Vec, t: number, a: ArmSpec, far: boolean) {
  if ('angles' in a || 'abs' in a) {
    const [sh, el, wr] = 'angles' in a ? [a.angles[0], a.angles[1], a.angles[2] ?? 0] : [a.abs[0] + t, a.abs[1] - a.abs[0], (a.abs[2] ?? a.abs[1]) - a.abs[1]];
    return { sh, el, wr, reach: a.reach ?? 1, fore: a.fore ?? 1, hand: a.flat ? 'flat' as const : 'fist' as const };
  }
  const reach = a.reach ?? 1;
  const target = far ? addv(a.target, D) : a.target;
  const hasHand = a.flat !== undefined || a.fist !== undefined;
  const l2 = hasHand ? LEN.forearm : LEN.forearm + LEN.grip;
  const [a1, a2] = ik(S, target, LEN.upperArm * reach * U, l2 * U, a.bend, F);
  return { sh: a1 + t, el: a2 - a1, wr: hasHand ? (a.flat ?? a.fist ?? 0) - a2 : 0, reach, fore: 1, hand: a.flat !== undefined ? 'flat' as const : 'fist' as const };
}
function legAngles(hip: Vec, t: number, l: LegSpec, far: boolean) {
  if ('angles' in l) return { hip: l.angles[0], knee: l.angles[1], ankle: l.angles[2] };
  if ('abs' in l) return { hip: l.abs[0] + t, knee: l.abs[0] - l.abs[1], ankle: l.abs[2] - l.abs[1] - 90 };
  const target = far ? addv(l.ankle, D) : l.ankle;
  const [a1, a2] = ik(hip, target, LEN.thigh * U, LEN.calf * U, l.bend ?? 1, F);
  return { hip: a1 + t, knee: a1 - a2, ankle: l.foot - a2 - 90 };
}

function make(o: { root: Vec; torso: number; neck?: number; arm: ArmIn; armL?: ArmIn; leg: LegSpec; legL?: LegSpec; anchor?: Pose['anchor']; shrug?: number }): Pose {
  const S = addv(shoulderPos(o.root, o.torso, F, U), torsoOff(o.torso, o.shrug ?? 0, 0));
  const res = (a: ArmIn) => (typeof a === 'function' ? a(S, o.root) : a);
  const R = armAngles(S, o.torso, res(o.arm), false), L = armAngles(addv(S, D), o.torso, res(o.armL ?? o.arm), true);
  const lr = legAngles(o.root, o.torso, o.leg, false), ll = legAngles(addv(o.root, D), o.torso, o.legL ?? o.leg, true);
  return {
    root: o.root, facing: F, torso: o.torso, neck: o.neck ?? 0,
    shoulderR: R.sh, elbowR: R.el, wristR: R.wr, armReachR: R.reach, foreReachR: R.fore, handR: R.hand,
    shoulderL: L.sh, elbowL: L.el, wristL: L.wr, armReachL: L.reach, foreReachL: L.fore, handL: L.hand,
    hipR: lr.hip, kneeR: lr.knee, ankleR: lr.ankle, hipL: ll.hip, kneeL: ll.knee, ankleL: ll.ankle,
    anchor: o.anchor, shrug: o.shrug,
  };
}

/** vector from hip to a torso-local point (head units) */
const torsoOff = (t: number, along: number, fwd: number): Vec => {
  const { up, front } = torsoAxes(t, F);
  return { x: (up.x * along + front.x * fwd) * U, y: (up.y * along + front.y * fwd) * U };
};
const shoulderOff = (t: number) => torsoOff(t, LEN.shoulderAlong, LEN.shoulderFwd);
const legLen = (LEN.thigh + LEN.calf) * U;
/** hip y for a hip placed dx px from the ankle with the leg at `k` of full length */
const standY = (ankle: Vec, dx: number, k = 0.995) => ankle.y - Math.sqrt((legLen * k) ** 2 - dx * dx);
const ankleFlat = (x: number) => w(x, LEN.ankleH);
const MIDFOOT = 0.3; // head units ahead of ankle

/** bisection helper */
function solve(fn: (x: number) => number, lo: number, hi: number) {
  let flo = fn(lo);
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2, fm = fn(m); if ((fm > 0) === (flo > 0)) { lo = m; flo = fm; } else hi = m; }
  return (lo + hi) / 2;
}
/** ankle position so that the toe tip of a foot at abs angle a touches floor point `toe` */
const ankleFromToe = (toe: Vec, a: number): Vec => {
  const fx = dir(a, F), fy = dir(a + 90, F);
  return { x: toe.x - (fx.x * 0.8 - fy.x * 0.26) * U, y: toe.y - (fx.y * 0.8 - fy.y * 0.26) * U };
};

// ---------------------------------------------------------------- bench press
const benchPress = (): Exercise => {
  const t = -90;
  const root = w(1.0, 2.0 + 0.52);
  const S = addv(root, shoulderOff(t));
  const leg: LegSpec = { ankle: ankleFlat(3.0), foot: 90 };
  const top = make({ root, torso: t, arm: { target: addv(S, { x: 0.15 * U, y: -(ARM - 0.03) * U }), bend: -1 }, leg });
  const chest = addv(root, torsoOff(t, 1.78, 0.6 + 0.17));
  const bottom = make({ root, torso: t, arm: { target: chest, bend: -1, reach: 0.6 }, leg });
  const padY = FLOOR - 2.0 * U;
  return {
    id: 'bench-press', name: 'Barbell bench press', primary: ['chest'], secondary: ['triceps', 'frontDelt'],
    start: top, end: bottom,
    attach: j => { const b = barbell(j.R.grip, U, 0.85); return { back: [...flatBench(root.x - 4.1 * U, root.x + 0.9 * U, padY, FLOOR, U), ...b.back], beforeNearArm: b.front }; },
  };
};

// ---------------------------------------------------------------- back squat
const BAR_ON_BACK = { along: 2.34, fwd: -0.55 };
const backSquat = (): Exercise => {
  const ankle = ankleFlat(-0.4);
  const mid = ankle.x + MIDFOOT * U;
  const pose = (t: number, hipH: number | null) => {
    const bar = torsoOff(t, BAR_ON_BACK.along, BAR_ON_BACK.fwd);
    const rx = mid - bar.x;
    const ry = hipH === null ? standY(ankle, rx - ankle.x) : FLOOR - hipH * U;
    const root = { x: rx, y: ry };
    const barPt = addv(root, bar);
    return make({ root, torso: t, neck: -t * 0.35, arm: { target: barPt, bend: 1, reach: 0.72 }, leg: { ankle, foot: 90 }, anchor: { part: 'ankleR', x: ankle.x, y: ankle.y } });
  };
  return {
    id: 'back-squat', name: 'Barbell back squat', primary: ['quads', 'glutes'], secondary: ['hamstrings', 'lowerBack', 'abs'],
    start: pose(8, null), end: pose(44, 1.78),
    attach: j => {
      const c = j.torsoPoint(BAR_ON_BACK.along, BAR_ON_BACK.fwd);
      const b = barbell(c, U, 0.85);
      return { back: [...squatRack(CX + 3.6 * U, FLOOR - 8.6 * U, FLOOR, FLOOR - 6.0 * U, U), ...b.back], beforeNearArm: b.front };
    },
  };
};

// ---------------------------------------------------------------- deadlift
const deadlift = (): Exercise => {
  const ankle = ankleFlat(-0.3);
  const mid = ankle.x + MIDFOOT * U;
  const plate = 0.95;
  // start: bar over midfoot on the floor, arms vertical, shoulders a touch ahead of the bar
  const t0 = 70;
  const grip0 = { x: mid, y: FLOOR - plate * U };
  const S0 = addv(grip0, { x: 0.12 * U, y: -Math.sqrt(ARM ** 2 - 0.12 ** 2) * U * 0.999 });
  const root0 = { x: S0.x - shoulderOff(t0).x, y: S0.y - shoulderOff(t0).y };
  // mid key: bar just below the knee, shins vertical, hips rising with the shoulders
  const tm = 52;
  const gripM = { x: mid, y: FLOOR - 1.85 * U };
  const SM = addv(gripM, { x: 0.1 * U, y: -Math.sqrt(ARM ** 2 - 0.1 ** 2) * U * 0.999 });
  const rootM = { x: SM.x - shoulderOff(tm).x, y: SM.y - shoulderOff(tm).y };
  const midPose = make({ root: rootM, torso: tm, neck: -16, arm: { target: gripM, bend: -1 }, leg: { ankle, foot: 90 }, anchor: { part: 'ankleR', x: ankle.x, y: ankle.y } });
  const start = make({ root: root0, torso: t0, neck: -22, arm: { target: grip0, bend: -1 }, leg: { ankle, foot: 90 }, anchor: { part: 'ankleR', x: ankle.x, y: ankle.y } });
  // lockout: standing tall, bar against upper thigh, still over midfoot
  const t1 = -2;
  const armA = 9;
  const gripOff = addv(shoulderOff(t1), { x: Math.sin(armA * Math.PI / 180) * ARM * U, y: Math.cos(armA * Math.PI / 180) * ARM * U });
  const rx = mid - gripOff.x;
  const root1 = { x: rx, y: standY(ankle, rx - ankle.x) };
  const end = make({ root: root1, torso: t1, arm: { target: addv(root1, gripOff), bend: -1 }, leg: { ankle, foot: 90 }, anchor: { part: 'ankleR', x: ankle.x, y: ankle.y } });
  return {
    id: 'deadlift', name: 'Conventional deadlift', primary: ['hamstrings', 'glutes', 'lowerBack'], secondary: ['quads', 'traps', 'forearm', 'lats'],
    start, end, mid: midPose,
    attach: j => { const b = barbell(j.R.grip, U, plate); return { back: b.back, beforeNearArm: b.front }; },
  };
};

// ---------------------------------------------------------------- overhead press
const overheadPress = (): Exercise => {
  const ankle = ankleFlat(-0.3);
  const mid = ankle.x + MIDFOOT * U;
  const RACK = { along: 2.36, fwd: 0.66 };
  const mk = (t: number, neck: number, gripOff: (root: Vec) => Vec, reach: number) => {
    const g = gripOff({ x: 0, y: 0 });
    const rx = mid - g.x;
    const root = { x: rx, y: standY(ankle, rx - ankle.x) };
    return make({ root, torso: t, neck, arm: { target: addv(root, g), bend: -1, reach }, leg: { ankle, foot: 90 }, anchor: { part: 'ankleR', x: ankle.x, y: ankle.y } });
  };
  const start = mk(-5, -6, () => torsoOff(-5, RACK.along, RACK.fwd), 0.66);
  const end = mk(0, 4, () => addv(shoulderOff(0), { x: 0.05 * U, y: -(ARM - 0.02) * U }), 1);
  return {
    id: 'overhead-press', name: 'Standing overhead press', primary: ['frontDelt', 'sideDelt'], secondary: ['triceps', 'traps', 'abs'],
    start, end,
    attach: j => { const b = barbell(j.R.grip, U, 0.8); return { back: b.back, beforeNearArm: b.front }; },
  };
};

// ---------------------------------------------------------------- dumbbell curl
const curl = (): Exercise => {
  const ankle = ankleFlat(0.0);
  const root = { x: ankle.x - 0.05 * U, y: standY(ankle, -0.05 * U) };
  const leg: LegSpec = { ankle, foot: 90 };
  const anchor = { part: 'ankleR' as const, x: ankle.x, y: ankle.y };
  return {
    id: 'biceps-curl', name: 'Dumbbell biceps curl', primary: ['biceps'], secondary: ['forearm', 'frontDelt'],
    start: make({ root, torso: 0, arm: { angles: [-3, 8, 0] }, leg, anchor }),
    end: make({ root, torso: 0, arm: { angles: [10, 138, 0] }, leg, anchor }),
    attach: j => { const d = dumbbell(j.R.grip, U, 0.5); return { back: d.back, beforeNearArm: d.front }; },
  };
};

// ---------------------------------------------------------------- pull-up
const pullUp = (): Exercise => {
  const bar = w(0.6, 9.2);
  const legs: LegSpec = { angles: [16, 92, -25] };
  const mk = (t: number, neck: number, Soff: Vec) => {
    const S = addv(bar, Soff);
    const so = shoulderOff(t);
    const root = { x: S.x - so.x, y: S.y - so.y };
    return make({ root, torso: t, neck, arm: { target: bar, bend: -1 }, leg: legs, anchor: { part: 'gripR', x: bar.x, y: bar.y } });
  };
  return {
    id: 'pull-up', name: 'Pull-up', primary: ['lats'], secondary: ['biceps', 'rearDelt', 'traps', 'forearm'],
    start: mk(-6, 0, { x: -0.25 * U, y: (ARM - 0.06) * U }),
    end: mk(-20, -14, { x: -0.75 * U, y: 0.55 * U }),
    attach: () => ({ back: pullUpBar(bar, FLOOR, U) }),
  };
};

// ---------------------------------------------------------------- bent-over row
const row = (): Exercise => {
  const ankle = ankleFlat(-1.0);
  const mid = ankle.x + MIDFOOT * U;
  const t = 52, hipH = 3.5;
  const S0 = shoulderOff(t);
  const rx = mid - S0.x - 0.05 * U;
  const root = { x: rx, y: FLOOR - hipH * U };
  const S = addv(root, S0);
  const leg: LegSpec = { ankle, foot: 90 };
  const anchor = { part: 'ankleR' as const, x: ankle.x, y: ankle.y };
  return {
    id: 'bent-over-row', name: 'Barbell bent-over row', primary: ['lats', 'traps', 'rearDelt'], secondary: ['biceps', 'lowerBack', 'forearm'],
    start: make({ root, torso: t, neck: -30, arm: { target: addv(S, { x: 0.05 * U, y: (ARM - 0.03) * U }), bend: -1 }, leg, anchor }),
    end: make({ root, torso: t, neck: -30, arm: { target: addv(root, torsoOff(t, 1.3, 0.56 + 0.18)), bend: -1 }, leg, anchor }),
    attach: j => { const b = barbell(j.R.grip, U, 0.8); return { back: b.back, beforeNearArm: b.front }; },
  };
};

// ---------------------------------------------------------------- push-up / plank (body solved so the toes touch the floor)
function proneFromShoulder(S: Vec, arm: ArmSpec, anchor: Pose['anchor'], ankle = 0): Pose {
  const build = (t: number) => {
    const so = shoulderOff(t);
    return make({ root: { x: S.x - so.x, y: S.y - so.y }, torso: t, neck: -8, arm, leg: { angles: [0, 0, ankle] }, anchor });
  };
  const toeY = (t: number) => { const p = build(t); const j = solveFigure({ ...p, anchor: undefined }, U); return j.R.toe.y - FLOOR; };
  return build(solve(toeY, 55, 89.5));
}
const pushUp = (): Exercise => {
  const W = w(1.6, 0.13);
  const anchor = { part: 'wristR' as const, x: W.x, y: W.y };
  const top = proneFromShoulder(addv(W, { x: 0.05 * U, y: -(LEN.upperArm + LEN.forearm - 0.03) * U }), { target: W, bend: -1, flat: 90 }, anchor);
  const bottom = proneFromShoulder(addv(W, { x: 0.45 * U, y: -0.95 * U + 0.13 * U }), { target: W, bend: -1, flat: 90, reach: 0.78 }, anchor);
  return {
    id: 'push-up', name: 'Push-up', primary: ['chest'], secondary: ['triceps', 'frontDelt', 'abs'],
    start: top, end: bottom,
    attach: () => ({ back: mat(CX - 5.6 * U, CX + 3.2 * U, FLOOR, U) }),
  };
};
const plank = (): Exercise => {
  const E = w(1.6, 0.2);
  const anchor = { part: 'elbowR' as const, x: E.x, y: E.y };
  const S = addv(E, { x: 0, y: -LEN.upperArm * U });
  const mk = (dy: number) => proneFromShoulder(addv(S, { x: 0, y: dy }), { target: addv(E, { x: LEN.forearm * U, y: 0.02 * U }), bend: -1, flat: 90 }, anchor);
  return {
    id: 'plank', name: 'Forearm plank (isometric)', primary: ['abs'], secondary: ['obliques', 'frontDelt', 'glutes', 'quads'],
    start: mk(0), end: mk(-0.04 * U),
    attach: () => ({ back: mat(CX - 5.6 * U, CX + 3.6 * U, FLOOR, U) }),
  };
};

// ---------------------------------------------------------------- lunge (split-stance, dumbbells)
const lunge = (): Exercise => {
  const front = ankleFlat(1.6);
  const rearToe = w(-2.2, 0.0);
  const anchor = { part: 'ankleR' as const, x: front.x, y: front.y };
  const mk = (hip: Vec, t: number, rk: number) => {
    // rear foot: pick the foot angle that makes the rear leg reach (knee stays bent ~ <= 0.99 length)
    const reachK = (a: number) => { const an = ankleFromToe(rearToe, a); return Math.hypot(an.x - hip.x - D.x, an.y - hip.y - D.y); };
    let a = solve(x => reachK(x) - legLen * rk, 15, 85);
    if (reachK(85) < legLen * rk) a = 85;
    if (reachK(15) > legLen * rk) a = 15;
    const rearAnkle = ankleFromToe(rearToe, a);
    return make({ root: hip, torso: t, arm: { angles: [t, 4, 0] }, leg: { ankle: front, foot: 90 }, legL: { ankle: rearAnkle, foot: a }, anchor });
  };
  const hipTopX = front.x - 1.45 * U;
  const top = mk({ x: hipTopX, y: standY(front, hipTopX - front.x, 0.99) }, 2, 0.955);
  // bottom: rear knee hovers just above the floor, front shin near vertical
  const hipBot = { x: front.x - 1.9 * U, y: FLOOR - 2.22 * U };
  const bot = mk(hipBot, 5, 0.72);
  return {
    id: 'lunge', name: 'Dumbbell split-stance lunge', primary: ['quads', 'glutes'], secondary: ['hamstrings', 'calves'],
    start: top, end: bot,
    attach: j => { const d = dumbbell(j.R.grip, U, 0.5); return { back: d.back, beforeNearArm: d.front }; },
  };
};

// ================================================================ exercise library: more side-view figures
// Every library exercise maps to one of these (see figureMap.ts). Same frame, floor and unit as above.
type Att = (j: Joints) => Layers;
const anc = (p: Vec, part: AnchorPart = 'ankleR') => ({ part, x: p.x, y: p.y });
const torsoAt = (root: Vec, t: number, along: number, fwd: number) => addv(root, torsoOff(t, along, fwd));
const rootFromS = (S: Vec, t: number) => { const o = shoulderOff(t); return { x: S.x - o.x, y: S.y - o.y }; };
const hipFromKnee = (K: Vec, aThigh: number) => { const d = dir(aThigh, F); return { x: K.x - d.x * LEN.thigh * U, y: K.y - d.y * LEN.thigh * U }; };
const at = (p: Vec, d: number, a: number): Vec => addv(p, { x: dir(a, F).x * d * U, y: dir(a, F).y * d * U });
/** svg rotation (deg) of a bar lying along absolute angle a */
const rot = (a: number) => 90 - a;
const vang = (v: Vec) => Math.atan2(v.y, v.x) / (Math.PI / 180);
const X = (id: string, name: string, primary: Muscle[], secondary: Muscle[], start: Pose, end: Pose, attach: Att = () => ({}), mid?: Pose): Exercise =>
  ({ id, name, primary, secondary, start, end, attach, mid });
const dbs = (r = 0.5): Att => j => { const d = dumbbell(j.R.grip, U, r); return { back: d.back, beforeNearArm: d.front }; };
const db1 = (r = 0.5): Att => j => ({ beforeNearArm: dumbbell(j.R.grip, U, r).front });
const dbSide = (both = true): Att => j => ({
  back: both ? dumbbellSide(addv(j.L.grip, D), rot(j.L.aHand + 90), U) : [],
  beforeNearArm: dumbbellSide(j.R.grip, rot(j.R.aHand + 90), U),
});
const bar = (r = 0.8): Att => j => { const b = barbell(j.R.grip, U, r); return { back: b.back, beforeNearArm: b.front }; };
const join = (...as: Att[]): Att => j => {
  const o: Layers = { back: [], afterTorso: [], beforeNearArm: [], front: [] };
  for (const a of as) { const l = a(j); for (const k of ['back', 'afterTorso', 'beforeNearArm', 'front'] as const) o[k]!.push(...(l[k] ?? [])); }
  return o;
};
const still = (back: El[] = [], front: El[] = []): Att => () => ({ back, front });
const SUP = 0.82, PRN = 0.8; // hip height lying on the back / front
const CROSS: ArmSpec = { angles: [28, 140, 0] };       // arms crossed on the chest
const BEHIND_HEAD: ArmSpec = { angles: [158, 150, 0] };
const toeOf = (ankle: Vec): Vec => ({ x: ankle.x + 0.8 * U, y: ankle.y + 0.26 * U });

function stand(o: { ax?: number; dx?: number; t?: number; neck?: number; arm: ArmIn; armL?: ArmIn; legL?: LegSpec; shrug?: number; foot?: number; ankle?: Vec }): Pose {
  const ankle = o.ankle ?? ankleFlat(o.ax ?? 0);
  const dx = (o.dx ?? -0.05) * U;
  const root = { x: ankle.x + dx, y: standY(ankle, dx) };
  return make({ root, torso: o.t ?? 0, neck: o.neck, arm: o.arm, armL: o.armL, leg: { ankle, foot: o.foot ?? 90 }, legL: o.legL, shrug: o.shrug, anchor: anc(ankle) });
}
function hinge(o: { ax?: number; t: number; hipH: number; back: number; neck?: number; arm: ArmIn; armL?: ArmIn }): Pose {
  const ankle = ankleFlat(o.ax ?? 0);
  const root = { x: ankle.x - o.back * U, y: FLOOR - o.hipH * U };
  return make({ root, torso: o.t, neck: o.neck ?? -o.t * 0.4, arm: o.arm, armL: o.armL, leg: { ankle, foot: 90 }, anchor: anc(ankle) });
}
/** body straight from hands to toes; solves the torso angle so the toes touch toeY */
function proneTo(S: Vec, arm: ArmIn, anchor: Pose['anchor'], toeY = FLOOR, lo = 40, hi = 89.5, hip = 0, armL?: ArmIn): Pose {
  const build = (t: number) => make({ root: rootFromS(S, t), torso: t, neck: -8, arm, armL, leg: { angles: [hip, 0, 0] }, anchor });
  const f = (t: number) => { const j = solveFigure({ ...build(t), anchor: undefined }, U); return j.R.toe.y - toeY; };
  return build(solve(f, lo, hi));
}

// ---------------------------------------------------------------- chest
const machinePress = () => {
  const t = -8, seat = 2.3;
  const root = w(-1.4, seat + 0.55);
  const S = addv(root, shoulderOff(t));
  const leg: LegSpec = { ankle: ankleFlat(0.75), foot: 90 };
  const hy = 0.3 * U;
  const start = make({ root, torso: t, arm: { target: addv(S, { x: 0.55 * U, y: hy }), bend: -1, reach: 0.5 }, leg });
  const end = make({ root, torso: t, arm: { target: addv(S, { x: Math.sqrt((ARM - 0.1) ** 2 - 0.3 ** 2) * U, y: hy }), bend: -1 }, leg });
  const backC = torsoAt(root, t, 1.4, -1.05);
  const piv = { x: root.x - 0.3 * U, y: S.y - 2.4 * U };
  return X('machine-chest-press', 'Machine chest press', ['chest'], ['triceps', 'frontDelt'], start, end, j => ({
    back: [...post(root.x - 1.9 * U, piv.y - 0.2 * U, FLOOR, U), ...strut({ x: root.x - 1.9 * U, y: piv.y }, piv, U), ...post(root.x, FLOOR - seat * U, FLOOR, U),
      ...pad({ x: root.x + 0.1 * U, y: FLOOR - seat * U + 0.17 * U }, 2.4 * U, 0.34 * U, 0, U), ...pad(backC, 3.4 * U, 0.36 * U, vang(torsoAxes(t, F).up), U)],
    beforeNearArm: [...strut(piv, j.R.grip, U, 0.2), ...barEnd(j.R.grip, U)],
  }));
};
const inclinePress = () => {
  const ang = 40, t = -(90 - ang), seatX = CX - 0.6 * U, seatY = FLOOR - 2.0 * U;
  const root = { x: seatX + 0.55 * U, y: seatY - 0.62 * U };
  const leg: LegSpec = { ankle: ankleFlat(2.7), foot: 90 };
  const top = make({ root, torso: t, arm: { abs: [178, 178] }, leg });
  const bottom = make({ root, torso: t, arm: { target: torsoAt(root, t, 1.85, 0.95), bend: -1, reach: 0.55 }, leg });
  return X('incline-db-press', 'Incline dumbbell press', ['chest', 'frontDelt'], ['triceps'], top, bottom,
    join(still(inclineBench(seatX, seatY, FLOOR, U, ang, 1)), dbs(0.34)));
};
const floorPress = () => {
  const root = w(-0.2, SUP), t = -90;
  const leg: LegSpec = { ankle: ankleFlat(2.3), foot: 90 };
  return X('db-floor-press', 'Dumbbell floor press', ['chest'], ['triceps', 'frontDelt'],
    make({ root, torso: t, arm: { abs: [180, 180] }, leg }),
    make({ root, torso: t, arm: { abs: [0, 178], reach: 0.3 }, leg }),
    join(still(mat(CX - 5.6 * U, CX + 3.6 * U, FLOOR, U)), dbs(0.34)));
};
const fly = () => {
  const t = -90, root = w(1.0, 2.0 + 0.52);
  const leg: LegSpec = { ankle: ankleFlat(3.0), foot: 90 };
  return X('db-fly', 'Dumbbell fly', ['chest'], ['frontDelt', 'biceps'],
    make({ root, torso: t, arm: { abs: [178, 172] }, leg }),
    make({ root, torso: t, arm: { abs: [8, 30], reach: 0.28, fore: 0.3 }, leg }),
    join(still(flatBench(root.x - 4.1 * U, root.x + 0.9 * U, FLOOR - 2.0 * U, FLOOR, U)), dbs(0.34)));
};
type PushOpts = { id: string; name: string; prim: Muscle[]; sec: Muscle[]; hand: Vec; fist?: boolean; toeY?: number; down?: Vec; reach?: number; lo?: number; hi?: number; equip?: (start: Pose) => El[] };
const pushVar = (o: PushOpts) => {
  const W = o.hand;
  const anchor = anc(W, o.fist ? 'gripR' : 'wristR');
  const arm = (reach = 1): ArmSpec => (o.fist ? { target: W, bend: -1, reach } : { target: W, bend: -1, flat: 90, reach });
  const len = o.fist ? ARM : LEN.upperArm + LEN.forearm;
  const top = proneTo(addv(W, { x: 0.05 * U, y: -(len - 0.03) * U }), arm(), anchor, o.toeY, o.lo, o.hi);
  const d = o.down ?? { x: 0.45, y: -0.82 };
  const bottom = proneTo(addv(W, { x: d.x * U, y: d.y * U - (o.fist ? 0.3 * U : 0) }), arm(o.reach ?? 0.78), anchor, o.toeY, o.lo, o.hi);
  return X(o.id, o.name, o.prim, o.sec, top, bottom, still(o.equip ? o.equip(top) : mat(CX - 5.6 * U, CX + 3.2 * U, FLOOR, U)));
};
const pushHandles = () => pushVar({ id: 'push-up-handles', name: 'Push-up on handles', prim: ['chest'], sec: ['triceps', 'frontDelt', 'abs'], hand: w(1.6, 0.62), fist: true,
  equip: () => [...mat(CX - 5.6 * U, CX + 3.2 * U, FLOOR, U), ...pushHandle(w(1.6, 0.62), FLOOR, U)] });
const inclinePush = () => pushVar({ id: 'incline-push-up', name: 'Incline push-up', prim: ['chest'], sec: ['triceps', 'frontDelt', 'abs'], hand: w(2.6, 2.4 + 0.13), lo: 20, hi: 80,
  equip: () => box(CX + 1.9 * U, CX + 4.4 * U, FLOOR - 2.4 * U, FLOOR, U) });
const declinePush = () => pushVar({ id: 'decline-push-up', name: 'Decline push-up', prim: ['chest', 'frontDelt'], sec: ['triceps', 'abs'], hand: w(2.2, 0.13), toeY: FLOOR - 1.6 * U, lo: 85, hi: 130, down: { x: 0.15, y: -1.6 },
  equip: (s) => { const toe = solveFigure(s, U).R.toe; return [...mat(CX - 1.0 * U, CX + 3.6 * U, FLOOR, U), ...box(toe.x - 1.4 * U, toe.x + 0.5 * U, FLOOR - 1.6 * U, FLOOR, U)]; } });
const closePush = () => pushVar({ id: 'close-grip-push-up', name: 'Close-grip push-up', prim: ['triceps'], sec: ['chest', 'frontDelt', 'abs'], hand: w(1.6, 0.13), down: { x: 0.75, y: -0.8 }, reach: 1 });
const tablePress = () => pushVar({ id: 'table-triceps-press', name: 'Table triceps press', prim: ['triceps'], sec: ['chest', 'abs'], hand: w(3.0, 3.0 + 0.13), down: { x: -0.05, y: -1.2 }, reach: 1, lo: 15, hi: 75,
  equip: () => table(CX + 2.2 * U, CX + 6.4 * U, FLOOR - 3.0 * U, FLOOR, U) });
const highPlank = () => {
  const W = w(1.6, 0.13), anchor = anc(W, 'wristR');
  const arm: ArmSpec = { target: W, bend: -1, flat: 90 };
  const S0 = addv(W, { x: 0.05 * U, y: -(LEN.upperArm + LEN.forearm - 0.03) * U });
  return X('high-plank', 'Plank (isometric)', ['abs'], ['obliques', 'frontDelt', 'glutes', 'quads'],
    proneTo(S0, arm, anchor), proneTo(addv(S0, { x: 0.22 * U, y: 0.04 * U }), arm, anchor), still(mat(CX - 5.6 * U, CX + 3.2 * U, FLOOR, U)));
};

// ---------------------------------------------------------------- back
const seatedRow = () => {
  const seat = 1.1, root = w(-3.3, seat + 0.55);
  const ankle = { x: root.x + 3.35 * U, y: FLOOR - 1.05 * U };
  const leg: LegSpec = { ankle, foot: 150 };
  const start = make({ root, torso: 22, neck: -8, arm: { abs: [84, 84] }, leg });
  const end = make({ root, torso: -6, arm: { target: torsoAt(root, -6, 1.15, 0.92), bend: -1 }, leg });
  const tx = ankle.x + 1.9 * U, pul = { x: tx - 0.55 * U, y: FLOOR - 1.4 * U };
  return X('seated-cable-row', 'Seated cable row', ['lats', 'traps', 'rearDelt'], ['biceps', 'lowerBack', 'forearm'], start, end, j => ({
    back: [...tower(tx, FLOOR - 6.5 * U, FLOOR, U), ...pad({ x: ankle.x + 0.55 * U, y: ankle.y - 0.1 * U }, 1.6 * U, 0.26 * U, 70, U), ...strut({ x: ankle.x + 0.7 * U, y: ankle.y + 0.5 * U }, { x: ankle.x + 0.7 * U, y: FLOOR }, U),
      ...box(root.x - 1.6 * U, root.x + 0.9 * U, FLOOR - seat * U, FLOOR, U)],
    beforeNearArm: cable(pul, j.R.grip, U),
  }));
};
const latPulldown = () => {
  const seat = 2.0, root = w(-1.0, seat + 0.55), t = -12;
  const leg: LegSpec = { ankle: ankleFlat(1.15), foot: 90 };
  const start = make({ root, torso: t, neck: -10, arm: { abs: [170, 172] }, leg });
  const end = make({ root, torso: -18, neck: -6, arm: { target: torsoAt(root, -18, 2.3, 1.0), bend: -1, reach: 0.7 }, leg });
  const js = solveFigure(start, U);
  const pul = { x: js.R.grip.x, y: FLOOR - 10.4 * U };
  return X('lat-pulldown', 'Lat pulldown', ['lats'], ['biceps', 'rearDelt', 'traps'], start, end, j => ({
    back: [...post(root.x - 2.0 * U, pul.y - 0.3 * U, FLOOR, U), ...strut({ x: root.x - 2.0 * U, y: pul.y }, pul, U), ...post(root.x, FLOOR - seat * U, FLOOR, U),
      ...pad({ x: root.x + 0.2 * U, y: FLOOR - seat * U + 0.17 * U }, 2.2 * U, 0.34 * U, 0, U), ...strut({ x: root.x - 2.0 * U, y: js.R.knee.y - 0.8 * U }, { x: js.R.knee.x - 0.3 * U, y: js.R.knee.y - 0.8 * U }, U)],
    afterTorso: roller({ x: js.R.knee.x - 0.3 * U, y: js.R.knee.y - 0.62 * U }, U, 0.3),
    beforeNearArm: [...cable(pul, j.R.grip, U).slice(0, 3), ...barEnd(j.R.grip, U)],
  }));
};
const oneArmRow = () => {
  const t = 80, root = w(-1.2, 3.7), benchTop = 1.7;
  const K = { x: 0, y: FLOOR - (benchTop + 0.26) * U };
  K.x = root.x - Math.sqrt(LEN.thigh ** 2 - ((K.y - root.y) / U) ** 2) * U;
  const aT = angleOf({ x: K.x - root.x, y: K.y - root.y }, F);
  const legL: LegSpec = { abs: [aT, -90, -95] };
  const leg: LegSpec = { ankle: ankleFlat(-0.6), foot: 90 };
  const S = addv(root, shoulderOff(t));
  const Wb = { x: S.x + 0.35 * U, y: FLOOR - (benchTop + 0.13) * U };
  const armL: ArmSpec = { target: Wb, bend: -1, flat: 90 };
  const start = make({ root, torso: t, neck: -25, arm: { abs: [3, 3] }, armL, leg, legL });
  const end = make({ root, torso: t, neck: -25, arm: { target: torsoAt(root, t, 1.35, 0.78), bend: -1 }, armL, leg, legL });
  return X('one-arm-row', 'One-arm dumbbell row', ['lats'], ['rearDelt', 'traps', 'biceps', 'forearm'], start, end,
    join(still(flatBench(K.x - 2.1 * U, Wb.x + 1.0 * U, FLOOR - benchTop * U, FLOOR, U)), dbSide(false)));
};
const chestRow = () => {
  const t = 45, root = w(-1.7, 3.4);
  const leg: LegSpec = { ankle: ankleFlat(-1.9), foot: 90 };
  const start = make({ root, torso: t, neck: -10, arm: { abs: [0, 0] }, leg });
  const end = make({ root, torso: t, neck: -10, arm: { target: torsoAt(root, t, 1.35, 0.95), bend: -1 }, leg });
  const pc = torsoAt(root, t, 1.25, 1.08);
  return X('chest-supported-row', 'Chest-supported row', ['lats', 'traps', 'rearDelt'], ['biceps', 'forearm'], start, end,
    join(still([...strut(pc, { x: pc.x + 0.6 * U, y: FLOOR }, U), ...strut({ x: pc.x - 1.6 * U, y: FLOOR - 0.1 * U }, { x: pc.x + 1.6 * U, y: FLOOR - 0.1 * U }, U),
      ...pad(pc, 3.4 * U, 0.4 * U, vang(torsoAxes(t, F).up), U)]), dbs(0.34)));
};
const backpackRow = () => {
  const b = row();
  return X('backpack-row', 'Backpack row', ['lats', 'traps', 'rearDelt'], ['biceps', 'lowerBack', 'forearm'], b.start, b.end, j => ({ beforeNearArm: backpack(j.R.grip, U) }));
};
const proneLegs: LegSpec = { abs: [-87, -82, -80] };
const proneY = () => {
  const root = w(-1.6, PRN);
  return X('prone-y-raise', 'Prone Y raise', ['traps', 'rearDelt'], ['lowerBack', 'sideDelt'],
    make({ root, torso: 90, neck: 0, arm: { abs: [80, 82] }, leg: proneLegs }),
    make({ root, torso: 85, neck: -6, arm: { abs: [100, 100] }, leg: proneLegs }), still(mat(CX - 6.0 * U, CX + 6.0 * U, FLOOR, U)));
};
const proneT = () => {
  const root = w(-1.6, PRN);
  return X('prone-t-raise', 'Prone T raise', ['rearDelt', 'traps'], ['lowerBack'],
    make({ root, torso: 90, neck: 0, arm: { abs: [0, 0], reach: 0.14, fore: 0.14 }, leg: proneLegs }),
    make({ root, torso: 86, neck: -6, arm: { abs: [180, 180], reach: 0.42, fore: 0.42 }, leg: proneLegs }), still(mat(CX - 6.0 * U, CX + 3.6 * U, FLOOR, U)));
};

// ---------------------------------------------------------------- shoulders
const dbPress = () => X('db-shoulder-press', 'Dumbbell shoulder press', ['frontDelt', 'sideDelt'], ['triceps', 'traps'],
  stand({ arm: { abs: [0, 178], reach: 0.24 } }), stand({ arm: { abs: [178, 178] } }), dbs(0.34));
const arnold = () => X('arnold-press', 'Arnold press', ['frontDelt', 'sideDelt'], ['triceps', 'traps'],
  stand({ arm: { abs: [28, 172], reach: 0.85 } }), stand({ arm: { abs: [178, 178] } }), dbs(0.34));
const frontRaise = () => X('front-raise', 'Front raise', ['frontDelt'], ['sideDelt', 'traps'],
  stand({ arm: { abs: [3, 6] } }), stand({ arm: { abs: [88, 92] } }), dbs(0.32));
const lateralRaise = () => X('lateral-raise', 'Lateral raise', ['sideDelt'], ['frontDelt', 'traps'],
  stand({ arm: { abs: [0, 4] } }), stand({ t: 2, arm: { abs: [86, 92], reach: 0.32, fore: 0.32 } }), dbSide());
const wallSlides = () => {
  const ankle = ankleFlat(0.2), dx = -0.55;
  const p = (arm: ArmSpec) => stand({ ankle, dx, arm });
  const s = p({ abs: [0, 180], reach: 0.12, flat: true });
  const wx = solveFigure(s, U).hip.x - 0.95 * U;
  return X('wall-slides', 'Wall slides', ['sideDelt', 'traps'], ['frontDelt', 'rearDelt'], s, p({ abs: [180, 180], flat: true }), still(wall(wx, 0, FLOOR, U, -1)));
};
const pike = () => {
  const W = w(1.6, 0.13), anchor = anc(W, 'wristR');
  const a = 55, t0 = 125, up = torsoAxes(t0, F).up;
  const S0 = { x: W.x - up.x * 2.6 * U, y: W.y - up.y * 2.6 * U };
  const r0 = rootFromS(S0, t0);
  const ankle = { x: 0, y: FLOOR - 0.62 * U };
  ankle.x = r0.x - Math.sqrt((legLen * 0.998) ** 2 - (ankle.y - r0.y) ** 2);
  const mk = (t: number, S: Vec, reach = 1) => make({ root: rootFromS(S, t), torso: t, neck: 6, arm: { target: W, bend: -1, flat: 90, reach }, leg: { ankle, foot: a }, anchor });
  return X('pike-push-up', 'Pike push-up', ['frontDelt', 'triceps'], ['sideDelt', 'traps', 'chest'],
    mk(t0, S0), mk(136, { x: W.x - 0.55 * U, y: FLOOR - 1.85 * U }, 0.85), still(mat(CX - 4.6 * U, CX + 3.4 * U, FLOOR, U)));
};
const reverseFly = () => X('reverse-fly', 'Reverse fly', ['rearDelt'], ['traps', 'lats'],
  hinge({ t: 68, hipH: 3.55, back: 1.15, arm: { abs: [3, 10] } }), hinge({ t: 68, hipH: 3.55, back: 1.15, arm: { abs: [175, 170], reach: 0.25, fore: 0.25 } }), dbs(0.32));
const facePull = () => {
  const tx = CX + 4.6 * U;
  const s = stand({ ax: -1.0, t: -4, arm: { abs: [96, 96] } });
  const e = stand({ ax: -1.0, t: -6, arm: { abs: [90, 168], reach: 0.22 } });
  const pul = { x: tx - 0.55 * U, y: solveFigure(s, U).R.grip.y };
  return X('face-pull', 'Face pull', ['rearDelt'], ['traps', 'sideDelt'], s, e, j => ({ back: tower(tx, FLOOR - 9.0 * U, FLOOR, U), beforeNearArm: cable(pul, j.R.grip, U, true) }));
};

// ---------------------------------------------------------------- arms
const curlPoses = () => { const c = curl(); return { s: c.start, e: c.end }; };
const hammer = () => { const c = curlPoses(); return X('hammer-curl', 'Hammer curl', ['biceps', 'forearm'], ['frontDelt'], c.s, c.e, dbSide()); };
const cableCurl = () => {
  const c = curlPoses(), tx = CX + 4.4 * U, pul = { x: tx - 0.55 * U, y: FLOOR - 0.6 * U };
  return X('cable-curl', 'Cable curl', ['biceps'], ['forearm', 'frontDelt'], c.s, c.e, j => ({ back: tower(tx, FLOOR - 7.0 * U, FLOOR, U), beforeNearArm: [...cable(pul, j.R.grip, U).slice(0, 3), ...barEnd(j.R.grip, U)] }));
};
const backpackCurl = () => { const c = curlPoses(); return X('backpack-curl', 'Backpack curl', ['biceps'], ['forearm'], c.s, c.e, j => ({ beforeNearArm: backpack(j.R.grip, U) })); };
const reverseCurl = () => { const c = curlPoses(); return X('reverse-curl', 'Reverse curl', ['forearm', 'biceps'], ['frontDelt'], c.s, c.e, bar(0.42)); };
const BAR = w(0.6, 9.2);
const hang = (t: number, neck: number, Soff: Vec, legs: LegSpec, shrug = 0) => {
  const S = addv(BAR, Soff);
  const so = addv(shoulderOff(t), torsoOff(t, shrug, 0));
  return make({ root: { x: S.x - so.x, y: S.y - so.y }, torso: t, neck, arm: { target: BAR, bend: -1 }, leg: legs, anchor: anc(BAR, 'gripR'), shrug });
};
const hangEq = still(pullUpBar(BAR, FLOOR, U));
const chinUp = () => {
  const legs: LegSpec = { angles: [16, 92, -25] };
  return X('chin-up', 'Chin-up', ['biceps', 'lats'], ['rearDelt', 'traps', 'forearm'],
    hang(-4, 0, { x: -0.2 * U, y: (ARM - 0.06) * U }, legs), hang(-12, -10, { x: -0.75 * U, y: 0.55 * U }, legs), hangEq);
};
const deadHang = () => {
  const legs: LegSpec = { angles: [4, 8, -30] };
  return X('dead-hang', 'Dead hang (isometric)', ['forearm'], ['lats', 'traps'],
    hang(-3, 4, { x: -0.1 * U, y: (ARM - 0.04) * U }, legs, 0.3), hang(-5, 0, { x: -0.15 * U, y: (ARM - 0.04) * U }, legs, 0), hangEq);
};
const kneeRaise = () => X('hanging-knee-raise', 'Hanging knee raise', ['abs'], ['obliques', 'forearm', 'lats'],
  hang(-3, 0, { x: -0.1 * U, y: (ARM - 0.04) * U }, { angles: [4, 6, -30] }), hang(-10, 6, { x: -0.25 * U, y: (ARM - 0.04) * U }, { angles: [108, 105, -20] }), hangEq);
const pushdown = () => {
  const tx = CX + 3.9 * U, pul = { x: tx - 0.55 * U, y: FLOOR - 8.4 * U };
  return X('triceps-pushdown', 'Triceps pushdown', ['triceps'], ['forearm'],
    stand({ ax: -0.4, t: 8, neck: 6, arm: { abs: [6, 100] } }), stand({ ax: -0.4, t: 8, neck: 6, arm: { abs: [6, 6] } }),
    j => ({ back: tower(tx, FLOOR - 9.0 * U, FLOOR, U), beforeNearArm: cable(pul, j.R.grip, U) }));
};
const overheadExt = () => X('overhead-triceps', 'Overhead triceps extension', ['triceps'], ['frontDelt', 'abs'],
  stand({ arm: { abs: [176, 345] } }), stand({ arm: { abs: [176, 178] } }), db1(0.36));
const kickback = () => {
  const o = { t: 68, hipH: 3.55, back: 1.15 };
  const armL: ArmSpec = { abs: [25, 40] };
  return X('db-kickback', 'Dumbbell kickback', ['triceps'], ['rearDelt'],
    hinge({ ...o, arm: { abs: [-72, 2] }, armL }), hinge({ ...o, arm: { abs: [-72, -76] }, armL }), dbSide(false));
};
const benchDips = () => {
  const edge = CX - 1.0 * U, top = 1.9;
  const W = { x: edge - 0.15 * U, y: FLOOR - (top + 0.13) * U };
  const arm: ArmSpec = { target: W, bend: -1, flat: 90 };
  const t = -4;
  const S0 = addv(W, { x: 0.25 * U, y: -(LEN.upperArm + LEN.forearm - 0.05) * U });
  const r0 = rootFromS(S0, t);
  const ankle = { x: 0, y: FLOOR - 0.36 * U };
  ankle.x = r0.x + Math.sqrt((legLen * 0.97) ** 2 - (ankle.y - r0.y) ** 2);
  const leg: LegSpec = { ankle, foot: 122 };
  const anchor = anc(W, 'wristR');
  return X('bench-dips', 'Bench dips', ['triceps'], ['chest', 'frontDelt'],
    make({ root: r0, torso: t, arm, leg, anchor }), make({ root: rootFromS(addv(W, { x: 0.2 * U, y: -1.5 * U }), t + 6), torso: t + 6, arm, leg, anchor }),
    still(flatBench(edge - 4.0 * U, edge, FLOOR - top * U, FLOOR, U)));
};
const wristBase = (id: string, name: string, prim: Muscle[], sec: Muscle[], a0: number, a1: number) => {
  const root = w(-1.6, 1.9 + 0.55), t = 30;
  const leg: LegSpec = { ankle: ankleFlat(0.5), foot: 90 };
  const Wr = { x: root.x + 2.1 * U, y: root.y - 0.55 * U };
  return X(id, name, prim, sec,
    make({ root, torso: t, neck: 20, arm: { target: Wr, bend: -1, fist: a0 }, leg }), make({ root, torso: t, neck: 20, arm: { target: Wr, bend: -1, fist: a1 }, leg }),
    join(still(flatBench(root.x - 2.8 * U, root.x + 0.8 * U, FLOOR - 1.9 * U, FLOOR, U)), dbs(0.3)));
};
const wristCurl = () => wristBase('wrist-curl', 'Wrist curl', ['forearm'], [], 35, 150);
const revWristCurl = () => wristBase('reverse-wrist-curl', 'Reverse wrist curl', ['forearm'], [], 55, 125);
const walk = (ph: 1 | -1, arm: ArmSpec, armL: ArmSpec) => {
  const hipX = CX - 0.2 * U;
  const front = { x: hipX + 0.85 * U, y: FLOOR - LEN.ankleH * U };
  const backA = ankleFromToe({ x: hipX - 0.35 * U, y: FLOOR - 0.04 * U }, 55);
  const root = { x: hipX, y: standY(front, hipX - front.x, 0.985) };
  const fl: LegSpec = { ankle: front, foot: 90 }, bl: LegSpec = { ankle: backA, foot: 55 };
  return make({ root, torso: 2, arm, armL, leg: ph > 0 ? fl : bl, legL: ph > 0 ? bl : fl });
};
const farmer = () => {
  const a: ArmSpec = { abs: [2, 2] };
  return X('farmer-carry', 'Farmer carry', ['forearm', 'traps'], ['abs', 'obliques', 'glutes'], walk(1, a, a), walk(-1, a, a), dbSide());
};
const suitcase = () => X('suitcase-carry', 'Suitcase carry', ['obliques'], ['forearm', 'traps', 'abs'],
  walk(1, { abs: [1, 1] }, { abs: [-12, 2] }), walk(-1, { abs: [1, 1] }, { abs: [14, 22] }), dbSide(false));
const towel = () => X('towel-squeeze', 'Towel squeeze', ['forearm'], ['biceps'],
  stand({ arm: { abs: [8, 88, 88] } }), stand({ arm: { abs: [8, 88, 128] }, armL: { abs: [8, 88, 50] } }), j => ({ beforeNearArm: towelRoll(j.R.grip, U) }));

// ---------------------------------------------------------------- legs
const squatPair = (o: { id: string; name: string; prim: Muscle[]; sec: Muscle[]; hipH: number; back: number; t: number; arm0: ArmSpec; arm1: ArmSpec; att?: Att; ax?: number }) => {
  const ankle = ankleFlat(o.ax ?? -0.3);
  const s = stand({ ankle, t: 2, arm: o.arm0 });
  const root = { x: ankle.x - o.back * U, y: FLOOR - o.hipH * U };
  const e = make({ root, torso: o.t, neck: -o.t * 0.4, arm: o.arm1, leg: { ankle, foot: 90 }, anchor: anc(ankle) });
  return X(o.id, o.name, o.prim, o.sec, s, e, o.att);
};
const GOBLET: ArmSpec = { angles: [14, 150, 0] };
const goblet = () => squatPair({ id: 'goblet-squat', name: 'Goblet squat', prim: ['quads', 'glutes'], sec: ['abs', 'lowerBack'], hipH: 1.8, back: 1.35, t: 30, arm0: GOBLET, arm1: GOBLET,
  att: j => ({ beforeNearArm: dumbbellSide(addv(j.R.grip, { x: 0.05 * U, y: -0.1 * U }), 90, U) }) });
const bwSquat = () => squatPair({ id: 'bodyweight-squat', name: 'Bodyweight squat', prim: ['quads', 'glutes'], sec: ['hamstrings', 'abs'], hipH: 1.8, back: 1.5, t: 36, arm0: { abs: [6, 8] }, arm1: { abs: [86, 88] } });
const boxSquat = () => {
  const ex = squatPair({ id: 'box-squat', name: 'Box squat to a high box', prim: ['quads', 'glutes'], sec: ['hamstrings'], hipH: 2.85, back: 1.35, t: 26, arm0: { abs: [6, 8] }, arm1: { abs: [84, 86] } });
  const r = solveFigure(ex.end, U).hip;
  ex.attach = still(box(r.x - 1.9 * U, r.x + 0.35 * U, FLOOR - 2.25 * U, FLOOR, U));
  return ex;
};
const sitStand = () => {
  const seat = 2.0, ankle = ankleFlat(0.6);
  const root = w(-1.3, seat + 0.58);
  const s = make({ root, torso: 6, arm: CROSS, leg: { ankle, foot: 90 }, anchor: anc(ankle) });
  const mid = make({ root: { x: root.x + 0.35 * U, y: root.y - 0.4 * U }, torso: 42, neck: -12, arm: CROSS, leg: { ankle, foot: 90 }, anchor: anc(ankle) });
  const e = stand({ ankle, arm: CROSS });
  return X('sit-to-stand', 'Sit to stand', ['quads', 'glutes'], ['hamstrings', 'abs'], s, e, still(chair(root.x - 1.1 * U, root.x + 0.9 * U, FLOOR - seat * U, FLOOR, U)), mid);
};
const wallSit = () => {
  const wx = CX - 2.2 * U;
  const rx = wx + 0.95 * U;
  const ankle = ankleFlat((rx - CX) / U + 2.05);
  const mk = (h: number) => make({ root: { x: rx, y: FLOOR - h * U }, torso: 0, arm: { abs: [8, 8] }, leg: { ankle, foot: 90 } });
  return X('wall-sit', 'Wall sit (isometric)', ['quads'], ['glutes', 'calves'], mk(2.75), mk(2.08), still(wall(wx, 0, FLOOR, U, -1)));
};
const legPress = () => {
  const root = w(-1.6, 1.75), t = -55, la = 125, fa = 215;
  const p = (d: number) => make({ root, torso: t, neck: -20, arm: { abs: [25, 40] }, leg: { ankle: at(root, d, la), foot: fa } });
  const s = p(2.0), e = p(3.55);
  const up = torsoAxes(t, F).up;
  return X('leg-press', 'Leg press', ['quads', 'glutes'], ['hamstrings', 'calves'], s, e, j => ({
    back: [...strut(at(root, 0.6, la + 30), at(root, 5.6, la - 4), U, 0.3), ...strut(at(root, 1.0, 0), at(root, 0.4, 160), U), ...strut(at(root, 4.5, la - 6), { x: at(root, 4.5, la - 6).x, y: FLOOR }, U),
      ...pad(torsoAt(root, t, 1.3, -1.0), 3.8 * U, 0.4 * U, vang(up), U), ...pad(torsoAt(root, t, -0.15, -1.0), 1.6 * U, 0.4 * U, vang(up) + 90, U), ...post(root.x + 0.2 * U, root.y + 0.9 * U, FLOOR, U)],
    front: pad(at(at(j.R.ankle, 0.42, la), 0.3, fa), 2.0 * U, 0.3 * U, rot(fa), U),
  }));
};
const legExt = () => {
  const seat = 2.3, root = w(-1.4, seat + 0.55), t = -10;
  const s = make({ root, torso: t, arm: { abs: [12, 40] }, leg: { abs: [88, 2, 92] } });
  const e = make({ root, torso: t, arm: { abs: [12, 40] }, leg: { abs: [88, 84, 172] } });
  return X('leg-extension', 'Leg extension', ['quads'], [], s, e, j => {
    const r = addv(at(j.R.ankle, -0.35, j.R.aCalf), { x: frontN(j.R.aCalf, F).x * 0.5 * U, y: frontN(j.R.aCalf, F).y * 0.5 * U });
    return {
      back: [...post(root.x - 0.1 * U, FLOOR - seat * U, FLOOR, U), ...pad({ x: root.x + 0.2 * U, y: FLOOR - seat * U + 0.17 * U }, 2.6 * U, 0.34 * U, 0, U), ...pad(torsoAt(root, t, 1.3, -1.0), 3.0 * U, 0.36 * U, vang(torsoAxes(t, F).up), U)],
      front: [...strut(j.R.knee, r, U, 0.18), ...roller(r, U, 0.3)],
    };
  });
};
const stepUp = () => {
  const bx0 = CX + 0.2 * U, bx1 = CX + 2.9 * U, h = 1.3;
  const nearA = { x: CX + 0.9 * U, y: FLOOR - (h + LEN.ankleH) * U };
  const s = make({ root: w(-0.35, 3.35), torso: 16, neck: -6, arm: { abs: [-8, -4] }, armL: { abs: [14, 20] }, leg: { ankle: nearA, foot: 90 }, legL: { ankle: ankleFlat(-1.3), foot: 90 } });
  const e = stand({ ankle: nearA, t: 2, arm: { abs: [4, 6] }, legL: { abs: [-4, -30, 58] } });
  return X('step-up', 'Step-up', ['quads', 'glutes'], ['hamstrings', 'calves'], s, e, still(box(bx0, bx1, FLOOR - h * U, FLOOR, U)));
};
const rdlPoses = () => {
  const ankle = ankleFlat(-0.3), mid = ankle.x + MIDFOOT * U, anchor = anc(ankle);
  const t1 = -2, armA = 9;
  const gripOff = addv(shoulderOff(t1), { x: Math.sin(armA * Math.PI / 180) * ARM * U, y: Math.cos(armA * Math.PI / 180) * ARM * U });
  const rx = mid - gripOff.x;
  const r1 = { x: rx, y: standY(ankle, rx - ankle.x) };
  const s = make({ root: r1, torso: t1, arm: { target: addv(r1, gripOff), bend: -1 }, leg: { ankle, foot: 90 }, anchor });
  const t = 74, grip = { x: mid, y: FLOOR - 1.75 * U };
  const S = addv(grip, { x: 0.1 * U, y: -Math.sqrt(ARM ** 2 - 0.1 ** 2) * U * 0.999 });
  const e = make({ root: rootFromS(S, t), torso: t, neck: -24, arm: { target: grip, bend: -1 }, leg: { ankle, foot: 90 }, anchor });
  return { s, e };
};
const rdl = () => { const p = rdlPoses(); return X('romanian-deadlift', 'Romanian deadlift', ['hamstrings', 'glutes'], ['lowerBack', 'forearm'], p.s, p.e, bar(0.8)); };
const dbRdl = () => { const p = rdlPoses(); return X('db-romanian-deadlift', 'Dumbbell Romanian deadlift', ['hamstrings', 'glutes'], ['lowerBack', 'forearm'], p.s, p.e, dbs(0.34)); };
const hipHinge = () => X('hip-hinge', 'Hip hinge, hands behind head', ['hamstrings', 'glutes'], ['lowerBack'],
  stand({ ax: -0.3, arm: BEHIND_HEAD }), hinge({ ax: -0.3, t: 66, hipH: 3.7, back: 1.25, arm: BEHIND_HEAD }));
const legCurl = () => {
  const top = 2.2, root = w(0.6, top + PRN);
  const legs = (k: number): LegSpec => ({ abs: [-88, -88 - k, -100 - k] });
  const arm: ArmSpec = { abs: [35, 20] };
  const s = make({ root, torso: 90, neck: -10, arm, leg: legs(0) }), e = make({ root, torso: 90, neck: -10, arm, leg: legs(105) });
  return X('leg-curl', 'Leg curl', ['hamstrings'], ['calves'], s, e, j => {
    const fn = frontN(j.R.aCalf, F);
    const r = addv(at(j.R.ankle, -0.3, j.R.aCalf), { x: -fn.x * 0.5 * U, y: -fn.y * 0.5 * U });
    return { back: flatBench(root.x - 1.9 * U, root.x + 3.6 * U, FLOOR - top * U, FLOOR, U), front: [...strut(j.R.knee, r, U, 0.18), ...roller(r, U, 0.3)] };
  });
};

// ---------------------------------------------------------------- glutes (bridges)
const bridgePair = (o: { id: string; name: string; prim: Muscle[]; sec: Muscle[]; arm?: ArmIn; leg?: (top: boolean) => LegSpec; att?: Att }) => {
  const S = w(-2.4, SUP);
  const ankle = ankleFlat(2.2);
  const legB: LegSpec = { ankle, foot: 90 };
  const arm = o.arm ?? { abs: [80, 86], flat: true };
  const mk = (t: number, top: boolean) => make({ root: rootFromS(S, t), torso: t, neck: top ? 14 : 4, arm, armL: arm, leg: o.leg ? o.leg(top) : legB, legL: legB });
  return X(o.id, o.name, o.prim, o.sec, mk(-90, false), mk(-116, true), join(still(mat(CX - 5.8 * U, CX + 3.8 * U, FLOOR, U)), o.att ?? (() => ({}))));
};
const bridge = () => bridgePair({ id: 'glute-bridge', name: 'Glute bridge', prim: ['glutes'], sec: ['hamstrings', 'lowerBack'] });
const dbBridge = () => bridgePair({ id: 'db-glute-bridge', name: 'Dumbbell glute bridge', prim: ['glutes'], sec: ['hamstrings', 'lowerBack'],
  arm: (_S, root) => ({ target: addv(root, { x: 0, y: 0 }), bend: -1 }) as ArmSpec,
  att: j => ({ front: dumbbell(j.torsoPoint(0.2, 0.86), U, 0.5).front }) });
const slBridge = () => bridgePair({ id: 'single-leg-bridge', name: 'Single-leg glute bridge', prim: ['glutes', 'hamstrings'], sec: ['lowerBack'],
  leg: top => ({ abs: top ? [116, 116, 200] : [138, 138, 222] }) });
const hipThrust = () => {
  const benchTop = 1.75, S = w(-2.3, benchTop + 0.7);
  const ankle = ankleFlat(1.8);
  const mk = (t: number) => make({ root: rootFromS(S, t), torso: t, neck: t < -80 ? 22 : 6, arm: (_S, root) => ({ target: torsoAt(root, t, 0.1, 0.95 + 0.0), bend: -1 }), leg: { ankle, foot: 90 } });
  return X('hip-thrust', 'Hip thrust', ['glutes'], ['hamstrings', 'quads'], mk(-50), mk(-88), j => {
    const b = barbell(j.torsoPoint(0.1, 1.5), U, 0.8);
    return { back: [...flatBench(S.x - 3.6 * U, S.x + 0.35 * U, FLOOR - benchTop * U, FLOOR, U), ...b.back], beforeNearArm: b.front };
  });
};
const cableKick = () => {
  const tx = CX + 3.8 * U, t = 22;
  const ankleL = ankleFlat(-0.4);
  const root = { x: ankleL.x - 0.15 * U, y: standY(ankleL, -0.15 * U, 0.99) };
  const S = addv(root, shoulderOff(t));
  const H = { x: tx - 0.4 * U, y: S.y + 0.6 * U };
  const arm: ArmSpec = { target: H, bend: -1 };
  const legL: LegSpec = { ankle: ankleL, foot: 90 };
  const s = make({ root, torso: t, neck: -10, arm, leg: { abs: [8, 4, 86] }, legL });
  const e = make({ root, torso: t, neck: -10, arm, leg: { abs: [-38, -48, 38] }, legL });
  const pul = { x: tx - 0.55 * U, y: FLOOR - 0.6 * U };
  return X('cable-kickback', 'Cable kickback', ['glutes'], ['hamstrings'], s, e, j => ({
    back: tower(tx, FLOOR - 7.0 * U, FLOOR, U), afterTorso: cable(pul, j.R.ankle, U, true).slice(0, 3),
  }));
};
const KNEE_H = 0.28;
const quad = (o: { kx?: number; t?: number; neck?: number; arm?: ArmIn; armL?: ArmIn; leg?: LegSpec; legL?: LegSpec }) => {
  const K = w(o.kx ?? -1.2, KNEE_H);
  const root = hipFromKnee(K, 0);
  const t = o.t ?? 82;
  const S = addv(root, shoulderOff(t));
  const W = { x: S.x + 0.15 * U, y: FLOOR - 0.13 * U };
  const base: ArmSpec = { target: W, bend: -1, flat: 90 };
  const kneel: LegSpec = { abs: [0, -90, -100] };
  return make({ root, torso: t, neck: o.neck ?? -10, arm: o.arm ?? base, armL: o.armL ?? base, leg: o.leg ?? kneel, legL: o.legL ?? kneel });
};
const donkey = () => X('donkey-kick', 'Donkey kick', ['glutes'], ['hamstrings', 'lowerBack'],
  quad({ leg: { abs: [10, -80, -60] } }), quad({ leg: { abs: [-92, -182, -172] } }), still(mat(CX - 5.0 * U, CX + 4.0 * U, FLOOR, U)));
const birdDog = () => X('bird-dog', 'Bird dog', ['lowerBack', 'glutes'], ['abs', 'frontDelt', 'hamstrings'],
  quad({}), quad({ arm: { abs: [94, 94] }, legL: { abs: [-91, -91, -10] }, neck: -4 }), still(mat(CX - 5.6 * U, CX + 4.0 * U, FLOOR, U)));

// ---------------------------------------------------------------- calves
const calfRaise = () => {
  const ankle = ankleFlat(0), toe = toeOf(ankle);
  const up = ankleFromToe(toe, 60);
  return X('calf-raise', 'Standing calf raise', ['calves'], [], stand({ ankle, arm: { abs: [2, 4] } }), stand({ ankle: up, foot: 60, dx: -0.05, arm: { abs: [2, 4] } }));
};
const seatedCalf = () => {
  const seat = 2.0, root = w(-1.6, seat + 0.55);
  const toe = w(0.95, 0.5 + 0.04);
  const mk = (a: number) => make({ root, torso: 4, arm: (S) => ({ target: { x: S.x + 1.7 * U, y: root.y - 0.55 * U }, bend: -1 }), leg: { ankle: ankleFromToe(toe, a), foot: a } });
  return X('seated-calf-raise', 'Seated calf raise', ['calves'], [], mk(108), mk(62), j => {
    const fn = frontN(j.R.aThigh, F);
    const c = addv(at(j.R.knee, -0.45, j.R.aThigh), { x: fn.x * 0.62 * U, y: fn.y * 0.62 * U });
    return { back: [...flatBench(root.x - 2.6 * U, root.x + 0.9 * U, FLOOR - seat * U, FLOOR, U), ...box(toe.x - 0.55 * U, toe.x + 1.3 * U, FLOOR - 0.5 * U, FLOOR, U), ...strut(c, { x: c.x + 1.4 * U, y: FLOOR }, U)], front: pad(c, 1.3 * U, 0.36 * U, 0, U) };
  });
};
const slCalf = () => {
  const h = 0.8, toe = w(0.2, h + 0.04);
  const legL: LegSpec = { abs: [-6, -82, -40] };
  const mk = (a: number) => stand({ ankle: ankleFromToe(toe, a), foot: a, dx: -0.05, legL, arm: { abs: [72, 82], flat: true } });
  const s = mk(110);
  const wx = solveFigure(s, U).R.wrist.x + 0.75 * U;
  return X('single-leg-calf-raise', 'Single-leg calf raise', ['calves'], [], s, mk(60), still([...wall(wx, 0, FLOOR, U, 1), ...box(toe.x - 0.55 * U, toe.x + 1.6 * U, FLOOR - h * U, FLOOR, U)]));
};

// ---------------------------------------------------------------- core
const deadBug = () => {
  const root = w(-0.2, SUP), t = -90;
  const up: ArmSpec = { abs: [180, 180] }, tuck: LegSpec = { abs: [180, 90, 180] };
  return X('dead-bug', 'Dead bug', ['abs'], ['obliques'],
    make({ root, torso: t, arm: up, leg: tuck }), make({ root, torso: t, arm: { abs: [272, 272] }, armL: up, leg: tuck, legL: { abs: [97, 97, 175] } }), still(mat(CX - 5.8 * U, CX + 3.8 * U, FLOOR, U)));
};
const crunch = () => {
  const root = w(-0.2, SUP);
  const leg: LegSpec = { ankle: ankleFlat(2.3), foot: 90 };
  return X('crunch', 'Crunch', ['abs'], ['obliques'],
    make({ root, torso: -90, neck: 8, arm: CROSS, leg }), make({ root, torso: -64, neck: 22, arm: CROSS, leg }), still(mat(CX - 5.8 * U, CX + 3.8 * U, FLOOR, U)));
};
const revCrunch = () => {
  const S = w(-2.5, SUP);
  const arm: ArmSpec = { abs: [80, 86], flat: true };
  const mk = (t: number, th: number) => make({ root: rootFromS(S, t), torso: t, neck: 4, arm, leg: { abs: [th, th - 92, th + 2] } });
  return X('reverse-crunch', 'Reverse crunch', ['abs'], ['obliques'], mk(-90, 178), mk(-110, 222), still(mat(CX - 5.8 * U, CX + 3.8 * U, FLOOR, U)));
};
const cableCrunch = () => {
  const tx = CX + 4.6 * U, K = w(-0.6, KNEE_H), root = hipFromKnee(K, 0);
  const kneel: LegSpec = { abs: [0, -90, -100] };
  const hands: ArmSpec = { angles: [120, 135, 0] };
  const pul = { x: tx - 0.55 * U, y: FLOOR - 8.0 * U };
  return X('cable-crunch', 'Cable crunch', ['abs'], ['obliques'],
    make({ root, torso: 16, neck: 10, arm: hands, leg: kneel }), make({ root, torso: 62, neck: 30, arm: hands, leg: kneel }),
    j => ({ back: [...tower(tx, FLOOR - 9.0 * U, FLOOR, U), ...mat(CX - 3.6 * U, CX + 1.4 * U, FLOOR, U)], beforeNearArm: cable(pul, j.R.grip, U, true) }));
};
const bicycle = () => {
  const root = w(-0.2, SUP), t = -68;
  const inn: LegSpec = { abs: [212, 118, 205] }, out: LegSpec = { abs: [102, 102, 178] };
  return X('bicycle-crunch', 'Bicycle crunch', ['obliques', 'abs'], [],
    make({ root, torso: t, neck: 18, arm: BEHIND_HEAD, leg: inn, legL: out }), make({ root, torso: t, neck: 18, arm: BEHIND_HEAD, leg: out, legL: inn }), still(mat(CX - 5.8 * U, CX + 3.8 * U, FLOOR, U)));
};
const hollow = () => {
  const root = w(-0.2, SUP);
  return X('hollow-hold', 'Hollow hold (isometric)', ['abs'], ['obliques', 'quads'],
    make({ root, torso: -72, neck: 16, arm: { abs: [104, 104] }, leg: { abs: [205, 112, 200] } }),
    make({ root, torso: -74, neck: 14, arm: { abs: [248, 248] }, leg: { abs: [104, 104, 175] } }), still(mat(CX - 5.8 * U, CX + 4.4 * U, FLOOR, U)));
};
const abWheelEx = () => {
  const K = w(-2.6, KNEE_H), wr = 0.55;
  const kneel = (a: number): LegSpec => ({ abs: [a, -90, -100] });
  const mk = (aT: number, t: number) => {
    const root = hipFromKnee(K, aT);
    const S = addv(root, shoulderOff(t));
    const gy = FLOOR - wr * U, dy = (gy - S.y) / U;
    const G = { x: S.x + Math.sqrt(Math.max(0.01, (ARM * 0.985) ** 2 - dy * dy)) * U, y: gy };
    return make({ root, torso: t, neck: -10, arm: { target: G, bend: -1 }, leg: kneel(aT) });
  };
  return X('ab-wheel', 'Ab wheel rollout', ['abs'], ['lats', 'frontDelt', 'obliques'], mk(-8, 60), mk(-64, 74), j => ({ back: mat(CX - 4.0 * U, CX + 6.0 * U, FLOOR, U), beforeNearArm: abWheel(j.R.grip, U, wr) }));
};
const sidePlank = () => {
  const E = w(1.6, 0.2), anchor = anc(addv(E, D), 'elbowL');
  const S = addv(E, { x: 0, y: -LEN.upperArm * U });
  const armL: ArmSpec = { target: addv(E, { x: LEN.forearm * U, y: 0.02 * U }), bend: -1, flat: 90 };
  const arm: ArmSpec = { angles: [-8, 70, 0] };
  return X('side-plank', 'Forearm side plank (isometric)', ['obliques'], ['abs', 'glutes', 'sideDelt'],
    proneTo(addv(S, { x: 0, y: 0.1 * U }), arm, anchor, FLOOR, 40, 89.5, -12, armL), proneTo(S, arm, anchor, FLOOR, 40, 89.5, 3, armL), still(mat(CX - 5.6 * U, CX + 3.6 * U, FLOOR, U)));
};
const russian = () => {
  const root = w(-0.4, 0.78), t = -40;
  const leg: LegSpec = { abs: [124, 62, 140] };
  return X('russian-twist', 'Russian twist', ['obliques'], ['abs'],
    make({ root, torso: t, neck: 10, arm: { abs: [92, 120] }, leg }), make({ root, torso: t + 4, neck: 14, arm: { abs: [40, 70], reach: 0.75 }, leg }),
    j => ({ back: mat(CX - 3.6 * U, CX + 3.8 * U, FLOOR, U), beforeNearArm: dumbbellSide(j.R.grip, 90, U) }));
};
const woodchop = () => {
  const tx = CX - 4.6 * U, pul = { x: tx + 0.55 * U, y: FLOOR - 8.6 * U };
  return X('cable-woodchop', 'Cable woodchop', ['obliques'], ['abs', 'frontDelt'],
    stand({ ax: 0.4, t: -10, neck: -10, arm: { abs: [205, 205] } }), stand({ ax: 0.4, t: 18, neck: 8, arm: { abs: [48, 52] } }),
    j => ({ back: tower(tx, FLOOR - 9.2 * U, FLOOR, U), beforeNearArm: cable(pul, j.R.grip, U) }));
};
const superman = () => {
  const root = w(-0.8, PRN);
  return X('superman', 'Superman hold (isometric)', ['lowerBack'], ['glutes', 'hamstrings', 'rearDelt'],
    make({ root, torso: 90, arm: { abs: [80, 82] }, leg: proneLegs }),
    make({ root, torso: 82, neck: -4, arm: { abs: [100, 100] }, leg: { abs: [-97, -97, -95] } }), still(mat(CX - 6.2 * U, CX + 6.2 * U, FLOOR, U)));
};
const backExt = () => {
  const root = w(-0.6, 3.7), la = -45;
  const leg: LegSpec = { abs: [la, la, la + 80] };
  const j0 = solveFigure(make({ root, torso: 45, arm: CROSS, leg }), U);
  const fn = frontN(la, F);
  const hp = addv(at(root, 0.75, la), { x: fn.x * 0.85 * U, y: fn.y * 0.85 * U });
  const fr = addv(at(j0.R.ankle, -0.4, la), { x: -fn.x * 0.42 * U, y: -fn.y * 0.42 * U });
  const plate = addv(at(j0.R.ankle, 0.0, la), { x: fn.x * 0.1 * U + dir(la, F).x * 0.4 * U, y: fn.y * 0.1 * U + dir(la, F).y * 0.4 * U });
  return X('back-extension', 'Back extension', ['lowerBack'], ['glutes', 'hamstrings'],
    make({ root, torso: 128, neck: 10, arm: CROSS, leg }), make({ root, torso: 45, neck: -6, arm: CROSS, leg }),
    () => ({
      back: [...strut(hp, { x: hp.x + 0.8 * U, y: FLOOR }, U, 0.3), ...strut({ x: plate.x, y: plate.y }, { x: hp.x + 0.8 * U, y: FLOOR - 0.2 * U }, U, 0.3), ...strut({ x: plate.x - 0.6 * U, y: FLOOR - 0.1 * U }, { x: hp.x + 1.6 * U, y: FLOOR - 0.1 * U }, U)],
      afterTorso: [...pad(hp, 1.4 * U, 0.5 * U, rot(la), U), ...roller(fr, U, 0.28), ...pad(plate, 1.4 * U, 0.26 * U, rot(la) + 90, U)],
    }));
};

// ---------------------------------------------------------------- traps
const shrug = () => X('db-shrug', 'Dumbbell shrug', ['traps'], ['forearm'], stand({ arm: { abs: [1, 2] } }), stand({ arm: { abs: [1, 2] }, shrug: 0.4 }), dbSide());
const bagShrug = () => X('backpack-shrug', 'Backpack shrug', ['traps'], ['forearm'], stand({ arm: { abs: [12, 14] } }), stand({ arm: { abs: [12, 14] }, shrug: 0.4 }), j => ({ beforeNearArm: backpack(j.R.grip, U) }));


// ---------------------------------------------------------------- v4 additions (own poses)
const benchRoot = () => w(1.0, 2.0 + 0.52);
const flatBenchEq = (root: Vec) => still(flatBench(root.x - 4.1 * U, root.x + 0.9 * U, FLOOR - 2.0 * U, FLOOR, U));
const benchLegs: LegSpec = { ankle: ankleFlat(3.0), foot: 90 };
const dbBench = () => {
  const root = benchRoot(), t = -90, S = addv(root, shoulderOff(t));
  const chest = addv(root, torsoOff(t, 1.78, 0.6 + 0.17));
  return X('db-bench-press', 'Dumbbell bench press', ['chest'], ['triceps', 'frontDelt'],
    make({ root, torso: t, arm: { target: addv(S, { x: 0.15 * U, y: -(ARM - 0.03) * U }), bend: -1 }, leg: benchLegs }),
    make({ root, torso: t, arm: { target: chest, bend: -1, reach: 0.6 }, leg: benchLegs }),
    join(flatBenchEq(root), dbs(0.34)));
};
const skullCrusher = () => {
  const root = benchRoot(), t = -90;
  return X('skull-crusher', 'Skull crusher', ['triceps'], ['frontDelt'],
    make({ root, torso: t, arm: { abs: [178, 178] }, leg: benchLegs }),
    make({ root, torso: t, arm: { abs: [172, 262] }, leg: benchLegs }),
    join(flatBenchEq(root), dbs(0.34)));
};
const pullover = () => {
  const root = benchRoot(), t = -90;
  return X('db-pullover', 'Dumbbell pullover', ['chest', 'lats'], ['triceps', 'frontDelt'],
    make({ root, torso: t, arm: { abs: [178, 178] }, leg: benchLegs }),
    make({ root, torso: t, arm: { abs: [238, 238] }, leg: benchLegs }),
    join(flatBenchEq(root), dbs(0.4)));
};
const seatedLegCurl = () => {
  const seat = 2.3, root = w(-1.4, seat + 0.55), t = -10;
  const arm: ArmSpec = { abs: [12, 40] };
  const s = make({ root, torso: t, arm, leg: { abs: [88, 84, 172] } });
  const e = make({ root, torso: t, arm, leg: { abs: [88, 6, 92] } });
  return X('seated-leg-curl', 'Seated leg curl', ['hamstrings'], ['calves'], s, e, j => {
    const fn = frontN(j.R.aCalf, F);
    const r = addv(at(j.R.ankle, -0.3, j.R.aCalf), { x: -fn.x * 0.5 * U, y: -fn.y * 0.5 * U });
    return {
      back: [...post(root.x - 0.1 * U, FLOOR - seat * U, FLOOR, U), ...pad({ x: root.x + 0.2 * U, y: FLOOR - seat * U + 0.17 * U }, 2.6 * U, 0.34 * U, 0, U), ...pad(torsoAt(root, t, 1.3, -1.0), 3.0 * U, 0.36 * U, vang(torsoAxes(t, F).up), U)],
      front: [...strut(j.R.knee, r, U, 0.18), ...roller(r, U, 0.3)],
    };
  });
};
const inclineCurl = () => {
  const ang = 55, t = -(90 - ang), seatX = CX - 0.6 * U, seatY = FLOOR - 2.0 * U;
  const root = { x: seatX + 0.55 * U, y: seatY - 0.62 * U };
  const leg: LegSpec = { abs: [88, 6, 92] };
  return X('incline-db-curl', 'Incline dumbbell curl', ['biceps'], ['forearm'],
    make({ root, torso: t, arm: { abs: [-8, -8] }, leg }), make({ root, torso: t, arm: { abs: [-14, 140] }, leg }),
    join(still(inclineBench(seatX, seatY, FLOOR, U, ang, 1)), dbs(0.34)));
};
const preacher = () => {
  const seat = 1.9, root = w(-1.6, seat + 0.55), t = 14;
  const leg: LegSpec = { abs: [88, 6, 92] };
  const padA = 52; // slope of the preacher pad, deg from down
  const arm = (el: number): ArmSpec => ({ abs: [padA, el] });
  const s = make({ root, torso: t, neck: -6, arm: arm(padA), leg }), e = make({ root, torso: t, neck: -6, arm: arm(168), leg });
  return X('preacher-curl', 'Preacher curl', ['biceps'], ['forearm'], s, e, j => {
    const c = at(torsoAt(root, t, 1.6, 0.35), 1.1, padA);
    return { back: [...post(root.x - 0.1 * U, FLOOR - seat * U, FLOOR, U), ...pad({ x: root.x + 0.2 * U, y: FLOOR - seat * U + 0.17 * U }, 2.4 * U, 0.34 * U, 0, U), ...post(c.x + 0.2 * U, c.y + 0.4 * U, FLOOR, U)], beforeNearArm: [...pad(c, 2.6 * U, 0.4 * U, rot(padA) , U), ...dumbbell(j.R.grip, U, 0.34).front] };
  });
};

const pecDeck = () => {
  const seat = 2.0, root = w(-1.4, seat + 0.55), t = -6;
  const leg: LegSpec = { ankle: ankleFlat(0.8), foot: 90 };
  const arm = (u: number): ArmSpec => ({ abs: [u, 178] });
  const att: Att = j => ({
    back: [...post(root.x - 0.1 * U, FLOOR - seat * U, FLOOR, U), ...pad({ x: root.x + 0.2 * U, y: FLOOR - seat * U + 0.17 * U }, 2.4 * U, 0.34 * U, 0, U), ...pad(torsoAt(root, t, 1.4, -1.05), 3.4 * U, 0.36 * U, vang(torsoAxes(t, F).up), U), ...post(root.x - 1.0 * U, FLOOR - 7.0 * U, FLOOR, U)],
    beforeNearArm: [...strut(j.R.elbow, { x: root.x - 1.0 * U, y: j.R.elbow.y }, U, 0.2), ...pad(addv(j.R.elbow, { x: 0.05 * U, y: -0.9 * U }), 2.2 * U, 0.32 * U, 90, U)],
  });
  return X('pec-deck', 'Pec deck', ['chest'], ['frontDelt'], make({ root, torso: t, arm: arm(52), leg }), make({ root, torso: t, arm: arm(92), leg }), att);
};
const concentration = () => {
  const seat = 1.9, root = w(-0.5, seat + 0.55), t = 48;
  const leg: LegSpec = { abs: [76, 6, 92] };
  const mk = (el: number) => make({ root, torso: t, neck: -34, arm: { abs: [4, el] }, leg });
  return X('concentration-curl', 'Concentration curl', ['biceps'], ['forearm'], mk(4), mk(146),
    join(still(flatBench(root.x - 1.6 * U, root.x + 1.1 * U, FLOOR - seat * U, FLOOR, U)), dbs(0.34)));
};
const straightArmPulldown = () => {
  const tx = CX + 4.6 * U, pul = { x: tx - 0.55 * U, y: FLOOR - 8.8 * U };
  const mk = (a: number) => stand({ ax: -0.3, t: 20, neck: -12, arm: { abs: [a, a] } });
  return X('straight-arm-pulldown', 'Straight-arm pulldown', ['lats'], ['triceps', 'abs'], mk(142), mk(18),
    j => ({ back: tower(tx, FLOOR - 9.4 * U, FLOOR, U), beforeNearArm: cable(pul, j.R.grip, U) }));
};
const singleLegRdl = () => {
  const ankle = ankleFlat(-0.2), anchor = anc(ankle);
  const s = stand({ ax: -0.2, arm: { abs: [3, 3] } });
  const root = { x: ankle.x - 1.0 * U, y: FLOOR - 3.6 * U };
  const e = make({ root, torso: 80, neck: -26, arm: { abs: [4, 4] }, leg: { ankle, foot: 90 }, legL: { abs: [-84, -84, -40] }, anchor });
  return X('single-leg-rdl', 'Single-leg Romanian deadlift', ['hamstrings', 'glutes'], ['lowerBack', 'forearm'], s, e, dbs(0.34));
};
const goodMorning = () => {
  const ankle = ankleFlat(-0.3), anchor = anc(ankle);
  const pose = (t: number, root: Vec) => make({ root, torso: t, neck: -t * 0.3, arm: { target: addv(root, torsoOff(t, BAR_ON_BACK.along, BAR_ON_BACK.fwd)), bend: 1, reach: 0.72 }, leg: { ankle, foot: 90 }, anchor });
  const r0 = { x: ankle.x - 0.05 * U, y: standY(ankle, -0.05 * U) };
  return X('good-morning', 'Good morning', ['hamstrings', 'glutes'], ['lowerBack'], pose(3, r0), pose(70, { x: ankle.x - 1.25 * U, y: FLOOR - 3.7 * U }),
    j => { const c = j.torsoPoint(BAR_ON_BACK.along, BAR_ON_BACK.fwd); const b = barbell(c, U, 0.85); return { back: b.back, beforeNearArm: b.front }; });
};

// ---------------------------------------------------------------- v4 additions, batch 2
const machineShoulderPress = () => {
  const seat = 2.0, root = w(-1.4, seat + 0.55), t = -6;
  const leg: LegSpec = { ankle: ankleFlat(0.8), foot: 90 };
  const hand = { x: root.x + 1.1 * U, y: root.y - 3.35 * U };
  return X('machine-shoulder-press', 'Machine shoulder press', ['frontDelt', 'sideDelt'], ['triceps', 'traps'],
    make({ root, torso: t, arm: { abs: [38, 176], reach: 0.8 }, leg }), make({ root, torso: t, arm: { abs: [176, 178] }, leg }),
    j => ({
      back: [...post(root.x - 0.1 * U, FLOOR - seat * U, FLOOR, U), ...pad({ x: root.x + 0.2 * U, y: FLOOR - seat * U + 0.17 * U }, 2.4 * U, 0.34 * U, 0, U), ...pad(torsoAt(root, t, 1.4, -1.05), 3.4 * U, 0.36 * U, vang(torsoAxes(t, F).up), U), ...post(root.x - 1.0 * U, FLOOR - 8.0 * U, FLOOR, U)],
      beforeNearArm: [...strut({ x: root.x - 1.0 * U, y: FLOOR - 7.4 * U }, j.R.grip, U, 0.2), ...barEnd(j.R.grip, U)],
    }));
};
const cableLateral = () => {
  const tx = CX + 4.2 * U, pul = { x: tx - 0.55 * U, y: FLOOR - 1.0 * U };
  const mk = (arm: ArmSpec, t = 0) => stand({ ax: -0.2, t, arm });
  return X('cable-lateral-raise', 'Cable lateral raise', ['sideDelt'], ['frontDelt', 'traps'], mk({ abs: [0, 4] }), mk({ abs: [86, 92], reach: 0.32, fore: 0.32 }, 2),
    j => ({ back: tower(tx, FLOOR - 6.0 * U, FLOOR, U), beforeNearArm: [...cable(pul, j.R.grip, U).slice(0, 3), ...barEnd(j.R.grip, U)] }));
};
const backpackPress = () => X('backpack-shoulder-press', 'Backpack shoulder press', ['frontDelt', 'sideDelt'], ['triceps', 'traps'],
  stand({ arm: { abs: [0, 178], reach: 0.24 } }), stand({ arm: { abs: [178, 178] } }), j => ({ beforeNearArm: backpack(j.R.grip, U) }));
const elevatedPike = () => {
  const W = w(1.6, 0.13), anchor = anc(W, 'wristR'), h = 1.6;
  const a = 55, t0 = 125, up = torsoAxes(t0, F).up;
  const S0 = { x: W.x - up.x * 2.4 * U, y: W.y - up.y * 2.4 * U };
  const r0 = rootFromS(S0, t0);
  const ankle = { x: 0, y: FLOOR - (h + 0.62) * U };
  ankle.x = r0.x - Math.sqrt((legLen * 0.998) ** 2 - (ankle.y - r0.y) ** 2);
  const mk = (t: number, S: Vec, reach = 1) => make({ root: rootFromS(S, t), torso: t, neck: 6, arm: { target: W, bend: -1, flat: 90, reach }, leg: { ankle, foot: a }, anchor });
  return X('elevated-pike-push-up', 'Elevated pike push-up', ['frontDelt', 'triceps'], ['sideDelt', 'traps', 'chest'],
    mk(t0, S0), mk(140, { x: W.x - 0.5 * U, y: FLOOR - 1.9 * U }, 0.85),
    still([...mat(CX - 0.4 * U, CX + 3.4 * U, FLOOR, U), ...box(ankle.x - 1.2 * U, ankle.x + 0.9 * U, FLOOR - h * U, FLOOR, U)]));
};
const reversePecDeck = () => {
  const seat = 2.0, root = w(-1.8, seat + 0.55), t = 8;
  const leg: LegSpec = { ankle: ankleFlat(0.2), foot: 90 };
  const chest = torsoAt(root, t, 1.6, 1.0);
  const arm = (u: number): ArmSpec => ({ abs: [u, u] });
  return X('reverse-pec-deck', 'Reverse pec deck', ['rearDelt'], ['traps', 'lats'], make({ root, torso: t, neck: -4, arm: arm(90), leg }), make({ root, torso: t, neck: -4, arm: arm(38), leg }),
    j => ({
      back: [...post(root.x - 0.1 * U, FLOOR - seat * U, FLOOR, U), ...pad({ x: root.x + 0.2 * U, y: FLOOR - seat * U + 0.17 * U }, 2.4 * U, 0.34 * U, 0, U), ...pad(chest, 3.6 * U, 0.4 * U, vang(torsoAxes(t, F).up), U), ...post(chest.x + 0.3 * U, FLOOR - 7.4 * U, FLOOR, U)],
      beforeNearArm: [...strut({ x: chest.x + 0.3 * U, y: j.R.grip.y }, j.R.grip, U, 0.2), ...barEnd(j.R.grip, U)],
    }));
};
const cableReverseFly = () => {
  const tx = CX + 4.6 * U, pul = { x: tx - 0.55 * U, y: FLOOR - 6.2 * U };
  const mk = (a: number, r = 1) => stand({ ax: -0.3, t: 14, neck: -8, arm: { abs: [a, a], reach: r } });
  return X('cable-reverse-fly', 'Cable reverse fly', ['rearDelt'], ['traps', 'lats'], mk(96), mk(52, 0.45),
    j => ({ back: tower(tx, FLOOR - 9.0 * U, FLOOR, U), beforeNearArm: [...cable(pul, j.R.grip, U).slice(0, 3), ...barEnd(j.R.grip, U)] }));
};
const rearDeltRow = () => {
  const o = { t: 62, hipH: 3.5, back: 1.2 };
  return X('rear-delt-row', 'Rear delt row, elbows out', ['rearDelt'], ['traps', 'lats', 'biceps'],
    hinge({ ...o, arm: { abs: [4, 4] } }), hinge({ ...o, arm: { abs: [108, 8], reach: 0.9 } }), dbs(0.32));
};
const towelPullApart = () => X('towel-pull-apart', 'Towel pull-apart', ['rearDelt'], ['traps'],
  stand({ arm: { abs: [88, 90], reach: 1 } }), stand({ arm: { abs: [88, 90], reach: 0.3, fore: 0.3 } }), j => ({ beforeNearArm: towelRoll(j.R.grip, U) }));
const towelIsoCurl = () => X('towel-isometric-curl', 'Towel isometric curl', ['biceps'], ['forearm'],
  stand({ arm: { abs: [4, 100] }, armL: { abs: [4, 100] } }), stand({ arm: { abs: [8, 108] }, armL: { abs: [8, 108] } }), j => ({ beforeNearArm: towelRoll(j.R.grip, U) }));
const overheadCable = () => {
  const tx = CX - 4.2 * U, pul = { x: tx + 0.55 * U, y: FLOOR - 1.4 * U };
  const mk = (el: number) => stand({ ax: 0.2, t: 8, neck: -4, arm: { abs: [176, el] } });
  return X('overhead-cable-extension', 'Overhead cable extension', ['triceps'], ['frontDelt', 'abs'], mk(345), mk(178),
    j => ({ back: tower(tx, FLOOR - 6.0 * U, FLOOR, U), beforeNearArm: cable(pul, j.R.grip, U, true) }));
};
const dbCalf = () => X('db-calf-raise', 'Dumbbell calf raise', ['calves'], [], ...(() => { const c = calfRaise(); return [c.start, c.end] as const; })(), dbSide());
const stepCalf = () => {
  const h = 0.8, toe = w(0.2, h + 0.04);
  const mk = (a: number) => stand({ ankle: ankleFromToe(toe, a), foot: a, dx: -0.05, arm: { abs: [2, 4] } });
  return X('step-calf-raise', 'Calf raise on a step', ['calves'], [], mk(112), mk(58), still(box(toe.x - 0.55 * U, toe.x + 1.6 * U, FLOOR - h * U, FLOOR, U)));
};
const legPressCalf = () => {
  const root = w(-1.6, 1.75), t = -55, la = 125;
  const p = (fa: number) => make({ root, torso: t, neck: -20, arm: { abs: [25, 40] }, leg: { ankle: at(root, 3.9, la), foot: fa } });
  const up = torsoAxes(t, F).up;
  return X('leg-press-calf-raise', 'Leg press calf raise', ['calves'], [], p(190), p(236), j => ({
    back: [...strut(at(root, 0.6, la + 30), at(root, 5.6, la - 4), U, 0.3), ...strut(at(root, 1.0, 0), at(root, 0.4, 160), U), ...strut(at(root, 4.5, la - 6), { x: at(root, 4.5, la - 6).x, y: FLOOR }, U),
      ...pad(torsoAt(root, t, 1.3, -1.0), 3.8 * U, 0.4 * U, vang(up), U), ...pad(torsoAt(root, t, -0.15, -1.0), 1.6 * U, 0.4 * U, vang(up) + 90, U), ...post(root.x + 0.2 * U, root.y + 0.9 * U, FLOOR, U)],
    front: pad(at(at(j.R.ankle, 0.42, la), 0.3, 215), 2.0 * U, 0.3 * U, rot(215), U),
  }));
};
const barbellShrug = () => X('barbell-shrug', 'Barbell shrug', ['traps'], ['forearm'], stand({ arm: { abs: [1, 2] } }), stand({ arm: { abs: [1, 2] }, shrug: 0.4 }), bar(0.8));
const twoArmRow = () => { const b = row(); return X('two-arm-db-row', 'Two-arm dumbbell row', ['lats', 'traps', 'rearDelt'], ['biceps', 'lowerBack', 'forearm'], b.start, b.end, dbSide()); };
const proneW = () => {
  const root = w(-1.6, PRN);
  return X('prone-w-raise', 'Prone W raise', ['rearDelt', 'traps'], ['lowerBack'],
    make({ root, torso: 90, neck: 0, arm: { abs: [100, 60], reach: 0.5 }, leg: proneLegs }),
    make({ root, torso: 86, neck: -6, arm: { abs: [158, 100], reach: 0.5 }, leg: proneLegs }), still(mat(CX - 6.0 * U, CX + 3.6 * U, FLOOR, U)));
};
const backpackHammer = () => { const c = curlPoses(); return X('backpack-hammer-curl', 'Backpack hammer curl', ['biceps', 'forearm'], ['frontDelt'], c.s, c.e, j => ({ beforeNearArm: backpack(j.R.grip, U) })); };
const backpackWrist = () => {
  const root = w(-1.6, 1.9 + 0.55), t = 30;
  const leg: LegSpec = { ankle: ankleFlat(0.5), foot: 90 };
  const Wr = { x: root.x + 2.1 * U, y: root.y - 0.55 * U };
  return X('backpack-wrist-curl', 'Backpack wrist curl', ['forearm'], [],
    make({ root, torso: t, neck: 20, arm: { target: Wr, bend: -1, fist: 35 }, leg }), make({ root, torso: t, neck: 20, arm: { target: Wr, bend: -1, fist: 150 }, leg }),
    join(still(flatBench(root.x - 2.8 * U, root.x + 0.8 * U, FLOOR - 1.9 * U, FLOOR, U)), j => ({ beforeNearArm: backpack(j.R.grip, U) })));
};
const reverseLunge = () => {
  const l = lunge(), front = ankleFlat(1.6);
  const s = stand({ ankle: front, dx: -0.05, t: 2, arm: { angles: [2, 4, 0] } });
  return X('reverse-lunge', 'Reverse lunge', ['quads', 'glutes'], ['hamstrings', 'calves'], s, l.end, l.attach);
};
const sumoSquat = () => squatPair({ id: 'sumo-squat', name: 'Sumo squat', prim: ['quads', 'glutes'], sec: ['hamstrings', 'abs'], hipH: 1.75, back: 0.95, t: 12, arm0: { abs: [4, 6] }, arm1: { abs: [3, 5] }, att: dbs(0.36) });
const slideCurl = () => {
  const S = w(-2.4, SUP), t = -116;
  const mk = (ax: number) => make({ root: rootFromS(S, t), torso: t, neck: 12, arm: { abs: [80, 86], flat: true }, armL: { abs: [80, 86], flat: true }, leg: { ankle: ankleFlat(ax), foot: 90 }, legL: { ankle: ankleFlat(ax), foot: 90 } });
  return X('slider-hamstring-curl', 'Slider or towel hamstring curl', ['hamstrings'], ['glutes', 'calves'], mk(3.7), mk(1.5), still(mat(CX - 5.8 * U, CX + 4.8 * U, FLOOR, U)));
};
const machineRow = () => {
  const seat = 2.0, root = w(-1.6, seat + 0.55), t = 6;
  const leg: LegSpec = { ankle: ankleFlat(0.9), foot: 90 };
  const chest = torsoAt(root, t, 1.6, 1.0);
  return X('machine-row', 'Machine row', ['lats', 'traps', 'rearDelt'], ['biceps', 'lowerBack', 'forearm'],
    make({ root, torso: t, neck: -4, arm: { abs: [88, 88] }, leg }), make({ root, torso: t - 4, neck: -4, arm: { target: torsoAt(root, t - 4, 1.2, 0.95), bend: -1 }, leg }),
    j => ({
      back: [...post(root.x - 0.1 * U, FLOOR - seat * U, FLOOR, U), ...pad({ x: root.x + 0.2 * U, y: FLOOR - seat * U + 0.17 * U }, 2.4 * U, 0.34 * U, 0, U), ...pad(chest, 3.4 * U, 0.4 * U, vang(torsoAxes(t, F).up), U), ...post(chest.x + 0.3 * U, FLOOR - 7.4 * U, FLOOR, U)],
      beforeNearArm: [...strut({ x: chest.x + 0.9 * U, y: j.R.grip.y }, j.R.grip, U, 0.2), ...barEnd(j.R.grip, U)],
    }));
};

const invertedRow = () => {
  const ankle = w(3.3, LEN.ankleH), G = w(-0.6, 3.5);
  const Lg = legLen * 0.998;
  const build = (t: number) => {
    const a = -t, d = dir(a, F);
    const root = { x: ankle.x - d.x * Lg, y: ankle.y - d.y * Lg };
    return make({ root, torso: t, neck: 6, arm: { target: G, bend: -1 }, leg: { abs: [a, a, a + 100] }, anchor: anc(ankle) });
  };
  const sh = (t: number) => { const j = solveFigure({ ...build(t), anchor: undefined }, U); return Math.hypot(j.R.grip.x - G.x, j.R.grip.y - G.y); };
  const hang = solve((t) => Math.hypot(rootFromS({ x: 0, y: 0 }, t).x * 0 + 1, 1) * 0 + (() => { const r = build(t); const j = solveFigure({ ...r, anchor: undefined }, U); const S = addv(j.hip, shoulderOff(t)); return Math.hypot(S.x - G.x, S.y - G.y) - ARM * 0.985 * U; })(), -88, -30);
  const pull = solve((t) => { const r = build(t); const j = solveFigure({ ...r, anchor: undefined }, U); const S = addv(j.hip, shoulderOff(t)); return Math.hypot(S.x - G.x, S.y - G.y) - 1.25 * U; }, -88, -30);
  void sh;
  return X('inverted-row', 'Inverted row under a table', ['lats', 'traps', 'rearDelt'], ['biceps', 'abs', 'forearm'], build(hang), build(pull),
    still([...table(G.x - 4.2 * U, G.x + 0.5 * U, G.y - 0.35 * U, FLOOR, U)]));
};
const towelRowDoor = () => {
  const ankle = ankleFlat(0.2), Lg = legLen * 0.995;
  const body = (phi: number, G: Vec) => {
    const root = { x: ankle.x - Math.sin(phi * Math.PI / 180) * Lg, y: ankle.y - Math.cos(phi * Math.PI / 180) * Lg };
    return make({ root, torso: -phi, neck: 4, arm: { target: G, bend: -1 }, leg: { ankle, foot: 90 }, anchor: anc(ankle) });
  };
  const probe = body(30, { x: 0, y: 0 });
  const S0 = addv(solveFigure({ ...probe, anchor: undefined }, U).hip, shoulderOff(-30));
  const G = { x: S0.x + ARM * 0.985 * U, y: S0.y };
  return X('towel-row-door', 'Towel row on a door frame', ['lats', 'traps', 'rearDelt'], ['biceps', 'forearm'], body(30, G), body(8, G),
    j => ({ back: post(G.x + 0.35 * U, FLOOR - 9.5 * U, FLOOR, U, 0.5), beforeNearArm: strut(j.R.grip, { x: G.x + 0.35 * U, y: G.y }, U, 0.12) }));
};

const LIBRARY = (): Exercise[] => [
  machinePress(), inclinePress(), floorPress(), fly(), pushHandles(), inclinePush(), declinePush(), closePush(), tablePress(), highPlank(),
  seatedRow(), latPulldown(), oneArmRow(), chestRow(), backpackRow(), proneY(), proneT(),
  dbPress(), arnold(), frontRaise(), lateralRaise(), wallSlides(), pike(), reverseFly(), facePull(),
  hammer(), cableCurl(), backpackCurl(), reverseCurl(), chinUp(), deadHang(), kneeRaise(), pushdown(), overheadExt(), kickback(), benchDips(), wristCurl(), revWristCurl(), farmer(), suitcase(), towel(),
  goblet(), bwSquat(), boxSquat(), sitStand(), wallSit(), legPress(), legExt(), stepUp(), rdl(), dbRdl(), hipHinge(), legCurl(),
  bridge(), dbBridge(), slBridge(), hipThrust(), cableKick(), donkey(), birdDog(), calfRaise(), seatedCalf(), slCalf(),
  deadBug(), crunch(), revCrunch(), cableCrunch(), bicycle(), hollow(), abWheelEx(), sidePlank(), russian(), woodchop(), superman(), backExt(), shrug(), bagShrug(),
  dbBench(), skullCrusher(), pullover(), seatedLegCurl(), inclineCurl(), preacher(),
  pecDeck(), concentration(), straightArmPulldown(), singleLegRdl(), goodMorning(),
  machineShoulderPress(), cableLateral(), backpackPress(), elevatedPike(), reversePecDeck(), cableReverseFly(), rearDeltRow(), towelPullApart(), towelIsoCurl(), overheadCable(),
  dbCalf(), stepCalf(), legPressCalf(), barbellShrug(), twoArmRow(), proneW(), backpackHammer(), backpackWrist(), reverseLunge(), sumoSquat(), slideCurl(), machineRow(), invertedRow(), towelRowDoor(),
];

/** Pose at progress t (0..1, already eased) through start -> [mid] -> end. */
export function poseAt(ex: Exercise, t: number): Pose {
  if (!ex.mid) return lerpPose(ex.start, ex.end, t);
  // Quadratic Bezier through mid at t = 0.5: no speed kink at the mid key (a straight two-piece lerp has one).
  const ctrl = midControl(ex);
  return lerpPose(lerpPose(ex.start, ctrl, t), lerpPose(ctrl, ex.end, t), t);
}
const CTRL = new WeakMap<Exercise, Pose>();
const midControl = (ex: Exercise): Pose => {
  let c = CTRL.get(ex);
  if (!c) { c = lerpPose(lerpPose(ex.start, ex.end, 0.5), ex.mid!, 2); CTRL.set(ex, c); }
  return c;
};

export const EXERCISES: Exercise[] = [benchPress(), backSquat(), deadlift(), overheadPress(), curl(), pullUp(), row(), pushUp(), lunge(), plank(), ...LIBRARY()];
void angleOf;
