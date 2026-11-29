// Front / back muscle map of the IRRITATOR rooster-man. Pure TS, no React.
// Everything is authored as the RIGHT half of the figure (x >= 80) in a 160x300 box
// and mirrored about x = 80, so the figure is exactly symmetric.
import { El, Muscle, toSvg } from './mannequin';

export type MapView = 'front' | 'back';
export interface MapOpts {
  primary: Muscle[]; secondary: Muscle[];
  /** label colour for renderMapPair */
  labelColor?: string;
}

export const MAP_W = 160, MAP_H = 300, PAIR_W = 340, PAIR_H = 320;

export const MAP_COLORS = {
  outline: '#4A2010',
  skin: ['#97573A', '#B06A47'] as [string, string],        // joints, neck, hands: shadow, base
  plain: ['#A8714F', '#C08560', '#D9A27C'] as [string, string, string], // muted tan muscle: shadow, base, light
  plainLine: '#6B3620',
  primary: ['#8A1119', '#D42A33', '#F0545B'] as [string, string, string],
  secondary: ['#C98A2E', '#F8C777', '#FFE2A8'] as [string, string, string],
  head: ['#8F3D1C', '#C4602D', '#EE9A63'] as [string, string, string],
  comb: ['#A8121C', '#E0303A'] as [string, string],
  beak: ['#E0A21E', '#FFC93C'] as [string, string],
  eye: '#F2A93B',
  hackle: ['#9C3F17', '#D9803F', '#F0A05A'] as [string, string, string],
  tailGreen: ['#12261D', '#2E6B4F', '#58B78A'] as [string, string, string],
  tailRust: ['#6A2C12', '#B14A1D', '#F0A05A'] as [string, string, string],
};

// ---------- path helpers ----------
type XY = [number, number];
const r1 = (n: number) => Math.round(n * 10) / 10;

/** Apply f to every coordinate pair of an absolute M/L/C/Q/S/Z path. */
function mapPath(d: string, f: (x: number, y: number) => XY): string {
  const tok = d.match(/[MLCQSZ]|-?\d*\.?\d+/g) ?? [];
  const out: string[] = [];
  for (let i = 0; i < tok.length; i++) {
    const t = tok[i];
    if (/[A-Z]/.test(t)) { out.push(t); continue; }
    const [x, y] = f(+t, +tok[++i]);
    out.push(`${r1(x)} ${r1(y)}`);
  }
  return out.join(' ').replace(/ ([A-Z])/g, '$1').replace(/([A-Z]) /g, '$1');
}
const mirror = (d: string) => mapPath(d, (x, y) => [160 - x, y]);
const sym = (...ds: string[]) => ds.map(d => d + mirror(d)).join('');
function centroid(d: string): XY {
  let sx = 0, sy = 0, n = 0;
  mapPath(d, (x, y) => { sx += x; sy += y; n++; return [x, y]; });
  return [sx / n, sy / n];
}
/** Shrink a sub-path about its centroid and nudge it (dx, dy): cheap inner tone shapes. */
function inset(d: string, k: number, dy: number, dx = 0): string {
  const [cx, cy] = centroid(d);
  return mapPath(d, (x, y) => [cx + (x - cx) * k + dx, cy + (y - cy) * k + dy]);
}
/** A curved leaf/feather from p0 to p1 with half width w and sideways bend. */
function leaf(x0: number, y0: number, x1: number, y1: number, w: number, bend: number): string {
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
  const mx = (x0 + x1) / 2 + nx * bend, my = (y0 + y1) / 2 + ny * bend;
  return `M${r1(x0)} ${r1(y0)}Q${r1(mx + nx * w)} ${r1(my + ny * w)} ${r1(x1)} ${r1(y1)}Q${r1(mx - nx * w)} ${r1(my - ny * w)} ${r1(x0)} ${r1(y0)}Z`;
}
function quill(x0: number, y0: number, x1: number, y1: number, bend: number): string {
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
  const mx = (x0 + x1) / 2 + nx * bend, my = (y0 + y1) / 2 + ny * bend;
  return `M${r1(x0)} ${r1(y0)}Q${r1(mx)} ${r1(my)} ${r1(x0 + dx * 0.9 + nx * bend * 0.3)} ${r1(y0 + dy * 0.9 + ny * bend * 0.3)}`;
}

