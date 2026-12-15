// IRRITATOR equipment in 3D: each function returns depth-sortable Items (see mannequin3d.ts).
import {
  Camera, El, Item, PALETTE, V2, V3, project, toCam, ellipse2, ellipseEl, hull2, pathEl, polyPath, smoothPath,
  r1, shade, v3, vadd, vsub, vmul, vdot, vcross, vnorm, vperp, vlerp,
} from './mannequin3d';

const C = PALETTE;
const LIGHT: V2 = { x: -0.45 / Math.hypot(0.45, 0.9), y: -0.9 / Math.hypot(0.45, 0.9) };

const V = (cam: Camera, p: V3): V2 => { const q = project(cam, p); return { x: q.x, y: q.y }; };
const line = (a: V2, b: V2, stroke: string, w: number, extra: Record<string, string | number> = {}): El =>
  ({ tag: 'line', a: { x1: r1(a.x), y1: r1(a.y), x2: r1(b.x), y2: r1(b.y), stroke, 'stroke-width': r1(w), 'stroke-linecap': 'round', ...extra } });

/** Soft floor shadow: two stacked ellipses on the floor plane (always drawn first). */
export function floorShadow(cam: Camera, c: V3, rx: number, rz: number, opacity = 0.11, color = '#1B1E24'): Item {
  const e1 = ellipse2(cam, c, v3(rx * 1.18, 0, 0), v3(0, 0, rz * 1.25));
  const e2 = ellipse2(cam, c, v3(rx, 0, 0), v3(0, 0, rz));
  return { first: true, depth: -1e9, els: [ellipseEl(e1, color, { opacity: r1(opacity * 0.5 * 100) / 100 }), ellipseEl(e2, color, { opacity })], label: 'shadow' };
}

/** Axis-aligned box: draws the faces that face the camera. colors(normal) picks a face colour. */
export function box3(cam: Camera, min: V3, max: V3, colors: (n: V3) => string): El[] {
  const c = vlerp(min, max, 0.5);
  const faces: { n: V3; pts: V3[] }[] = [
    { n: v3(0, 1, 0), pts: [v3(min.x, max.y, min.z), v3(max.x, max.y, min.z), v3(max.x, max.y, max.z), v3(min.x, max.y, max.z)] },
    { n: v3(0, -1, 0), pts: [v3(min.x, min.y, min.z), v3(max.x, min.y, min.z), v3(max.x, min.y, max.z), v3(min.x, min.y, max.z)] },
    { n: v3(0, 0, 1), pts: [v3(min.x, min.y, max.z), v3(max.x, min.y, max.z), v3(max.x, max.y, max.z), v3(min.x, max.y, max.z)] },
    { n: v3(0, 0, -1), pts: [v3(min.x, min.y, min.z), v3(max.x, min.y, min.z), v3(max.x, max.y, min.z), v3(min.x, max.y, min.z)] },
    { n: v3(1, 0, 0), pts: [v3(max.x, min.y, min.z), v3(max.x, max.y, min.z), v3(max.x, max.y, max.z), v3(max.x, min.y, max.z)] },
    { n: v3(-1, 0, 0), pts: [v3(min.x, min.y, min.z), v3(min.x, max.y, min.z), v3(min.x, max.y, max.z), v3(min.x, min.y, max.z)] },
  ];
  return faces.filter(f => vdot(f.n, toCam(cam, c)) > 0.02).map(f => pathEl(polyPath(f.pts.map(p => V(cam, p))), colors(f.n), { 'stroke-linejoin': 'round', stroke: colors(f.n), 'stroke-width': 0.6 }));
}

/** points of a rounded rectangle centred at c spanning +-hu along u and +-hv along v */
function roundRect3(c: V3, u: V3, v: V3, hu: number, hv: number, r: number): V3[] {
  const out: V3[] = [];
  const corners: [number, number, number][] = [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]];
  for (const [su, sv, a0] of corners) {
    const cc = vadd(c, vadd(vmul(u, su * (hu - r)), vmul(v, sv * (hv - r))));
    for (let k = 0; k <= 3; k++) { const a = (a0 + k * 30) * Math.PI / 180; out.push(vadd(cc, vadd(vmul(u, Math.cos(a) * r), vmul(v, Math.sin(a) * r)))); }
  }
  return out;
}

