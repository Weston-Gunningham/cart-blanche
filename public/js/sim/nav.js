// Walking distance to the cup over the floor pieces, including links (pipes, jumps, portals).
// Used to score shots: a ball that rests closer along the lane is better, not closer as the crow flies.
import { toLocal, inside, height, toWorld } from './builder.js';

const L = { s: 0, u: 0 };
const crosses = (ax, az, bx, bz, w) => {
  const d1x = bx - ax, d1z = bz - az, d2x = w.x1 - w.x0, d2z = w.z1 - w.z0, den = d1x * d2z - d1z * d2x; if (Math.abs(den) < 1e-9) return false;
  const s = ((w.x0 - ax) * d2z - (w.z0 - az) * d2x) / den, u = ((w.x0 - ax) * d1z - (w.z0 - az) * d1x) / den; return s >= 0 && s <= 1 && u >= 0 && u <= 1;
};
export class Nav {
  constructor(sim) {
    const H = sim.h; this.h = H; const nodes = [], map = new Map(), C = 1.25; this.C = C;
    const key = (i, j) => (i + 1000) * 4000 + (j + 1000);
    H.pieces.forEach((p, pi) => {
      const seen = new Set(), half = p.k === 2 ? p.R : Math.max(p.w0, p.w1) / 2;
      for (let s = p.k === 2 ? -p.R : 0; s <= p.L; s += 0.6) for (let u = -half; u <= half; u += 0.6) {
        if (!inside(p, s, u, 0)) continue; const q = toWorld(p, s, u), i = Math.round(q.x / C), j = Math.round(q.z / C), k = key(i, j); if (seen.has(k)) continue; seen.add(k);
        toLocal(p, i * C, j * C, L); if (!inside(p, L.s, L.u, 0)) continue;
        const n = { x: i * C, z: j * C, y: height(p, L.s, L.u, 0), i, j, d: 1e9, w: 0 };
        for (const z of H.zones) if (Math.abs(z.y - n.y) < 1.6 && sim.zoneHas(z, n.x, n.z)) n.w += z.k === 'water' ? 60 : z.k === 'goo' ? 3 : z.k === 'sand' ? 1.5 : 0;
        for (const b of H.blocks) { const dx = n.x - b.x, dz = n.z - b.z, bs = dx * Math.sin(b.a) + dz * Math.cos(b.a), bu = -dx * Math.cos(b.a) + dz * Math.sin(b.a); if (Math.abs(n.y - b.y) < 1.5 && Math.abs(bs) < b.l / 2 && Math.abs(bu) < b.w / 2) n.w = 1e6; }
        if (n.w >= 1e6) continue; nodes.push(n); if (!map.has(k)) map.set(k, []); map.get(k).push(n);
      }
    });
    this.map = map; this.key = key; this.nodes = nodes;
    const near = (x, y, z, r, tol = 1.2) => { const o = [], R = Math.ceil(r / C), ci = Math.round(x / C), cj = Math.round(z / C); for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) for (const n of map.get(key(ci + i, cj + j)) || []) if (Math.abs(n.y - y) < tol && Math.hypot(n.x - x, n.z - z) <= r + 0.7) o.push(n); return o; };
    this.near = near;
    const links = new Map(); // exit node -> list of entry nodes
    for (const l of H.links) { const a = near(l.x, l.y, l.z, l.r, 1.6), b = near(l.x2, l.y2, l.z2, 2.2, 1.8); for (const q of b) { if (!links.has(q)) links.set(q, []); links.get(q).push([a, l.c]); } }
    const blocked = (a, b) => { const c = sim.cell((a.x + b.x) / 2, (a.z + b.z) / 2); if (c < 0) return true; for (const wi of sim.wg[c]) { const w = H.walls[wi]; if (a.y > Math.max(w.y0, w.y1) + w.h - 0.35 || Math.max(a.y, b.y) + 0.8 < Math.min(w.y0, w.y1)) continue; if (crosses(a.x, a.z, b.x, b.z, w)) return true; } return false; };
    const heap = []; const push = (d, n) => { let i = heap.push([d, n]) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return t; };
    for (const n of near(H.cup.x, H.cup.y, H.cup.z, 1.5)) { n.d = Math.hypot(n.x - H.cup.x, n.z - H.cup.z); push(n.d, n); }
    while (heap.length) {
      const [d, n] = pop(); if (d > n.d) continue;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        if (!i && !j) continue;
        for (const m of map.get(key(n.i + i, n.j + j)) || []) { // m -> n is the direction the ball travels
          const dy = n.y - m.y; if (dy > 0.9 || dy < -5) continue; if (dy < -0.9 && Math.abs(sim.floor(n.x, n.z, m.y, 0).y - n.y) > 0.3) continue;
          const c = d + Math.hypot(i, j) * C + Math.max(0, dy) * 2 + n.w; if (c >= m.d || blocked(m, n)) continue; m.d = c; push(c, m);
        }
      }
      for (const [ens, c] of links.get(n) || []) for (const m of ens) if (d + c < m.d) { m.d = d + c; push(m.d, m); }
    }
  }
  dist(x, y, z) { let b = 1e9; for (const r of [1.3, 2.6, 4]) { for (const n of this.near(x, y, z, r, 1.5)) b = Math.min(b, n.d + Math.hypot(n.x - x, n.z - z)); if (b < 1e8) return b; } return 400; }
}
