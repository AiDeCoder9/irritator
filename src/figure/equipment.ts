// IRRITATOR equipment, side view, as SVG descriptors (same El type as mannequin.ts).
import { El, PALETTE, Vec, DEPTH, grad } from './mannequin';

const r1 = (x: number) => Math.round(x * 10) / 10;
// Gym materials: black rubber, dark pads, brushed steel. No yellow; the figure carries the colour.
const C = { ...PALETTE, yellow: '#6E737B', yellowDeep: '#4A4E55', ink: '#151518', steel: ['#5A5F67', '#A3A8B0', '#D8DBDF'] as [string, string, string] };
const UP = { x: -0.3, y: -1 }, LEFT = { x: -1, y: -0.3 };
const circle = (c: Vec, r: number, fill: string, extra: Record<string, string | number> = {}): El =>
  ({ tag: 'circle', a: { cx: r1(c.x), cy: r1(c.y), r: r1(r), fill, ...extra } });
const rect = (x: number, y: number, w: number, h: number, fill: string, rx = 0, extra: Record<string, string | number> = {}): El =>
  ({ tag: 'rect', a: { x: r1(x), y: r1(y), width: r1(w), height: r1(h), rx: r1(rx), fill, ...extra } });
const poly = (pts: Vec[], fill: string, extra: Record<string, string | number> = {}): El =>
  ({ tag: 'path', a: { d: 'M' + pts.map(p => `${r1(p.x)} ${r1(p.y)}`).join('L') + 'Z', fill, ...extra } });
// light comes from the top-left, like the figure
const LX = -0.45, LY = -0.9;
const lit = (c: Vec, r: number, k: number) => ({ x: c.x + LX * r * (1 - k) * 0.55, y: c.y + LY * r * (1 - k) * 0.55 });
const far = (c: Vec, U: number, k = 1.6): Vec => ({ x: c.x + DEPTH.x * U * k, y: c.y + DEPTH.y * U * k });

/** Plate face (seen end-on in a side view): black rubber with a raised rim and a steel hub. r = plate radius in px. */
export function plateFace(c: Vec, r: number): El[] {
  return [
    circle(c, r, 'url(#plate)', { stroke: '#4A4A52', 'stroke-width': r1(r * 0.07) }),
    circle(c, r * 0.72, 'none', { stroke: '#2C2C32', 'stroke-width': r1(r * 0.06) }),
    circle(c, r * 0.22, 'url(#steel5)', { stroke: '#2A2D32', 'stroke-width': r1(r * 0.03) }),
    circle(c, r * 0.09, '#1A1A1E'),
  ];
}

/** Barbell held perpendicular to the view. Returns far plate (back) and near plate (front). */
export function barbell(c: Vec, U: number, plateR = 0.95) {
  const r = plateR * U;
  const f = far(c, U);
  return {
    back: [circle(f, r, '#0E0E10', { stroke: '#2E2E34', 'stroke-width': r1(r * 0.06) }), circle(c, 0.08 * U, '#5A5F67')],
    front: plateFace(c, r),
  };
}

/** Dumbbell end-on (hex head). */
export function dumbbell(c: Vec, U: number, rHead = 0.4) {
  const r = rHead * U;
  const hex = (o: Vec, rr: number) => Array.from({ length: 6 }, (_, i) => ({ x: o.x + rr * Math.cos((i * 60 + 30) * Math.PI / 180), y: o.y + rr * Math.sin((i * 60 + 30) * Math.PI / 180) }));
  const f = far(c, U, 1.0);
  return {
    back: [poly(hex(f, r), '#2A2718')],
    front: [poly(hex(c, r), '#5A5E69', { stroke: '#B9BCC6', 'stroke-width': r1(r * 0.1) }), poly(hex(lit(c, r, 0.86), r * 0.86), '#3A3D46'), circle(c, r * 0.5, C.yellow), circle(c, r * 0.18, C.yellowDeep)],
  };
}