export interface BenchSpec { x0: number; x1: number; top: number; thick?: number; halfW?: number; legInset?: number }
/** Flat bench along x: padded top (occluder, drawn under the lifter), two flat steel uprights on rubber feet. */
export function flatBench3(cam: Camera, b: BenchSpec): Item[] {
  const th = b.thick ?? 0.3, hw = b.halfW ?? 0.6, ins = b.legInset ?? 0.55;
  const cx = (b.x0 + b.x1) / 2, hl = (b.x1 - b.x0) / 2;
  const X = v3(1, 0, 0), Z = v3(0, 0, 1);
  const topC = v3(cx, b.top, 0), botC = v3(cx, b.top - th, 0);
  const topPts = roundRect3(topC, X, Z, hl, hw, 0.16);
  const botPts = roundRect3(botC, X, Z, hl - 0.04, hw - 0.04, 0.14);
  const sil = hull2([...topPts, ...botPts].map(p => V(cam, p)));
  const topS = topPts.map(p => V(cam, p));
  const k = project(cam, topC).k;
  const padEls: El[] = [
    pathEl(polyPath(sil), '#1C1A12', { stroke: C.ink, 'stroke-width': r1(0.03 * cam.scale), 'stroke-linejoin': 'round' }),
    pathEl(polyPath(topS), '#3D392D'),
    line(V(cam, v3(b.x0 + 0.2, b.top - 0.015, hw)), V(cam, v3(b.x1 - 0.2, b.top - 0.015, hw)), '#5F5A49', 0.05 * cam.scale * k, { opacity: 0.9 }),
  ];
  const items: Item[] = [{
    els: padEls, depth: project(cam, topC).depth, rank: 0, label: 'benchPad',
    occluder: { kind: 'box', min: v3(b.x0, b.top - th, -hw), max: v3(b.x1, b.top, hw) },
  }];
  const steel = (n: V3) => n.y > 0.5 ? C.steel[2] : n.z !== 0 ? C.steel[1] : shade(C.steel[1], 0.86);
  const rubber = (n: V3) => n.y > 0.5 ? '#3A3628' : n.z !== 0 ? '#24211A' : '#1A1812';
  for (const x of [b.x0 + ins, b.x1 - ins]) {
    const up = box3(cam, v3(x - 0.09, 0.2, -hw + 0.12), v3(x + 0.09, b.top - th, hw - 0.12), steel);
    const foot = box3(cam, v3(x - 0.3, 0, -hw - 0.02), v3(x + 0.3, 0.2, hw + 0.02), rubber);
    items.push({ els: [...foot, ...up], depth: project(cam, v3(x, 0.8, 0)).depth, label: 'benchLeg' });
  }
  return items;
}

export interface BarbellSpec { plateR?: number; plateThick?: number; plateAt?: number; half?: number; barR?: number; fistHalf?: number }
/**
 * Olympic barbell: centre c, unit axis (along the bar). Plates are true circles in the plane
 * perpendicular to the bar, projected to ellipses. `grips` (world) split the bar so fists wrap it.
 */
