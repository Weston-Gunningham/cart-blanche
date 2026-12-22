// Works out par for every hole from simulated play and packs each course into its patch of the park.
// Usage: node tools/bake.mjs   (splits the work over child processes, one per course)
import { fork } from 'node:child_process'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url'; import { getHole, COURSES } from '../public/js/courses/index.js'; import { playHole } from './solve.mjs'; import { mulberry } from '../public/js/sim/brain.js';
const OUT = new URL('../public/js/courses/baked.js', import.meta.url);
function pars(c) {
  return COURSES[c].holes.map((_, i) => {
    const run = (t, n) => { const a = []; for (let s = 1; s <= n; s++) a.push(Math.min(10, playHole(c, i, t, s + 10))); return a; }; const cas = run(1, 14), pro = run(2, 10), leg = run(3, 1);
    const m = (a) => a.reduce((x, y) => x + y, 0) / a.length; return { par: Math.max(2, Math.min(5, Math.round(m(pro) * 0.55 + m(cas) * 0.45 + 0.35))), pro: m(pro), cas: m(cas), leg: m(leg) };
  });
}
// Place holes one after another: each tee a short drive from the last cup, no footprints touching.
function layout(c) {
  const G = 3, N = 180, M = 5; let best = null; const holes = COURSES[c].holes.map((_, i) => getHole(c, i));
  const cells = holes.map((h) => { const s = new Map(); for (const [x, z] of h.foot) { const k = Math.round(x) * 1000 + Math.round(z); s.set(k, [x, z]); } return [...s.values()]; });
  const t0 = Date.now();
  for (let seed = 1; seed <= 400 && Date.now() - t0 < 9000; seed++) {
    const r = mulberry(seed * 31 + c), occ = new Uint8Array(N * N), out = []; let px = -20 + r() * 40, pz = -20 + r() * 40, ok = true, far = 0; if (r() < 0.6) { const a = r() * 6.28, d = 60 + r() * 60; px = Math.sin(a) * d; pz = Math.cos(a) * d; }
    for (let i = 0; i < 18 && ok; i++) {
      const h = holes[i]; let bc = null; 
      for (let ro = 0; ro < 16; ro++) for (const [da, dd] of [[0, 13], [1.05, 13], [2.1, 13], [3.14, 13], [4.2, 13], [5.25, 13], [0.5, 22], [1.55, 22], [2.6, 22], [3.65, 22], [4.7, 22], [5.75, 22], [0, 34], [1.57, 34], [3.14, 34], [4.71, 34]]) {
        const a = (ro / 16) * Math.PI * 2, tx = px + Math.sin(da) * dd, tz = pz + Math.cos(da) * dd, ca = Math.cos(a), sa = Math.sin(a), ox = tx - (h.tee.x * ca + h.tee.z * sa), oz = tz - (-h.tee.x * sa + h.tee.z * ca);
        let bad = false, mr = 0; for (const [x, z] of cells[i]) { const X = ox + x * ca + z * sa, Z = oz - x * sa + z * ca, d = Math.hypot(X, Z); if (d > mr) mr = d; if (d > 168) { bad = true; break; } const gi = Math.round(X / G) + N / 2, gj = Math.round(Z / G) + N / 2; if (occ[gj * N + gi]) { bad = true; break; } }
        if (bad) continue; const cx = ox + h.cup.x * ca + h.cup.z * sa, cz = oz - h.cup.x * sa + h.cup.z * ca, sc = mr * 0.5 + dd * 1.1 + Math.hypot(cx, cz) * 0.15 + r() * 26; if (!bc || sc < bc[0]) bc = [sc, ox, oz, a, cx, cz, mr];
      }
      if (!bc) { ok = false; break; } const [, ox, oz, a, cx, cz, mr] = bc, ca = Math.cos(a), sa = Math.sin(a); far = Math.max(far, mr);
      for (const [x, z] of cells[i]) { const X = ox + x * ca + z * sa, Z = oz - x * sa + z * ca, R = M + 1; for (let u = -R; u <= R; u += G) for (let v = -R; v <= R; v += G) { const gi = Math.round((X + u) / G) + N / 2, gj = Math.round((Z + v) / G) + N / 2; if (gi >= 0 && gj >= 0 && gi < N && gj < N) occ[gj * N + gi] = 1; } }
      out.push([+ox.toFixed(2), +oz.toFixed(2), +a.toFixed(5)]); px = cx; pz = cz;
    }
    if (ok && (!best || far < best.far)) best = { far, out, seed };
  }
  if (!best) throw new Error('no layout for course ' + c); return best;
}
if (process.argv[2]) { const c = +process.argv[2], l = layout(c); process.send({ c, l }); const p = process.argv[3] ? null : pars(c); process.send({ c, p, end: true }); }
else {
  const res = {}; await Promise.all([0, 1, 2, 3, 4].map((c) => new Promise((ok, no) => { const k = fork(fileURLToPath(import.meta.url), [String(c)]); res[c] = {}; k.on('message', (m) => Object.assign(res[c], m)); k.on('exit', (x) => (x ? no(new Error('course ' + c)) : ok())); })));
  fs.writeFileSync(OUT, '// Written by tools/bake.mjs. Do not edit by hand.\nexport const PAR = ' + JSON.stringify([0, 1, 2, 3, 4].map((c) => res[c].p.map((q) => q.par))) + ';\nexport const PLACE = ' + JSON.stringify([0, 1, 2, 3, 4].map((c) => res[c].l.out)) + ';\n');
  for (let c = 0; c < 5; c++) { console.log(COURSES[c].name, 'radius', res[c].l.far.toFixed(0), 'par', res[c].p.reduce((a, q) => a + q.par, 0)); res[c].p.forEach((q, i) => console.log(`  ${String(i + 1).padStart(2)} ${COURSES[c].holes[i][0].padEnd(22)} par ${q.par}  casual ${q.cas.toFixed(1)} pro ${q.pro.toFixed(1)} legend ${q.leg.toFixed(1)}`)); }
}