/** Flat bench: pad top at padTopY, spanning x0..x1. */
export function flatBench(x0: number, x1: number, padTopY: number, floorY: number, U: number): El[] {
  const t = 0.36 * U;
  const legW = 0.22 * U, inset = 0.6 * U;
  const leg = (x: number) => [
    rect(x - legW / 2, padTopY + t, legW, floorY - padTopY - t - 0.1 * U, grad('steel', LEFT)),
    rect(x - 0.7 * U, floorY - 0.18 * U, 1.4 * U, 0.18 * U, grad('steel', UP), 0.07 * U),
  ];
  return [
    rect(x0 + inset, padTopY + t + 0.05 * U, x1 - x0 - 2 * inset, 0.2 * U, grad('steel', UP)),
    ...leg(x0 + inset), ...leg(x1 - inset),
    rect(x0, padTopY + t - 0.06 * U, x1 - x0, 0.12 * U, '#2E3036'),
    rect(x0, padTopY, x1 - x0, t, grad('pad', UP), 0.14 * U, { stroke: '#000000', 'stroke-width': r1(0.03 * U), 'stroke-opacity': 0.6 }),
  ];
}

/** Incline bench: seat pad from seatX going forward (+x if dirSign=1), back pad rising behind it at `angle` deg. */
export function inclineBench(seatX: number, seatTopY: number, floorY: number, U: number, angle = 45, dirSign: 1 | -1 = 1): El[] {
  const t = 0.34 * U, L = 3.3 * U, seatL = 1.9 * U, a = angle * Math.PI / 180;
  const X = (dx: number) => seatX + dx * dirSign; // local x (forward) -> world
  const P = (dx: number, dy: number): Vec => ({ x: X(dx), y: seatTopY + dy });
  const ca = Math.cos(a), sa = Math.sin(a);
  // back pad: from seat back edge, rising backward
  const b0 = P(0, 0), b1 = P(-ca * L, -sa * L);
  const th = { x: sa * t * dirSign, y: ca * t }; // pad thickness (toward front-down)
  const back = [b0, b1, { x: b1.x + th.x, y: b1.y + th.y }, { x: b0.x + th.x, y: b0.y + th.y }];
  const strut = [P(-ca * L * 0.7, -sa * L * 0.7 + t), P(-ca * L * 0.7 + 0.25 * U, -sa * L * 0.7 + t + 0.15 * U), P(0.3 * U, t + 0.2 * U), P(0.1 * U, t)];
  return [
    poly(strut, C.steel[0]),
    rect(Math.min(X(0.7 * U), X(0.92 * U)), seatTopY + t, 0.22 * U, floorY - seatTopY - t, C.steel[0]),
    rect(Math.min(X(-ca * L * 0.85), X(-ca * L * 0.85 + 0.22 * U)), seatTopY + t - sa * L * 0.5, 0.22 * U, floorY - seatTopY - t + sa * L * 0.5, C.steel[0]),
    rect(Math.min(X(-ca * L - 0.3 * U), X(seatL + 0.2 * U)), floorY - 0.18 * U, ca * L + seatL + 0.5 * U, 0.18 * U, C.ink, 0.07 * U),
    poly(back, C.ink),
    rect(Math.min(X(0), X(seatL)), seatTopY, seatL, t, C.ink, 0.12 * U),
  ];
}

/** Squat rack upright (side view) at x, with J-hook at hookY. Drawn behind the lifter. */
export function squatRack(x: number, topY: number, floorY: number, hookY: number, U: number): El[] {
  const w = 0.32 * U;
  const holes: El[] = [];
  for (let y = topY + 0.5 * U; y < floorY - 0.6 * U; y += 0.42 * U) holes.push(circle({ x, y }, 0.05 * U, '#4A4F57'));
  const fx = far({ x, y: 0 }, U, 4).x - x, fy = DEPTH.y * U * 4;
  return [
    rect(x - w / 2 + fx, topY + fy, w, floorY - topY, '#6E747C'),
    rect(x - w / 2, topY, w, floorY - topY, C.steel[0]),
    rect(x - w / 2 + w * 0.15, topY, w * 0.3, floorY - topY, C.steel[1]),
    ...holes,
    poly([{ x: x - w / 2, y: hookY - 0.12 * U }, { x: x - w / 2 - 0.55 * U, y: hookY - 0.12 * U }, { x: x - w / 2 - 0.62 * U, y: hookY - 0.4 * U }, { x: x - w / 2 - 0.72 * U, y: hookY - 0.4 * U }, { x: x - w / 2 - 0.68 * U, y: hookY + 0.12 * U }, { x: x - w / 2, y: hookY + 0.12 * U }], C.ink),
    rect(x - 1.6 * U, floorY - 0.2 * U, 3.2 * U, 0.2 * U, C.ink, 0.05 * U),
  ];
}

