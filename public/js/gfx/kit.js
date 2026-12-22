// Small modelling kit: throw coloured primitives into one merged mesh.
import * as THREE from '../../vendor/three.module.min.js';
export { THREE };
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(), C1 = new THREE.Color(), C2 = new THREE.Color(), N3 = new THREE.Matrix3();
const cache = new Map();
const geo = (k, f) => { let g = cache.get(k); if (!g) { g = f(); if (g.index) g = g.toNonIndexed(); cache.set(k, g); } return g; };
export const rng = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// Shared materials -----------------------------------------------------------
const rim = (sh) => {
  sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'float rm=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.);outgoingLight+=diffuseColor.rgb*rm*.38;\n#include <opaque_fragment>');
};
export const mat = {
  matte: new THREE.MeshLambertMaterial({ vertexColors: true }),
  soft: new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 70, specular: 0x555555 }),
  felt: new THREE.MeshLambertMaterial({ vertexColors: true }),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  glass: new THREE.MeshPhongMaterial({ vertexColors: true, transparent: true, opacity: 0.34, shininess: 120, specular: 0xffffff, side: THREE.DoubleSide, depthWrite: false }),
  jelly: new THREE.MeshPhongMaterial({ vertexColors: true, transparent: true, opacity: 0.78, shininess: 140, specular: 0xffffff }),
  halo: new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }),
};
for (const k of ['matte', 'soft']) mat[k].onBeforeCompile = rim;

