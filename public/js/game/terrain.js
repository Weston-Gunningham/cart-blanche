// The park: where each course sits, ground height, and distance to the nearest hole.
import { getHole, COURSES } from '../courses/index.js'; import { PLACE, PAR } from '../courses/baked.js'; import { Sim } from '../sim/physics.js'; import { BALL_R } from '../sim/builder.js';
export { PAR };
export const ZR = 172, ZD = 318, EDGE = 536, SEA = -0.55;
export const ZONES = [0, 1, 2, 3, 4].map((i) => { const a = (i / 5) * Math.PI * 2; return { i, a, x: Math.sin(a) * ZD, z: Math.cos(a) * ZD, gx: Math.sin(a) * 118, gz: Math.cos(a) * 118 }; });
export const sm = (a, b, v) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
const hash = (x, z) => { let h = Math.imul(x, 374761393) + Math.imul(z, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, z) { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
// ---- holes in the world ----
const wh = new Map();
export function worldHole(c, i) {
  const k = c * 100 + i; if (wh.has(k)) return wh.get(k); const H = getHole(c, i), [ox, oz, a] = PLACE[c][i], Z = ZONES[c], W = { H, c, i, x: Z.x + ox, z: Z.z + oz, a, y: H.lift, ca: Math.cos(a), sa: Math.sin(a), par: PAR[c][i], _sim: null };
  W.toW = (x, y, z, o = {}) => { o.x = W.x + x * W.ca + z * W.sa; o.y = y + W.y; o.z = W.z - x * W.sa + z * W.ca; return o; };
  W.toL = (x, y, z, o = {}) => { const dx = x - W.x, dz = z - W.z; o.x = dx * W.ca - dz * W.sa; o.y = y - W.y; o.z = dx * W.sa + dz * W.ca; return o; };
  Object.defineProperty(W, 'sim', { get() { return (W._sim ||= new Sim(H)); } });
  const c0 = W.toW(H.cx, 0, H.cz); W.cx = c0.x; W.cz = c0.z; W.rad = H.rad; W.tee = W.toW(H.tee.x, H.tee.y, H.tee.z); W.tee.a = H.tee.a + a; W.cup = W.toW(H.cup.x, H.cup.y, H.cup.z);
  wh.set(k, W); return W;
}
export const allHoles = () => { const o = []; for (let c = 0; c < 5; c++) for (let i = 0; i < 18; i++) o.push(worldHole(c, i)); return o; };
// ---- distance field to hole footprints ----
export const DG = 2.5, DN = Math.ceil(1130 / DG); const HALF = 565;
export const D = new Float32Array(DN * DN).fill(1e6);
export const GS = 5, GN = Math.ceil(1130 / GS) + 1; export const Hgt = new Float32Array(GN * GN); export const Pth = new Float32Array(GN * GN);
const paths = [];
export function pathDist(x, z) { let b = 1e9; for (const p of paths) { const dx = p[2] - p[0], dz = p[3] - p[1], k = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz))), d = Math.hypot(x - p[0] - dx * k, z - p[1] - dz * k); if (d < b) b = d; } return b; }
export function initTerrain() {
  for (const W of allHoles()) for (const [x, z] of W.H.foot) { const q = W.toW(x, 0, z), i = Math.round((q.x + HALF) / DG), j = Math.round((q.z + HALF) / DG); if (i >= 0 && j >= 0 && i < DN && j < DN) D[j * DN + i] = 0; }
  const a = DG, b = DG * 1.414; for (let j = 1; j < DN; j++) for (let i = 1; i < DN - 1; i++) { const k = j * DN + i; D[k] = Math.min(D[k], D[k - 1] + a, D[k - DN] + a, D[k - DN - 1] + b, D[k - DN + 1] + b); }
  for (let j = DN - 2; j >= 0; j--) for (let i = DN - 2; i > 0; i--) { const k = j * DN + i; D[k] = Math.min(D[k], D[k + 1] + a, D[k + DN] + a, D[k + DN + 1] + b, D[k + DN - 1] + b); }
  for (const Z of ZONES) { const t = worldHole(Z.i, 0).tee; paths.push([Math.sin(Z.a) * 30, Math.cos(Z.a) * 30, Z.gx, Z.gz], [Z.gx, Z.gz, t.x - Math.sin(t.a) * 9, t.z - Math.cos(t.a) * 9]); }
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) { const x = i * GS - HALF, z = j * GS - HALF, k = j * GN + i; Pth[k] = pathDist(x, z); Hgt[k] = rawH(x, z, Pth[k]); }
}
export function holeDist(x, z) { const i = Math.round((x + HALF) / DG), j = Math.round((z + HALF) / DG); return i < 0 || j < 0 || i >= DN || j >= DN ? 1e6 : D[j * DN + i]; }
export const zoneW = (i, x, z) => 1 - sm(ZR - 22, ZR + 8, Math.hypot(x - ZONES[i].x, z - ZONES[i].z));
function rawH(x, z, pd) {
  const free = sm(5, 24, holeDist(x, z)), r = Math.hypot(x, z), n = noise(x * 0.02 + 9, z * 0.02 + 4) * 0.7 + noise(x * 0.055, z * 0.055 + 30) * 0.3; let inZ = 0; for (let i = 0; i < 5; i++) inZ = Math.max(inZ, zoneW(i, x, z));
  let h = (n - 0.32) * (15 - inZ * 8.5); h = Math.max(h, -1) * free;
  const c = zoneW(2, x, z); if (c > 0) { const isl = sm(0.5, 0.64, noise(x * 0.035 + 3, z * 0.035 + 7)); const s = -2.4 + (isl * 4.2 + 0.2) * Math.min(1, free * 1.4 + isl * 0.2); h = h * (1 - c) + s * c; }
  const f = zoneW(4, x, z); if (f > 0) { const cr = noise(x * 0.06 + 80, z * 0.06); h += f * free * (cr > 0.66 ? -(cr - 0.66) * 9 : 0); }
  const fl = Math.min(sm(44, 70, r), Math.max(sm(6, 17, pd), 0)); h = h * fl + 0.12 * (1 - fl); return h + sm(505, 545, r) * 7;
}
export function groundAt(x, z) { const fx = Math.max(0, Math.min(GN - 1.001, (x + HALF) / GS)), fz = Math.max(0, Math.min(GN - 1.001, (z + HALF) / GS)), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * GN + i; return u + v < 1 ? Hgt[k] + (Hgt[k + 1] - Hgt[k]) * u + (Hgt[k + GN] - Hgt[k]) * v : Hgt[k + GN + 1] + (Hgt[k + GN] - Hgt[k + GN + 1]) * (1 - u) + (Hgt[k + 1] - Hgt[k + GN + 1]) * (1 - v); }
// Highest drivable surface at or below foot + step. Holes count as ground for the cart.
const Q = { x: 0, y: 0, z: 0 }; export const surf = { y: 0, hole: null };
let near = [], nx = 1e9, nz = 1e9;
export function surfaceAt(x, z, foot, step, t) {
  if (Math.abs(x - nx) + Math.abs(z - nz) > 8) { nx = x; nz = z; near = allHoles().filter((W) => Math.hypot(W.cx - x, W.cz - z) < W.rad + 14); }
  let y = groundAt(x, z), h = null; const sea = zoneW(2, x, z) > 0.4 && y < SEA; if (sea) y = SEA - 0.25;
  for (const W of near) { W.toL(x, 0, z, Q); const f = W.sim.floor(Q.x, Q.z, foot + step - 0.55 - W.y, t); if (f.p >= 0 && f.y + W.y > y) { y = f.y + W.y; h = W; } }
  surf.y = y; surf.hole = h; surf.sea = sea && !h; surf.near = near; return surf;
}