/** Pull-up bar seen end-on at c, hung from a wall frame in front of the athlete (frame drawn behind the body). */
export function pullUpBar(c: Vec, floorY: number, U: number, postDx = 2.6): El[] {
  const w = 0.32 * U, px = c.x + postDx * U, topY = c.y - 1.0 * U;
  return [
    rect(px - w / 2, topY - 0.3 * U, w, floorY - topY + 0.3 * U, C.steel[0]),
    rect(px - w / 2 + w * 0.15, topY - 0.3 * U, w * 0.3, floorY - topY + 0.3 * U, C.steel[1]),
    rect(Math.min(c.x, px) - 0.1 * U, topY - 0.3 * U, Math.abs(px - c.x) + 0.2 * U, 0.3 * U, C.ink, 0.06 * U),
    rect(c.x - 0.06 * U, topY - 0.1 * U, 0.12 * U, 1.0 * U, '#5E636B'),
    rect(px - 1.3 * U, floorY - 0.2 * U, 2.6 * U, 0.2 * U, C.ink, 0.05 * U),
    circle(c, 0.15 * U, C.steel[0]), circle(lit(c, 0.15 * U, 0.75), 0.11 * U, C.steel[1]),
  ];
}

/** Cable tower at x with pulley at pulleyY, cable running to `handle`. */
export function cablePulley(x: number, topY: number, floorY: number, pulleyY: number, handle: Vec, U: number): El[] {
  const w = 0.7 * U, pr = 0.32 * U;
  const pulley = { x: x + (handle.x > x ? 1 : -1) * (w / 2 + pr * 0.6), y: pulleyY };
  return [
    rect(x - w / 2, topY, w, floorY - topY, C.steel[0], 0.08 * U),
    rect(x - w / 2 + 0.1 * U, topY + 0.1 * U, w - 0.2 * U, floorY - topY - 0.2 * U, '#9FA5AD', 0.05 * U),
    ...Array.from({ length: 8 }, (_, i) => rect(x - w / 2 + 0.16 * U, floorY - 0.4 * U - (i + 1) * 0.2 * U, w - 0.32 * U, 0.16 * U, i < 3 ? C.yellow : C.yellowDeep, 0.03 * U)),
    { tag: 'line', a: { x1: r1(pulley.x), y1: r1(pulley.y), x2: r1(handle.x), y2: r1(handle.y), stroke: C.ink, 'stroke-width': r1(0.06 * U) } },
    circle(pulley, pr, C.ink), circle(pulley, pr * 0.45, C.yellow),
    rect(handle.x - 0.12 * U, handle.y - 0.3 * U, 0.24 * U, 0.6 * U, C.ink, 0.1 * U),
    rect(x - 1.0 * U, floorY - 0.2 * U, 2.0 * U, 0.2 * U, C.ink, 0.05 * U),
  ];
}

/** Exercise mat. */
export function mat(x0: number, x1: number, floorY: number, U: number): El[] {
  return [rect(x0, floorY - 0.1 * U, x1 - x0, 0.12 * U, C.ink, 0.06 * U), rect(x0 + 0.1 * U, floorY - 0.1 * U, x1 - x0 - 0.2 * U, 0.03 * U, '#2E3036')];
}

// ---------- small props for the exercise library (all flat, side view) ----------
const line = (a: Vec, b: Vec, stroke: string, wdt: number, extra: Record<string, string | number> = {}): El =>
  ({ tag: 'line', a: { x1: r1(a.x), y1: r1(a.y), x2: r1(b.x), y2: r1(b.y), stroke, 'stroke-width': r1(wdt), 'stroke-linecap': 'round', ...extra } });

/** Rounded pad centred at c, `len` long along angle deg (0 = horizontal), `thick` thick. */
export function pad(c: Vec, len: number, thick: number, angle: number, U: number, fill: string = C.ink): El[] {
  const t = `rotate(${r1(angle)} ${r1(c.x)} ${r1(c.y)})`;
  return [
    rect(c.x - len / 2, c.y - thick / 2, len, thick, fill, 0.12 * U, { transform: t }),
    rect(c.x - len / 2 + 0.1 * U, c.y - thick / 2 + 0.05 * U, len - 0.2 * U, 0.08 * U, '#2E3036', 0.04 * U, { transform: t }),
  ];
}

