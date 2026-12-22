// Top-down plan of every hole, for checking layouts by eye. Writes evidence/tmp/sheet-N.html
import fs from 'node:fs'; import { COURSES, getHole } from '../public/js/courses/index.js'; import { Sim } from '../public/js/sim/physics.js';
fs.mkdirSync(new URL('../public/tmp/', import.meta.url), { recursive: true });
const col = { water: '#29f', sand: '#ec8', goo: '#c33', boost: '#fd0', belt: '#888', fan: '#aef', jelly: '#f6c', geyser: '#fff', magnet: '#a6f', table: '#6cc' };
for (let c = 0; c < 5; c++) {
  let out = `<body style="margin:4px;background:#222;color:#fff;font:12px sans-serif;display:grid;grid-template-columns:repeat(6,1fr);gap:4px">`;
  for (let i = 0; i < 18; i++) {
    const h = getHole(c, i), b = h.box, W = b.x1 - b.x0 + 8, H = b.z1 - b.z0 + 8, S = new Sim(h), st = Math.max(W, H) / 90; let r = '';
    for (let z = b.z0 - 1; z < b.z1 + 1; z += st) for (let x = b.x0 - 1; x < b.x1 + 1; x += st) { const f = S.floor(x, z, 1e4, 0); if (f.p < 0) continue; const k = (f.y - h.minY) / Math.max(3, h.maxY - h.minY); r += `<rect x="${(-x).toFixed(2)}" y="${(-z).toFixed(2)}" width="${st * 1.05}" height="${st * 1.05}" fill="hsl(${130 - k * 90} 60% ${28 + k * 34}%)"/>`; }
    for (const z of h.zones) r += z.r ? `<circle cx="${-z.x}" cy="${-z.z}" r="${z.r}" fill="${col[z.k]}" opacity=".6"/>` : `<rect x="${-z.W / 2}" y="${-z.L / 2}" width="${z.W}" height="${z.L}" transform="translate(${-z.x} ${-z.z}) rotate(${(-z.a * 180) / Math.PI})" fill="${col[z.k]}" opacity=".6"/>`;
    for (const w of h.walls) r += `<path d="M${-w.x0} ${-w.z0}L${-w.x1} ${-w.z1}" stroke="${['#fff', '#f0f', '#f80'][w.t]}" stroke-width=".7"/>`;
    for (const y of h.cyls) r += `<circle cx="${-y.x}" cy="${-y.z}" r="${y.r}" fill="${y.kick ? '#f06' : '#ff8'}"/>`;
    for (const d of h.dyn) r += `<circle cx="${-d.x}" cy="${-d.z}" r="1.4" fill="none" stroke="#f00" stroke-width=".6"/><text x="${-d.x}" y="${-d.z}" font-size="4" fill="#fff">${d.k}</text>`;
    for (const p of h.paths) r += `<path d="M${p.pts.map((q) => -q[0] + ' ' + -q[2]).join('L')}" stroke="#0ff" fill="none" stroke-width=".8"/>`;
    for (const p of [...h.portals, ...h.cannons]) r += `<path d="M${-p.x} ${-p.z}L${-p.x2} ${-p.z2}" stroke="#f0f" stroke-dasharray="2" stroke-width=".6"/>`;
    r += `<circle cx="${-h.cup.x}" cy="${-h.cup.z}" r="1.4"/><circle cx="${-h.tee.x}" cy="${-h.tee.z}" r="1.2" fill="#fff"/>`;
    out += `<div>${i + 1} ${h.name}<svg viewBox="${-b.x1 - 4} ${-b.z1 - 4} ${W} ${H}" style="width:100%;height:290px;background:#334">${r}</svg></div>`;
  }
  fs.writeFileSync(new URL(`../public/tmp/sheet-${c}.html`, import.meta.url), out);
}