const P = (d: string, fill: string, extra: Record<string, string | number> = {}): El => ({ tag: 'path', a: { d, fill, ...extra } });
const stroke = (d: string, color: string, w: number, opacity = 1): El =>
  P(d, 'none', { stroke: color, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...(opacity < 1 ? { 'stroke-opacity': opacity } : {}) });

// ---------- silhouette (right half, open contour from neck to crotch) ----------
const CONTOUR =
  'M80 41C86 42 89 43 90 46C91 50 92 53 97 55C105 58 114 58 121 59' +
  'C130 61 136 70 136 81C137 89 138 95 139.5 102C141 110 142.5 118 142.5 124' +       // delt, upper arm
  'C147.5 130 150.5 138 150.5 147C150.5 156 149.5 163 149 169' +                       // forearm
  'C153 171 155 177 154 183C153 189 148 192 143.5 190.5C140 189 138.5 183 139.5 176C140 173 140.5 171 140.5 169' + // fist
  'C135.5 160 130 147 128.5 137C128 133 127 130 125.5 127.5C121.5 120 118.5 111 117 104.5C116 101 115 99.5 113.5 98' + // inner arm
  'C116.5 108 116.5 121 112.5 132C109.5 140 107.5 147 107.5 154C108 160 111 164 112.5 170' +   // flank, waist
  'C117 184 118 200 113 214C111 220 109.5 226 109.5 230' +                               // thigh
  'C113.5 240 114.5 252 110.5 263C107 271 103.5 277 102.5 282' +                         // calf
  'C104.5 286 108 290 107 293C105 295.5 97 295.5 90.5 294.5C88 293 88 289 89 284.5' +     // foot
  'C87 276 85 266 85 256C85 246 88 238 89 232C87 224 85 218 85 210C84 196 83 186 81 178L80 177';
/** Reverse an absolute path made of one M followed by C and L segments. */
function reversePath(d: string): string {
  const tok = d.match(/[MLC]|-?\d*\.?\d+/g) ?? [];
  const segs: { c: string; pts: XY[] }[] = [];
  let start: XY = [0, 0];
  for (let i = 0; i < tok.length;) {
    const c = tok[i++]; const n = c === 'C' ? 3 : 1; const pts: XY[] = [];
    for (let k = 0; k < n; k++) { pts.push([+tok[i], +tok[i + 1]]); i += 2; }
    if (c === 'M') start = pts[0]; else segs.push({ c, pts });
  }
  let out = '', prev = start; const ends: XY[] = [start, ...segs.map(g => g.pts[g.pts.length - 1])];
  out = `M${ends[ends.length - 1].join(' ')}`;
  for (let i = segs.length - 1; i >= 0; i--) {
    const g = segs[i], to = ends[i];
    out += g.c === 'C' ? `C${g.pts[1].join(' ')} ${g.pts[0].join(' ')} ${to.join(' ')}` : `L${to.join(' ')}`;
  }
  void prev; return out;
}
// whole body as one closed path (right contour down, mirrored contour back up): no seam, no winding hole
const SIL_FILL = CONTOUR + reversePath(mapPath(CONTOUR, (x, y) => [160 - x, y])).replace(/^M[^A-Z]*/, '') + 'Z';

// ---------- muscle geometry (right half) ----------
type Def = { id: string; m?: Muscle; parts: string[]; seams?: string; /** thin highlight stroke along the fibres */ fib?: string };

const pad = (x0: number, y0: number, x1: number, y1: number, b = 1.2): string => {
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  return `M${x0} ${y0 + 1.5}C${x0 + 1} ${y0 - b * 0.4} ${mx} ${y0 - b} ${x1 - 1} ${y0 + 0.2}C${x1 + b} ${y0 + 2} ${x1 + b} ${my} ${x1} ${y1 - 1.5}` +
    `C${x1 - 1} ${y1 + b * 0.6} ${mx} ${y1 + b * 0.4} ${x0} ${y1}Z`;
};

