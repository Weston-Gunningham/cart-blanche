// Turns hole data into meshes: felt, automatic rails, skirts, hazards, cup and flag.
import { THREE, Kit, mat, rng, canvasTex, feltTex } from './kit.js';
import { height, inside, toWorld, CUP_R, BALL_R } from '../sim/builder.js';
import { THEME } from './theme.js';
import { buildDyn, buildPaths, buildPosts, buildBlocks, buildZoneProps, liveMats } from './gimmicks.js';

const C = new THREE.Color();
export function initHoleMats() { const t = feltTex(); mat.felt.map = t; mat.felt.needsUpdate = true; }

function tessellate(p, H, th, out, lift) {
  const flat = p.y0 === p.y1 && !p.f, eps = 0.006 * (p.i % 9), cols = p.surf === 'ice' ? ['#d9f6ff', '#c6eefc'] : p.surf === 'wood' ? ['#c08a4e', '#a87440'] : th.felt;
  const quad = (a, b, c, d, col) => { for (const q of [a, b, c, a, c, d]) { out.p.push(q[0], q[1] + eps, q[2]); out.uv.push(q[0] * 0.11, q[2] * 0.11); C.set(col); const s = 1 + (q[3] || 0); out.c.push(C.r * s, C.g * s, C.b * s); } };
  const at = (s, u) => { const q = toWorld(p, s, u), y = height(p, s, u, 0); return [q.x, y, q.z, Math.max(-0.16, Math.min(0.2, (y - (p.y0 + p.y1) / 2) * 0.05))]; };
  if (p.k === 2) {
    const rings = flat ? Math.max(2, Math.round(p.R / 3)) : Math.round(p.R / 0.9), seg = Math.max(28, Math.round(p.R * 3.4));
    for (let i = 0; i < rings; i++) { const r0 = (p.R * i) / rings, r1 = (p.R * (i + 1)) / rings, col = cols[Math.floor((p.R - r0 - 0.01) / 3) % 2]; for (let j = 0; j < seg; j++) { const a = (j / seg) * 6.28319, b = ((j + 1) / seg) * 6.28319, P = (r, t) => at(r * Math.cos(t), r * Math.sin(t)); quad(P(r0, a), P(r0, b), P(r1, b), P(r1, a), col); } }
    return;
  }
  const band = p.surf === 'wood' ? 1.1 : 4, step = p.k === 1 ? 1.0 : flat ? band : p.surf === 'wood' ? 1.1 : 0.9; let nu = flat ? 1 : p.f ? Math.max(4, Math.round(p.w0 / 1.1)) : 1; if (p.k === 1 && flat) nu = 2;
  const ns = Math.max(1, Math.ceil(p.L / step));
  for (let i = 0; i < ns; i++) {
    const s0 = (p.L * i) / ns, s1 = (p.L * (i + 1)) / ns, col = cols[Math.floor(((s0 + s1) / 2) / band) % 2], w0 = p.w0 + ((p.w1 - p.w0) * s0) / p.L, w1 = p.w0 + ((p.w1 - p.w0) * s1) / p.L;
    for (let j = 0; j < nu; j++) { const a = j / nu - 0.5, b = (j + 1) / nu - 0.5; quad(at(s0, a * w0), at(s0, b * w0), at(s1, b * w1), at(s1, a * w1), col); }
  }
}
const feltGeo = (o) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(o.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(o.c, 3)); g.computeVertexNormals(); return g; };