/** Steel post from topY to the floor, with a foot. */
export function post(x: number, topY: number, floorY: number, U: number, wd = 0.24): El[] {
  const w = wd * U;
  return [
    rect(x - w / 2, topY, w, floorY - topY, C.steel[0]),
    rect(x - w / 2 + w * 0.2, topY, w * 0.3, floorY - topY, C.steel[1]),
    rect(x - 0.6 * U, floorY - 0.18 * U, 1.2 * U, 0.18 * U, C.ink, 0.06 * U),
  ];
}

/** Steel strut between two points. */
export function strut(a: Vec, b: Vec, U: number, wd = 0.22): El[] {
  return [line(a, b, C.steel[0], wd * U), line(a, b, C.steel[1], wd * 0.35 * U)];
}

/** Box, step or plyo box from x0..x1 with its top at topY. */
export function box(x0: number, x1: number, topY: number, floorY: number, U: number): El[] {
  return [
    rect(x0, topY, x1 - x0, floorY - topY, '#2E3036', 0.08 * U),
    rect(x0 + 0.08 * U, topY + 0.08 * U, x1 - x0 - 0.16 * U, floorY - topY - 0.16 * U, '#43464D', 0.05 * U),
    rect(x0, topY, x1 - x0, 0.16 * U, C.ink, 0.06 * U),
  ];
}

/** Table: top slab and two legs. */
export function table(x0: number, x1: number, topY: number, floorY: number, U: number): El[] {
  const legW = 0.2 * U;
  return [
    rect(x0 + 0.3 * U, topY, legW, floorY - topY, '#43464D'),
    rect(x1 - 0.3 * U - legW, topY, legW, floorY - topY, '#43464D'),
    rect(x0, topY, x1 - x0, 0.26 * U, C.ink, 0.06 * U),
  ];
}

/** Chair facing +x: seat from x0..x1 at seatY, backrest at x0. */
export function chair(x0: number, x1: number, seatY: number, floorY: number, U: number): El[] {
  const legW = 0.16 * U;
  return [
    rect(x0, seatY - 3.0 * U, 0.22 * U, 3.0 * U, '#43464D', 0.06 * U),
    rect(x0 + 0.05 * U, floorY - (floorY - seatY), legW, floorY - seatY, '#43464D'),
    rect(x1 - 0.2 * U - legW, seatY, legW, floorY - seatY, '#43464D'),
    rect(x0, seatY, x1 - x0, 0.24 * U, C.ink, 0.06 * U),
  ];
}

/** Wall surface at x, solid on the side `side` (-1 = left of x). */
export function wall(x: number, topY: number, floorY: number, U: number, side: -1 | 1 = -1): El[] {
  const w = 1.2 * U;
  const x0 = side < 0 ? x - w : x;
  return [rect(x0, topY, w, floorY - topY, '#3A3C42'), rect(side < 0 ? x - 0.12 * U : x, topY, 0.12 * U, floorY - topY, '#4C4F56')];
}

/** Foam roller pad seen end-on. */
export function roller(c: Vec, U: number, r = 0.34): El[] {
  return [circle(c, r * U, C.ink), circle(lit(c, r * U, 0.7), r * 0.7 * U, '#2E3036'), circle(c, 0.08 * U, C.steel[1])];
}

/** Dumbbell seen from the side (neutral grip): handle along `angle` deg (0 = horizontal). */
export function dumbbellSide(c: Vec, angle: number, U: number): El[] {
  const t = `rotate(${r1(angle)} ${r1(c.x)} ${r1(c.y)})`;
  const hw = 0.42 * U, hh = 0.36 * U, hl = 0.36 * U;
  return [
    rect(c.x - hw, c.y - 0.07 * U, 2 * hw, 0.14 * U, C.steel[0], 0, { transform: t }),
    rect(c.x - hw - hl, c.y - hh, hl, 2 * hh, C.ink, 0.07 * U, { transform: t }),
    rect(c.x + hw, c.y - hh, hl, 2 * hh, C.ink, 0.07 * U, { transform: t }),
    rect(c.x - hw - hl + 0.08 * U, c.y - hh + 0.06 * U, 0.08 * U, 2 * hh - 0.12 * U, C.yellow, 0.03 * U, { transform: t }),
    rect(c.x + hw + hl - 0.16 * U, c.y - hh + 0.06 * U, 0.08 * U, 2 * hh - 0.12 * U, C.yellow, 0.03 * U, { transform: t }),
  ];
}