const FOREARM = 'M127.5 131C131 126.5 139.5 125.5 143.5 129C148.5 134 150.5 142 149.5 151C148.5 157 147.5 161 146.5 165L142.5 165.5C139.5 158 134 149 131 142C129 138 127.5 134.5 127.5 131Z';
const SIDE_DELT = 'M122.5 60.5C131 62 136.5 70 136.5 81C136.5 89 135 95 131.5 101L128.5 99C127.5 86 126.5 72 122.5 60.5Z';

const FRONT: Def[] = [
  { fib: 'M93 51C99 55 107 57.5 116 59', id: 'traps', m: 'traps', parts: ['M88.5 44.5C90.5 50 95 53.5 103 56C110 57.5 116 58 121 59.5C114 60.5 106 60.8 100 61.3C94 61.8 90 60 88.3 56.5C87.8 52.5 88 48.5 88.5 44.5Z'] },
  { id: 'neckline', parts: [], seams: 'M86.5 44C88 49 90 54 94 59M108 160C104 168 97 173 90 176' },
  { fib: 'M85 71C94 67.5 103 67.5 111 73', id: 'chest', m: 'chest', parts: ['M81 66C88 63.5 98 61.5 106 61C109 68 112 76 116 82C120 86.5 123 90 124.5 94C119 102 109 107.5 99 108C91 108 85 105.5 81 102Z'],
    seams: 'M82 75C93 72.5 104 75 115 84M84 87C95 87 106 90 119 94M83 97C91 99 99 99.5 106 98' },
  { fib: 'M110.5 63.5C114 70 118 80 124 92', id: 'frontDelt', m: 'frontDelt', parts: ['M105.5 60C113 58.5 120.5 59.5 123.5 63.5C126 72 127 85 129.5 99.5C123 95 116.5 88.5 113 80.5C110.5 73 108.5 66.5 105.5 60Z'] },
  { fib: 'M127.5 64.5C131.5 70 133.5 78 132.5 88', id: 'sideDelt', m: 'sideDelt', parts: [SIDE_DELT] },
  { fib: 'M103 110C102.5 126 102 142 101 158', id: 'obliques', m: 'obliques', parts: ['M99.5 106C106 104.5 111.5 102 114 103.5C115.5 116 113.5 128 110.5 138C108 146 107 152 108 158.5C104 162 100.5 164.5 97.5 167C98.5 150 98 122 99.5 106Z'],
    seams: 'M113 109L104.5 112.5M113 118.5L104 122.5M111.5 128L104 131.5' },
  { fib: 'M84 108.5C87 107.6 90.5 107.6 93 108.4M84 124C87 123.1 91 123.1 94 124M84 139.5C87 138.6 91 138.6 94 139.5M84 155C87 154.2 90.5 154.2 93.5 155', id: 'abs', m: 'abs', parts: [pad(81.2, 106, 95.5, 119), pad(81.2, 121.5, 96.5, 134.5), pad(81.2, 137, 96.5, 150),
    'M81.2 152.5C86 151.5 92 151.5 96 152.5C97 158 95 164 90 169C86.5 172 83 174 81.2 175Z'] },
  { fib: 'M137 98C139.5 105 140.3 112 140.3 119', id: 'triceps', m: 'triceps', parts: ['M133.5 93C138 99 141.8 109 142.2 121.5C141 125.5 137.8 126 136 123C136.8 114 136.3 104 132.5 97Z'] },
  { fib: 'M123 104C123.5 112 125.5 119 128 124', id: 'biceps', m: 'biceps', parts: ['M119 102C122 94.5 131.5 94 135.5 100C138.3 108 138 119 134.5 126.5C131.5 130 127.5 129.5 126.3 125.5C121.5 118.5 118.5 110 119 102Z'],
    seams: 'M127.5 99.5C128.5 108 129.5 116 130.5 126' },
  { fib: 'M131.5 134C134 142 138 152 142 161', id: 'forearm', m: 'forearm', parts: [FOREARM], seams: 'M139.5 128.5C140.5 139 142.5 151 144.5 164' },
  { fib: 'M85 184C86.5 192 87.3 199 87.8 204', id: 'adductors', parts: ['M81.5 180C85.5 179 89.5 179.5 92.5 180.5C92 189 90 199 88 208C86 203 84.5 194 81.5 184Z'] },
  { fib: 'M111.5 176C114 187 114 199 111.5 211M89 210C88 216 88.5 222 91 226', id: 'quads', m: 'quads', parts: [
    'M112.5 168C116.5 179 117.5 194 115.5 206C114 214 110.5 222 106.5 228C103 230.5 98 230.5 94 229.5C88 228.5 85 222 85.5 214C86 207.5 89 202 90.5 195C91.5 189 92 184 92 179.5C98 176 106 172 112.5 168Z'],
    seams: 'M108 172C104 184 103 200 104.5 216C105 221 105.5 224.5 106 227M100 176C99.5 190 99.5 206 98.5 219M88.5 207C93.5 210 97 217 98 228.5' },
  { id: 'knee', parts: ['M93.5 229C96 227 101 227 103.5 229.5C104.5 233 103 237 98.5 237.5C94.5 237 92.5 233 93.5 229Z'] },
  { fib: 'M87.5 241C86.5 248 86.5 255 87.5 260M109.5 241C111 248 111 254 109.5 259', id: 'calves', m: 'calves', parts: [
    'M89 235C85 241 84.5 252 86 262C87.5 267 91 267 92.5 262C94 254 93 243 89 235Z',
    'M108 235C112.5 242 114 252 111 262C109 266.5 105 265 104.5 258C104 250 105 242 108 235Z'],
    seams: 'M97.5 240C96.5 252 95.5 266 94.5 278' },
];

