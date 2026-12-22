// Shot search for computer players. It only simulates shots with the same physics the player has,
// then adds a human-sized error, so a weak rival misses for believable reasons.
import { shoot, DT, MAX_T, powerToSpeed, speedToPower } from './physics.js';

export const TIERS = [
  { id: 'wobbles', name: 'Wobbles', tag: 'Rookie', blurb: 'Learner plates. Steers with hope.', ang: 6.5, pow: 0.22, looks: 12, refine: 0, think: 1.4, zone: 0.5, seed: 0 },
  { id: 'dents', name: 'Dents', tag: 'Casual', blurb: 'Has hit every windmill at least once.', ang: 3.9, pow: 0.155, looks: 26, refine: 6, think: 1.2, zone: 0.2, seed: 1 },
  { id: 'duchess', name: 'The Duchess', tag: 'Pro', blurb: 'Reads slopes. Judges your parking.', ang: 1.7, pow: 0.075, looks: 60, refine: 20, think: 1.0, zone: 0, seed: 2 },
  { id: 'cupzilla', name: 'Cupzilla', tag: 'Legend', blurb: 'Plays three bounces ahead.', ang: 0.65, pow: 0.034, looks: 110, refine: 44, think: 0.8, zone: 0, seed: 3 },
];
const cp = (b) => ({ ...b });
export function scoreShot(nav, b, prev) {
  if (b.st === 'cup') return -1000;
  if (b.st === 'splash' || b.st === 'out') return prev + 60;
  return nav.dist(b.x, b.y - 0.42, b.z);
}
// Generator: yields every few simulated steps so a phone can spread the work over frames.
export function* search(sim, nav, ball, t, tier, rnd) {
  const H = sim.h, ev = sim.ev; const here = nav.dist(ball.x, ball.y - 0.42, ball.z), cand = [];
  const toCup = Math.atan2(H.cup.x - ball.x, H.cup.z - ball.z); let best = null, steps = 0;
  // direction of steepest progress along the lane
  const dirs = []; for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; let r = 0; for (const d of [3, 6]) { const v = nav.dist(ball.x + Math.sin(a) * d, ball.y - 0.42, ball.z + Math.cos(a) * d); r += v >= 400 ? 30 : v - here; } dirs.push([r, a]); }
  dirs.sort((a, b) => a[0] - b[0]); const main = dirs[0][1];
  const straight = Math.hypot(H.cup.x - ball.x, H.cup.z - ball.z), base = (d) => speedToPower(Math.sqrt(2 * 5.5 * Math.max(1, d)) * (1 + d * 0.0045));
  if (here < straight * 1.25 + 3) for (const k of [1.0, 1.15, 0.92, 1.35]) cand.push([toCup, base(straight * k)]);
  for (const p of [0.95, 0.72, 0.5, 0.35]) cand.push([main, p]);
  while (cand.length < tier.looks) {
    const k = rnd(), a = k < 0.6 ? main + (rnd() - 0.5) * 0.9 : k < 0.8 ? toCup + (rnd() - 0.5) * 0.5 : dirs[Math.floor(rnd() * 6)][1] + (rnd() - 0.5) * 0.3;
    cand.push([a, 0.18 + 0.82 * rnd()]);
  }
  const tryOne = function* (a, p) {
    const b = cp(ball); shoot(b, a, p); const n = Math.ceil((MAX_T + 9) / DT); sim.ev = null;
    for (let i = 0; i < n; i++) { const s = sim.step(b, t + i * DT); if (s !== 'roll' && s !== 'path' && s !== 'held') break; if (++steps % 400 === 0) { sim.ev = ev; yield best; sim.ev = null; } }
    sim.ev = ev; const sc = scoreShot(nav, b, here) + p * 0.6; if (!best || sc < best[0]) best = [sc, a, p, b.st]; return sc;
  };
  for (const [a, p] of cand) { yield* tryOne(a, p); if (best[0] < -900) break; }
  for (let i = 0; i < tier.refine; i++) { if (best[0] < -900) break; const w = 1 - i / tier.refine; yield* tryOne(best[1] + (rnd() - 0.5) * 0.24 * w, Math.min(1, Math.max(0.05, best[2] + (rnd() - 0.5) * 0.2 * w))); }
  return { ang: best[1], pow: best[2], score: best[0], here };
}
const gauss = (r) => { let s = 0; for (let i = 0; i < 6; i++) s += r(); return (s - 3) / 0.7071; };
export function humanise(shot, tier, rnd) {
  const g = Math.PI / 180;
  return { ang: shot.ang + gauss(rnd) * tier.ang * g, pow: Math.min(1, Math.max(0.06, shot.pow * (1 + gauss(rnd) * tier.pow))) };
}
export function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function thinkNow(sim, nav, ball, t, tier, rnd) { const g = search(sim, nav, ball, t, tier, rnd); let r; do r = g.next(); while (!r.done); return r.value; }