export class Kit {
  constructor() { this.p = []; this.n = []; this.c = []; this.st = [new THREE.Matrix4()]; }
  get m() { return this.st[this.st.length - 1]; }
  push(x = 0, y = 0, z = 0, ry = 0, s = 1, rx = 0, rz = 0) { this.st.push(this.m.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s)))); return this; }
  pop() { this.st.pop(); return this; }
  // o: p position, r rotation, s scale, g second colour at the top (vertical gradient)
  add(g, col, o = {}) {
    const P = g.attributes.position, N = g.attributes.normal, r = o.r || [0, 0, 0], s = o.s ?? 1;
    M.compose(V.set(...(o.p || [0, 0, 0])), Q.setFromEuler(EU.set(r[0], r[1], r[2], 'YXZ')), Array.isArray(s) ? S.set(...s) : S.set(s, s, s)); M.premultiply(this.m); N3.getNormalMatrix(M);
    C1.set(col); let y0 = 0, y1 = 1; if (o.g !== undefined) { C2.set(o.g); g.computeBoundingBox(); y0 = g.boundingBox.min.y; y1 = g.boundingBox.max.y; }
    for (let i = 0; i < P.count; i++) {
      V.fromBufferAttribute(P, i); const k = o.g !== undefined ? (V.y - y0) / (y1 - y0 || 1) : 0; V.applyMatrix4(M); this.p.push(V.x, V.y, V.z);
      V.fromBufferAttribute(N, i).applyMatrix3(N3).normalize(); this.n.push(V.x, V.y, V.z);
      if (o.g !== undefined) this.c.push(C1.r + (C2.r - C1.r) * k, C1.g + (C2.g - C1.g) * k, C1.b + (C2.b - C1.b) * k); else this.c.push(C1.r, C1.g, C1.b);
    }
    return this;
  }
  box(w, h, d, col, o = {}) { return this.add(geo('b', () => new THREE.BoxGeometry(1, 1, 1)), col, { ...o, s: [w, h, d] }); }
  rbox(w, h, d, col, o = {}) { // rounded box
    const b = o.b ?? Math.min(w, h, d) * 0.22, k = `rb${w.toFixed(2)},${h.toFixed(2)},${d.toFixed(2)},${b.toFixed(2)}`;
    return this.add(geo(k, () => { const x = w / 2 - b, y = h / 2 - b, r = b, sh = new THREE.Shape(); sh.moveTo(-x - r, -y); sh.lineTo(-x - r, y); sh.quadraticCurveTo(-x - r, y + r, -x, y + r); sh.lineTo(x, y + r); sh.quadraticCurveTo(x + r, y + r, x + r, y); sh.lineTo(x + r, -y); sh.quadraticCurveTo(x + r, -y - r, x, -y - r); sh.lineTo(-x, -y - r); sh.quadraticCurveTo(-x - r, -y - r, -x - r, -y); const g = new THREE.ExtrudeGeometry(sh, { depth: d - 2 * b, bevelEnabled: true, bevelSize: b * 0.7, bevelThickness: b, bevelOffset: -b * 0.7, bevelSegments: 2, curveSegments: 3 }); g.translate(0, 0, -d / 2 + b); return smooth(g); }), col, o);
  }
  cyl(rt, rb, h, col, o = {}) { const n = o.n ?? 12, k = `c${(rt / (rb || 1)).toFixed(3)},${n},${rb ? 1 : 0},${o.open ? 1 : 0}`; const a = rb || rt; return this.add(geo(k, () => new THREE.CylinderGeometry(rt / a, rb / a, 1, n, 1, !!o.open)), col, { ...o, s: [a * (o.sx ?? 1), h, a * (o.sz ?? 1)] }); }
  cone(r, h, col, o = {}) { const n = o.n ?? 12; return this.add(geo('k' + n, () => new THREE.ConeGeometry(1, 1, n)), col, { ...o, s: [r, h, r] }); }
  sph(r, col, o = {}) { const n = o.n ?? 12, s = o.s || [1, 1, 1]; return this.add(geo('s' + n, () => new THREE.SphereGeometry(1, n, Math.max(5, Math.round(n * 0.65)))), col, { ...o, s: [r * s[0], r * s[1], r * s[2]] }); }
  hemi(r, col, o = {}) { const n = o.n ?? 14, s = o.s || [1, 1, 1]; return this.add(geo('h' + n, () => new THREE.SphereGeometry(1, n, Math.round(n * 0.45), 0, Math.PI * 2, 0, Math.PI / 2)), col, { ...o, s: [r * s[0], r * s[1], r * s[2]] }); }
  ico(r, col, o = {}) { const s = o.s || [1, 1, 1], d = o.d ?? 0; return this.add(geo('i' + d, () => new THREE.IcosahedronGeometry(1, d)), col, { ...o, s: [r * s[0], r * s[1], r * s[2]] }); }
  tor(r, t, col, o = {}) { const n = o.n ?? 20, m = o.m ?? 8, arc = o.arc ?? Math.PI * 2; return this.add(geo(`t${(t / r).toFixed(3)},${n},${m},${arc.toFixed(2)}`, () => new THREE.TorusGeometry(1, t / r, m, n, arc)), col, { ...o, s: Array.isArray(o.s) ? o.s.map((v) => v * r) : r }); }
  lathe(pts, col, o = {}) { return this.add(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), o.n ?? 14).toNonIndexed(), col, o); }
  tube(pts, r, col, o = {}) { const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), !!o.closed); return this.add(new THREE.TubeGeometry(c, o.seg ?? pts.length * 4, r, o.n ?? 7, !!o.closed).toNonIndexed(), col, o); }
  ext(shape, d, col, o = {}) { const b = o.b ?? 0; const g = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelSegments: 2, curveSegments: o.cs ?? 8 }); g.translate(0, 0, -d / 2); return this.add(g.index ? g.toNonIndexed() : g, col, o); }
  quad(a, b, c, d, col, col2) { // a b bottom, c d top (counter-clockwise from the front)
    const v = (q) => V.set(q[0], q[1], q[2]).applyMatrix4(this.m), A = v(a).clone(), B = v(b).clone(), Cc = v(c).clone(), D = v(d).clone();
    const n = new THREE.Vector3().subVectors(B, A).cross(new THREE.Vector3().subVectors(D, A)).normalize(); C1.set(col); C2.set(col2 ?? col);
    for (const [p, k] of [[A, 0], [B, 0], [Cc, 1], [A, 0], [Cc, 1], [D, 1]]) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); const q = k ? C2 : C1; this.c.push(q.r, q.g, q.b); } return this;
  }
  get empty() { return !this.p.length; }
  geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); this.p = this.n = this.c = null; g.computeBoundingSphere(); return g; }
  mesh(m = mat.matte, cast = true, recv = true) { const o = new THREE.Mesh(this.geometry(), m); o.castShadow = cast; o.receiveShadow = recv; return o; }
}
// Average normals of coincident points whose faces are within ~50 degrees, for soft bevels.
export function smooth(g) {
  if (g.index) g = g.toNonIndexed(); g.computeVertexNormals(); const P = g.attributes.position, N = g.attributes.normal, map = new Map();
  for (let i = 0; i < P.count; i++) { const k = `${Math.round(P.getX(i) * 500)},${Math.round(P.getY(i) * 500)},${Math.round(P.getZ(i) * 500)}`; if (!map.has(k)) map.set(k, []); map.get(k).push(i); }
  const o = N.array.slice(); for (const l of map.values()) for (const i of l) { let x = 0, y = 0, z = 0; for (const j of l) { const d = N.getX(i) * N.getX(j) + N.getY(i) * N.getY(j) + N.getZ(i) * N.getZ(j); if (d > 0.6) { x += N.getX(j); y += N.getY(j); z += N.getZ(j); } } const q = Math.hypot(x, y, z) || 1; o[i * 3] = x / q; o[i * 3 + 1] = y / q; o[i * 3 + 2] = z / q; }
  N.array.set(o); return g;
}
export const kit = () => new Kit();
export function star(n, r, r2) { const s = new THREE.Shape(); for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2, q = i % 2 ? r2 : r; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * q, Math.cos(a) * q); } return s; }

// Canvas textures ------------------------------------------------------------
export function canvasTex(w, h, draw, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; } return t; }
export function feltTex() {
  return canvasTex(256, 256, (g) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, 256, 256); const r = rng(5); for (let i = 0; i < 9000; i++) { const v = 205 + r() * 50, x = r() * 256, y = r() * 256; g.strokeStyle = `rgba(${v},${v},${v},.55)`; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 5, y + 2 + r() * 4); g.stroke(); } }, true);
}
