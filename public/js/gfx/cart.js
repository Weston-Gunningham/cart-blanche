// The star of the show: a golf cart with eyes, opinions and its own putter.
import { THREE, Kit, mat, star } from './kit.js';
const H2 = Math.PI / 2;
export const PAINTS = [['Meringue', '#fff6e4', '#ff5a45'], ['Bubblegum', '#ff7ab8', '#fff4ee'], ['Pool Noodle', '#3aa7ff', '#ffe14d'], ['Lime Soda', '#7ed957', '#ffffff'], ['Tangerine', '#ff9332', '#2b3a55'], ['Grape', '#8b5bff', '#ffd23f'], ['Midnight', '#2b2f4a', '#28f0ff'], ['Trophy', '#ffc42e', '#8a4f2c']];
export const HATS = ['Bare roof', 'Propeller', 'Pirate hat', 'Donut', 'Dino crest', 'Saucer', 'Crown', 'Rubber duck'];
export function makeCart(paint = 0, hat = 0) {
  const [, body, trim] = PAINTS[paint] || PAINTS[0], G = new THREE.Group(), tilt = new THREE.Group(), k = new Kit(); G.add(tilt);
  // tub and nose
  k.rbox(1.7, 0.5, 2.5, body, { b: 0.2, p: [0, 0.62, 0] }).rbox(1.62, 0.62, 0.9, body, { b: 0.26, p: [0, 0.95, 0.92], r: [-0.12, 0, 0] }).rbox(1.66, 0.34, 1.0, body, { b: 0.14, p: [0, 0.95, -0.72] }).rbox(1.76, 0.18, 2.3, trim, { b: 0.07, p: [0, 0.5, 0] }).rbox(1.5, 0.2, 0.3, '#3a3f4b', { b: 0.08, p: [0, 0.5, 1.32] }).rbox(1.5, 0.2, 0.3, '#3a3f4b', { b: 0.08, p: [0, 0.5, -1.3] });
  k.rbox(1.35, 0.2, 0.55, '#fffaf0', { b: 0.08, p: [0, 1.16, -0.5] }).rbox(1.35, 0.62, 0.2, '#fffaf0', { b: 0.08, p: [0, 1.5, -0.86], r: [-0.14, 0, 0] }).tor(0.2, 0.035, '#2a2d36', { n: 14, m: 5, p: [0.36, 1.42, 0.36], r: [-0.9, 0, 0] });
  for (const [x, z, l] of [[0.72, 0.62, 0.12], [-0.72, 0.62, 0.12], [0.72, -0.95, -0.06], [-0.72, -0.95, -0.06]]) k.cyl(0.045, 0.045, 1.25, '#e8ecf2', { n: 6, p: [x, 1.78, z], r: [-l, 0, 0] });
  k.rbox(1.84, 0.17, 2.15, trim, { b: 0.075, p: [0, 2.42, -0.17] }).rbox(1.5, 0.1, 1.75, body, { b: 0.04, p: [0, 2.53, -0.17] });
  // golf bag with clubs
  k.cyl(0.24, 0.2, 0.95, trim, { n: 10, p: [-0.38, 1.25, -1.32], r: [0.12, 0, 0] }).cyl(0.24, 0.2, 0.95, '#3a3f4b', { n: 10, p: [0.38, 1.25, -1.32], r: [0.12, 0, 0] }); for (const [x, y] of [[-0.45, 2.1], [-0.3, 1.95], [0.32, 2.05], [0.46, 1.92]]) k.cyl(0.02, 0.02, 0.7, '#dfe5ee', { n: 4, p: [x, y - 0.35, -1.3] }).sph(0.09, '#aeb8c6', { n: 6, p: [x, y, -1.3], s: [1.3, 0.8, 1] });
  const b = k.mesh(mat.soft); tilt.add(b);
  // headlight eyes: whites, pupils, lids
  const eyes = []; for (const sg of [1, -1]) { const E = new THREE.Group(); E.position.set(sg * 0.42, 1.2, 1.24); const w = new Kit(); w.sph(0.33, '#ffffff', { n: 18, s: [1, 1.08, 0.62] }).tor(0.33, 0.045, '#e8ecf2', { n: 20, m: 6, s: [1, 1.08, 1] }); E.add(w.mesh(mat.soft, false)); const p = new Kit(); p.sph(0.17, '#1a1c26', { n: 14, s: [1, 1.1, 0.5] }).sph(0.055, '#ffffff', { n: 6, p: [0.06, 0.08, 0.07] }); const P = p.mesh(mat.glow, false, false); P.position.z = 0.17; E.add(P); const lid = new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 9, 0, Math.PI * 2, 0, H2), new THREE.MeshLambertMaterial({ color: body, side: THREE.DoubleSide })); lid.scale.set(1.02, 1.08, 0.72); E.add(lid); const low = lid.clone(); low.rotation.x = Math.PI; E.add(low); tilt.add(E); eyes.push({ E, P, lid, low }); }
  const mouthK = new Kit(); mouthK.tube([[-0.34, 0.06, 0], [-0.18, -0.06, 0.03], [0, -0.1, 0.04], [0.18, -0.06, 0.03], [0.34, 0.06, 0]], 0.045, '#2a2d36', { seg: 12, n: 5 }); const mouth = mouthK.mesh(mat.matte, false); mouth.position.set(0, 0.79, 1.42); tilt.add(mouth);
  // wheels
  const wheels = []; for (const [x, z] of [[0.86, 0.86], [-0.86, 0.86], [0.86, -0.86], [-0.86, -0.86]]) { const w = new Kit(); w.cyl(0.4, 0.4, 0.34, '#2a2d36', { n: 18, r: [0, 0, H2] }).cyl(0.23, 0.23, 0.38, '#f4f6fa', { n: 12, r: [0, 0, H2] }).cyl(0.09, 0.09, 0.42, trim, { n: 8, r: [0, 0, H2] }); for (let i = 0; i < 6; i++) w.box(0.36, 0.09, 0.09, '#43485a', { p: [0, Math.cos(i * 1.047) * 0.39, Math.sin(i * 1.047) * 0.39] }); const s = new THREE.Group(), m = w.mesh(); s.position.set(x, 0.4, z); s.add(m); G.add(s); wheels.push({ s, m, front: z > 0 }); }
  // putter arm, hidden while driving
  const arm = new THREE.Group(), ak = new Kit(); ak.cyl(0.05, 0.05, 1.5, '#dfe5ee', { n: 6, p: [0, -0.75, 0] }).cyl(0.085, 0.075, 0.5, trim, { n: 8, p: [0, -0.2, 0] }).rbox(0.24, 0.24, 0.74, '#8d98a8', { b: 0.07, p: [0, -1.5, 0] }).box(0.03, 0.26, 0.5, '#ff5a45', { p: [0, -1.38, 0] }).sph(0.14, '#5f6b78', { n: 8 }); arm.add(ak.mesh(mat.soft)); arm.position.set(-1.05, 1.85, 0.1); arm.visible = false; tilt.add(arm);
  // floating ring for water
  const rk = new Kit(); for (let i = 0; i < 12; i++) rk.tor(1.5, 0.34, i % 2 ? '#ff5a45' : '#ffffff', { n: 4, m: 10, arc: Math.PI / 6 + 0.01, r: [H2, 0, (i / 12) * Math.PI * 2], s: [1, 1.18, 1] }); const ring = rk.mesh(mat.soft); ring.position.y = 0.45; ring.visible = false; tilt.add(ring);
  // aerial with pennant
  const ae = new THREE.Group(), pk = new Kit(); pk.cyl(0.018, 0.025, 1.5, '#dfe5ee', { n: 4, p: [0, 0.75, 0] }).cone(0.18, 0.55, trim, { n: 3, p: [0, 1.36, -0.26], r: [-H2, 0, 0] }); ae.add(pk.mesh(mat.matte, false)); ae.position.set(0.72, 0.95, -1.15); tilt.add(ae);
  const hatG = new THREE.Group(); hatG.position.set(0, 2.58, -0.17); tilt.add(hatG); const spinH = buildHat(hat, hatG);
  G.userData = {}; const S = { pitch: 0, roll: 0, vp: 0, vr: 0, sq: 1, vs: 0, blink: 2, bt: 0, mood: 'ok', moodT: 0, look: null, lx: 0, ly: 0, armA: 0 };
  const api = {
    group: G, tilt, arm, S,
    mood(m, secs = 2.2) { S.mood = m; S.moodT = secs; }, kick(v) { S.vs += v; },
    putter(on, back = 0) { arm.visible = on; S.armA = back; },
    update(dt, o) { // o: speed, steer, accel, air, sea, look (local x,y)
      for (const w of wheels) { w.m.rotation.x += (o.speed / 0.4) * dt; if (w.front) w.s.rotation.y += ((o.steer || 0) * 0.45 - w.s.rotation.y) * Math.min(1, dt * 12); w.s.position.y = 0.4 - (o.air ? 0.12 : 0); }
      const ti = o.sea ? Math.sin(performance.now() * 0.003) * 0.06 : 0; S.vp += ((-(o.accel || 0) * 0.006 + ti - S.pitch) * 120 - S.vp * 11) * dt; S.vr += (((o.steer || 0) * Math.min(1, Math.abs(o.speed) / 20) * 0.16 - S.roll) * 120 - S.vr * 10) * dt; S.pitch += S.vp * dt; S.roll += S.vr * dt; S.vs += ((1 - S.sq) * 210 - S.vs * 13) * dt; S.sq = Math.max(0.55, Math.min(1.5, S.sq + S.vs * dt));
      tilt.rotation.x = Math.max(-0.5, Math.min(0.5, S.pitch)); tilt.rotation.z = Math.max(-0.4, Math.min(0.4, S.roll)); const j = Math.abs(o.speed) > 1 && !o.air ? Math.sin(performance.now() * 0.045) * 0.012 : Math.sin(performance.now() * 0.018) * 0.008; tilt.scale.set(1 / Math.sqrt(S.sq), S.sq, 1 / Math.sqrt(S.sq)); tilt.position.y = j;
      ring.visible = !!o.sea; ae.rotation.x = -Math.max(-0.7, Math.min(0.7, o.speed * 0.018)) + Math.sin(performance.now() * 0.02) * 0.05; if (spinH) spinH.rotation.y += dt * (2 + Math.abs(o.speed) * 0.7);
      S.blink -= dt; if (S.blink < 0) { S.blink = 1.6 + Math.random() * 3; S.bt = 0.16; } S.bt = Math.max(0, S.bt - dt); S.moodT -= dt; if (S.moodT < 0) S.mood = 'ok'; const L = o.look || [0, 0]; S.lx += (L[0] - S.lx) * Math.min(1, dt * 9); S.ly += (L[1] - S.ly) * Math.min(1, dt * 9);
      const M = { ok: [0.42, 0, 0, 1], focus: [0.95, 0.35, 0.28, 0.6], happy: [0.3, 1.05, 0, 1.5], sad: [0.85, 0, -0.42, -1], wow: [0.05, 0, 0, 0.35], angry: [0.8, 0.2, 0.5, -0.8], sleepy: [1.15, 0.25, 0, 0.5] }[S.mood] || [0.42, 0, 0, 1];
      eyes.forEach((e, i) => { const sg = i ? -1 : 1, bl = S.bt > 0 ? 1.5 : 0; e.lid.rotation.x += (-0.95 + Math.max(M[0], bl) * 1.05 - e.lid.rotation.x) * Math.min(1, dt * 26); e.lid.rotation.z += (sg * M[2] - e.lid.rotation.z) * Math.min(1, dt * 14); e.low.rotation.x += (Math.PI + 0.95 - Math.max(M[1], bl * 0.4) * 0.95 - e.low.rotation.x) * Math.min(1, dt * 26); e.P.position.x = S.lx * 0.13; e.P.position.y = S.ly * 0.13; const wp = S.mood === 'wow' ? 1.25 : 1; e.E.scale.setScalar(e.E.scale.x + (wp - e.E.scale.x) * Math.min(1, dt * 14)); });
      mouth.scale.y += (M[3] - mouth.scale.y) * Math.min(1, dt * 14); arm.rotation.x = S.armA;
    },
  }; G.traverse((m) => { m.frustumCulled = true; }); return api;
}
function buildHat(i, g) {
  const k = new Kit(); let sp = null;
  if (i === 1) { k.hemi(0.5, '#ff5a45', { s: [1, 0.9, 1] }).hemi(0.505, '#3aa7ff', { s: [0.5, 0.92, 1.0] }).cyl(0.04, 0.04, 0.35, '#ffd23f', { n: 6, p: [0, 0.6, 0] }); sp = new THREE.Group(); const b = new Kit(); b.rbox(1.5, 0.05, 0.22, '#ffd23f', { b: 0.02 }).sph(0.08, '#ff5a45', { n: 8 }); sp.add(b.mesh()); sp.position.y = 0.78; g.add(sp); }
  else if (i === 2) { const s = new THREE.Shape(); s.moveTo(-1.05, 0); s.quadraticCurveTo(-0.7, 0.35, -0.5, 0.55); s.quadraticCurveTo(0, 1.05, 0.5, 0.55); s.quadraticCurveTo(0.7, 0.35, 1.05, 0); s.quadraticCurveTo(0, 0.18, -1.05, 0); k.ext(s, 0.42, '#23262f', { b: 0.06, p: [0, 0.02, 0.1] }).sph(0.15, '#ffffff', { n: 8, p: [0, 0.48, 0.38], s: [1, 1, 0.5] }).box(0.44, 0.07, 0.05, '#ffffff', { p: [0, 0.27, 0.38], r: [0, 0, 0.5] }).box(0.44, 0.07, 0.05, '#ffffff', { p: [0, 0.27, 0.38], r: [0, 0, -0.5] }); }
  else if (i === 3) { k.tor(0.5, 0.24, '#e2a45c', { n: 24, m: 10, p: [0, 0.22, 0], r: [H2, 0, 0] }).tor(0.5, 0.235, '#ff7ab8', { n: 24, m: 10, p: [0, 0.29, 0], r: [H2, 0, 0], s: [1, 1, 0.85] }); for (let j = 0; j < 14; j++) k.box(0.05, 0.05, 0.15, ['#fff', '#ffe14d', '#3aa7ff', '#6fd04a'][j % 4], { p: [Math.sin(j * 2.4) * 0.5, 0.5, Math.cos(j * 2.4) * 0.5], r: [0, j, 0] }); }
  else if (i === 4) for (let j = 0; j < 5; j++) k.cone(0.24 - Math.abs(j - 2) * 0.03, 0.6 - Math.abs(j - 2) * 0.1, j % 2 ? '#ffb84d' : '#57b562', { n: 4, p: [0, 0.28, 0.85 - j * 0.42] });
  else if (i === 5) { k.sph(0.85, '#c7c3ea', { n: 20, s: [1, 0.2, 1], p: [0, 0.28, 0] }).hemi(0.42, '#59d0ff', { p: [0, 0.36, 0] }); for (let j = 0; j < 8; j++) k.sph(0.075, ['#28f0ff', '#ff3df0', '#a6ff3d'][j % 3], { n: 6, p: [Math.sin(j * 0.785) * 0.72, 0.28, Math.cos(j * 0.785) * 0.72] }); }
  else if (i === 6) { k.cyl(0.5, 0.42, 0.3, '#ffc42e', { n: 16, p: [0, 0.16, 0] }); for (let j = 0; j < 7; j++) { const a = (j / 7) * 6.283; k.cone(0.13, 0.36, '#ffc42e', { n: 4, p: [Math.sin(a) * 0.46, 0.45, Math.cos(a) * 0.46] }).sph(0.07, '#ff5a7a', { n: 6, p: [Math.sin(a) * 0.46, 0.64, Math.cos(a) * 0.46] }); } }
  else if (i === 7) { k.sph(0.46, '#ffd93d', { p: [0, 0.32, -0.08], s: [1, 0.75, 1.25] }).sph(0.3, '#ffd93d', { p: [0, 0.82, 0.24] }).cone(0.13, 0.26, '#ff8a2b', { n: 8, p: [0, 0.78, 0.6], r: [H2, 0, 0] }).cone(0.18, 0.4, '#ffd93d', { n: 6, p: [0, 0.52, -0.66], r: [-0.9, 0, 0] }); for (const s of [-1, 1]) k.sph(0.05, '#1a1c26', { n: 6, p: [s * 0.15, 0.9, 0.47] }); }
  if (!k.empty) g.add(k.mesh(mat.soft)); return sp;
}
export const BALLS = [['White', '#ffffff'], ['Cherry', '#ff4d5e'], ['Sunny', '#ffd93d'], ['Mint', '#5fe0b0'], ['Sky', '#5cc0ff'], ['Violet', '#b07cff']];
export function makeBall(col = '#ffffff') {
  const g = new THREE.IcosahedronGeometry(0.42, 4).toNonIndexed(); const P = g.attributes.position, v = new THREE.Vector3(), N = [], n = 90; for (let i = 0; i < n; i++) { const y = 1 - (i / (n - 1)) * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996; N.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)); }
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).normalize(); let b = 0; for (const d of N) { const q = v.dot(d); if (q > b) b = q; } const dip = Math.max(0, (b - 0.987) / 0.013); v.multiplyScalar(0.42 - dip * 0.022); P.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshPhongMaterial({ color: col, shininess: 90, specular: 0x888888 })); m.castShadow = true; return m;
}