// Walk a run of points at a fixed spacing: fn(x, z, y, ux, uz, nx, nz, len, pitch, i)
function along(pts, step, fn) {
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = cum[cum.length - 1], n = Math.max(1, Math.round(L / step)), at = (d) => { let i = 1; while (i < cum.length - 1 && cum[i] < d) i++; const k = (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1), a = pts[i - 1], b = pts[i]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k, a[4] + (b[4] - a[4]) * k]; };
  for (let i = 0; i < n; i++) { const a = at((L * i) / n), b = at((L * (i + 1)) / n), dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1e-6; fn((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, dx / l, dz / l, (a[3] + b[3]) / 2, (a[4] + b[4]) / 2, l, Math.atan2(b[2] - a[2], l), i); }
}
function rails(H, th, k, glow, r) {
  const g = th.glow ? th.glow[H.index % th.glow.length] : null;
  for (const run of H.runs) {
    if (run.type !== 'rail') continue; const h = run.h, P = run.pts;
    const seg = (step, f) => along(P, step, (x, z, y, ux, uz, nx, nz, l, pit, i) => { const ry = Math.atan2(ux, uz); f(x + nx * 0.46, y, z + nz * 0.46, [-pit, ry, 0], l, i); });
    if (th.rail === 'brick') seg(2.3, (x, y, z, R, l, i) => k.rbox(0.92, h + 0.35, l - 0.1, th.railC[Math.floor(r() * 4)], { b: 0.12, p: [x, y + h / 2 - 0.17, z], r: R }));
    else if (th.rail === 'candy') seg(1.5, (x, y, z, R, l, i) => k.cyl(0.55, 0.55, l + 0.02, th.railC[i % 2], { n: 10, p: [x, y + h - 0.5, z], r: [R[0] + Math.PI / 2, R[1], 0] }).box(0.9, h - 0.2, l, '#d99a55', { p: [x, y + h / 2 - 0.35, z], r: R }));
    else if (th.rail === 'plank') seg(3.1, (x, y, z, R, l, i) => { k.box(0.7, h + 0.3, l - 0.08, th.railC[Math.floor(r() * 3)], { p: [x, y + h / 2 - 0.15 + (r() - 0.5) * 0.1, z], r: R }); if (i % 2 === 0) k.cyl(0.46, 0.5, h + 1.1, '#7d5531', { n: 8, p: [x, y + h / 2 + 0.05, z] }).cyl(0.5, 0.5, 0.18, '#e9d9b0', { n: 8, p: [x, y + h + 0.25, z] }); });
    else if (th.rail === 'stone') seg(1.6, (x, y, z, R, l, i) => { const q = 0.82 + r() * 0.36; k.ico(1, th.railC[Math.floor(r() * 4)], { d: 1, s: [0.68, (h / 2 + 0.3) * q, l * 0.62], p: [x, y + h / 2 - 0.1, z], r: [R[0], R[1] + (r() - 0.5) * 0.4, 0] }); });
    else { seg(P.length > 2 ? 1.4 : 8, (x, y, z, R, l) => { k.box(0.9, h + 0.2, l + 0.06, '#1d1546', { p: [x, y + h / 2 - 0.15, z], r: R }); glow.box(0.5, 0.18, l + 0.1, g, { p: [x, y + h + 0.03, z], r: R }).box(0.08, 0.16, l + 0.1, g, { p: [x - 0, y + 0.12, z], r: R }); }); }
    if (!run.closed && P.length) for (const e of [P[0], P[P.length - 1]]) { // cap corners
      const x = e[0] + e[3] * 0.46, z = e[1] + e[4] * 0.46;
      if (th.rail === 'brick') k.rbox(1.05, h + 0.6, 1.05, '#a8432f', { b: 0.14, p: [x, e[2] + h / 2 - 0.05, z], r: [0, Math.atan2(e[3], e[4]), 0] });
      else if (th.rail === 'candy') k.sph(0.78, '#7a3cff', { n: 10, p: [x, e[2] + h - 0.3, z] });
      else if (th.rail === 'plank') k.cyl(0.55, 0.6, h + 1.3, '#6b4627', { n: 8, p: [x, e[2] + h / 2, z] }).sph(0.6, '#e9d9b0', { n: 8, p: [x, e[2] + h + 0.7, z], s: [1, 0.5, 1] });
      else if (th.rail === 'stone') k.ico(0.95, '#b59c72', { d: 1, s: [1, 1.1, 1], p: [x, e[2] + h / 2, z] });
      else { k.cyl(0.6, 0.6, h + 0.3, '#1d1546', { n: 8, p: [x, e[2] + h / 2, z] }); glow.cyl(0.62, 0.62, 0.22, g, { n: 8, p: [x, e[2] + h + 0.2, z] }); }
    }
  }
}
function skirts(H, th, k, bottom) {
  for (const run of H.runs) {
    if (run.type === 'face') continue; const off = run.type === 'rail' ? 0.92 : 0, P = run.pts; if (P.length < 2) continue;
    for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], f = (e) => [e[0] + e[3] * off, e[1] + e[4] * off], A = f(a), B = f(b), cr = (b[0] - a[0]) * a[4] - (b[1] - a[1]) * a[3], q = cr > 0 ? [A, B, a[2], b[2]] : [B, A, b[2], a[2]], lo = run.air ? (y) => y - 0.7 : () => bottom;
      k.quad([q[1][0], lo(q[3]), q[1][1]], [q[0][0], lo(q[2]), q[0][1]], [q[0][0], q[2] + 0.02, q[0][1]], [q[1][0], q[3] + 0.02, q[1][1]], th.side, th.side2); }
  }
}
const chev = () => canvasTex(64, 64, (g) => { g.fillStyle = '#e0701a'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#ffe14d'; for (const y of [0, 32]) { g.beginPath(); g.moveTo(0, y + 18); g.lineTo(32, y); g.lineTo(64, y + 18); g.lineTo(64, y + 32); g.lineTo(32, y + 14); g.lineTo(0, y + 32); g.fill(); } }, true);
const beltT = () => canvasTex(64, 64, (g) => { g.fillStyle = '#4a4a55'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#5d5d6b'; g.fillRect(0, 0, 64, 10); g.fillStyle = '#8b8b9c'; g.beginPath(); g.moveTo(16, 50); g.lineTo(32, 30); g.lineTo(48, 50); g.lineTo(40, 50); g.lineTo(32, 40); g.lineTo(24, 50); g.fill(); }, true);
const waterT = () => canvasTex(128, 128, (g) => { g.fillStyle = '#4cc3f0'; g.fillRect(0, 0, 128, 128); const r = rng(3); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2; for (let i = 0; i < 26; i++) { const x = r() * 128, y = r() * 128, w = 8 + r() * 14; for (const ox of [-128, 0, 128]) { g.beginPath(); g.moveTo(x + ox - w, y); g.quadraticCurveTo(x + ox, y - 6, x + ox + w, y); g.stroke(); } } }, true);
const lavaT = () => canvasTex(128, 128, (g) => { g.fillStyle = '#ff5a10'; g.fillRect(0, 0, 128, 128); const r = rng(8); for (let i = 0; i < 40; i++) { const x = r() * 128, y = r() * 128, s = 6 + r() * 14; g.fillStyle = r() > 0.45 ? 'rgba(255,214,60,.75)' : 'rgba(120,16,0,.7)'; for (const ox of [-128, 0, 128]) for (const oy of [-128, 0, 128]) { g.beginPath(); g.ellipse(x + ox, y + oy, s, s * 0.6, r() * 3, 0, 7); g.fill(); } } }, true);
export const flow = {};
export function initFlow() {
  const b = (map, o = {}) => new THREE.MeshLambertMaterial({ map, ...o });
  flow.boost = new THREE.MeshBasicMaterial({ map: chev(), toneMapped: false }); flow.belt = b(beltT()); flow.water = new THREE.MeshPhongMaterial({ map: waterT(), shininess: 90, specular: 0x99ccff }); flow.lava = new THREE.MeshBasicMaterial({ map: lavaT(), toneMapped: false });
}
export function tickFlow(t) { flow.boost.map.offset.y = -(t * 1.6) % 1; flow.belt.map.offset.y = -(t * 0.9) % 1; flow.water.map.offset.set(Math.sin(t * 0.3) * 0.1, (t * 0.03) % 1); flow.lava.map.offset.set(Math.sin(t * 0.2) * 0.08, (t * 0.02) % 1); liveMats(t); }

function patch(z, rep, m, y) { // flat hazard decal
  const g = z.r ? new THREE.CircleGeometry(z.r, 30) : new THREE.PlaneGeometry(z.W, z.L); if (!z.r) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(z.W / rep)), uv.getY(i) * Math.max(1, Math.round(z.L / rep))); } else { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (z.r / rep) * 2, uv.getY(i) * (z.r / rep) * 2); }
  g.rotateX(-Math.PI / 2); g.rotateY(Math.PI); const o = new THREE.Mesh(g, m); o.position.set(z.x, y, z.z); o.rotation.y = z.a; o.receiveShadow = true; return o;
}
export function buildHole(H) {
  const th = THEME[H.course], g = new THREE.Group(), k = new Kit(), glow = new Kit(), glass = new Kit(), r = rng(H.course * 100 + H.index + 7), anim = [], live = [];
  const felt = { p: [], uv: [], c: [] };
  for (const p of H.pieces) { if (p.live) { const o = { p: [], uv: [], c: [] }; tessellate(p, H, th, o, 0); const m = new THREE.Mesh(feltGeo(o), mat.felt); m.receiveShadow = true; g.add(m); live.push([p, m]); } else tessellate(p, H, th, felt, 0); }
  if (felt.p.length) { const m = new THREE.Mesh(feltGeo(felt), mat.felt); m.receiveShadow = true; m.castShadow = H.maxY - H.minY > 3; g.add(m); }
  rails(H, th, k, glow, r); skirts(H, th, k, -H.lift - (H.opt.sea ? 2.4 : 0.6));
  buildBlocks(H, th, k, glow, r); buildPosts(H, th, k, glow, r, g, anim); buildZoneProps(H, th, k, glow, r, g, anim);
  for (const z of H.zones) {
    const y = z.y + 0.05;
    if (z.k === 'water') { const lava = z.skin === 'lava'; g.add(patch(z, 5, lava ? flow.lava : flow.water, y)); const e = (x, zz) => k.ico(0.5 + r() * 0.35, lava ? ['#4a2a22', '#5d3528'][r() > 0.5 ? 1 : 0] : ['#b9b2a6', '#d6cfc0', '#9a9488'][Math.floor(r() * 3)], { p: [x, y - 0.12, zz], s: [1, 0.4, 1], r: [0, r() * 6, 0] }); if (z.r) for (let i = 0; i < z.r * 5; i++) { const a = (i / (z.r * 5)) * 6.283; e(z.x + Math.sin(a) * z.r, z.z + Math.cos(a) * z.r); } else for (const [u0, s0, u1, s1] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) { const n = Math.round(((u0 === u1 ? z.L : z.W)) / 1.1); for (let i = 0; i < n; i++) { const q = i / n, u = ((u0 + (u1 - u0) * q) * z.W) / 2, s = ((s0 + (s1 - s0) * q) * z.L) / 2; e(z.x + Math.sin(z.a) * s - Math.cos(z.a) * u, z.z + Math.cos(z.a) * s + Math.sin(z.a) * u); } } }
    else if (z.k === 'sand') { const n = 26, R = z.r || z.W / 2; const kk = new Kit(); kk.add(new THREE.CylinderGeometry(R * 0.92, R, 0.12, n).toNonIndexed(), '#f4dfa6', { p: [z.x, y - 0.02, z.z], g: '#fff0c4' }); for (let i = 0; i < 14; i++) { const a = r() * 6.28, d = r() * R * 0.8; kk.sph(0.16 + r() * 0.12, '#d9bd7c', { n: 6, p: [z.x + Math.sin(a) * d, y + 0.05, z.z + Math.cos(a) * d], s: [1, 0.5, 1] }); } g.add(kk.mesh(mat.matte, false)); }
    else if (z.k === 'goo') { const c = z.skin === 'tar' ? ['#17110f', '#2b2320'] : z.skin === 'syrup' ? ['#8a4312', '#c0681f'] : ['#d3111f', '#ff3b3b'], kk = new Kit(), R = z.r; kk.sph(R, c[0], { n: 26, p: [z.x, y - 0.06, z.z], s: [1, 0.05, 1], g: c[1] }); for (let i = 0; i < 9; i++) { const a = r() * 6.28; kk.sph(R * (0.22 + r() * 0.2), c[0], { n: 12, p: [z.x + Math.sin(a) * R * 0.92, y - 0.06, z.z + Math.cos(a) * R * 0.92], s: [1, 0.16, 1], g: c[1] }); } const m = kk.mesh(mat.soft, false); g.add(m); }
    else if (z.k === 'boost') g.add(patch(z, 3.2, flow.boost, y));
    else if (z.k === 'belt') { const zz = z.v < 0 ? { ...z, a: z.a + Math.PI } : z; g.add(patch(zz, 3.4, flow.belt, y)); for (const sg of [-1, 1]) for (let i = 0; i <= Math.floor(z.W / 2); i++) k.cyl(0.18, 0.18, 1.8, '#c9ccd6', { n: 6, p: [z.x + Math.sin(z.a) * sg * z.L / 2 - Math.cos(z.a) * (i * 2 - z.W / 2 + 0.6), y - 0.08, z.z + Math.cos(z.a) * sg * z.L / 2 + Math.sin(z.a) * (i * 2 - z.W / 2 + 0.6)], r: [0, z.a, Math.PI / 2] }); }
  }
  if (H.opt.wet) for (const q of H.gaps || []) { const W = 30, L = q.L - 0.6, y = 0.16 - H.lift; g.add(patch({ ...q, W, L }, 5, flow.water, y)); for (let i = 0; i < 44; i++) { const s = (i % 2 ? 1 : -1) * (L / 2 + r() * 0.5), u = (i / 43 - 0.5) * W; if (Math.abs(u) < 5.6) continue; k.ico(0.5 + r() * 0.6, ['#b9b2a6', '#d6cfc0', '#9a9488'][Math.floor(r() * 3)], { p: [q.x + Math.sin(q.a) * s - Math.cos(q.a) * u, y, q.z + Math.cos(q.a) * s + Math.sin(q.a) * u], s: [1, 0.55, 1], r: [0, r() * 6, 0] }); } }
  // cup, flag, tee
  const c = H.cup, ky = c.y + 0.07; const cup = new Kit(); const ring = th.night ? th.accent : '#ffffff';
  cup.add(new THREE.CircleGeometry(CUP_R, 28).toNonIndexed(), '#08080c', { p: [c.x, ky, c.z], r: [-Math.PI / 2, 0, 0] }); const cm = cup.mesh(mat.glow, false, false); g.add(cm); k.tor(CUP_R + 0.06, 0.12, ring, { n: 26, m: 6, p: [c.x, ky, c.z], r: [Math.PI / 2, 0, 0] });
  k.cyl(0.11, 0.11, 10, '#fafafa', { n: 7, p: [c.x, c.y + 5, c.z] }).sph(0.24, th.flag, { n: 8, p: [c.x, c.y + 10.1, c.z] });
  const fg = new THREE.PlaneGeometry(4.4, 2.6, 8, 1); fg.translate(2.2, 0, 0); const fl = new THREE.Mesh(fg, new THREE.MeshLambertMaterial({ map: flagTex(H.index + 1, th.flag) })); fl.position.set(c.x, c.y + 8.6, c.z); fl.castShadow = true; g.add(fl); { const b = new THREE.BufferGeometry(); b.setAttribute('position', fg.attributes.position); b.setAttribute('normal', new THREE.BufferAttribute(fg.attributes.normal.array.map((v) => -v), 3)); b.setAttribute('uv', new THREE.BufferAttribute(fg.attributes.uv.array.map((v, i) => (i % 2 ? v : 1 - v)), 2)); b.setIndex(Array.from(fg.index.array).reverse()); fl.add(new THREE.Mesh(b, fl.material)); } const base = fg.attributes.position.array.slice();
  anim.push((t) => { const a = fg.attributes.position; for (let i = 0; i < a.count; i++) a.array[i * 3 + 2] = Math.sin(t * 4 + base[i * 3] * 1.4) * 0.12 * base[i * 3]; a.needsUpdate = true; fl.rotation.y = 0.6 + Math.sin(t * 0.5) * 0.25; });
  { const T = H.tee, n = 14; k.add(new THREE.CircleGeometry(1.25, 24).toNonIndexed(), '#ffffff', { p: [T.x, T.y + 0.045, T.z], r: [-Math.PI / 2, 0, 0] }).add(new THREE.CircleGeometry(1.0, 24).toNonIndexed(), th.accent, { p: [T.x, T.y + 0.06, T.z], r: [-Math.PI / 2, 0, 0] }); }
  buildPaths(H, th, k, glow, glass, g, anim); buildDyn(H, th, g, anim, k, glow);
  if (!k.empty) g.add(k.mesh(mat.matte)); if (!glow.empty) g.add(glow.mesh(mat.glow, false, false)); if (!glass.empty) g.add(glass.mesh(mat.glass, false, false));
  const liveEv = (t) => { for (const [p, m] of live) { const a = m.geometry.attributes.position, P = a.array, o = { s: 0, u: 0 }; m.userData.b ||= P.slice(); const B = m.userData.b, dx = p.x, dz = p.z; for (let i = 0; i < P.length; i += 3) { const x = B[i] - dx, z = B[i + 2] - dz, s = x * p.sa + z * p.ca, u = -x * p.ca + z * p.sa; P[i + 1] = height(p, s, u, t) + 0.01; } a.needsUpdate = true; m.geometry.computeVertexNormals(); } };
  if (live.length) anim.push(liveEv);
  return { group: g, update(t, dt) { for (const f of anim) f(t, dt); } };
}
const flags = new Map();
function flagTex(n, col) { const k = n + col; if (!flags.has(k)) flags.set(k, canvasTex(128, 76, (g, w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.14)'; for (let i = 0; i < 8; i += 2) g.fillRect(i * 16, 0, 16, h); g.fillStyle = col === '#ffffff' || col === '#28f0ff' || col === '#5fe08a' ? '#16202c' : '#fff'; g.font = '900 60px "Lilita One",Impact,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, w / 2, h / 2 + 4); })); return flags.get(k); }
