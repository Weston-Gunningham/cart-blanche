// Fixed-step ball physics. Pure function of (hole, ball, shared clock), so two phones that
// replay the same shot at the same clock time see the same roll.
import { BALL_R as R, CUP_R, toLocal, inside, height, clamp, ease } from './builder.js';

export const G = 36, DT = 1 / 240, MAXV = 46, MAX_T = 16;
export const powerToSpeed = (p) => 2.4 + (MAXV - 2.4) * Math.pow(clamp(p, 0, 1), 1.35);
export const speedToPower = (v) => Math.pow(clamp((v - 2.4) / (MAXV - 2.4), 0, 1), 1 / 1.35);
const FR = 4.6, DRAG = 0.2;
const SURF = { felt: 1, ice: 0.16, wood: 0.85, sand: 4.6, goo: 7, rough: 2.2, glass: 0.6 };
const L = { s: 0, u: 0 };
const TAU = Math.PI * 2;
const frac = (v) => v - Math.floor(v);

// ---------- moving parts: pose as a function of time, shared with the renderer ----------
export function stompLift(o, t) { // 1 = fully open, 0 = shut
  const k = frac(t / o.per + o.ph), op = o.open;
  if (k < op) return 1;
  const d = (k - op) / (1 - op);
  if (d < 0.18) return 1 - (d / 0.18) ** 2;
  if (d < 0.68) return 0;
  return ease((d - 0.68) / 0.32);
}
export const slideU = (o, t) => o.u0 + (o.u1 - o.u0) * (0.5 - 0.5 * Math.cos((TAU * t) / o.per + o.ph));
const slideV = (o, t) => (o.u1 - o.u0) * 0.5 * Math.sin((TAU * t) / o.per + o.ph) * (TAU / o.per);
export const pendA = (o, t) => o.amp * Math.sin(o.sp * t + o.ph);
export const spinA = (o, t) => o.ph + (o.osc ? o.osc * Math.sin(o.sp * t) : o.sp * t);
const spinW = (o, t) => (o.osc ? o.osc * o.sp * Math.cos(o.sp * t) : o.sp);
export function moverPos(o, t, out) { // ping-pong or loop along points
  let d;
  if (o.loop) d = frac((t * o.sp) / o.len + o.ph) * o.len;
  else { const k = frac((t * o.sp) / (2 * o.len) + o.ph) * 2; d = (k < 1 ? k : 2 - k) * o.len; out.back = k >= 1; }
  let i = 1, p = o.pts;
  for (; i < p.length - 1; i++) { const l = Math.hypot(p[i][0] - p[i - 1][0], p[i][2] - p[i - 1][2]); if (d <= l) break; d -= l; }
  const a = p[i - 1], b = p[i], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, k = clamp(d / l, 0, 1);
  out.x = a[0] + (b[0] - a[0]) * k; out.y = a[1] + (b[1] - a[1]) * k; out.z = a[2] + (b[2] - a[2]) * k;
  const s = o.loop || !out.back ? 1 : -1; out.vx = ((b[0] - a[0]) / l) * o.sp * s; out.vz = ((b[2] - a[2]) / l) * o.sp * s;
  return out;
}
export const geyserOn = (z, t) => frac(t / z.per + z.ph) < z.on;
export const cannonYaw = (c, t) => c.a + c.sweep * Math.sin(c.sp * t);
export const fanK = (z, t) => (z.per ? Math.max(0, Math.sin((TAU * t) / z.per + (z.ph || 0))) : 1);

export function newBall(x, y, z) {
  return { x, y: y + R, z, vx: 0, vy: 0, vz: 0, st: 'rest', g: true, pc: -1, T: 0, still: 0, lip: 0, path: -1, d: 0, lat: 0, sp: 0, until: 0, can: -1, port: 0, sx: x, sy: y + R, sz: z, gy: 0, land: 0 };
}
export function shoot(b, ang, power, k = 1) {
  const v = powerToSpeed(power) * k;
  b.sx = b.x; b.sy = b.y; b.sz = b.z;
  b.vx = Math.sin(ang) * v; b.vz = Math.cos(ang) * v; b.vy = 0;
  b.st = 'roll'; b.g = true; b.T = 0; b.still = 0; b.lip = 0; b.port = 0; b.path = -1;
}