const BACK: Def[] = [
  { fib: 'M89 53C95 58 104 60.5 115 62', id: 'traps', m: 'traps', parts: ['M80.6 43.5C85 44.5 89 45.5 90.5 48C92.5 53 98 56 106 58C113 59 118.5 60 121.5 62C114 66 106.5 70 100.5 74.5C94 85 88 104 80.6 125Z'],
    seams: 'M89 50C93 56 100 60 110 61.5M100.5 74.5C96 78 90 79 84 78' },
  { fib: 'M104 80C109 76 114 73 118 72', id: 'scapula', parts: ['M100.5 76.5C106.5 72 113.5 68 120 67.5C118.5 77.5 116.5 88 114 96.5C107.5 98 100.5 98.5 93.5 100.5C95.5 92 97.5 84 100.5 76.5Z'],
    seams: 'M117 84C110 88 103 91 96 93' },
  { fib: 'M113 66C117 72 122 80 127 88', id: 'rearDelt', m: 'rearDelt', parts: ['M108.5 62C115 59.5 121.5 60 125.5 64C128 72 129.5 82 130.5 94C124 90 118 83 114 76C111.5 71 109.5 66 108.5 62Z'] },
  { fib: 'M127.5 64.5C131.5 70 133.5 78 132.5 88', id: 'sideDelt', m: 'sideDelt', parts: [SIDE_DELT] },
  { fib: 'M114 104C114.5 114 112.5 124 109.5 134', id: 'lats', m: 'lats', parts: ['M113.5 98.5C116.5 110 116.5 122 112.5 132C109.5 140 107.5 147 107.5 154C100 152 93 152.5 88.5 155C86 142 84 132 81.5 127C88 116 92 107 95 101C102 99 108 98.5 113.5 98.5Z'],
    seams: 'M112 107C106 114 99 122 92 130M113 120C108 128 102 136 96 143' },
  { fib: 'M84 133C85 143 85.5 153 85 162', id: 'lowerBack', m: 'lowerBack', parts: ['M81 129C84.5 127 88.5 129 89.5 135C91 145 91 156 89.5 166C87.5 168.5 83 168.5 81 166.5Z'] },
  { fib: 'M121 104C121.5 110 123 116 125 120M134 98C137 104 138.5 110 139 117', id: 'triceps', m: 'triceps', parts: [
    'M117.5 103C120 95 126.5 93.5 129.5 98.5C131.5 107 131.5 116 129.5 123C124.5 123.5 121 119.5 119.5 113.5C118.5 109.5 117.5 106 117.5 103Z',
    'M131 93C136.5 92 139 97 140 104C141.8 112 141.8 118 140 123C136.5 121 133 116.5 131.5 110C130.5 104 130.5 98 131 93Z'],
    seams: 'M124 123C127 124.5 132 124.5 137 123' },
  { fib: 'M131.5 134C134 142 138 152 142 161', id: 'forearm', m: 'forearm', parts: [FOREARM], seams: 'M134 131C136.5 141 139.5 153 143.5 164' },
  { fib: 'M86 169C94 164 104 163.5 111.5 168.5', id: 'glutes', m: 'glutes', parts: [
    'M81.4 163C88 157.5 100 155.5 108.5 160.5C114.5 166 117.5 177 116 188C114 198 105 203 95 202C86.5 201 81.4 195.5 81.4 187Z'],
    seams: 'M84 172C92 168 102 167 110 170' },
  { fib: 'M111 206C109 213 106.5 220 104.5 226M88.5 205C90 213 92.5 220 95 226', id: 'hamstrings', m: 'hamstrings', parts: [
    'M99 201.5C106 201 113 200 115.5 203C116 212 112 221 107.5 229C104 230 101.5 229.5 100 228C99 219 98.5 210 99 201.5Z',
    'M84.5 199.5C89 202 94.5 202.5 98 202C98 211 98.5 220 99.5 228.5C96 230 92 229 89.5 226C86 218 84.5 209 84.5 199.5Z'] },
  { fib: 'M89 238C87.5 245 87.5 253 89 259M108 238C110.5 244 111 251 110 257', id: 'calves', m: 'calves', parts: [
    'M88 232.5C94 233.5 98.5 240 98.8 252C98.5 261 94 267 89 265.5C85 259 84.5 248 85.8 240Z',
    'M99 232.5C105 231.5 111.5 237 113 247C113.5 256 109.5 262.5 104.5 263C100.5 258.5 98.8 249 99 232.5Z'],
    seams: 'M98.5 264C98 270 97.5 276 97 281' },
];

