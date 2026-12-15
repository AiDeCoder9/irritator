// IRRITATOR mannequin 3D: the same flat-vector rooster-man, posed as a 3D skeleton and
// projected through a three-quarter camera. Pure TypeScript, no React. Output is El[]
// (same descriptor type as mannequin.ts), so the existing react-native-svg <Els> draws it.
//
// World conventions (head units, 1 unit = 1 head height, figure 8 heads tall)
// - x right, y UP, z toward the camera before the camera rotation. Floor is y = 0.
// - Body frame: `front` (chest normal), `up` (spine), `right` = front x up.
//   heading 0 faces +x; lean like mannequin.ts (+ forward, -90 supine).
// - Camera yaw > 0 swings the camera toward +x (screen x = x cos - z sin), pitch > 0 looks down.

export type Muscle =
  | 'chest' | 'frontDelt' | 'sideDelt' | 'rearDelt' | 'biceps' | 'triceps' | 'forearm'
  | 'abs' | 'obliques' | 'lats' | 'traps' | 'lowerBack' | 'glutes' | 'quads' | 'hamstrings' | 'calves';
export const MUSCLES: Muscle[] = [
  'chest', 'frontDelt', 'sideDelt', 'rearDelt', 'biceps', 'triceps', 'forearm', 'abs', 'obliques',
  'lats', 'traps', 'lowerBack', 'glutes', 'quads', 'hamstrings', 'calves',
];

export type El = { tag: 'path' | 'circle' | 'ellipse' | 'rect' | 'line' | 'text'; a: Record<string, string | number>; text?: string };

export interface Palette {
  bg: string;
  body: [string, string, string];
  bodyFar: [string, string];
  line: string;
  primary: [string, string];
  secondary: [string, string];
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
export const HUMAN: Partial<Palette> = {
  body: ['#9A6240', '#CF8E62', '#F0B890'],
  bodyFar: ['#7F4E31', '#AC7650'],
  line: '#5E3822',
  primary: ['#8A1119', '#D42A33'],
  secondary: ['#E9A94F', '#F8C777'],
};
const HAIR: [number, number][] = [[-0.44, 0.42], [-0.47, 0.76], [-0.2, 0.99], [0.18, 1.0], [0.4, 0.84], [0.44, 0.7], [0.22, 0.8], [-0.04, 0.76], [-0.26, 0.62]];
const HAIR_COLOR = '#2A1B12';
const SHORTS = '#1B1E27';
const SHOE = '#E9E9EC';
export const ROOSTER: Partial<Palette> = {
  body: ['#8F3D1C', '#C4602D', '#EE9A63'],
  bodyFar: ['#74301A', '#A04F26'],
  line: '#5E2812',
  primary: ['#8A1119', '#D42A33'],
  secondary: ['#E9A94F', '#F8C777'],
};

/** Proportions in head units (same as mannequin.ts LEN, plus 3D widths). */
export const LEN = {
  torso: 2.5, shoulderAlong: 2.2, shoulderOut: 0.86, hipOut: 0.44, neck: 0.45,
  upperArm: 1.45, forearm: 1.2, grip: 0.24, thigh: 2.0, calf: 1.75, ankleH: 0.3,
};

// ---------------------------------------------------------------- vectors
export type V2 = { x: number; y: number };
export type V3 = { x: number; y: number; z: number };
export const DEG = Math.PI / 180;
export const v3 = (x: number, y: number, z: number): V3 => ({ x, y, z });
export const vadd = (a: V3, b: V3): V3 => v3(a.x + b.x, a.y + b.y, a.z + b.z);
export const vsub = (a: V3, b: V3): V3 => v3(a.x - b.x, a.y - b.y, a.z - b.z);
export const vmul = (a: V3, k: number): V3 => v3(a.x * k, a.y * k, a.z * k);
export const vdot = (a: V3, b: V3) => a.x * b.x + a.y * b.y + a.z * b.z;
export const vcross = (a: V3, b: V3): V3 => v3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
export const vlen = (a: V3) => Math.hypot(a.x, a.y, a.z);
export const vnorm = (a: V3): V3 => { const l = vlen(a) || 1; return vmul(a, 1 / l); };
export const vlerp = (a: V3, b: V3, t: number): V3 => v3(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t);
/** v - axis*(v.axis), normalised; falls back to `alt` when v is parallel to axis. */
export function vperp(v: V3, axis: V3, alt?: V3): V3 {
  const p = vsub(v, vmul(axis, vdot(v, axis)));
  if (vlen(p) > 1e-4) return vnorm(p);
  if (alt) return vperp(alt, axis);
  return vperp(Math.abs(axis.y) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0), axis);
}
/** Rodrigues rotation of v about unit axis by deg. */
export function vrot(v: V3, axis: V3, deg: number): V3 {
  const c = Math.cos(deg * DEG), s = Math.sin(deg * DEG);
  return vadd(vadd(vmul(v, c), vmul(vcross(axis, v), s)), vmul(axis, vdot(axis, v) * (1 - c)));
}
/** rotate v toward `to` (perpendicular unit) by deg in the plane (v, to). */
const tilt = (v: V3, to: V3, deg: number) => vadd(vmul(v, Math.cos(deg * DEG)), vmul(to, Math.sin(deg * DEG)));
const a2 = (a: V2, b: V2): V2 => ({ x: a.x + b.x, y: a.y + b.y });
const s2 = (a: V2, b: V2): V2 => ({ x: a.x - b.x, y: a.y - b.y });
const m2 = (a: V2, k: number): V2 => ({ x: a.x * k, y: a.y * k });
const d2 = (a: V2, b: V2) => a.x * b.x + a.y * b.y;
const l2 = (a: V2) => Math.hypot(a.x, a.y);

// ---------------------------------------------------------------- camera
export interface Camera {
  yaw: number; pitch: number;   // degrees
  scale: number;                // px per head unit at the target depth
  cx: number; cy: number;       // screen position of `target`
  target: V3;
  dist?: number;                // perspective distance in head units (undefined = orthographic)
}
export interface P2 { x: number; y: number; depth: number; k: number }
export function project(cam: Camera, p: V3): P2 {
  const d = vsub(p, cam.target);
  const cy = Math.cos(cam.yaw * DEG), sy = Math.sin(cam.yaw * DEG);
  const cp = Math.cos(cam.pitch * DEG), sp = Math.sin(cam.pitch * DEG);
  const x1 = d.x * cy - d.z * sy, z1 = d.x * sy + d.z * cy;
  const y2 = d.y * cp - z1 * sp, z2 = d.y * sp + z1 * cp;
  const k = cam.dist ? cam.dist / (cam.dist - z2) : 1;
  return { x: cam.cx + x1 * cam.scale * k, y: cam.cy - y2 * cam.scale * k, depth: z2, k };
}
/** Unit vector from the target toward the camera (world). */
export function viewDir(cam: Camera): V3 {
  const cy = Math.cos(cam.yaw * DEG), sy = Math.sin(cam.yaw * DEG), cp = Math.cos(cam.pitch * DEG), sp = Math.sin(cam.pitch * DEG);
  return v3(cp * sy, sp, cp * cy);
}
/** Unit vector from p toward the camera (perspective aware). */
export function toCam(cam: Camera, p: V3): V3 {
  if (!cam.dist) return viewDir(cam);
  return vnorm(vsub(vadd(cam.target, vmul(viewDir(cam), cam.dist)), p));
}
/** Screen ellipse of the 3D ellipse c + u cos t + v sin t. */
export function ellipse2(cam: Camera, c: V3, u: V3, v: V3) {
  const P = project(cam, c);
  const pu = s2(project(cam, vadd(c, u)), project(cam, vsub(c, u))), pv = s2(project(cam, vadd(c, v)), project(cam, vsub(c, v)));
  const a = m2(pu, 0.5), b = m2(pv, 0.5);
  const A = a.x * a.x + b.x * b.x, B = a.x * a.y + b.x * b.y, C = a.y * a.y + b.y * b.y;
  const tr = (A + C) / 2, df = Math.sqrt(((A - C) / 2) ** 2 + B * B);
  const l1 = tr + df, l2_ = Math.max(0, tr - df);
  const rot = Math.abs(B) < 1e-9 ? (A >= C ? 0 : 90) : Math.atan2(l1 - A, B) / DEG;
  return { cx: P.x, cy: P.y, rx: Math.sqrt(l1), ry: Math.sqrt(l2_), rot, depth: P.depth, k: P.k };
}

