// IRRITATOR exercise library: start/end poses + equipment + muscles.
// Frame: 320 x 280 px, unit (head height) 24 px, floor at y = 262. Figure faces right.
import { lerpPose, Pose, Muscle, Joints, Layers, Vec, LEN, DEPTH, ik, dir, angleOf, torsoAxes, shoulderPos, solveFigure } from './mannequin';
import { barbell, dumbbell, flatBench, squatRack, pullUpBar, mat } from './equipment';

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

type ArmSpec =
  | { angles: [number, number, number?] }
  | { target: Vec; bend: 1 | -1; reach?: number; flat?: number /* desired abs hand angle */ };
type LegSpec = { angles: [number, number, number] } | { ankle: Vec; foot: number; bend?: 1 | -1 };

function armAngles(S: Vec, t: number, a: ArmSpec, far: boolean) {
  if ('angles' in a) return { sh: a.angles[0], el: a.angles[1], wr: a.angles[2] ?? 0, reach: 1, hand: 'fist' as const };
  const reach = a.reach ?? 1;
  const target = far ? addv(a.target, D) : a.target;
  const l2 = a.flat !== undefined ? LEN.forearm : LEN.forearm + LEN.grip;
  const [a1, a2] = ik(S, target, LEN.upperArm * reach * U, l2 * U, a.bend, F);
  return { sh: a1 + t, el: a2 - a1, wr: a.flat !== undefined ? a.flat - a2 : 0, reach, hand: a.flat !== undefined ? 'flat' as const : 'fist' as const };
}
function legAngles(hip: Vec, t: number, l: LegSpec, far: boolean) {
  if ('angles' in l) return { hip: l.angles[0], knee: l.angles[1], ankle: l.angles[2] };
  const target = far ? addv(l.ankle, D) : l.ankle;
  const [a1, a2] = ik(hip, target, LEN.thigh * U, LEN.calf * U, l.bend ?? 1, F);
  return { hip: a1 + t, knee: a1 - a2, ankle: l.foot - a2 - 90 };
}

function make(o: { root: Vec; torso: number; neck?: number; arm: ArmSpec; armL?: ArmSpec; leg: LegSpec; legL?: LegSpec; anchor?: Pose['anchor'] }): Pose {
  const S = shoulderPos(o.root, o.torso, F, U);
  const R = armAngles(S, o.torso, o.arm, false), L = armAngles(addv(S, D), o.torso, o.armL ?? o.arm, true);
  const lr = legAngles(o.root, o.torso, o.leg, false), ll = legAngles(addv(o.root, D), o.torso, o.legL ?? o.leg, true);
  return {
    root: o.root, facing: F, torso: o.torso, neck: o.neck ?? 0,
    shoulderR: R.sh, elbowR: R.el, wristR: R.wr, armReachR: R.reach, handR: R.hand,
    shoulderL: L.sh, elbowL: L.el, wristL: L.wr, armReachL: L.reach, handL: L.hand,
    hipR: lr.hip, kneeR: lr.knee, ankleR: lr.ankle, hipL: ll.hip, kneeL: ll.knee, ankleL: ll.ankle,
    anchor: o.anchor,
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
    attach: j => { const d = dumbbell(j.R.grip, U, 0.36); return { back: d.back, beforeNearArm: d.front }; },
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
    attach: j => { const d = dumbbell(j.R.grip, U, 0.36); return { back: d.back, beforeNearArm: d.front }; },
  };
};

/** Pose at progress t (0..1, already eased) through start -> [mid] -> end. */
export function poseAt(ex: Exercise, t: number): Pose {
  if (!ex.mid) return lerpPose(ex.start, ex.end, t);
  return t < 0.5 ? lerpPose(ex.start, ex.mid, t * 2) : lerpPose(ex.mid, ex.end, (t - 0.5) * 2);
}

export const EXERCISES: Exercise[] = [benchPress(), backSquat(), deadlift(), overheadPress(), curl(), pullUp(), row(), pushUp(), lunge(), plank()];
void angleOf;