// ---------- tail, hackles, head ----------
/** Sickle feather along the cubic B-C1-C2-T, half width w at its widest, pointed tip. */
function sickle(B: XY, C1: XY, C2: XY, T: XY, w: number, k = 1): string {
  const n = (a: XY, b: XY): XY => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1; return [-dy / L, dx / L]; };
  const n1 = n(B, C2), n2 = n(C1, T), W = w * k;
  const o = (p: XY, nn: XY, s: number): string => `${r1(p[0] + nn[0] * s)} ${r1(p[1] + nn[1] * s)}`;
  return `M${B[0]} ${B[1]}C${o(C1, n1, W)} ${o(C2, n2, W * 0.7)} ${T[0]} ${T[1]}C${o(C2, n2, -W * 0.5)} ${o(C1, n1, -W * 0.8)} ${B[0]} ${B[1]}Z`;
}
type Feather = { b: XY; c1: XY; c2: XY; t: XY; w: number; g: boolean };
const TAIL: Feather[] = [   // right side; mirrored. Kept below the hands so nothing crosses the arms.
  { b: [92, 166], c1: [114, 176], c2: [142, 196], t: [151, 236], w: 11, g: true },
  { b: [92, 170], c1: [108, 190], c2: [126, 222], t: [128, 266], w: 9, g: false },
];

function tail(): El[] {
  const C = MAP_COLORS;
  const g = TAIL.filter(f => f.g), r = TAIL.filter(f => !f.g);
  const shapes = (fs: Feather[], k = 1) => sym(...fs.map(f => sickle(f.b, f.c1, f.c2, f.t, f.w, k)));
  const quills = (fs: Feather[]) => sym(...fs.map(f => `M${f.b[0]} ${f.b[1]}C${f.c1[0]} ${f.c1[1]} ${f.c2[0]} ${f.c2[1]} ${f.t[0]} ${f.t[1]}`));
  return [
    P(shapes(r), C.tailRust[0]), P(shapes(r, 0.45), C.tailRust[1]),
    P(shapes(g), C.tailGreen[0]), P(shapes(g, 0.45), C.tailGreen[1]),
    stroke(quills([...g, ...r]), '#F3D9A0', 0.5, 0.4),
  ];
}

