// Arcade cart driving: push the stick where you want to go.
import { surfaceAt, SEA, EDGE, groundAt } from './terrain.js'; import { colliders } from '../gfx/world.js';
const Q = {}, cg = new Map(); let built = 0;
function near(x, z) { if (built !== colliders.length) { cg.clear(); built = colliders.length; for (const c of colliders) for (let i = Math.floor((c.x - c.r - 3) / 20); i <= Math.floor((c.x + c.r + 3) / 20); i++) for (let j = Math.floor((c.z - c.r - 3) / 20); j <= Math.floor((c.z + c.r + 3) / 20); j++) { const k = i * 4096 + j; if (!cg.has(k)) cg.set(k, []); cg.get(k).push(c); } } return cg.get(Math.floor(x / 20) * 4096 + Math.floor(z / 20)) || []; }
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export class Driver {
  constructor() { this.x = 0; this.y = 0; this.z = 0; this.yaw = 0; this.vx = 0; this.vz = 0; this.vy = 0; this.air = false; this.sp = 0; this.steer = 0; this.acc = 0; this.fuel = 1; this.boosting = false; this.sea = false; this.stuck = 0; this.fly = null; this.ev = () => {}; }
  put(x, y, z, yaw) { Object.assign(this, { x, y, z, yaw, vx: 0, vz: 0, vy: 0, sp: 0, air: false, fly: null }); }
  hop(v = 17) { if (!this.air && !this.fly) { this.vy = v; this.air = true; this.ev('hop'); } }
  // Cartoon spring: fly in an arc to a spot. Always arrives.
  spring(x, y, z, yaw) { const d = Math.hypot(x - this.x, z - this.z); this.fly = { a: [this.x, this.y, this.z], b: [x, y, z], t: 0, T: 0.7 + Math.min(1.5, d / 130), h: 9 + d * 0.16, y0: this.yaw, y1: yaw ?? Math.atan2(x - this.x, z - this.z) }; this.ev('spring'); }
  // Low rails: bounce over them. Tall blocks: bump off them.
  rails(near) {
    const v = Math.hypot(this.vx, this.vz); if (v < 1) return; const look = this.air ? 1.1 : 1.6 + v * 0.17, ux = this.vx / v, uz = this.vz / v; let best = 1e9, top = 0;
    for (const W of near) {
      W.toL(this.x, 0, this.z, Q); const ax = Q.x, az = Q.z; W.toL(this.x + ux * look, 0, this.z + uz * look, Q); const dx = Q.x - ax, dz = Q.z - az;
      for (const w of W.H.walls) { if (w.t === 2) continue; const ex = w.x1 - w.x0, ez = w.z1 - w.z0, den = dx * ez - dz * ex; if (Math.abs(den) < 1e-6) continue; const q = ((w.x0 - ax) * ez - (w.z0 - az) * ex) / den, r = ((w.x0 - ax) * dz - (w.z0 - az) * dx) / den; if (q < 0 || q > 1 || r < -0.04 || r > 1.04) continue; const b = w.y0 + (w.y1 - w.y0) * r + W.y, h = b + w.h; if (h < this.y + 0.2 || b > this.y + 3) continue;
        if (h - this.y > 3.6) { if (q * look < 1.25) { const l = Math.hypot(ex, ez), s = Math.sign(den) || 1; let nx = -ez / l, nz = ex / l; if (nx * dx + nz * dz > 0) { nx = -nx; nz = -nz; } const wx = nx * W.ca + nz * W.sa, wz = -nx * W.sa + nz * W.ca, vn = this.vx * wx + this.vz * wz; if (vn < 0) { this.vx -= 1.4 * vn * wx; this.vz -= 1.4 * vn * wz; this.x += wx * 0.05; this.z += wz * 0.05; if (vn < -6) this.ev('bump', -vn); } } continue; }
        if (q * look < best) { best = q * look; top = h; } }
    }
    if (best < 1e9 && !this.air) { this.vy = Math.sqrt(80 * (top - this.y + 0.45)); this.air = true; const m = 9; if (v < m) { this.vx = ux * m; this.vz = uz * m; } this.ev('hop'); }
  }
  update(dt, inp, t) { // inp: {dir, mag, boost}
    if (this.fly) { const f = this.fly; f.t += dt / f.T; const k = Math.min(1, f.t), e = k; this.x = f.a[0] + (f.b[0] - f.a[0]) * e; this.z = f.a[2] + (f.b[2] - f.a[2]) * e; this.y = f.a[1] + (f.b[1] - f.a[1]) * e + 4 * f.h * k * (1 - k); this.yaw = f.y0 + wrap(f.y1 - f.y0) * k; this.air = true; if (k >= 1) { this.fly = null; this.air = false; this.vx = this.vz = this.vy = 0; this.sp = 0; this.ev('land', 14); } return; }
    const mag = inp.mag, boost = inp.boost && this.fuel > 0.02 && mag > 0.1; this.fuel = Math.max(0, Math.min(1, this.fuel + (boost ? -dt * 0.42 : dt * 0.24))); if (boost && !this.boosting) this.ev('boost'); this.boosting = boost;
    const top = (this.sea ? 15 : 25) * (boost ? 1.75 : 1), sp0 = Math.hypot(this.vx, this.vz); let st = 0;
    if (mag > 0.08) { const d = wrap(inp.dir - this.yaw), rate = (2.6 + Math.min(1, sp0 / 8) * 2.6) * (this.air ? 0.5 : 1); st = Math.max(-1, Math.min(1, d * 1.8)); this.yaw += Math.max(-rate * dt, Math.min(rate * dt, d * Math.min(1, dt * 9))); }
    this.steer += (st - this.steer) * Math.min(1, dt * 10); const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw); let f = this.vx * fx + this.vz * fz, l = this.vx * fz - this.vz * fx;
    const want = mag > 0.08 ? top * Math.min(1, mag) * (0.35 + 0.65 * Math.max(0, Math.cos(wrap(inp.dir - this.yaw)))) : 0, a = want > f ? (boost ? 62 : 38) : 46, pf = f; f += Math.max(-a * dt, Math.min(a * dt, want - f)); l *= Math.max(0, 1 - dt * (this.air ? 0.4 : boost ? 3.2 : 7)); this.acc = (f - pf) / Math.max(dt, 1e-4);
    this.vx = fx * f + fz * l; this.vz = fz * f - fx * l; let nx = this.x + this.vx * dt, nz = this.z + this.vz * dt;
    for (const c of near(nx, nz)) { const dx = nx - c.x, dz = nz - c.z, d = Math.hypot(dx, dz), R = c.r + 0.95; if (d < R && d > 1e-4) { const ux = dx / d, uz = dz / d, vn = this.vx * ux + this.vz * uz; nx = c.x + ux * R; nz = c.z + uz * R; if (vn < 0) { this.vx -= 1.45 * vn * ux; this.vz -= 1.45 * vn * uz; if (vn < -6) this.ev('bump', -vn); } } }
    const r = Math.hypot(nx, nz); if (r > EDGE - 5) { const k = (EDGE - 5) / r, ux = nx / r, uz = nz / r, vn = this.vx * ux + this.vz * uz; nx *= k; nz *= k; if (vn > 0) { this.vx -= 1.5 * vn * ux; this.vz -= 1.5 * vn * uz; if (vn > 6) this.ev('bump', vn); } }
    const step = this.air ? 0.7 : 2.0; let s = surfaceAt(nx, nz, this.y, step, t);
    this.rails(s.near || []);
    if (!s.hole) { // is a solid platform in the way?
      for (const W of s.near || []) { W.toL(nx, 0, nz, Q); const f2 = W.sim.floor(Q.x, Q.z, 1e4, t); if (f2.p >= 0 && !W.H.pieces[f2.p].air && f2.y + W.y > this.y + step) { const bx = this.x, bz = this.z, up = f2.y + W.y - this.y; nx = bx; nz = bz; const v = Math.hypot(this.vx, this.vz); if (this.air && this.vy > 0) { s = surfaceAt(nx, nz, this.y, step, t); break; } if (!this.air && up < 6.5 && v > 0.8) { this.vy = Math.sqrt(80 * (up + 0.6)); this.air = true; if (v < 9) { this.vx *= 9 / v; this.vz *= 9 / v; } this.ev('hop'); s = surfaceAt(nx, nz, this.y, step, t); break; } this.vx *= -0.35; this.vz *= -0.35; if (v > 6) this.ev('bump', v); s = surfaceAt(nx, nz, this.y, step, t); break; } }
    }
    this.stuck = mag > 0.3 && Math.hypot(nx - this.x, nz - this.z) < 2 * dt ? this.stuck + dt : 0; this.x = nx; this.z = nz; const gy = s.y; this.sea = s.sea && this.y < SEA + 0.6; this.hole = s.hole;
    if (this.air) { this.vy -= 40 * dt; this.y += this.vy * dt; if (this.y <= gy && this.vy <= 0) { this.y = gy; this.air = false; this.ev(s.sea ? 'splash' : 'land', -this.vy); this.vy = 0; } }
    else if (gy < this.y - 0.55) { this.air = true; this.vy = Math.min(0, this.vy); } else { if (gy > this.y + 0.35) this.ev('step', gy - this.y); this.vy = 0; this.y += (gy - this.y) * Math.min(1, dt * (gy > this.y ? 26 : 18)); }
    this.sp = f;
    if (s.hole && !this.air) { // moving obstacles shove carts too
      const W = s.hole, b = (this._b ||= { g: true }); W.toL(this.x, this.y, this.z, Q); b.x = Q.x; b.y = Q.y + 0.45; b.z = Q.z; b.vx = b.vy = b.vz = 0; const ev = W.sim.ev; W.sim.ev = null; W.sim.movers(b, t); W.sim.ev = ev; const v = Math.hypot(b.vx, b.vz); if (v > 0.5) { const k = Math.min(26, v * 1.5 + 6) / v, wx = b.vx * W.ca + b.vz * W.sa, wz = -b.vx * W.sa + b.vz * W.ca; this.vx = wx * k; this.vz = wz * k; this.vy = 7; this.air = true; this.ev('bump', 14); }
    }
  }
}
