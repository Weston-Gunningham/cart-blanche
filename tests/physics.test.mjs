import test from 'node:test'; import assert from 'node:assert/strict';
import { Hole, ridge, bowl } from '../public/js/sim/builder.js';
import { Sim, newBall, shoot } from '../public/js/sim/physics.js';
import { Nav } from '../public/js/sim/nav.js';
import { thinkNow, TIERS, mulberry } from '../public/js/sim/brain.js';
const mk = (f, o) => { const h = new Hole('t', o); f(h); h.build(); return new Sim(h); };
const go = (s, a, p, t = 0) => { const b = newBall(s.h.tee.x, s.h.tee.y, s.h.tee.z); shoot(b, a, p); return s.run(b, t); };
test('straight lane is closed, ball rolls straight and stops', () => {
  const s = mk((h) => h.f(60).cup(55)); const b = go(s, 0, 0.4);
  assert.equal(b.st, 'rest'); assert.ok(Math.abs(b.x) < 1e-6); assert.ok(b.z > 10 && b.z < 55, 'z ' + b.z);
});
test('full power never escapes a railed lane', () => {
  const s = mk((h) => h.f(30).l(90, 10).f(20).r(90, 8).f(20).green(8));
  for (let i = 0; i < 60; i++) { const b = go(s, (i / 60) * 6.283, 1); assert.ok(b.st === 'rest' || b.st === 'cup', i + ' ' + b.st); }
});
test('a paced straight putt drops', () => { const s = mk((h) => h.f(40).cup(30)); let n = 0; for (let p = 0.2; p < 0.9; p += 0.02) if (go(s, 0, p).st === 'cup') n++; assert.ok(n > 6, 'n ' + n); });
test('too fast lips out', () => { const s = mk((h) => h.f(60).cup(10)); assert.notEqual(go(s, 0, 1).st === 'cup' && 1, 1); });
test('ramp and gap: fast clears, slow falls out', () => {
  const s = mk((h) => h.f(24).f(8, { dy: 2.4, lin: true }).gap(9, -1.4).f(30).cup(20));
  assert.equal(go(s, 0, 0.2).st, 'rest'); assert.notEqual(go(s, 0, 0.95).st, 'out'); let out = 0; for (let p = 0.4; p < 0.8; p += 0.03) out += go(s, 0, p).st === 'out'; assert.ok(out > 0);
});
test('loop needs speed', () => { const s = mk((h) => h.w(6).f(60).loop(20).cup(50)); assert.ok(go(s, 0, 0.35).z < 22); assert.ok(go(s, 0, 1).z > 30); });
test('pipe carries the ball', () => { const s = mk((h) => h.f(16).mark('a', 14).gap(20, 3, false).f(20).mark('b', 2).cup(12).pipe('a', 'b', { h: 3, r: 5 })); const b = go(s, 0, 0.6); assert.ok(b.z > 36, 'z ' + b.z); });
test('cannon lands near its target', () => { const s = mk((h) => h.f(16).mark('a', 13).gap(30, 0, false).f(40).mark('b', 10).cup(30).cannon('a', 'b', { r: 3 })); const b = go(s, 0, 0.5); assert.ok(b.z > 40 && b.st !== 'out', b.st + ' ' + b.z); });
test('bowl pulls to its centre', () => { const s = mk((h) => h.f(14).disc(12, { f: bowl(12, 2) }).cup(0)); let n = 0; for (let i = -10; i <= 10; i++) n += go(s, i * 0.02, 0.45).st === 'cup'; assert.ok(n > 8, 'n ' + n); });
test('same shot, same clock, same result', () => { const s = mk((h) => h.f(40).spin(20, 0, 4).cup(35)); const a = go(s, 0.1, 0.8, 3.3), b = go(s, 0.1, 0.8, 3.3); assert.deepEqual([a.x, a.z, a.st], [b.x, b.z, b.st]); });
test('nav and brain solve a dogleg', () => {
  const s = mk((h) => h.f(30).l(90, 9).f(30).cup(24)); const nav = new Nav(s); let b = newBall(s.h.tee.x, 0, s.h.tee.z), n = 0; const r = mulberry(4);
  while (b.st !== 'cup' && n < 8) { const m = thinkNow(s, nav, b, n * 5, TIERS[3], r); shoot(b, m.ang, m.pow); s.run(b, n * 5); n++; if (b.st === 'rest') continue; } assert.ok(n <= 4, 'strokes ' + n);
});