// ---------------------------------------------------------------- svg helpers
export const r1 = (x: number) => Math.round(x * 10) / 10;
export function smoothPath(P: V2[], closed = true): string {
  const n = P.length; const g = (i: number) => P[(i + n) % n];
  let d = `M${r1(P[0].x)} ${r1(P[0].y)}`;
  const m = closed ? n : n - 1;
  for (let i = 0; i < m; i++) {
    const p0 = closed ? g(i - 1) : P[Math.max(0, i - 1)], p1 = g(i), p2 = g(i + 1), p3 = closed ? g(i + 2) : P[Math.min(n - 1, i + 2)];
    const c1 = a2(p1, m2(s2(p2, p0), 1 / 6)), c2 = s2(p2, m2(s2(p3, p1), 1 / 6));
    d += `C${r1(c1.x)} ${r1(c1.y)} ${r1(c2.x)} ${r1(c2.y)} ${r1(p2.x)} ${r1(p2.y)}`;
  }
  return d + (closed ? 'Z' : '');
}
export const polyPath = (P: V2[]) => 'M' + P.map(p => `${r1(p.x)} ${r1(p.y)}`).join('L') + 'Z';
export const pathEl = (d: string, fill: string, extra: Record<string, string | number> = {}): El => ({ tag: 'path', a: { d, fill, ...extra } });
export function ellipseEl(e: { cx: number; cy: number; rx: number; ry: number; rot: number }, fill: string, extra: Record<string, string | number> = {}): El {
  const a: Record<string, string | number> = { cx: r1(e.cx), cy: r1(e.cy), rx: r1(e.rx), ry: r1(e.ry), fill, ...extra };
  if (Math.abs(e.rot) > 0.5 && Math.abs(e.rx - e.ry) > 0.3) a.transform = `rotate(${r1(e.rot)} ${r1(e.cx)} ${r1(e.cy)})`;
  return { tag: 'ellipse', a };
}
export function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(x => Math.min(255, Math.round(x * k)));
  return '#' + c.map(x => x.toString(16).padStart(2, '0')).join('');
}
/** Andrew's monotone chain, counter-clockwise. */
export function hull2(P: V2[]): V2[] {
  const p = [...P].sort((a, b) => a.x - b.x || a.y - b.y);
  if (p.length < 3) return p;
  const cr = (o: V2, a: V2, b: V2) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lo: V2[] = [], up: V2[] = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
/** keep at most n roughly evenly spaced points of a closed outline */
function thin<T>(P: T[], n: number): T[] { if (P.length <= n) return P; const out: T[] = []; for (let i = 0; i < n; i++) out.push(P[Math.floor(i * P.length / n)]); return out; }

// ---------------------------------------------------------------- pose
/** One limb: IK (target + pole) or FK angles (deg). */
export interface Limb3 {
  /** IK: wrist-grip (arms) or ankle (legs) target, world. */
  target?: V3;
  /** IK: direction the elbow/knee should point (world). */
  pole?: V3;
  /** FK: flex = forward swing from hanging, abd = sideways, twist = bend-plane roll, bend = elbow/knee flexion. */
  flex?: number; abd?: number; twist?: number; bend?: number;
  /** foot: toe direction (world) for IK legs; ankle angle for FK legs (+ toes up). */
  footDir?: V3; ankle?: number;
}
export interface Pose3 {
  root: V3;             // pelvis centre (hip-joint line), world head units
  heading: number;      // deg about world up, 0 = faces +x
  lean: number;         // + forward, -90 supine, +90 prone
  roll?: number;        // about the spine
  spine?: number;       // upper-back flexion spread over the ribcage (+ = round forward, - = arch)
  neck?: number;        // + chin down
  headTurn?: number;    // + toward the figure's right
  armL: Limb3; armR: Limb3; legL: Limb3; legR: Limb3;
  /** rooster tail fan: feathers sweep from direction a (0 deg) toward b (90 deg), world vectors. */
  tail?: { a: V3; b: V3; len?: number };
}

export const ease = (t: number) => t * t * (3 - 2 * t);
const lerpN = (a: number | undefined, b: number | undefined, t: number) => a === undefined || b === undefined ? (t < 0.5 ? a : b) : a + (b - a) * t;
const lerpV = (a: V3 | undefined, b: V3 | undefined, t: number) => a && b ? vlerp(a, b, t) : (t < 0.5 ? a : b);
function lerpLimb(a: Limb3, b: Limb3, t: number): Limb3 {
  return {
    target: lerpV(a.target, b.target, t), pole: lerpV(a.pole, b.pole, t), footDir: lerpV(a.footDir, b.footDir, t),
    flex: lerpN(a.flex, b.flex, t), abd: lerpN(a.abd, b.abd, t), twist: lerpN(a.twist, b.twist, t), bend: lerpN(a.bend, b.bend, t), ankle: lerpN(a.ankle, b.ankle, t),
  };
}
export function lerpPose3(a: Pose3, b: Pose3, t: number): Pose3 {
  const L = (x: number | undefined, y: number | undefined) => lerpN(x ?? 0, y ?? 0, t)!;
  return {
    root: vlerp(a.root, b.root, t), heading: L(a.heading, b.heading), lean: L(a.lean, b.lean), roll: L(a.roll, b.roll),
    spine: L(a.spine, b.spine), neck: L(a.neck, b.neck), headTurn: L(a.headTurn, b.headTurn),
    armL: lerpLimb(a.armL, b.armL, t), armR: lerpLimb(a.armR, b.armR, t), legL: lerpLimb(a.legL, b.legL, t), legR: lerpLimb(a.legR, b.legR, t),
    tail: a.tail && b.tail ? { a: vlerp(a.tail.a, b.tail.a, t), b: vlerp(a.tail.b, b.tail.b, t), len: lerpN(a.tail.len ?? 1, b.tail.len ?? 1, t) } : a.tail,
  };
}

/** 3D two-bone IK. Returns the middle joint and the reached end point. */
export function ik3(A: V3, T: V3, la: number, lb: number, pole: V3): { mid: V3; end: V3 } {
  const d0 = vsub(T, A);
  const dist = Math.min(Math.max(vlen(d0), Math.abs(la - lb) + 1e-3), la + lb - 1e-3);
  const dn = vnorm(d0);
  const a = (la * la - lb * lb + dist * dist) / (2 * dist);
  const h = Math.sqrt(Math.max(0, la * la - a * a));
  const pv = vperp(pole, dn);
  return { mid: vadd(vadd(A, vmul(dn, a)), vmul(pv, h)), end: vadd(A, vmul(dn, dist)) };
}

// ---------------------------------------------------------------- skeleton
export interface Frame3 { o: V3; up: V3; front: V3; right: V3 }
export interface Side3 {
  sign: 1 | -1;                      // +1 = figure's right
  shoulder: V3; elbow: V3; wrist: V3; grip: V3; knuckle: V3;
  hip: V3; knee: V3; ankle: V3; heel: V3; toe: V3;
  armFront: V3;                      // biceps-side direction (unit, world)
  kneeFront: V3;                     // knee-cap direction
  footDir: V3; footUp: V3;
}
/** torso cross-section: [s along spine, lateral half-width, front half-depth, back half-depth] */
export type TorsoSec = [number, number, number, number];
export const TORSO: TorsoSec[] = [
  [-0.44, 0.6, 0.2, 0.3],
  [-0.2, 0.86, 0.48, 0.6],
  [0.15, 0.88, 0.52, 0.58],
  [0.6, 0.78, 0.46, 0.48],
  [1.1, 0.88, 0.6, 0.52],
  [1.6, 1.0, 0.9, 0.57],
  [2.0, 1.04, 0.86, 0.6],
  [2.33, 0.96, 0.56, 0.56],
  [2.58, 0.48, 0.24, 0.32],
];
export interface Joints3 {
  pelvis: Frame3; chest: Frame3;
  spineAt: (s: number) => Frame3;    // frame on the (bent) spine at s head units above the root
  torsoSurf: (s: number, phi: number, side?: 1 | -1, out?: number) => V3;
  neckBase: V3; atlas: V3; head: Frame3; HS: number; bulk: number;
  L: Side3; R: Side3;
}

function bodyFrame(p: Pose3): Frame3 {
  const h = p.heading * DEG;
  let front = v3(Math.cos(h), 0, -Math.sin(h)), up = v3(0, 1, 0);
  let right = vcross(front, up);
  const l = p.lean;
  [up, front] = [tilt(up, front, l), tilt(front, vmul(up, -1), l)];
  if (p.roll) { front = vrot(front, up, p.roll); right = vrot(right, up, p.roll); }
  return { o: p.root, up, front, right };
}

export interface SolveOpts { roosterMan?: boolean }
export function solve3(p: Pose3, o: SolveOpts = {}): Joints3 {
  const RM = o.roosterMan ?? true;
  const bulk = RM ? 1 : 0.8;
  const pel = bodyFrame(p);
  const sp = p.spine ?? 0;
  const bendAt = (s: number) => sp * Math.min(1, Math.max(0, (s - 0.6) / 1.9));
  const frameAt = (s: number): Frame3 => {
    // integrate the bent spine in 0.1 steps (cheap, ~25 steps max)
    let c = p.root; const step = 0.1;
    if (s <= 0.6) return { o: vadd(c, vmul(pel.up, s)), up: pel.up, front: pel.front, right: pel.right };
    c = vadd(c, vmul(pel.up, 0.6));
    for (let t = 0.6; t < s - 1e-6; t += step) { const ds = Math.min(step, s - t); const a = bendAt(t + ds / 2); c = vadd(c, vmul(tilt(pel.up, pel.front, a), ds)); }
    const a = bendAt(s);
    return { o: c, up: tilt(pel.up, pel.front, a), front: tilt(pel.front, vmul(pel.up, -1), a), right: pel.right };
  };
  const secAt = (s: number) => {
    const T = TORSO; if (s <= T[0][0]) return T[0]; if (s >= T[T.length - 1][0]) return T[T.length - 1];
    for (let i = 1; i < T.length; i++) if (s <= T[i][0]) {
      const k = (s - T[i - 1][0]) / (T[i][0] - T[i - 1][0]); const e = k * k * (3 - 2 * k);
      return T[i - 1].map((v, j) => v + (T[i][j] - v) * e) as TorsoSec;
    }
    return T[T.length - 1];
  };
  const torsoSurf = (s: number, phi: number, side: 1 | -1 = 1, out = 1) => {
    const f = frameAt(s), [, w, fr, bk] = secAt(s);
    const c = Math.cos(phi * DEG), sn = Math.sin(phi * DEG);
    return vadd(f.o, vadd(vmul(f.front, c * (c >= 0 ? fr : bk) * bulk * out), vmul(f.right, side * sn * w * bulk * out)));
  };
  const chest = frameAt(LEN.shoulderAlong);
  const top = frameAt(LEN.torso);
  const neckBase = vadd(top.o, vmul(top.front, 0.02));
  const nk = p.neck ?? 0;
  const neckDir = tilt(top.up, top.front, nk * 0.5);
  const atlas = vadd(neckBase, vmul(neckDir, LEN.neck));
  let hUp = tilt(top.up, top.front, nk), hFront = tilt(top.front, vmul(top.up, -1), nk), hRight = top.right;
  if (p.headTurn) { hFront = vrot(hFront, hUp, -p.headTurn); hRight = vrot(hRight, hUp, -p.headTurn); }
  const HS = RM ? 1.0 : 0.92;  // head = 1/8 of body height
  const head: Frame3 = { o: atlas, up: hUp, front: hFront, right: hRight };

  const side = (sg: 1 | -1, arm: Limb3, leg: Limb3): Side3 => {
    const out = vmul(chest.right, sg);
    const shoulder = vadd(vadd(chest.o, vmul(out, LEN.shoulderOut * (RM ? 1 : 0.9))), vmul(chest.front, -0.04));
    const la = LEN.upperArm, lb = LEN.forearm + LEN.grip;
    let elbow: V3, grip: V3, armFront: V3;
    if (arm.target) {
      const pole = arm.pole ?? vadd(vmul(out, 1), vmul(chest.up, -0.5));
      const r = ik3(shoulder, arm.target, la, lb, pole);
      elbow = r.mid; grip = r.end;
      armFront = vmul(vperp(pole, vnorm(vsub(elbow, shoulder))), -1);
    } else {
      const fl = arm.flex ?? 0, ab = arm.abd ?? 0;
      const d1 = vnorm(vadd(vadd(vmul(chest.up, -Math.cos(fl * DEG) * Math.cos(ab * DEG)), vmul(chest.front, Math.sin(fl * DEG) * Math.cos(ab * DEG))), vmul(out, Math.sin(ab * DEG))));
      let bf = vperp(chest.front, d1, chest.up);
      if (arm.twist) bf = vrot(bf, d1, arm.twist * sg);
      elbow = vadd(shoulder, vmul(d1, la));
      const d2 = tilt(d1, bf, arm.bend ?? 0);
      grip = vadd(elbow, vmul(d2, lb));
      armFront = bf;
    }
    const fdir = vnorm(vsub(grip, elbow));
    const wrist = vadd(elbow, vmul(fdir, LEN.forearm));
    const knuckle = vadd(grip, vmul(fdir, 0.17));

    const hip = vadd(pel.o, vmul(vmul(pel.right, sg), LEN.hipOut));
    let knee: V3, ankle: V3, kneeFront: V3;
    if (leg.target) {
      const pole = leg.pole ?? pel.front;
      const r = ik3(hip, leg.target, LEN.thigh, LEN.calf, pole);
      knee = r.mid; ankle = r.end;
      kneeFront = vperp(pole, vnorm(vsub(knee, hip)));
    } else {
      const fl = leg.flex ?? 0, ab = leg.abd ?? 0, o2 = vmul(pel.right, sg);
      const d1 = vnorm(vadd(vadd(vmul(pel.up, -Math.cos(fl * DEG) * Math.cos(ab * DEG)), vmul(pel.front, Math.sin(fl * DEG) * Math.cos(ab * DEG))), vmul(o2, Math.sin(ab * DEG))));
      let kf = vperp(pel.front, d1, vmul(pel.up, -1));
      if (leg.twist) kf = vrot(kf, d1, leg.twist * sg);
      knee = vadd(hip, vmul(d1, LEN.thigh));
      ankle = vadd(knee, vmul(tilt(d1, vmul(kf, -1), leg.bend ?? 0), LEN.calf));
      kneeFront = kf;
    }
    const calfDir = vnorm(vsub(ankle, knee));
    let footDir: V3;
    if (leg.footDir) footDir = vperp(leg.footDir, calfDir, kneeFront);
    else { const kf = vperp(kneeFront, calfDir, pel.front); footDir = vnorm(tilt(kf, vmul(calfDir, -1), leg.ankle ?? 0)); }
    if (leg.footDir) footDir = vnorm(leg.footDir);
    const footUp = vperp(vmul(calfDir, -1), footDir, v3(0, 1, 0));
    const heel = vadd(vadd(ankle, vmul(footDir, -0.12)), vmul(footUp, -0.13));
    const toe = vadd(vadd(ankle, vmul(footDir, 0.68)), vmul(footUp, -0.15));
    return { sign: sg, shoulder, elbow, wrist, grip, knuckle, hip, knee, ankle, heel, toe, armFront, kneeFront, footDir, footUp };
  };
  return {
    pelvis: pel, chest, spineAt: frameAt, torsoSurf, neckBase, atlas, head, HS, bulk,
    R: side(1, p.armR, p.legR), L: side(-1, p.armL, p.legL),
  };
}

// ---------------------------------------------------------------- figure geometry
/** limb station: [u along 0..1, front radius, back radius, lateral radius] (head units, rooster-man bulk) */
type St = [number, number, number, number];
const LIMB: Record<string, { st: St[]; cap: [number, number] }> = {
  upperArm: { cap: [0.2, 0.13], st: [[0, 0.34, 0.34, 0.33], [0.22, 0.31, 0.32, 0.3], [0.5, 0.3, 0.3, 0.26], [0.8, 0.24, 0.24, 0.22], [1, 0.19, 0.19, 0.18]] },
  forearm: { cap: [0.14, 0.08], st: [[0, 0.22, 0.22, 0.21], [0.25, 0.27, 0.26, 0.24], [0.62, 0.2, 0.18, 0.17], [1, 0.14, 0.13, 0.13]] },
  thigh: { cap: [0.2, 0.32], st: [[0, 0.5, 0.54, 0.5], [0.25, 0.62, 0.56, 0.56], [0.55, 0.57, 0.48, 0.5], [0.82, 0.45, 0.38, 0.4], [1, 0.33, 0.32, 0.31]] },
  calf: { cap: [0.22, 0.12], st: [[0, 0.3, 0.3, 0.29], [0.22, 0.27, 0.45, 0.33], [0.5, 0.22, 0.37, 0.27], [0.8, 0.16, 0.2, 0.17], [1, 0.13, 0.14, 0.13]] },
  neck: { cap: [0.04, 0.08], st: [[0, 0.34, 0.4, 0.4], [1, 0.3, 0.34, 0.33]] },
  hand: { cap: [0.04, 0.1], st: [[0, 0.15, 0.15, 0.17], [0.55, 0.2, 0.2, 0.23], [1, 0.17, 0.17, 0.2]] },
  foot: { cap: [0.1, 0.12], st: [[0, 0.17, 0.13, 0.17], [0.45, 0.2, 0.13, 0.21], [1, 0.14, 0.08, 0.15]] },
};

/** muscles: placed on a segment's surface. phi: 0 = segment front, +90 = outer side, 180 = back. */
interface MDef { m: Muscle; seg: 'torso' | 'upperArm' | 'forearm' | 'thigh' | 'calf'; u: [number, number]; phi: number; half: number; frame?: 'body'; both?: boolean }
const SEG_LINES: Record<string, [number, number, number][]> = {
  upperArm: [[62, 0.2, 0.85], [128, 0.2, 0.85]],
  forearm: [[70, 0.12, 0.8], [-60, 0.12, 0.7]],
  thigh: [[40, 0.45, 0.92], [-28, 0.5, 0.95]],
  calf: [[155, 0.18, 0.65], [35, 0.2, 0.7]],
};
const MDEFS: MDef[] = [
  { m: 'chest', seg: 'torso', u: [1.28, 2.22], phi: 36, half: 34, both: true },
  { m: 'abs', seg: 'torso', u: [0.3, 1.42], phi: 0, half: 24 },
  { m: 'obliques', seg: 'torso', u: [0.35, 1.25], phi: 70, half: 17, both: true },
  { m: 'lats', seg: 'torso', u: [1.0, 2.05], phi: 112, half: 22, both: true },
  { m: 'traps', seg: 'torso', u: [2.0, 2.62], phi: 150, half: 26, both: true },
  { m: 'lowerBack', seg: 'torso', u: [0.25, 1.0], phi: 162, half: 15, both: true },
  { m: 'glutes', seg: 'torso', u: [-0.38, 0.28], phi: 145, half: 30, both: true },
  { m: 'frontDelt', seg: 'upperArm', u: [-0.1, 0.36], phi: 22, half: 40, frame: 'body' },
  { m: 'sideDelt', seg: 'upperArm', u: [-0.12, 0.34], phi: 95, half: 36, frame: 'body' },
  { m: 'rearDelt', seg: 'upperArm', u: [-0.1, 0.36], phi: 165, half: 36, frame: 'body' },
  { m: 'biceps', seg: 'upperArm', u: [0.26, 0.9], phi: 0, half: 48 },
  { m: 'triceps', seg: 'upperArm', u: [0.2, 0.92], phi: 180, half: 56 },
  { m: 'forearm', seg: 'forearm', u: [0.05, 0.66], phi: 0, half: 80 },
  { m: 'quads', seg: 'thigh', u: [0.1, 0.92], phi: 0, half: 62 },
  { m: 'hamstrings', seg: 'thigh', u: [0.18, 0.9], phi: 180, half: 52 },
  { m: 'calves', seg: 'calf', u: [0.05, 0.62], phi: 180, half: 58 },
];

const HEAD = { c: [0.03, 0.45] as [number, number], r: [0.5, 0.5, 0.42] as [number, number, number] };
const COMB_BIG: [number, number][] = [[-0.34, 0.8], [-0.46, 1.1], [-0.28, 1.08], [-0.26, 1.36], [-0.08, 1.14], [0.0, 1.42], [0.14, 1.16], [0.28, 1.2], [0.28, 0.98], [0.36, 0.88], [0.0, 0.88]];
/** gentle rounded comb: three low lobes */
const COMB_SOFT: [number, number][] = [[-0.32, 0.82], [-0.38, 0.98], [-0.26, 1.06], [-0.16, 1.02], [-0.06, 1.14], [0.06, 1.06], [0.16, 1.12], [0.27, 1.0], [0.34, 0.9], [0.24, 0.84], [0.0, 0.9]];
const COMB: [number, number][] = [[-0.3, 0.86], [-0.36, 1.07], [-0.2, 1.04], [-0.1, 1.2], [0.03, 1.07], [0.14, 1.18], [0.22, 1.0], [0.33, 0.96], [0.3, 0.84], [0.0, 0.92]];
const LIGHT: V2 = (() => { const l = Math.hypot(-0.45, -0.9); return { x: -0.45 / l, y: -0.9 / l }; })();

// ---------------------------------------------------------------- draw items / props
/** Anything sortable: body parts and equipment. */
export interface Item {
  els: El[];
  depth: number;                 // camera-space depth (larger = nearer)
  samples?: V3[];                // world points used for occlusion tests against occluders
  occluder?: Occluder;           // this item hides what lies behind it (bench pad, torso)
  rank?: number;                 // occluder draw rank (lower first)
  first?: boolean;               // floor shadows etc.
  label?: string;
}
export type Occluder =
  | { kind: 'box'; min: V3; max: V3 }
  | { kind: 'fn'; inside: (p: V3) => boolean; reach: number };

function rayHits(o: Occluder, p: V3, d: V3): boolean {
  if (o.kind === 'box') {
    let t0 = 1e-3, t1 = 50;
    for (const k of ['x', 'y', 'z'] as const) {
      if (Math.abs(d[k]) < 1e-9) { if (p[k] < o.min[k] || p[k] > o.max[k]) return false; continue; }
      let a = (o.min[k] - p[k]) / d[k], b = (o.max[k] - p[k]) / d[k];
      if (a > b) [a, b] = [b, a];
      t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) return false;
    }
    return true;
  }
  for (let t = 0.06; t < o.reach; t += 0.1) if (o.inside(vadd(p, vmul(d, t)))) return true;
  return false;
}