export class Sim {
  constructor(hole) {
    this.h = hole; const c = (this.cs = 4), bx = hole.box;
    this.ox = bx.x0 - 4; this.oz = bx.z0 - 4;
    this.nx = Math.ceil((bx.x1 - bx.x0 + 8) / c) + 1; this.nz = Math.ceil((bx.z1 - bx.z0 + 8) / c) + 1;
    const N = this.nx * this.nz;
    this.wg = Array.from({ length: N }, () => []); this.pg = Array.from({ length: N }, () => []);
    hole.walls.forEach((w, i) => this._put(this.wg, i, Math.min(w.x0, w.x1), Math.max(w.x0, w.x1), Math.min(w.z0, w.z1), Math.max(w.z0, w.z1), 0.7));
    hole.pieces.forEach((p, i) => {
      const seen = new Set();
      const add = (x, z) => { const k = this.cell(x, z); if (k >= 0 && !seen.has(k)) { seen.add(k); this.pg[k].push(i); } };
      const rot = Math.max(p.w0, p.w1) / 2 + 0.3;
      if (p.k === 2) { for (let x = -p.R - 1; x <= p.R + 1; x += 1.5) for (let z = -p.R - 1; z <= p.R + 1; z += 1.5) add(p.x + x, p.z + z); return; }
      for (let s = -0.5; s <= p.L + 1; s += 1) for (let u = -rot; u <= rot + 0.99; u += 1) {
        if (p.k === 1) { const h = p.a + (p.sg * s) / p.R, k = p.sg > 0 ? p.R + u : u - p.R; add(p.x - Math.cos(h) * k, p.z + Math.sin(h) * k); } else add(p.x + p.sa * s - p.ca * u, p.z + p.ca * s + p.sa * u);
      }
    });
    this.ground = -hole.lift;
    this.fl = { y: 0, p: -1 };
    this.ev = null;
    this.M = { x: 0, y: 0, z: 0, vx: 0, vz: 0, back: false };
  }
  cell(x, z) { const i = Math.floor((x - this.ox) / this.cs), j = Math.floor((z - this.oz) / this.cs); return i < 0 || j < 0 || i >= this.nx || j >= this.nz ? -1 : j * this.nx + i; }
  _put(g, i, x0, x1, z0, z1, m) {
    for (let z = Math.floor((z0 - m - this.oz) / this.cs); z <= Math.floor((z1 + m - this.oz) / this.cs); z++)
      for (let x = Math.floor((x0 - m - this.ox) / this.cs); x <= Math.floor((x1 + m - this.ox) / this.cs); x++)
        if (x >= 0 && z >= 0 && x < this.nx && z < this.nz) g[z * this.nx + x].push(i);
  }
  // Highest floor at or below the given foot height.
  floor(x, z, foot, t) {
    const f = this.fl; f.p = -1; f.y = -1e9; const c = this.cell(x, z); if (c < 0) return f;
    const P = this.h.pieces, g = this.pg[c];
    for (let i = 0; i < g.length; i++) {
      const p = P[g[i]]; toLocal(p, x, z, L); if (!inside(p, L.s, L.u)) continue;
      const y = height(p, L.s, L.u, t); if (y <= foot + 0.55 && y > f.y) { f.y = y; f.p = g[i]; }
    }
    return f;
  }
  hAt(pi, x, z, t) { const p = this.h.pieces[pi]; toLocal(p, x, z, L); return height(p, L.s, L.u, t); }
  zoneHas(z, x, zz) {
    const dx = x - z.x, dz = zz - z.z;
    if (z.r) return dx * dx + dz * dz < z.r * z.r;
    const s = dx * Math.sin(z.a) + dz * Math.cos(z.a), u = -dx * Math.cos(z.a) + dz * Math.sin(z.a);
    return Math.abs(s) < z.L / 2 && Math.abs(u) < z.W / 2;
  }
  hit(b, nx, ny, nz, pen, vx, vy, vz, e, kind) {
    if (b.g && Math.abs(ny) > 0.05) { const l = Math.hypot(nx, nz); if (l < 0.15) return; nx /= l; nz /= l; ny = 0; }
    b.x += nx * pen; b.y += ny * pen; b.z += nz * pen;
    const vn = (b.vx - vx) * nx + (b.vy - vy) * ny + (b.vz - vz) * nz;
    if (vn < 0) {
      b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny; b.vz -= (1 + e) * vn * nz;
      if (this.ev && vn < -1) this.ev(kind, -vn, b);
    }
  }
  capsule(b, ax, ay, az, bx, by, bz, r, cx, cy, cz, wx, wy, wz, e) { // spinning rod about c with angular velocity w
    const dx = bx - ax, dy = by - ay, dz = bz - az, l2 = dx * dx + dy * dy + dz * dz || 1;
    const k = clamp(((b.x - ax) * dx + (b.y - ay) * dy + (b.z - az) * dz) / l2, 0, 1);
    const px = ax + dx * k, py = ay + dy * k, pz = az + dz * k;
    let nx = b.x - px, ny = b.y - py, nz = b.z - pz; const d = Math.sqrt(nx * nx + ny * ny + nz * nz), rr = r + R;
    if (d >= rr || d < 1e-6) return;
    nx /= d; ny /= d; nz /= d;
    const rx = px - cx, ry = py - cy, rz = pz - cz;
    this.hit(b, nx, ny, nz, rr - d, wy * rz - wz * ry, wz * rx - wx * rz, wx * ry - wy * rx, e, 'clack');
  }
  box(b, cx, cz, a, hl, hw, y0, y1, vx, vy, vz, e) {
    if (b.y - R > y1 || b.y + R < y0) return;
    const sa = Math.sin(a), ca = Math.cos(a), dx = b.x - cx, dz = b.z - cz, s = dx * sa + dz * ca, u = -dx * ca + dz * sa;
    const qs = clamp(s, -hl, hl), qu = clamp(u, -hw, hw); let ns = s - qs, nu = u - qu, d = Math.hypot(ns, nu), pen;
    if (d >= R) return;
    if (d < 1e-6) { const ps = hl - Math.abs(s), pu = hw - Math.abs(u); if (ps < pu) { ns = Math.sign(s) || 1; nu = 0; pen = ps + R; } else { ns = 0; nu = Math.sign(u) || 1; pen = pu + R; } } else { ns /= d; nu /= d; pen = R - d; }
    this.hit(b, ns * sa - nu * ca, 0, ns * ca + nu * sa, pen, vx, vy, vz, e, 'clack');
  }
  movers(b, t) {
    const D = this.h.dyn;
    for (let i = 0; i < D.length; i++) {
      const o = D[i], dx = b.x - o.x, dz = b.z - o.z; if (dx * dx + dz * dz > o.reach * o.reach) continue;
      const sa = Math.sin(o.a), ca = Math.cos(o.a);
      if (o.k === 'mill') {
        const hy = o.y + o.hub, s = dx * sa + dz * ca; if (Math.abs(s) > 1.6) continue;
        for (let j = 0; j < o.n; j++) {
          const th = o.sp * t + o.ph + (TAU * j) / o.n, sn = Math.sin(th), cs = Math.cos(th); if (cs < 0.2) continue;
          const px = -ca * sn, py = -cs, pz = sa * sn;
          this.capsule(b, o.x + px, hy + py, o.z + pz, o.x + px * o.len, hy + py * o.len, o.z + pz * o.len, 0.55, o.x, hy, o.z, sa * -o.sp, 0, ca * -o.sp, 0.5);
        }
      } else if (o.k === 'spin') {
        const A = o.a + spinA(o, t), y = o.y + (o.hy ?? 0.6), w = spinW(o, t);
        for (let j = 0; j < o.arms; j++) { const th = A + (TAU * j) / o.arms; this.capsule(b, o.x, y, o.z, o.x + Math.sin(th) * o.len, y, o.z + Math.cos(th) * o.len, o.r ?? 0.45, o.x, y, o.z, 0, w, 0, 0.7); }
        this.cyl(b, o.x, o.z, o.hubR ?? 0.9, o.y, o.y + 2, 0, 0, 0.7, 0);
      } else if (o.k === 'slide') {
        const u = slideU(o, t), v = slideV(o, t);
        this.box(b, o.x - ca * u, o.z + sa * u, o.a, o.l / 2, o.size / 2, o.y - 0.2, o.y + o.h, -ca * v, 0, sa * v, 0.55);
      } else if (o.k === 'pend') {
        const A = pendA(o, t), w = o.amp * o.sp * Math.cos(o.sp * t + o.ph), py = o.y + o.H, sn = Math.sin(A), cs = Math.cos(A);
        const X = o.x - ca * sn * o.len, Y = py - cs * o.len, Z = o.z + sa * sn * o.len;
        this.capsule(b, X, Y, Z, X, Y + 0.01, Z, o.r, X, Y, Z, 0, 0, 0, 0); // position push
        const nx = b.x - X, ny = b.y - Y, nz = b.z - Z, d = Math.hypot(nx, ny, nz);
        if (d < o.r + R + 0.03) { const vx = -ca * cs * o.len * w, vz = sa * cs * o.len * w, h = Math.hypot(nx, nz) || 1; this.hit(b, nx / h, 0, nz / h, 0, vx, 0, vz, 0.7, 'thump'); }
      } else if (o.k === 'stomp') {
        const y0 = o.y + stompLift(o, t) * o.lift; if (y0 > b.y + R) continue;
        this.box(b, o.x, o.z, o.a, o.l / 2, o.w / 2, y0, y0 + o.h, 0, 0, 0, 0.6);
      } else if (o.k === 'mover') {
        const m = moverPos(o, t, this.M); this.cyl(b, m.x, m.z, o.r, m.y - 0.2, m.y + o.h, m.vx, m.vz, 0.7, 0);
      }
    }
  }
  cyl(b, cx, cz, r, y0, y1, vx, vz, e, kick) {
    if (b.y - R > y1 || b.y + R < y0) return;
    let nx = b.x - cx, nz = b.z - cz; const d = Math.sqrt(nx * nx + nz * nz), rr = r + R; if (d >= rr || d < 1e-6) return;
    nx /= d; nz /= d; const was = this.ev; if (kick) this.ev = null;
    this.hit(b, nx, 0, nz, rr - d, vx, 0, vz, e, 'clack');
    if (kick) { this.ev = was; const vn = b.vx * nx + b.vz * nz; if (vn < kick) { b.vx += (kick - vn) * nx; b.vz += (kick - vn) * nz; } if (this.ev) this.ev('bumper', kick, b, cx, cz); }
  }
  end(b, st) { b.st = st; b.vx = b.vy = b.vz = 0; if (this.ev) this.ev(st, 1, b); }
  pathAt(P, d, o) {
    let i = 1; const c = P.cum; while (i < c.length - 1 && c[i] < d) i++;
    const a = P.pts[i - 1], q = P.pts[i], l = c[i] - c[i - 1] || 1, k = (d - c[i - 1]) / l;
    o.x = a[0] + (q[0] - a[0]) * k; o.y = a[1] + (q[1] - a[1]) * k; o.z = a[2] + (q[2] - a[2]) * k;
    o.tx = (q[0] - a[0]) / l; o.ty = (q[1] - a[1]) / l; o.tz = (q[2] - a[2]) / l; return o;
  }
  step(b, t) {
    const dt = DT, H = this.h; b.T += dt;
    if (b.st === 'path') {
      const P = H.paths[b.path], q = this.pathAt(P, clamp(b.d, 0, P.len), (this.Q ||= {}));
      b.sp -= G * H.gf * q.ty * dt; b.sp -= Math.sign(b.sp) * 0.8 * dt;
      if (P.vmin && b.sp < P.vmin) b.sp = Math.min(P.vmin, b.sp + 60 * dt);
      b.d += b.sp * dt; this.pathAt(P, clamp(b.d, 0, P.len), q);
      if (!P.keep) b.lat *= 1 - 6 * dt;
      const h = Math.hypot(P.pts[1][0] - P.pts[0][0], P.pts[1][2] - P.pts[0][2]) || 1, rx = P.keep ? -Math.cos(P.a) : 0, rz = P.keep ? Math.sin(P.a) : 0;
      b.x = q.x + rx * b.lat; b.y = q.y; b.z = q.z + rz * b.lat;
      b.vx = q.tx * b.sp; b.vy = q.ty * b.sp; b.vz = q.tz * b.sp; b.g = false;
      if (b.d >= P.len || (b.d <= 0 && b.sp < 0)) {
        if (b.d >= P.len && P.exitV) { const k = P.exitV / (Math.abs(b.sp) || 1); b.vx *= k; b.vy *= k; b.vz *= k; }
        if (!P.keep && b.d >= P.len) b.vy = Math.min(b.vy, 0);
        b.st = 'roll'; b.port = 0.35; b.path = -1; if (this.ev) this.ev('pipeout', 1, b);
      }
      return b.st;
    }
    if (b.st === 'held') {
      const c = H.cannons[b.can], y = cannonYaw(c, t); b.x = c.x; b.z = c.z; b.y = c.y + c.my; b.vx = b.vy = b.vz = 0;
      if (b.T >= b.until) {
        const ch = Math.cos(c.el) * c.v; b.vx = Math.sin(y) * ch; b.vz = Math.cos(y) * ch; b.vy = Math.sin(c.el) * c.v;
        b.st = 'roll'; b.g = false; b.port = 0.6; b.land = c.keep; if (this.ev) this.ev('cannon', 1, b);
      }
      return b.st;
    }
    if (b.port > 0) b.port -= dt; if (b.lip > 0) b.lip -= dt;
    b.vy -= G * H.gf * dt;
    // surface
    if (b.g) {
      let k = SURF[H.pieces[b.pc]?.surf] ?? 1, busy = false; const Z = H.zones;
      for (let i = 0; i < Z.length; i++) {
        const z = Z[i]; if (Math.abs(b.y - R - z.y) > 1.6 || !this.zoneHas(z, b.x, b.z)) continue;
        if (z.k === 'sand') k = SURF.sand; else if (z.k === 'goo') k = SURF.goo; else if (z.k === 'ice') k = SURF.ice;
        else if (z.k === 'water') { this.end(b, 'splash'); return b.st; }
        else if (z.k === 'boost') { const sx = Math.sin(z.a), sz = Math.cos(z.a), v = b.vx * sx + b.vz * sz; if (v < z.v) { const a = Math.min(150 * dt, z.v - v); b.vx += sx * a; b.vz += sz * a; } busy = true; if (this.ev) this.ev('boost', 1, b); }
        else if (z.k === 'belt') { const tx = Math.sin(z.a) * z.v - b.vx, tz = Math.cos(z.a) * z.v - b.vz, l = Math.hypot(tx, tz) || 1, a = Math.min(26 * dt, l); b.vx += (tx / l) * a; b.vz += (tz / l) * a; k = 0; busy = true; }
        else if (z.k === 'table') { const rx = b.x - z.x, rz = b.z - z.z, l0 = Math.hypot(rx, rz) || 1, tx = rz * z.om + (rx / l0) * 2.6 - b.vx, tz = -rx * z.om + (rz / l0) * 2.6 - b.vz, l = Math.hypot(tx, tz) || 1, a = Math.min(20 * dt, l); b.vx += (tx / l) * a; b.vz += (tz / l) * a; k = 0.3; busy = true; }
        else if (z.k === 'jelly') { b.vy = z.vy; b.g = false; if (z.push) { b.vx += Math.sin(z.a) * z.push; b.vz += Math.cos(z.a) * z.push; } if (this.ev) this.ev('jelly', 1, b); }
        else if (z.k === 'geyser' && geyserOn(z, t)) { b.vy = z.vy; b.g = false; if (z.push) { b.vx = b.vx * 0.4 + Math.sin(z.a) * z.push; b.vz = b.vz * 0.4 + Math.cos(z.a) * z.push; } if (this.ev) this.ev('geyser', 1, b); }
      }
      const v = Math.sqrt(b.vx * b.vx + b.vy * b.vy + b.vz * b.vz);
      if (v > 1e-5) { const q = Math.max(0, 1 - ((FR * k + DRAG * v * Math.min(1, k * 1.5 + 0.1)) * dt) / v); b.vx *= q; b.vy *= q; b.vz *= q; }
      b.busy = busy;
    }
    { // forces that also reach airborne balls
      const Z = H.zones;
      for (let i = 0; i < Z.length; i++) {
        const z = Z[i];
        if (z.k === 'fan') { if (b.y - z.y < 6 && this.zoneHas(z, b.x, b.z)) { const a = z.acc * fanK(z, t) * dt; b.vx += Math.sin(z.a) * a; b.vz += Math.cos(z.a) * a; if (z.up) b.vy += z.up * dt; if (a > 0) b.busy = true; } }
        else if (z.k === 'magnet') {
          const dx = z.x - b.x, dz = z.z - b.z, d = Math.sqrt(dx * dx + dz * dz);
          if (d < z.r && d > 0.05 && Math.abs(b.y - z.y) < 5) { const a = (z.pull * (1 - (d / z.r) * 0.7) * dt) / d; b.vx += dx * a; b.vz += dz * a; if (Math.abs(z.pull) > 9) b.busy = d > 1; }
        }
      }
    }
    const sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy + b.vz * b.vz); if (sp > 62) { const k = 62 / sp; b.vx *= k; b.vy *= k; b.vz *= k; }
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    // floor
    const f = this.floor(b.x, b.z, b.y - R, t); const was = b.g; b.g = false;
    if (f.p >= 0) {
      const fy = f.y, pi = f.p, e = 0.02, gx = (this.hAt(pi, b.x + e, b.z, t) - this.hAt(pi, b.x - e, b.z, t)) / (2 * e), gz = (this.hAt(pi, b.x, b.z + e, t) - this.hAt(pi, b.x, b.z - e, t)) / (2 * e);
      const ny = 1 / Math.sqrt(1 + gx * gx + gz * gz), nx = -gx * ny, nz = -gz * ny, gap = (b.y - fy) * ny - R;
      const vn = b.vx * nx + b.vy * ny + b.vz * nz;
      if (gap < 0.001) {
        if (vn < 0) {
          const hard = vn < -3, el = hard ? 0.42 : 0; b.vx -= (1 + el) * vn * nx; b.vy -= (1 + el) * vn * ny; b.vz -= (1 + el) * vn * nz;
          if (hard) { if (b.land) { b.vx *= b.land; b.vz *= b.land; b.land = 0; } if (this.ev) this.ev('land', -vn, b); } else b.land = 0;
          b.g = !hard || -vn * 0.42 < 1;
        } else b.g = vn < 0.5;
        b.y = fy + R / ny;
      } else if (was && gap < 0.1 && vn < 1.2) { b.y = fy + R / ny; if (vn > 0) { b.vx -= vn * nx; b.vy -= vn * ny; b.vz -= vn * nz; } b.g = true; }
      if (b.g) { b.pc = pi; b.gy = Math.sqrt(gx * gx + gz * gz); }
    } else if (b.y - R <= this.ground) { b.y = this.ground + R; this.end(b, H.opt.sea ? 'splash' : 'out'); return b.st; }
    // rails, blocks
    const c = this.cell(b.x, b.z);
    if (c >= 0) {
      const g = this.wg[c], W = H.walls;
      for (let i = 0; i < g.length; i++) {
        const w = W[g[i]], dx = w.x1 - w.x0, dz = w.z1 - w.z0, k = clamp(((b.x - w.x0) * dx + (b.z - w.z0) * dz) / (dx * dx + dz * dz || 1), 0, 1);
        let nx = b.x - w.x0 - dx * k, nz = b.z - w.z0 - dz * k; const d = Math.sqrt(nx * nx + nz * nz); if (d >= R || d < 1e-7) continue;
        const y0 = w.y0 + (w.y1 - w.y0) * k; if (b.y - R > y0 + w.h - 0.12 || b.y + R * 0.6 < y0 - 0.1) continue;
        this.hit(b, nx / d, 0, nz / d, R - d, 0, 0, 0, w.e, 'wall');
      }
    }
    const Y = H.cyls; for (let i = 0; i < Y.length; i++) { const o = Y[i], dx = b.x - o.x, dz = b.z - o.z, q = o.r + R; if (dx * dx + dz * dz < q * q) this.cyl(b, o.x, o.z, o.r, o.y - 0.3, o.y + o.h, 0, 0, 0.75, o.kick); }
    if (H.dyn.length) this.movers(b, t);
    // cup
    const cx = b.x - H.cup.x, cz = b.z - H.cup.z, cd = cx * cx + cz * cz, dy = b.y - R - H.cup.y;
    if (cd < CUP_R * CUP_R * 5 && Math.abs(dy) < 0.6) {
      const d = Math.sqrt(cd), v = Math.sqrt(b.vx * b.vx + b.vz * b.vz);
      if (d < CUP_R && b.lip <= 0) {
        const off = v > 0.01 ? Math.abs(cx * b.vz - cz * b.vx) / v : 0, chord = Math.sqrt(Math.max(0, 1 - (off / CUP_R) ** 2));
        if (v < 17 * chord * (0.7 + 0.3 / Math.max(0.4, H.gf)) || v < 3) { b.vin = v; this.end(b, 'cup'); return b.st; }
        b.lip = 0.4; b.vy = 1.5 + v * 0.1; b.g = false; const s = Math.sign(cx * b.vz - cz * b.vx) || 1, th = s * 0.35 * (off / CUP_R), q = 0.8;
        const nx = (b.vx * Math.cos(th) + b.vz * Math.sin(th)) * q; b.vz = (-b.vx * Math.sin(th) + b.vz * Math.cos(th)) * q; b.vx = nx; if (this.ev) this.ev('lip', v, b);
      } else if (v < 7 && d > 0.01) { b.vx -= (cx / d) * 7 * dt; b.vz -= (cz / d) * 7 * dt; }
    }
    // transport
    if (b.port <= 0) {
      const P = H.paths;
      for (let i = 0; i < P.length; i++) {
        const p = P[i], a = p.pts[0], dx = b.x - a[0], dz = b.z - a[2]; if (Math.abs(b.y - a[1]) > 1.3) continue;
        const sa = Math.sin(p.a), ca = Math.cos(p.a), s = dx * sa + dz * ca, u = -dx * ca + dz * sa, vf = b.vx * sa + b.vz * ca;
        if (p.drop || p.any) { if (dx * dx + dz * dz > p.r * p.r) continue; } else if (Math.abs(u) > p.r || s < -0.1 || s > 0.8 || vf < 1) continue;
        b.st = 'path'; b.path = i; b.d = 0.01; b.lat = p.keep ? u : 0; b.sp = p.keep ? vf : Math.max(vf, 5); if (this.ev) this.ev(p.keep ? 'loop' : 'pipe', 1, b); return b.st;
      }
      const Q = H.portals;
      for (let i = 0; i < Q.length; i++) {
        const p = Q[i];
        for (let w = 0; w < (p.two ? 2 : 1); w++) {
          const px = w ? p.x2 : p.x, pz = w ? p.z2 : p.z, py = w ? p.y2 : p.y, dx = b.x - px, dz = b.z - pz; if (dx * dx + dz * dz > p.r * p.r || Math.abs(b.y - R - py) > 1.8) continue;
          const v = Math.max(p.vmin, Math.hypot(b.vx, b.vz)), a = w ? p.a + Math.PI : p.a2; b.x = w ? p.x : p.x2; b.z = w ? p.z : p.z2; b.y = (w ? p.y : p.y2) + R;
          b.vx = Math.sin(a) * v; b.vz = Math.cos(a) * v; b.vy = 0; b.port = 0.5; b.g = true; b.x += b.vx * 0.02; b.z += b.vz * 0.02; if (this.ev) this.ev('portal', 1, b); return b.st;
        }
      }
      const C = H.cannons;
      for (let i = 0; i < C.length; i++) { const k = C[i], dx = b.x - k.x, dz = b.z - k.z; if (dx * dx + dz * dz < k.r * k.r && Math.abs(b.y - R - k.y) < 1.2) { b.st = 'held'; b.can = i; b.until = b.T + k.wait; if (this.ev) this.ev('load', 1, b); return b.st; } }
    }
    // rest
    const v2 = b.vx * b.vx + b.vz * b.vz;
    if (b.g && !b.busy && v2 < 0.16 && b.gy < 0.13 / Math.max(0.5, H.gf)) { b.still += dt; if (b.still > 0.12) { this.end(b, 'rest'); return b.st; } } else b.still = 0;
    if (b.T > MAX_T && b.g) { this.end(b, 'rest'); return b.st; }
    if (b.T > MAX_T + 8) { this.end(b, 'out'); }
    return b.st;
  }
  // Run a shot to its end. Returns final ball. Used by CPU players, tools and preview.
  run(b, t, maxT = MAX_T + 9) { const n = Math.ceil(maxT / DT); for (let i = 0; i < n; i++) { const s = this.step(b, t + i * DT); if (s !== 'roll' && s !== 'path' && s !== 'held') break; } return b; }
}
export const done = (b) => b.st === 'rest' || b.st === 'cup' || b.st === 'splash' || b.st === 'out';
