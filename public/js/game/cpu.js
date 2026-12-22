// Computer rivals. They drive to their ball, think with the same physics you play with, then miss like people.
import { Nav } from '../sim/nav.js'; import { search, humanise, TIERS, mulberry } from '../sim/brain.js';
export { TIERS };
const navs = new Map(); export function navFor(W) { const k = W.c * 100 + W.i; if (!navs.has(k)) { if (navs.size > 12) navs.delete(navs.keys().next().value); navs.set(k, new Nav(W.sim)); } return navs.get(k); }
export const LOOKS = [{ paint: 3, hat: 1, ball: 3 }, { paint: 4, hat: 3, ball: 2 }, { paint: 5, hat: 6, ball: 5 }, { paint: 6, hat: 4, ball: 1 }];
export class Cpu {
  constructor(p, tier) { this.p = p; this.tier = TIERS[tier]; this.r = mulberry((Date.now() & 0xffff) + tier); this.s = 'idle'; this.wait = 0; this.best = null; }
  newHole() { this.gone = 0; this.s = 'go'; this.wait = 0.8 + this.r() * 1.4; this.g = null; }
  update(dt, clock, hurry, budget) {
    const p = this.p, d = p.d; if (!p.W) { d.update(dt, { mag: 0, dir: d.yaw }, clock); return; } const B = p.ballPos(); p.look = p.live ? B : this.s === 'think' ? p.W.cup : B;
    if (p.fin) { this.t = (this.t || 0) + dt; const c = p.W.cup, a = this.t * 1.3; d.update(dt, hurry ? { mag: 0, dir: d.yaw } : { mag: 0.5, dir: Math.atan2(c.x + Math.sin(a) * 9 - d.x, c.z + Math.cos(a) * 9 - d.z) }, clock); return; }
    if (p.live) { d.update(dt, { mag: 0, dir: d.yaw }, clock); this.s = 'go'; this.wait = 0.35; return; }
    if (this.s === 'go') {
      this.wait -= dt; this.gone = (this.gone || 0) + dt; const dx = B.x - d.x, dz = B.z - d.z, q = Math.hypot(dx, dz), dir = Math.atan2(dx, dz);
      if (this.wait < 0 && !d.fly && q > (hurry ? 8 : 70) || d.stuck > 1.1 || this.gone > 9) { d.stuck = 0; this.gone = 0; if (!d.fly) d.spring(B.x - Math.sin(dir) * 2.4, B.y - 0.42, B.z - Math.cos(dir) * 2.4, dir); }
      d.update(dt, { mag: this.wait > 0 ? 0 : q > 7 ? 1 : q > 2.6 ? 0.45 : 0, dir, boost: q > 40 }, clock);
      if (q < 2.7 && !d.air && this.wait <= 0) { this.gone = 0; this.s = 'think'; this.T = clock + this.tier.think * (hurry ? 0.7 : 1) + 1.0; this.best = null; this.g = search(p.W.sim, navFor(p.W), p.b, this.T, this.tier, this.r); }
      return;
    }
    if (this.s === 'think') {
      d.vx = d.vz = d.sp = 0; if (this.g) { const t0 = performance.now(); while (performance.now() - t0 < budget) { const r = this.g.next(); if (r.done) { this.plan = r.value; this.g = null; break; } if (r.value) this.best = r.value; } }
      if (this.g && clock > this.T - 0.35) { this.g = null; this.plan = this.best ? { ang: this.best[1], pow: this.best[2] } : { ang: Math.atan2(p.W.H.cup.x - p.b.x, p.W.H.cup.z - p.b.z), pow: 0.5 }; }
      if (!this.g && this.plan) { this.shot = humanise(this.plan, this.tier, this.r); this.plan = null; this.s = 'aim'; }
    }
    if (this.s === 'aim') { d.vx = d.vz = d.sp = 0; const yaw = this.shot.ang + p.W.a, left = this.T - clock; p.park(yaw, dt); p.cart.putter(true, left < 0.55 ? Math.max(0, Math.min(1, (0.55 - left) / 0.45)) * (0.5 + this.shot.pow * 0.9) : 0); if (left < 0.6) p.cart.mood('focus', 0.4); if (left <= 0) { p.cart.putter(true, -0.5); p.swing = 0.35; p.fire(this.shot.ang, this.shot.pow, this.T); this.s = 'go'; this.wait = 0.5; } }
  }
}
