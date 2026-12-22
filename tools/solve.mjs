// Plays every hole with the shot search. Usage: node tools/solve.mjs [course] [hole] [tier]
import { COURSES, getHole } from '../public/js/courses/index.js';
import { Sim, newBall, shoot, done } from '../public/js/sim/physics.js';
import { Nav } from '../public/js/sim/nav.js';
import { thinkNow, humanise, TIERS, mulberry } from '../public/js/sim/brain.js';
export function playHole(c, i, tierN, seed, log) {
  const h = getHole(c, i), sim = new Sim(h), nav = new Nav(sim), tier = TIERS[tierN], r = mulberry(seed * 977 + c * 100 + i); let b = newBall(h.tee.x, h.tee.y, h.tee.z), n = 0, t = r() * 50, pen = 0;
  while (n + pen < 12) {
    const s = thinkNow(sim, nav, b, t, tier, r), m = humanise(s, tier, r), a = nav.dist(b.x, b.y - 0.42, b.z); shoot(b, m.ang, m.pow); const t0 = t; sim.run(b, t); t += b.T + 1 + r() * 3; n++;
    if (log) console.log(`   ${n}: from ${a.toFixed(1)} plan ${s.score.toFixed(1)} pow ${m.pow.toFixed(2)} -> ${b.st} ${b.x.toFixed(1)},${b.y.toFixed(1)},${b.z.toFixed(1)} T${b.T.toFixed(1)}`);
    if (b.st === 'cup') return n + pen;
    if (b.st !== 'rest') { pen++; const s0 = [b.sx, b.sy, b.sz]; b = newBall(s0[0], s0[1] - 0.42, s0[2]); }
    if (!done(b)) return 99;
  }
  return 99;
}
if (process.argv[1].endsWith('solve.mjs')) {
  const [, , co, ho, ti = '3', se = '1'] = process.argv; const t0 = Date.now();
  for (let c = 0; c < 5; c++) { if (co !== undefined && co !== 'all' && +co !== c) continue; console.log(COURSES[c].name);
    for (let i = 0; i < 18; i++) { if (ho !== undefined && ho !== 'all' && +ho !== i + 1) continue; try { const h = getHole(c, i), nav = new Nav(new Sim(h)); const d = nav.dist(h.tee.x, h.tee.y, h.tee.z); const out = []; for (let s = 1; s <= +se; s++) out.push(playHole(c, i, +ti, s, ho !== undefined && ho !== 'all')); console.log(` ${String(i + 1).padStart(2)} ${h.name.padEnd(22)} len ${d.toFixed(0).padStart(4)} walls ${String(h.walls.length).padStart(3)} -> ${out.join(' ')}`); } catch (e) { console.log(` ${i + 1} ERROR ${e.message}`); } } }
  console.log((Date.now() - t0) / 1000, 's');
}