/** Order items: shadows, then for each occluder (by rank) the items it hides followed by itself, then the rest; depth sorted inside each slot. */
export function orderItems(items: Item[], cam: Camera): El[] {
  const occ = items.filter(i => i.occluder).sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0));
  const slots = new Map<Item, Item[]>(); occ.forEach(o => slots.set(o, []));
  const rest: Item[] = [], first: Item[] = [];
  for (const it of items) {
    if (it.occluder) continue;
    if (it.first) { first.push(it); continue; }
    let slot: Item | undefined;
    for (const o of occ) {
      if ((it.samples ?? []).some(p => rayHits(o.occluder!, p, toCam(cam, p)))) { slot = o; break; }
    }
    (slot ? slots.get(slot)! : rest).push(it);
  }
  const by = (a: Item, b: Item) => a.depth - b.depth;
  const out: El[] = [];
  for (const f of first) out.push(...f.els);
  for (const o of occ) { for (const it of slots.get(o)!.sort(by)) out.push(...it.els); out.push(...o.els); }
  for (const it of rest.sort(by)) out.push(...it.els);
  return out;
}

export interface FigureOpts {
  primary?: Muscle[];
  secondary?: Muscle[];
  roosterMan?: boolean;      // default true (orange skin, big comb, tail)
  colors?: Partial<Palette>;
  tail?: boolean;            // default = roosterMan and not human
  /** filled during the render: where the head is on screen (for a photo overlay) */
  headOut?: { x: number; y: number; r: number; rot: number };
  human?: boolean;           // default true: human head and skin instead of the rooster
  /** Equipment hook: receives the solved joints, returns 3D-sorted items. */
  props?: (j: Joints3, cam: Camera) => Item[];
  /** camera (renderFigure3 only); default DEFAULT_CAMERA */
  camera?: Camera;
  /** draw the near chest tint above the near arm (default true) */
  liftChest?: boolean;
}