export function barbell3(cam: Camera, c: V3, axis: V3, grips: V3[], s: BarbellSpec = {}): Item[] {
  const R = s.plateR ?? 1.0, th = s.plateThick ?? 0.24, pz = s.plateAt ?? 2.6, half = s.half ?? 3.25, br = s.barR ?? 0.065, fh = s.fistHalf ?? 0.2;
  const ax = vnorm(axis);
  const u = vperp(v3(0, 1, 0), ax), w = vcross(ax, u);
  const at = (t: number) => vadd(c, vmul(ax, t));
  const items: Item[] = [];
  const W = (t: number, r: number) => r * 2 * cam.scale * project(cam, at(t)).k;

  // plates
  for (const sg of [1, -1]) {
    const pc = at(sg * pz);
    const toward = vdot(ax, toCam(cam, pc)) > 0 ? 1 : -1;     // which face we see
    const face = vadd(pc, vmul(ax, toward * th / 2)), back = vadd(pc, vmul(ax, -toward * th / 2));
    const near = project(cam, pc).depth > project(cam, c).depth;
    const k = near ? 1 : 0.86;
    const ring = (o: V3, r: number) => Array.from({ length: 20 }, (_, i) => { const a = i / 20 * 2 * Math.PI; return V(cam, vadd(o, vadd(vmul(u, Math.cos(a) * r), vmul(w, Math.sin(a) * r)))); });
    const band = hull2([...ring(face, R), ...ring(back, R)]);
    const E = (r: number, o = face) => ellipse2(cam, o, vmul(u, r), vmul(w, r));
    const e0 = E(R);
    const lit = E(R * 0.92); const off = R * 0.05 * cam.scale;
    lit.cx += LIGHT.x * off; lit.cy += LIGHT.y * off;
    const outerSide = toward === sg; // seeing the outside face -> sleeve sticks out toward us
    const sleeveOut = [V(cam, at(sg * (pz + (outerSide ? th / 2 : -th / 2)))), V(cam, at(sg * half))];
    const els: El[] = [];
    if (!outerSide) els.push(line(sleeveOut[0], sleeveOut[1], shade(C.steel[0], 0.8), W(sg * half, 0.11)));
    els.push(
      pathEl(smoothPath(band), shade('#B89400', k), { stroke: shade('#8C7000', k), 'stroke-width': r1(0.025 * cam.scale) }),
      ellipseEl(e0, shade(C.yellowDeep, k)),
      ellipseEl(lit, shade(C.yellow, k)),
      ellipseEl(E(R * 0.66), 'none', { stroke: shade(C.yellowDeep, k), 'stroke-width': r1(R * 0.06 * cam.scale) }),
      ellipseEl(E(R * 0.24), shade(C.ink, k + 0.4)),
    );
    if (outerSide) {
      els.push(line(sleeveOut[0], sleeveOut[1], C.steel[0], W(sg * half, 0.11)));
      const cap = ellipse2(cam, at(sg * half), vmul(u, 0.11), vmul(w, 0.11));
      els.push(ellipseEl(cap, C.steel[2], { stroke: C.steel[0], 'stroke-width': r1(0.02 * cam.scale) }));
    } else els.push(ellipseEl(E(R * 0.12), C.steel[1]));
    const samples = [pc, ...Array.from({ length: 8 }, (_, i) => { const a = i / 8 * 2 * Math.PI; return vadd(face, vadd(vmul(u, Math.cos(a) * R * 0.9), vmul(w, Math.sin(a) * R * 0.9))); })];
    items.push({ els, depth: project(cam, pc).depth, samples, label: sg > 0 ? 'plate+' : 'plate-' });
  }

  // bar pieces between plates, cut at the fists
  const ts = grips.map(g => vdot(vsub(g, c), ax)).sort((a, b) => a - b);
  const cuts: [number, number][] = [];
  let t0 = -(pz - th / 2);
  for (const t of ts) { cuts.push([t0, t - fh]); t0 = t + fh; }
  cuts.push([t0, pz - th / 2]);
  for (const [a, b] of cuts) {
    if (b - a < 0.02) continue;
    const pa = V(cam, at(a)), pb = V(cam, at(b));
    const els: El[] = [line(pa, pb, C.steel[0], W((a + b) / 2, br)), line(pa, pb, C.steel[2], W((a + b) / 2, br * 0.35), { opacity: 0.8 })];
    // collars just inside each plate
    for (const e of [a, b]) if (Math.abs(Math.abs(e) - (pz - th / 2)) < 1e-6) {
      const q0 = V(cam, at(e)), q1 = V(cam, at(e - Math.sign(e) * 0.22));
      els.unshift(line(q0, q1, C.steel[0], W(e, 0.12)));
    }
    const mid = at((a + b) / 2);
    items.push({ els, depth: project(cam, mid).depth, samples: [vadd(mid, vmul(toCam(cam, mid), br))], label: 'bar' });
  }
  return items;
}

/** Low rubber block on the floor (feet rest on its top at height h). c = floor centre. */
export function footBlock3(cam: Camera, c: V3, len: number, halfW: number, h: number): Item {
  const col = (n: V3) => n.y > 0.5 ? '#4A4636' : n.z !== 0 ? '#2A271D' : '#1E1C15';
  return { els: box3(cam, v3(c.x - len / 2, 0, c.z - halfW), v3(c.x + len / 2, h, c.z + halfW), col), depth: project(cam, v3(c.x, h, c.z + halfW)).depth - 0.3, samples: [], label: 'footBlock' };
}