function hackles(back: boolean): El[] {
  const C = MAP_COLORS;
  const fs: [number, number, number, number, number, number][] = back
    ? [[80, 40, 80, 61, 8.5, 0], [87, 40, 90.5, 60.5, 8.5, 0.4], [93, 39, 100, 58.5, 8.5, 0.8], [97.5, 38, 108, 55.5, 7.5, 1.2]]
    : [[91, 38, 99, 53, 5.5, 1.2], [88, 41, 93, 55, 5, 0.8]];
  const S = (f: number[]) => (f[0] === 80 ? (x: string) => x : sym);
  const d = fs.map(f => S(f)(leaf(f[0], f[1], f[2], f[3], f[4], f[5]))).join('');
  const d2 = fs.map(f => S(f)(leaf(f[0], f[1] + 1, f[2], f[3] - 2, f[4] * 0.45, f[5] - 0.8))).join('');
  const d3 = fs.map(f => S(f)(quill(f[0], f[1] + 2, f[2], f[3], f[5]))).join('');
  return [P(d, C.hackle[0], { stroke: C.outline, 'stroke-width': 0.5, 'stroke-opacity': 0.7 }), P(d2, C.hackle[1]), stroke(d3, C.hackle[2], 0.6, 0.8)];
}

const COMB = 'M68.5 18C66 13 66.5 8 69.5 5L73 11L74 2.5L78.5 9L81 0.8L84 8.5L88.5 2L89.5 10L94 5.5C95.5 10 94 15 91.5 18C85 15.5 75 15.5 68.5 18Z';
const HEAD = 'M80 11C91.5 11 96.5 19.5 96.5 29C96.5 38.5 90.5 46 80 47C69.5 46 63.5 38.5 63.5 29C63.5 19.5 68.5 11 80 11Z';

function head(back: boolean): El[] {
  const C = MAP_COLORS;
  const els: El[] = [
    P(COMB, C.comb[0], { stroke: C.comb[0], 'stroke-width': 1.6, 'stroke-linejoin': 'round' }),
    P(inset(COMB, 0.82, 1), C.comb[1]),
    P(HEAD, C.head[0], { stroke: C.outline, 'stroke-width': 0.8 }),
    P(inset(HEAD, 0.9, -1), C.head[1]),
    P(inset(HEAD, 0.5, -6, back ? 0 : -3), C.head[2], { opacity: 0.45 }),
  ];
  if (back) {
    // wattle tips peeking past the jaw, comb shadow at its base
    els.push(P('M64 31C66 40 72 45.5 80 46C88 45.5 94 40 96 31C92 37 86 39.5 80 39.5C74 39.5 68 37 64 31Z', C.head[0], { opacity: 0.6 }));
    return els;
  }
  els.push(
    // bare red face skin around the eyes
    P(sym('M88.5 21C93 21 95.5 25 95 30C94.5 34 91 36 87.5 35.5C84.5 34.5 83.5 31 84 27.5C84.5 23.5 86 21 88.5 21Z'), C.comb[0], { opacity: 0.85 }),
    // wattles
    P(sym('M78.5 37C74 41 72.5 49 74.5 54C76.5 57.5 80 56 80 50Z'), C.comb[0], { stroke: '#7E0C14', 'stroke-width': 0.5 }),
    P(sym('M78.6 40C76.2 43.5 75.6 48.5 76.6 52C78.2 52.6 79.4 50 79.5 46Z'), C.comb[1]),
    // eye rings, eyes, glints
    { tag: 'circle', a: { cx: 71.2, cy: 28, r: 4.1, fill: C.eye, stroke: C.outline, 'stroke-width': 0.6 } },
    { tag: 'circle', a: { cx: 88.8, cy: 28, r: 4.1, fill: C.eye, stroke: C.outline, 'stroke-width': 0.6 } },
    { tag: 'circle', a: { cx: 71.8, cy: 28.4, r: 2.1, fill: '#1B1410' } },
    { tag: 'circle', a: { cx: 88.2, cy: 28.4, r: 2.1, fill: '#1B1410' } },
    { tag: 'circle', a: { cx: 71.1, cy: 27.6, r: 0.7, fill: '#FFFFFF' } },
    { tag: 'circle', a: { cx: 87.5, cy: 27.6, r: 0.7, fill: '#FFFFFF' } },
    // angry brows
    P(sym('M83 23.5C86 21 90 19.5 94 19.8C91 21.5 87.5 23.5 84 25Z'), C.outline),
    // beak: upper mandible with hooked tip, darker gape
    P('M74.5 30.5C77 28.3 83 28.3 85.5 30.5C84.5 34 82 38.5 80 41.5C78 38.5 75.5 34 74.5 30.5Z', C.beak[1], { stroke: '#9A620A', 'stroke-width': 0.6, 'stroke-linejoin': 'round' }),
    P('M76.8 34.5C78.5 35.5 81.5 35.5 83.2 34.5C82.2 37 81 39.5 80 41.5C79 39.5 77.8 37 76.8 34.5Z', C.beak[0]),
    P('M77.5 30C79 29.4 81 29.4 82.5 30C81.5 31 78.5 31 77.5 30Z', '#FFE79A'),
    stroke('M78.4 31.6L79.1 31.4M80.9 31.4L81.6 31.6', '#6E4204', 0.7),
  );
  return els;
}

