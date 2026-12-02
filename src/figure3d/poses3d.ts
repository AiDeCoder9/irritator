// IRRITATOR exercise library, 3D. Each exercise = key poses + camera + props + muscles.
// Frame: 600 x 720 viewBox. World: head units, y up, floor y = 0 (see mannequin3d.ts).
import { Camera, DEFAULT_CAMERA, El, Item, Joints3, LEN, Muscle, Pose3, V3, lerpPose3, renderFigure3, v3, vnorm, vadd, vmul, vlerp } from './mannequin3d';
import { barbell3, flatBench3, floorShadow, footBlock3, BenchSpec } from './equipment3d';

export const FRAME3 = { w: 600, h: 720 };
/** Default three-quarter camera: swung ~28 deg toward the head end, ~12 deg above, mild perspective. */
export const CAMERA: Camera = DEFAULT_CAMERA;

export interface Exercise3 {
  id: string; name: string; primary: Muscle[]; secondary: Muscle[];
  /** key poses, evenly spaced over t = 0..1 (start, [mid...], end) */
  keys: Pose3[];
  camera?: Partial<Camera>;
  /** equipment, built from the solved joints each frame */
  props: (j: Joints3, cam: Camera, pose: Pose3) => Item[];
  /** draw the rooster tail (off for lying lifts, where it would be crushed) */
  tail?: boolean;
}

export function poseAt3(ex: Exercise3, t: number): Pose3 {
  const n = ex.keys.length - 1;
  const x = Math.min(n, Math.max(0, t * n)), i = Math.min(n - 1, Math.floor(x));
  return lerpPose3(ex.keys[i], ex.keys[i + 1], x - i);
}
export const cameraFor = (ex: Exercise3): Camera => ({ ...CAMERA, ...(ex.camera ?? {}) });

// ---------------------------------------------------------------- helpers shared by lying lifts
/** small foot blocks the lifter's feet rest on (top at h) */
export const FOOT_BLOCK = { h: 0.36, len: 1.15, halfW: 0.3 };
const ARM = LEN.upperArm + LEN.forearm + LEN.grip;
/** Supine on a bench along x, head toward +x, figure's right side away from the camera (-z). */
export function supine(o: {
  root: V3; bar: V3; grip: number; elbowPole?: V3; ankle?: V3; kneePole?: V3; neck?: number;
}): Pose3 {
  const ank = o.ankle ?? v3(-2.0, FOOT_BLOCK.h + LEN.ankleH + 0.04, 0.88);
  const ep = o.elbowPole ?? v3(-0.35, -0.6, 1);
  const kp = o.kneePole ?? v3(-0.3, 1, 0.15);
  const arm = (zs: number) => ({ target: v3(o.bar.x, o.bar.y, o.bar.z + zs * o.grip), pole: v3(ep.x, ep.y, ep.z * zs) });
  const leg = (zs: number) => ({ target: v3(o.root.x + ank.x, ank.y, ank.z * zs), pole: v3(kp.x, kp.y, kp.z * zs), footDir: vnorm(v3(-1, 0, 0.28 * zs)) });
  return {
    root: o.root, heading: 180, lean: -90, neck: o.neck ?? -10,
    armL: arm(1), armR: arm(-1), legL: leg(1), legR: leg(-1),
    tail: { a: v3(-0.75, -0.66, 0), b: v3(-0.3, 1, 0), len: 0.72 },
  };
}

// ---------------------------------------------------------------- bench press
const benchPress = (): Exercise3 => {
  const bench: BenchSpec = { x0: -0.35, x1: 5.1, top: 1.95, thick: 0.3, halfW: 0.6 };
  const root = v3(0, bench.top + 0.6, 0);
  const grip = 1.3;
  // shoulder joints sit at s = 2.2 along the spine (+x when supine), 0.86 out, slightly toward the bench
  const sh = v3(root.x + LEN.shoulderAlong, root.y - 0.04, 0.86);
  const dz = grip - sh.z;
  const lockY = sh.y + Math.sqrt((ARM * 0.985) ** 2 - dz * dz - 0.05 ** 2);
  const lockout = supine({ root, grip, bar: v3(sh.x - 0.05, lockY, 0), elbowPole: v3(-0.5, -0.4, 1) });
  const chest = supine({ root, grip, bar: v3(root.x + 1.62, root.y + 0.8, 0), elbowPole: v3(-0.45, -0.75, 1) });
  return {
    id: 'bench-press', name: 'Barbell bench press', primary: ['chest'], secondary: ['triceps', 'frontDelt'],
    keys: [lockout, chest], tail: false,
    props: (j, cam) => {
      const bar = vlerp(j.L.grip, j.R.grip, 0.5);
      return [
        floorShadow(cam, v3((bench.x0 + bench.x1) / 2 - 0.7, 0, 0), (bench.x1 - bench.x0) / 2 + 0.7, 1.1),
        ...flatBench3(cam, bench),
        ...footBlocks(cam, [j.L, j.R].map(s => s.ankle), [j.L, j.R].map(s => s.footDir)),
        ...barbell3(cam, bar, v3(0, 0, 1), [j.L.grip, j.R.grip], { plateAt: 3.35, half: 4.0, plateR: 0.88 }),
      ];
    },
  };
};
void vadd; void vmul;

function footBlocks(cam: Camera, ankles: V3[], dirs: V3[]): Item[] {
  return ankles.map((a, i) => footBlock3(cam, v3(a.x + dirs[i].x * 0.3, 0, a.z + dirs[i].z * 0.3), FOOT_BLOCK.len, FOOT_BLOCK.halfW, FOOT_BLOCK.h));
}

export const EXERCISES3: Exercise3[] = [benchPress()];

export const benchPress3 = EXERCISES3[0];

/** Stable app entry: the finished frame (figure + equipment) for t in 0..1 (0 = lockout, 1 = bar at chest). */
export function renderExercise3(ex: Exercise3, t: number, tint = true, headOut?: { x: number; y: number; r: number; rot: number }): El[] {
  const pose = poseAt3(ex, t);
  return renderFigure3(pose, {
    camera: cameraFor(ex), primary: tint ? ex.primary : [], secondary: tint ? ex.secondary : [], tail: false, headOut,
    props: (j, c) => ex.props(j, c, pose),
  });
}