type Pt = { p: V2; c: V2 };
const tone = (pts: Pt[], k: number, s: number): V2[] => pts.map(({ p, c }) => a2(a2(c, m2(s2(p, c), k)), m2(LIGHT, s)));

/** Build the figure + props and return depth-ordered SVG elements. */
/** Default three-quarter camera for the 600 x 720 frame (see poses3d.ts FRAME3). */
export const DEFAULT_CAMERA: Camera = { yaw: 23, pitch: 7, scale: 63, cx: 292, cy: 392, target: v3(1.3, 2.4, 0), dist: 17 };

/** Stable app entry: pose -> SVG element descriptors. opts.camera defaults to DEFAULT_CAMERA. */
export function renderFigure3(pose: Pose3, opts: FigureOpts = {}): El[] {
  const cam = opts.camera ?? DEFAULT_CAMERA;
  return orderItems(figureItems(pose, cam, opts), cam);
}

export function figureItems(pose: Pose3, cam: Camera, opts: FigureOpts = {}): Item[] {
  const RM = opts.roosterMan ?? true;
  const HUM = opts.human ?? true;
  const C: Palette = { ...PALETTE, ...(RM ? (HUM ? HUMAN : ROOSTER) : {}), ...(opts.colors ?? {}) };
  const j = solve3(pose, { roosterMan: RM });
  const B = j.bulk;
  const prim = new Set(opts.primary ?? []), sec = new Set(opts.secondary ?? []);
  const P = (p: V3) => project(cam, p);
  const V = (p: V3): V2 => { const q = P(p); return { x: q.x, y: q.y }; };
  const items: Item[] = [];
  const lw = r1(0.03 * cam.scale);
  const lifted: El[] = [];
  // which side of the body is far from the camera
  const farSide: 1 | -1 = P(j.R.shoulder).depth + P(j.R.hip).depth < P(j.L.shoulder).depth + P(j.L.hip).depth ? 1 : -1;

  // ----- muscle patch on a generic surface
  const musclePatch = (surf: (u: number, phi: number) => V3, axisMid: V3, F: V3, O: V3, d: MDef, uScale: number, far: boolean, hwPx: number): El[] => {
    const col = prim.has(d.m) ? C.primary : sec.has(d.m) ? C.secondary : null;
    if (!col) return [];
    const v = toCam(cam, axisMid);
    const phiV = Math.atan2(vdot(v, O), vdot(v, F)) / DEG;
    let lo = d.phi - d.half, hi = d.phi + d.half;
    const shift = Math.round((phiV - d.phi) / 360) * 360; lo += shift; hi += shift;
    const vis = 90 - 14;
    lo = Math.max(lo, phiV - vis); hi = Math.min(hi, phiV + vis);
    if (hi - lo < 14) return [];
    const um = (d.u[0] + d.u[1]) / 2 * uScale, uh = (d.u[1] - d.u[0]) / 2 * uScale, pm = (lo + hi) / 2, ph = (hi - lo) / 2;
    const pts: V2[] = [];
    for (let i = 0; i < 10; i++) { const t = (i / 10) * 2 * Math.PI; pts.push(V(surf(um + uh * Math.cos(t), pm + ph * Math.sin(t)))); }
    const c = m2(pts.reduce((s, q) => a2(s, q), { x: 0, y: 0 }), 1 / pts.length);
    const pp = pts.map(p => ({ p, c }));
    const sh = (h: string, k: number) => far ? shade(h, k) : h;
    return [pathEl(smoothPath(pts), sh(col[0], 0.85)), pathEl(smoothPath(tone(pp, 0.78, 0.12 * hwPx)), sh(col[1], 0.88))];
  };

  // ----- generic segment (limbs, neck, hands, feet)
  const segment = (name: string, A: V3, Bp: V3, F0: V3, outward: V3, far: boolean, label: string, muscles: MDef[] = [], bodyFront?: V3, sampleU = [0.35, 0.6, 0.85], openStart = false, cloth?: { u0: number; u1: number; fill: string }) => {
    const L = LIMB[name];
    const ax = vnorm(vsub(Bp, A)), len = vlen(vsub(Bp, A));
    const F = vperp(F0, ax);
    let O = vcross(ax, F); if (vdot(O, outward) < 0) O = vmul(O, -1);
    const rings: V2[][] = [], centers: V2[] = [];
    const rAt = (u: number) => {
      const st = L.st; if (u <= st[0][0]) return st[0]; if (u >= st[st.length - 1][0]) return st[st.length - 1];
      for (let i = 1; i < st.length; i++) if (u <= st[i][0]) { const k = (u - st[i - 1][0]) / (st[i][0] - st[i - 1][0]); return st[i - 1].map((v, q) => v + (st[i][q] - v) * k) as St; }
      return st[st.length - 1];
    };
    const surf = (u: number, phi: number, out = 1.0, Fv = F, Ov = O) => {
      const [, rf, rb, rl] = rAt(Math.min(1, Math.max(0, u)));
      const c = Math.cos(phi * DEG), s = Math.sin(phi * DEG);
      return vadd(vlerp(A, Bp, u), vadd(vmul(Fv, c * (c >= 0 ? rf : rb) * B * out), vmul(Ov, s * rl * B * out)));
    };
    for (const [u] of L.st) {
      const ring: V2[] = [];
      for (let i = 0; i < 12; i++) ring.push(V(surf(u, i * 30)));
      rings.push(ring);
      centers.push(V(vlerp(A, Bp, u)));
    }
    const pa = P(A), pb = P(Bp);
    const fore = Math.min(1, l2(s2(pb, pa)) / Math.max(1e-6, len * cam.scale * (pa.k + pb.k) / 2));
    const pts = sweepOutline(rings, centers, L.cap[0] * B * cam.scale * pa.k, L.cap[1] * B * cam.scale * pb.k, fore);
    const hw = (L.st.reduce((s, x) => s + x[1] + x[2], 0) / L.st.length / 2) * B * cam.scale * (pa.k + pb.k) / 2;
    const els: El[] = [];
    const [shd, base] = far ? C.bodyFar : [C.body[0], C.body[1]];
    const stroke = { stroke: C.line, 'stroke-width': lw, 'stroke-opacity': far ? 0.45 : 0.55 };
    if (openStart && !pts.hull) {
      // attached to the torso: no outline across the root, so the joint blends into the body
      els.push(pathEl(smoothPath(pts.map(q => q.p)), shd));
      els.push(pathEl(smoothPath(pts.slice(0, -4).map(q => q.p), false), 'none', stroke));
    } else els.push(pathEl(smoothPath(pts.map(q => q.p)), shd, stroke));
    els.push(pathEl(smoothPath(tone(pts, 0.84, 0.16 * hw)), base));
    if (!far) els.push(pathEl(smoothPath(tone(pts, 0.48, 0.42 * hw)), C.body[2], { opacity: 0.55 }));
    for (const d of muscles) {
      let Fv = F, Ov = O;
      if (d.frame === 'body' && bodyFront) { Fv = vperp(bodyFront, ax); Ov = vcross(ax, Fv); if (vdot(Ov, outward) < 0) Ov = vmul(Ov, -1); }
      els.push(...musclePatch((u, ph) => surf(u, ph, 1.0, Fv, Ov), vlerp(A, Bp, 0.5), Fv, Ov, d, 1, far, hw));
    }
    // clothes over the skin (shorts, shoes)
    if (cloth) {
      const us = [0, 1, 2, 3, 4].map(i => cloth.u0 + (cloth.u1 - cloth.u0) * i / 4);
      const rr2 = us.map(u => Array.from({ length: 12 }, (_, i) => V(surf(u, i * 30, 1.07))));
      const cc2 = us.map(u => V(vlerp(A, Bp, u)));
      const cp = sweepOutline(rr2, cc2, 0.01 * cam.scale * pa.k, 0.01 * cam.scale * pb.k, fore);
      els.push(pathEl(smoothPath(cp.map(q => q.p)), cloth.fill, { stroke: shade(cloth.fill, 0.55), 'stroke-width': lw, 'stroke-opacity': 0.8 }));
      els.push(pathEl(smoothPath(tone(cp, 0.84, 0.16 * hw)), shade(cloth.fill, 1.3), { opacity: 0.85 }));
    }
    // muscle definition lines along the limb, only where the surface faces the camera
    if (RM && !far) {
      const vcam = toCam(cam, vlerp(A, Bp, 0.5));
      for (const [phi, u0, u1] of SEG_LINES[name] ?? []) {
        const n = vadd(vmul(F, Math.cos(phi * DEG)), vmul(O, Math.sin(phi * DEG)));
        if (vdot(n, vcam) < 0.35) continue;
        const pts3 = [0, 1, 2, 3].map(i => V(surf(u0 + (u1 - u0) * i / 3, phi, 1.0)));
        els.push(pathEl(smoothPath(pts3, false), 'none', { stroke: C.line, 'stroke-width': r1(0.04 * cam.scale), 'stroke-linecap': 'round', opacity: 0.4 }));
      }
    }
    const mid = vlerp(A, Bp, 0.5);
    const rr = (L.st[0][3] + L.st[L.st.length - 1][3]) / 2 * B;
    const samples = sampleU.map(u => { const q = vlerp(A, Bp, u); return vadd(q, vmul(toCam(cam, q), rr * 0.8)); });
    items.push({ els, depth: P(mid).depth, samples, label });
  };

  const tinted = (seg: MDef['seg']) => MDEFS.filter(d => d.seg === seg && (prim.has(d.m) || sec.has(d.m)));

  // ----- limbs
  for (const s of [j.L, j.R]) {
    const far = s.sign === farSide;
    const out = vmul(j.chest.right, s.sign);
    const tag = s.sign > 0 ? 'R' : 'L';
    segment('upperArm', s.shoulder, s.elbow, s.armFront, out, far, 'upperArm' + tag, tinted('upperArm'), j.chest.front, undefined, true);
    segment('forearm', s.elbow, s.wrist, s.armFront, out, far, 'forearm' + tag, tinted('forearm'));
    segment('hand', s.wrist, s.knuckle, s.armFront, out, far, 'hand' + tag);
    const outL = vmul(j.pelvis.right, s.sign);
    segment('thigh', s.hip, s.knee, s.kneeFront, outL, far, 'thigh' + tag, tinted('thigh'), undefined, [0.4, 0.65, 0.9], true, RM ? { u0: 0, u1: 0.45, fill: SHORTS } : undefined);
    segment('calf', s.knee, s.ankle, s.kneeFront, outL, far, 'calf' + tag, tinted('calf'));
    segment('foot', s.heel, s.toe, s.footUp, outL, far, 'foot' + tag, [], undefined, undefined, false, RM ? { u0: 0, u1: 1, fill: SHOE } : undefined);
  }
  // ----- neck
  segment('neck', vsub(j.neckBase, vmul(j.head.up, 0.15)), vadd(j.atlas, vmul(j.head.up, 0.1)), j.head.front, j.head.right, false, 'neck');

  // ----- torso (loft through cross-sections)
  {
    const rings: V2[][] = [], centers: V2[] = [];
    for (const [s] of TORSO) {
      const ring: V2[] = [];
      for (let i = 0; i < 16; i++) ring.push(V(j.torsoSurf(s, i * 22.5)));
      rings.push(ring); centers.push(V(j.spineAt(s).o));
    }
    const pa = P(j.spineAt(TORSO[0][0]).o), pb = P(j.spineAt(TORSO[TORSO.length - 1][0]).o);
    const lenT = TORSO[TORSO.length - 1][0] - TORSO[0][0];
    const fore = Math.min(1, l2(s2(pb, pa)) / (lenT * cam.scale * (pa.k + pb.k) / 2));
    const pts = sweepOutline(rings, centers, 0.24 * cam.scale * pa.k, 0.14 * cam.scale * pb.k, fore);
    const hw = 0.8 * B * cam.scale;
    const els: El[] = [];
    els.push(pathEl(smoothPath(pts.map(q => q.p)), C.body[0], { stroke: C.line, 'stroke-width': lw, 'stroke-opacity': 0.55 }));
    els.push(pathEl(smoothPath(tone(pts, 0.86, 0.14 * hw)), C.body[1]));
    els.push(pathEl(smoothPath(tone(pts, 0.52, 0.36 * hw)), C.body[2], { opacity: 0.5 }));
    for (const d of tinted('torso')) for (const sg of (d.both ? [1, -1] : [1]) as (1 | -1)[]) {
      const mid = j.spineAt((d.u[0] + d.u[1]) / 2);
      const surf = (u: number, phi: number) => j.torsoSurf(u, phi, sg, 1.0);
      const O = vmul(mid.right, sg);
      // the working chest is the point of the picture: the near pec's sternal half is also drawn above the near
      // arm, so it stays readable when the arm stands in front of it (lockout)
      els.push(...musclePatch(surf, mid.o, mid.front, O, d, 1, false, hw * 0.6));
      if (d.m === 'chest' && sg !== farSide && (opts.liftChest ?? true)) lifted.push(...musclePatch(surf, mid.o, mid.front, O, { ...d, u: [1.18, 2.02], phi: 30, half: 32 }, 1, false, hw * 0.5));
    }
    if (RM) { // rooster-man definition lines (only where the surface faces the camera)
      const line = (pts3: V3[], w: number, op: number) => {
        const midp = pts3[Math.floor(pts3.length / 2)];
        const sMid = j.spineAt(0); void sMid;
        const v = toCam(cam, midp);
        // facing test: normal ~ direction from spine axis to the point
        const ax = j.spineAt(1.2);
        const n = vperp(vsub(midp, ax.o), ax.up);
        if (vdot(n, v) < 0.25) return;
        els.push(pathEl(smoothPath(pts3.map(V), false), 'none', { stroke: C.line, 'stroke-width': r1(w * cam.scale), 'stroke-linecap': 'round', opacity: op }));
      };
      const arc = (s0: number, s1: number, p0: number, p1: number, n = 4, sg: 1 | -1 = 1) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return j.torsoSurf(s0 + (s1 - s0) * t, p0 + (p1 - p0) * t, sg, 1.0); });
      line(arc(0.35, 1.4, 0, 0), 0.05, 0.55);
      for (const s of [0.62, 0.92, 1.2]) line(arc(s, s + 0.03, -20, 20, 3), 0.045, 0.5);
      for (const sg of [1, -1] as const) line([j.torsoSurf(1.5, 4, sg), j.torsoSurf(1.44, 30, sg), j.torsoSurf(1.55, 58, sg)], 0.05, 0.55);
    }
    if (RM) { // shorts on the pelvis
      const ss = [0, 1, 2, 3, 4].map(i => TORSO[0][0] + (0.3 - TORSO[0][0]) * i / 4);
      const rr3 = ss.map(s => Array.from({ length: 16 }, (_, i) => V(j.torsoSurf(s, i * 22.5, 1, 1.06))));
      const cc3 = ss.map(s => V(j.spineAt(s).o));
      const sp = sweepOutline(rr3, cc3, 0.1 * cam.scale * pa.k, 0.02 * cam.scale * pb.k, fore);
      els.push(pathEl(smoothPath(sp.map(q => q.p)), SHORTS, { stroke: shade(SHORTS, 0.55), 'stroke-width': lw, 'stroke-opacity': 0.8 }));
      els.push(pathEl(smoothPath(tone(sp, 0.84, 0.16 * hw)), shade(SHORTS, 1.3), { opacity: 0.85 }));
    }
    const inside = (q: V3) => {
      // local coords against the pelvis frame (spine bend ignored for the test)
      const d = vsub(q, j.pelvis.o); const s = vdot(d, j.pelvis.up);
      if (s < TORSO[0][0] || s > TORSO[TORSO.length - 1][0]) return false;
      const f = j.spineAt(s); const dd = vsub(q, f.o);
      const lat = vdot(dd, f.right), fr = vdot(dd, f.front);
      const T = TORSO; let sec = T[0];
      for (let i = 1; i < T.length; i++) if (s <= T[i][0]) { const k = (s - T[i - 1][0]) / (T[i][0] - T[i - 1][0]); sec = T[i - 1].map((v, q2) => v + (T[i][q2] - v) * k) as TorsoSec; break; }
      const [, w, ff, bb] = sec;
      return (lat / (w * B)) ** 2 + (fr / ((fr >= 0 ? ff : bb) * B)) ** 2 < 0.92;
    };
    items.push({ els, depth: P(j.spineAt(1.2).o).depth, occluder: { kind: 'fn', inside, reach: 3.5 }, rank: 10, label: 'torso' });
    if (lifted.length) {
      const near = farSide > 0 ? j.L : j.R;
      items.push({ els: lifted, depth: P(vlerp(near.shoulder, near.elbow, 0.5)).depth + 0.02, label: 'chestTint' });
    }
  }

  // ----- head
  {
    const HS = j.HS, h = j.head;
    const H = (x: number, y: number, z = 0) => vadd(h.o, vadd(vmul(h.front, x * HS), vadd(vmul(h.up, y * HS), vmul(h.right, z * HS))));
    const hc = H(HEAD.c[0], HEAD.c[1]);
    const R = HEAD.r.map(r => r * HS);
    const pts: V2[] = [];
    for (let a = 0; a < 8; a++) for (let b = 1; b < 8; b++) {
      const th = (a / 8) * 2 * Math.PI, ph = (b / 8) * Math.PI;
      pts.push(V(vadd(hc, vadd(vmul(h.front, R[0] * Math.sin(ph) * Math.cos(th)), vadd(vmul(h.right, R[2] * Math.sin(ph) * Math.sin(th)), vmul(h.up, R[1] * Math.cos(ph)))))));
    }
    pts.push(V(vadd(hc, vmul(h.up, R[1]))), V(vadd(hc, vmul(h.up, -R[1]))));
    const hullP = thin(hull2(pts), 18);
    const pc = V(hc);
    if (opts.headOut) { const up = V(vadd(hc, h.up)); opts.headOut.x = pc.x; opts.headOut.y = pc.y; opts.headOut.r = R[0] * cam.scale * P(hc).k; opts.headOut.rot = Math.atan2(up.x - pc.x, -(up.y - pc.y)) / DEG; }
    const hp = hullP.map(p => ({ p, c: pc }));
    const hw = R[0] * cam.scale * P(hc).k;
    const els: El[] = [
      pathEl(smoothPath(hullP), C.body[0], { stroke: C.line, 'stroke-width': lw, 'stroke-opacity': 0.7 }),
      pathEl(smoothPath(tone(hp, 0.86, 0.15 * hw)), C.body[1]),
      pathEl(smoothPath(tone(hp, 0.5, 0.4 * hw)), C.body[2], { opacity: 0.55 }),
    ];
    // surface features: ear + eye per side, only when facing the camera
    const surfPt = (x: number, y: number, sg: 1 | -1) => {
      const lx = (x - HEAD.c[0]) / HEAD.r[0], ly = (y - HEAD.c[1]) / HEAD.r[1];
      const lz = Math.sqrt(Math.max(0, 1 - lx * lx - ly * ly));
      const p = H(x, y, sg * lz * HEAD.r[2]);
      const n = vnorm(vadd(vmul(h.front, lx / R[0]), vadd(vmul(h.up, ly / R[1]), vmul(h.right, sg * lz / R[2]))));
      return { p, n };
    };
    const late: El[] = [];
    for (const sg of [1, -1] as const) {
      const ear = surfPt(-0.04, 0.42, sg);
      const ve = vdot(ear.n, toCam(cam, ear.p));
      if (ve > 0.15) {
        const u = vperp(h.up, ear.n), w = vcross(ear.n, u);
        els.push(ellipseEl(ellipse2(cam, ear.p, vmul(u, 0.11 * HS), vmul(w, 0.07 * HS)), C.body[0], { opacity: 0.55 }));
      }
      const eye = surfPt(0.26, 0.52, sg);
      const vv = vdot(eye.n, toCam(cam, eye.p));
      if (vv > 0.12) {
        const u = vperp(h.up, eye.n), w = vcross(eye.n, u);
        if (RM && !HUM) late.push(ellipseEl(ellipse2(cam, eye.p, vmul(u, 0.085 * HS), vmul(w, 0.085 * HS)), '#F2A93B'));
        if (HUM) late.push(ellipseEl(ellipse2(cam, vadd(eye.p, vmul(eye.n, 0.005)), vmul(u, 0.075 * HS), vmul(w, 0.1 * HS)), '#F4F1EA'));
        late.push(ellipseEl(ellipse2(cam, vadd(eye.p, vmul(eye.n, 0.01)), vmul(u, 0.055 * HS), vmul(w, 0.055 * HS)), C.ink));
        if (HUM) {
          const b0 = surfPt(0.22, 0.64, sg), b1 = surfPt(0.4, 0.62, sg);
          late.push(pathEl(smoothPath([V(b0.p), V(b1.p)], false), 'none', { stroke: HAIR_COLOR, 'stroke-width': r1(0.06 * cam.scale), 'stroke-linecap': 'round', opacity: 0.9 }));
          const m0 = surfPt(0.4, 0.2, sg), m1 = surfPt(0.46, 0.2, sg);
          if (vdot(m0.n, toCam(cam, m0.p)) > 0.2) late.push(pathEl(smoothPath([V(m0.p), V(m1.p)], false), 'none', { stroke: '#7A3B2C', 'stroke-width': r1(0.05 * cam.scale), 'stroke-linecap': 'round', opacity: 0.85 }));
        }
      }
    }
    if (HUM) {
      const hair = HAIR.map(([x, y]) => V(H(x, y)));
      els.push(pathEl(smoothPath(hair), HAIR_COLOR));
    } else {
    // comb (sagittal plane), beak (little pyramid), wattle
    const comb = (RM ? COMB_SOFT : COMB).map(([x, y]) => V(H(x, y)));
    const cc = m2(comb.reduce((s, q) => a2(s, q), { x: 0, y: 0 }), 1 / comb.length);
    els.push(pathEl(smoothPath(comb), RM ? '#A8121C' : C.yellowDeep));
    els.push(pathEl(smoothPath(tone(comb.map(p => ({ p, c: cc })), 0.8, 0.05 * cam.scale)), RM ? '#E0303A' : C.yellow));
    const beak = hull2([H(0.45, 0.43), H(0.45, 0.25), H(0.43, 0.34, 0.12), H(0.43, 0.34, -0.12), H(0.75, 0.33)].map(V));
    els.push(pathEl(polyPath(beak), RM ? '#FFC93C' : C.yellowDeep, { stroke: RM ? '#D99A1E' : '#B99500', 'stroke-width': r1(lw * 0.8), 'stroke-linejoin': 'round' }));
    const wat = (RM ? [[0.42, 0.24], [0.5, 0.0], [0.42, -0.1], [0.33, 0.08]] : [[0.42, 0.22], [0.5, 0.05], [0.43, -0.02], [0.37, 0.12]]).map(([x, y]) => V(H(x, y)));
    els.push(pathEl(smoothPath(wat), RM ? '#D42A33' : C.primary[1]));
    }
    els.push(...late);
    items.push({ els, depth: P(hc).depth, samples: [vadd(hc, vmul(toCam(cam, hc), R[0] * 0.8))], label: 'head' });
  }

  // ----- rooster tail
  if ((opts.tail ?? (RM && !HUM)) && RM) {
    const base = j.torsoSurf(0.2, 180, 1, 0.85);
    const ta = pose.tail?.a ?? vmul(j.pelvis.front, -1), tb = pose.tail?.b ?? j.pelvis.up;
    const A = vnorm(ta), Bv = vperp(tb, A);
    const nrmFan = vnorm(vcross(A, Bv));
    const k = pose.tail?.len ?? 1;
    const els: El[] = []; const samples: V3[] = [];
    const feather = (th: number, Lf: number, wd: number, droop: number, c1: string, c2: string) => {
      const d = vnorm(vadd(vmul(A, Math.cos(th * DEG)), vmul(Bv, Math.sin(th * DEG))));
      const wv = vnorm(vcross(d, nrmFan));
      const tip = vadd(vadd(base, vmul(d, Lf * k)), v3(0, -droop * k, 0));
      const m = vadd(base, vmul(d, Lf * k * 0.55));
      const q = [base, vadd(m, vmul(wv, wd * k)), tip, vadd(m, vmul(wv, -wd * k))].map(V);
      els.push(pathEl(`M${r1(q[0].x)} ${r1(q[0].y)}Q${r1(q[1].x)} ${r1(q[1].y)} ${r1(q[2].x)} ${r1(q[2].y)}Q${r1(q[3].x)} ${r1(q[3].y)} ${r1(q[0].x)} ${r1(q[0].y)}Z`, c1));
      const m2_ = vadd(base, vmul(d, Lf * k * 0.5)), tip2 = vadd(vadd(base, vmul(d, Lf * k * 0.9)), v3(0, -droop * 0.9 * k, 0));
      const qa = V(vadd(m2_, vmul(wv, wd * 0.45 * k))), qb = V(tip2), q0 = V(base);
      els.push(pathEl(`M${r1(q0.x)} ${r1(q0.y)}Q${r1(qa.x)} ${r1(qa.y)} ${r1(qb.x)} ${r1(qb.y)}`, 'none', { stroke: c2, 'stroke-width': r1(0.07 * cam.scale), 'stroke-linecap': 'round', opacity: 0.75 }));
      samples.push(vlerp(base, tip, 0.7));
    };
    feather(8, 3.4, 0.6, 1.5, '#12261D', '#3E8C68');
    feather(24, 3.8, 0.68, 1.1, '#1B3A2B', '#4FA77C');
    feather(42, 3.6, 0.62, 0.8, '#7A3417', '#D9803F');
    feather(60, 3.2, 0.58, 0.6, '#1F4A36', '#58B78A');
    feather(76, 2.7, 0.52, 0.4, '#B14A1D', '#F0A05A');
    items.push({ els, depth: P(vadd(base, vmul(A, 1.5))).depth, samples, label: 'tail' });
  }

  if (opts.props) items.push(...opts.props(j, cam));
  return items;
}