// ---------- assembly ----------
function tones(m: Muscle | undefined, prim: Set<Muscle>, sec: Set<Muscle>): [string, string, string] {
  const C = MAP_COLORS; // [fill, outline, fibre highlight]
  if (m && prim.has(m)) return [C.primary[1], C.primary[0], '#FF8A8F'];
  if (m && sec.has(m)) return [C.secondary[1], '#B9781F', '#FFF4DA'];
  return [C.plain[1], C.plainLine, C.plain[2]];
}

/** ids are `m-<muscle>`; pass qualifyIds to get `m-<view>-<muscle>` (used by renderMapPair so ids stay unique). */
export function renderMuscleMap(view: MapView, opts: MapOpts, qualifyIds = false): El[] {
  const C = MAP_COLORS;
  const prim = new Set(opts.primary), sec = new Set(opts.secondary.filter(m => !opts.primary.includes(m)));
  const back = view === 'back';
  const els: El[] = [];

  els.push({ tag: 'ellipse', a: { cx: 80, cy: 295, rx: 34, ry: 3.2, fill: '#000000', opacity: 0.18 } });
  if (back) els.push(...tail());
  // body silhouette: shadow tone with outline, then a lighter inner skin tone
  els.push(P(SIL_FILL, C.skin[1]));

  const defs = back ? BACK : FRONT;
  const seams: string[] = [];
  for (const d of defs) {
    if (!d.parts.length) { if (d.seams) seams.push(sym(d.seams)); continue; }
    const [fill, line, lite] = tones(d.m, prim, sec);
    const id = d.m ? (qualifyIds ? `m-${view}-${d.m}` : `m-${d.m}`) : undefined;
    els.push(P(sym(...d.parts), fill, { ...(id ? { id } : {}), stroke: line, 'stroke-width': 0.8, 'stroke-linejoin': 'round' }));
    if (d.seams) els.push(stroke(sym(d.seams), line, 0.7, 0.55));
    if (d.fib) els.push(stroke(sym(d.fib), lite, 1.1, 0.85));
  }
  if (seams.length) els.push(stroke(seams.join(''), C.plainLine, 0.7, 0.5));
  // spine / linea alba groove
  els.push(stroke(back ? 'M80 60L80 166' : 'M80 104L80 174', C.outline, 0.8, 0.55));
  // knuckles and toes
  els.push(stroke(sym('M141 178C144 177 148 177 152.5 178.5M141.5 184C144 183.5 147 183.5 150 184.5'), C.outline, 0.6, 0.45));
  // soft rim shadow inside the silhouette for volume, then the outline
  els.push(stroke(sym(CONTOUR), C.outline, 2.4, 0.12));
  els.push(stroke(sym(CONTOUR), C.outline, 1.1));
  els.push(...hackles(back), ...head(back));
  return els;
}

export function renderMapPair(opts: MapOpts): El[] {
  const col = opts.labelColor ?? '#8A8F96';
  const out: El[] = [];
  const place = (els: El[], dx: number) => els.map(e => ({ ...e, a: { ...e.a, transform: `translate(${dx} 4)` } }));
  out.push(...place(renderMuscleMap('front', opts, true), 6), ...place(renderMuscleMap('back', opts, true), 174));
  for (const [x, t] of [[86, 'Front'], [254, 'Back']] as const)
    out.push({ tag: 'text', a: { x, y: 315, 'text-anchor': 'middle', 'font-family': 'Inter, DejaVu Sans, sans-serif', 'font-size': 11, 'font-weight': 600, 'letter-spacing': 0.5, fill: col }, text: t });
  return out;
}

export { toSvg };