/** Backpack hanging from the hand at c. */
export function backpack(c: Vec, U: number): El[] {
  const w = 1.1 * U, h = 1.4 * U;
  return [
    line(c, { x: c.x, y: c.y + 0.35 * U }, '#1F3A4A', 0.12 * U),
    rect(c.x - w / 2, c.y + 0.25 * U, w, h, '#2E5468', 0.3 * U),
    rect(c.x - w / 2 + 0.14 * U, c.y + 0.75 * U, w - 0.28 * U, 0.7 * U, '#3B6A82', 0.16 * U),
    rect(c.x - w / 2 + 0.2 * U, c.y + 0.72 * U, w - 0.4 * U, 0.06 * U, C.yellow, 0.03 * U),
  ];
}

/** Rolled towel seen end-on. */
export function towelRoll(c: Vec, U: number): El[] {
  const r = 0.42 * U;
  return [
    circle(c, r, '#D9D6CC', { stroke: '#B4B0A4', 'stroke-width': r1(0.04 * U) }),
    { tag: 'path', a: { d: `M${r1(c.x)} ${r1(c.y)}m${r1(-0.08 * U)} 0a${r1(0.1 * U)} ${r1(0.1 * U)} 0 1 1 ${r1(0.2 * U)} 0a${r1(0.2 * U)} ${r1(0.2 * U)} 0 1 1 ${r1(-0.4 * U)} 0a${r1(0.3 * U)} ${r1(0.3 * U)} 0 1 1 ${r1(0.6 * U)} 0`, fill: 'none', stroke: '#A8A498', 'stroke-width': r1(0.05 * U) } },
  ];
}

/** Ab wheel: wheel on the floor with the handle at c. */
export function abWheel(c: Vec, U: number, r = 0.55): El[] {
  return [circle(c, r * U, C.ink), circle(lit(c, r * U, 0.8), r * 0.78 * U, '#2E3036'), circle(c, r * 0.35 * U, C.yellow), circle(c, 0.09 * U, C.steel[1])];
}

/** Cable from a pulley point to a handle, with a small pulley wheel. */
export function cable(pulley: Vec, handle: Vec, U: number, rope = false): El[] {
  return [
    line(pulley, handle, C.ink, 0.06 * U),
    circle(pulley, 0.28 * U, C.ink), circle(pulley, 0.12 * U, C.yellow),
    rope ? circle(handle, 0.16 * U, '#6E737B') : rect(handle.x - 0.12 * U, handle.y - 0.28 * U, 0.24 * U, 0.56 * U, C.ink, 0.1 * U),
  ];
}

/** Weight stack tower (column) at x. */
export function tower(x: number, topY: number, floorY: number, U: number): El[] {
  const w = 0.7 * U;
  return [
    rect(x - w / 2, topY, w, floorY - topY, C.steel[0], 0.08 * U),
    rect(x - w / 2 + 0.1 * U, topY + 0.1 * U, w - 0.2 * U, floorY - topY - 0.2 * U, '#9FA5AD', 0.05 * U),
    ...Array.from({ length: 8 }, (_, i) => rect(x - w / 2 + 0.16 * U, floorY - 0.4 * U - (i + 1) * 0.2 * U, w - 0.32 * U, 0.16 * U, i < 3 ? C.yellow : C.yellowDeep, 0.03 * U)),
    rect(x - 1.0 * U, floorY - 0.2 * U, 2.0 * U, 0.2 * U, C.ink, 0.05 * U),
  ];
}

/** Bar seen end-on (no plates), e.g. lat-pulldown bar or a light curl bar. */
export function barEnd(c: Vec, U: number): El[] {
  return [circle(c, 0.16 * U, C.steel[0]), circle(lit(c, 0.16 * U, 0.7), 0.11 * U, C.steel[1])];
}

/** Push-up handle (end-on bar on a small base) with the bar at c. */
export function pushHandle(c: Vec, floorY: number, U: number): El[] {
  return [
    rect(c.x - 0.18 * U, c.y, 0.36 * U, floorY - c.y, '#2E3036', 0.06 * U),
    rect(c.x - 0.5 * U, floorY - 0.16 * U, 1.0 * U, 0.16 * U, C.ink, 0.06 * U),
    circle(c, 0.16 * U, C.steel[0]),
  ];
}