/**
 * Silhouette of a swept shape: side extremes of each projected ring (perpendicular to the
 * screen axis) plus elliptical end caps. Falls back to a convex hull when the segment points
 * at the camera.
 */
function sweepOutline(rings: V2[][], centers: V2[], cap0: number, cap1: number, fore: number): Pt[] & { hull?: boolean } {
  const c0 = centers[0], c1 = centers[centers.length - 1];
  const ax0 = s2(c1, c0), L = l2(ax0);
  let maxR = 0;
  rings.forEach((r, i) => r.forEach(p => { maxR = Math.max(maxR, l2(s2(p, centers[i]))); }));
  if (L < 0.7 * maxR) {
    const all: V2[] = rings.flat();
    const capC = (c: V2, r: number) => { for (let i = 0; i < 12; i++) all.push(a2(c, { x: Math.cos(i * Math.PI / 6) * r, y: Math.sin(i * Math.PI / 6) * r })); };
    const r0 = rings[0].reduce((m, p) => Math.max(m, l2(s2(p, c0))), 0), r1_ = rings[rings.length - 1].reduce((m, p) => Math.max(m, l2(s2(p, c1))), 0);
    capC(c0, r0); capC(c1, r1_);
    const h = thin(hull2(all), 20);
    const cm = m2(a2(c0, c1), 0.5);
    return Object.assign(h.map(p => ({ p, c: cm })), { hull: true });
  }
  const ax = m2(ax0, 1 / L), n = { x: -ax.y, y: ax.x };
  const left: Pt[] = [], right: Pt[] = [];
  const ext: { l: number; r: number; c: V2 }[] = [];
  rings.forEach((r, i) => {
    let bi = 0, si = 0;
    r.forEach((p, k) => { if (d2(p, n) > d2(r[bi], n)) bi = k; if (d2(p, n) < d2(r[si], n)) si = k; });
    left.push({ p: r[bi], c: centers[i] }); right.push({ p: r[si], c: centers[i] });
    ext.push({ l: d2(s2(r[bi], centers[i]), n), r: d2(s2(r[si], centers[i]), n), c: centers[i] });
  });
  const cap = (e: { l: number; r: number; c: V2 }, len: number, sgn: number): Pt[] => {
    const mid = a2(e.c, m2(n, (e.l + e.r) / 2)), half = (e.l - e.r) / 2;
    const reach = len * fore + half * (1 - fore);
    const out: Pt[] = [];
    const angs = sgn > 0 ? [35, 70, 110, 145] : [215, 250, 290, 325];
    for (const a of angs) {
      const t = a * DEG;
      out.push({ p: a2(mid, a2(m2(n, Math.cos(t) * half), m2(ax, Math.sin(t) * reach))), c: e.c });
    }
    return out;
  };
  return [...left, ...cap(ext[ext.length - 1], cap1, 1), ...right.reverse(), ...cap(ext[0], cap0, -1)];
}

// ---------------------------------------------------------------- serialisation
export function toSvg(els: El[], w: number, h: number, scale = 1, bg = PALETTE.bg): string {
  const body = els.map(e => {
    const attrs = Object.entries(e.a).map(([k, v]) => `${k}="${v}"`).join(' ');
    return e.tag === 'text' ? `<text ${attrs}>${e.text ?? ''}</text>` : `<${e.tag} ${attrs}/>`;
  }).join('\n');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w * scale}" height="${h * scale}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="${bg}"/>\n${body}\n</svg>`;
}
