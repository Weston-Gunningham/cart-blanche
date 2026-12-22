import { THREE, mat, Kit } from './gfx/kit.js'; import { initHoleMats, initFlow, tickFlow, buildHole } from './gfx/holes.js'; import { THEME } from './gfx/theme.js';
import { makeSky, makeGround, makeGrass, makeProps, makePark, makeSignFace, HUBENV } from './gfx/world.js'; import { Fx } from './gfx/fx.js';
import { initTerrain, allHoles, worldHole, surfaceAt, groundAt, ZONES, zoneW, holeDist, PAR, EDGE } from './game/terrain.js'; import { COURSES } from './courses/index.js';
import { Player, MAXS, COLS } from './game/player.js'; import { Cpu, TIERS, LOOKS, navFor } from './game/cpu.js'; import { wrap } from './game/driver.js'; import { newBall, shoot, DT } from './sim/physics.js'; import { BALL_R } from './sim/builder.js';
import { save, persist } from './game/save.js'; import { sfx, engine, unlock, setZone, cfg, setVol, hush } from './game/audio.js'; import { Net } from './game/net.js'; import { makeUI } from './game/ui.js'; import { makeInput } from './game/input.js';
const $ = (i) => document.getElementById(i), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerpA = (a, b, k) => a + wrap(b - a) * k;
cfg.sound = save.sound; cfg.music = save.music;

// ---------- engine ----------
const canvas = $('c'), R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
const phone = matchMedia('(pointer:coarse)').matches || innerWidth < 700, Qy = { dpr: Math.min(devicePixelRatio || 1, phone ? 1.75 : 2), grass: phone ? 2600 : 5200 };
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 1, 0.25, 3200); scene.fog = new THREE.Fog('#cdeefb', 90, 520);
const hemi = new THREE.HemisphereLight('#ffffff', '#9ec27a', 1.5), sun = new THREE.DirectionalLight('#fff3d6', 2.5); sun.castShadow = true; sun.shadow.mapSize.set(phone ? 1024 : 2048, phone ? 1024 : 2048); { const s = sun.shadow.camera; s.left = s.bottom = -44; s.right = s.top = 44; s.near = 1; s.far = 260; } sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05; scene.add(hemi, sun, sun.target);
function size() { const w = innerWidth, h = innerHeight; R.setPixelRatio(Qy.dpr); R.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 66 : 54; cam.updateProjectionMatrix(); } addEventListener('resize', size);

const G = { mode: 'title', me: null, others: new Map(), cpus: [], match: null, aim: null, watch: 0, off: 0, camYaw: 0, camPitch: 0, peek: 0, tNow: 0, gate: -1, paused: false, inv: null, acc: null, pend: null, hornN: 0, shotN: 0, ready: false };
window.CB = G; // handy for tests
const clock = () => performance.now() / 1000 + G.off;
let sky, ground, grass, park, fx, ui, input; const net = new Net(save.id); G.net = net;

// ---------- hole meshes are built when you come near and dropped when you leave ----------
const views = new Map();
function tickHoles(f, t, dt) {
  let cand = null, cd = 1e9;
  for (const W of allHoles()) {
    const d = Math.hypot(W.cx - f.x, W.cz - f.z) - W.rad, k = W.c * 100 + W.i; let v = views.get(k);
    if (!v) { if (d < 190 && d < cd) { cd = d; cand = W; } continue; }
    if (d > 300) { v.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); scene.remove(v.group); scene.remove(v.sign); views.delete(k); continue; } const on = d < 230; v.group.visible = v.sign.visible = on; if (on && d < 120) v.view.update(t, dt); else if (on && (G.frame + k) % 4 === 0) v.view.update(t, dt * 4);
  }
  if (cand) { const view = buildHole(cand.H), s = makeSignFace(cand); view.group.position.set(cand.x, cand.y, cand.z); view.group.rotation.y = cand.a; scene.add(view.group, s); view.group.updateMatrixWorld(true); views.set(cand.c * 100 + cand.i, { view, group: view.group, sign: s }); view.update(t, 0.016); return true; } return false;
}
// ---------- light, fog and music blend from course to course ----------
const eA = new THREE.Color(), eB = new THREE.Color(), env = { night: 0 };
function tickEnv(f, dt) {
  const w = [0, 1, 2, 3, 4].map((i) => zoneW(i, f.x, f.z)), tot = w.reduce((a, b) => a + b, 0), k = Math.min(1, dt * 1.6); const mix = (get, o) => { o.set(get(HUBENV)).multiplyScalar(Math.max(0, 1 - tot)); w.forEach((q, i) => { if (q > 0) o.add(eB.set(get(THEME[i])).multiplyScalar(q / Math.max(1, tot))); }); return o; };
  const first = !env.on; const a = first ? 1 : k; env.on = true; scene.fog.color.lerp(mix((t) => t.fog, eA), a); sky.u.a.value.lerp(mix((t) => t.sky[0], eA), a); sky.u.b.value.lerp(mix((t) => t.sky[1], eA), a); grass.u.lo.value.lerp(mix((t) => t.grass[0], eA), a); grass.u.hi.value.lerp(mix((t) => t.grass[1], eA), a);
  env.night += (w[4] - env.night) * a; const n = env.night; sky.u.n.value = n; hemi.intensity = 1.5 - n * 0.35; sun.intensity = 2.5 - n * 1.5; hemi.color.set('#ffffff').lerp(eB.set('#8f7bff'), n); hemi.groundColor.set('#a9c78a').lerp(eB.set('#3a1f7a'), n); sun.color.set('#fff3d6').lerp(eB.set('#a9a0ff'), n); sky.cm.opacity = 0.93 * (1 - n); sky.clouds.visible = n < 0.95; grass.u.fc.value.copy(scene.fog.color); grass.u.fn.value = scene.fog.near; grass.u.ff.value = scene.fog.far; grass.u.li.value = 1 - n * 0.2;
  const z = w.findIndex((q) => q > 0.5); setZone(z < 0 ? 5 : z); G.zone = z;
}
// ---------- camera ----------
const cp = new THREE.Vector3(0, 30, 60), cl = new THREE.Vector3(), wp = new THREE.Vector3(), wl = new THREE.Vector3(), T1 = {}, T2 = {}; let shake = 0;
function camera(dt, t) {
  const me = G.me, d = me.d; let k = 7, kl = 10; const portrait = cam.aspect < 1;
  if (G.mode === 'title' && ui.kind !== 'garage') { const a = TA + Math.sin(t * 0.22) * 0.32, q = portrait ? 11.5 : 12.5; wp.set(d.x + Math.sin(a) * q, d.y + 2.7 + Math.sin(t * 0.31) * 0.5, d.z + Math.cos(a) * q); wl.set(d.x, d.y + (portrait ? 0.75 : innerHeight < 520 ? -0.7 : 0.6), d.z); k = 3; }
  else if (ui.kind === 'garage') { const a = d.yaw + 0.55 + Math.sin(t * 0.5) * 0.35; const q = portrait ? 9 : 10; wp.set(d.x + Math.sin(a) * q, d.y + 3, d.z + Math.cos(a) * q); wl.set(d.x, d.y + (portrait ? -1.3 : -0.9), d.z); k = 5; }
  else if (G.aim) {
    const B = me.ballPos(T1), yw = G.aim.ang + me.W.a, s = Math.sin(yw), c = Math.cos(yw), o = (G.peek += ((G.aim.over ? 1 : 0) - G.peek) * Math.min(1, dt * 6)), pull = G.aim.pow; const dist = 8.6 + pull * 1.8 + G.aim.tilt * 3, h = 4.1 + G.aim.tilt * 5 + pull * 0.5;
    wp.set(B.x - s * dist - c * 1.25, B.y + h, B.z - c * dist + s * 1.25); wl.set(B.x + s * 7 - c * 0.25, B.y + 0.2, B.z + c * 7 + s * 0.25);
    if (o > 0.01) { const H = me.W, q = Math.max(34, Math.hypot(H.cup.x - B.x, H.cup.z - B.z) * (portrait ? 1.05 : 1.2)), ba = Math.atan2(H.cup.x - B.x, H.cup.z - B.z), mx = (B.x + H.cup.x) / 2 - Math.sin(ba) * q * 0.2, mz = (B.z + H.cup.z) / 2 - Math.cos(ba) * q * 0.2; const ox = mx - Math.sin(ba) * q * 0.4, oz = mz - Math.cos(ba) * q * 0.4; wp.x += (ox - wp.x) * o; wp.y += (B.y + q * 1.02 - wp.y) * o; wp.z += (oz - wp.z) * o; wl.x += (mx - wl.x) * o; wl.z += (mz - wl.z) * o; }
    k = 9; kl = 12;
  } else if (G.watch && me.b) {
    const B = me.ballPos(T1), sp = Math.hypot(me.b.vx, me.b.vz), vx = me.b.vx * me.W.ca + me.b.vz * me.W.sa, vz = -me.b.vx * me.W.sa + me.b.vz * me.W.ca; if (sp > 3 && me.b.st !== 'path') G.wYaw = lerpA(G.wYaw, Math.atan2(vx, vz), Math.min(1, dt * 1.7)); const fly = clamp((B.y - groundAt(B.x, B.z)) * 0.25, 0, 5); wp.set(B.x - Math.sin(G.wYaw) * (10.5 + fly), B.y + 5.4 + fly * 0.7, B.z - Math.cos(G.wYaw) * (10.5 + fly)); wl.set(B.x + Math.sin(G.wYaw) * 2.5, B.y + 0.6, B.z + Math.cos(G.wYaw) * 2.5); k = 5.5; kl = 11;
  } else {
    if (!input.looking && Math.abs(d.sp) > 3 && !d.fly) G.camYaw = lerpA(G.camYaw, d.yaw, Math.min(1, dt * (0.9 + Math.abs(d.sp) * 0.045))); if (!input.looking) G.camPitch += (0 - G.camPitch) * Math.min(1, dt * 0.5);
    const b = d.boosting ? 2.2 : 0, dist = 10.2 + b, h = 4.8 + G.camPitch * 9; wp.set(d.x - Math.sin(G.camYaw) * dist, d.y + h, d.z - Math.cos(G.camYaw) * dist); wl.set(d.x + Math.sin(G.camYaw) * 3.2, d.y + 1.9, d.z + Math.cos(G.camYaw) * 3.2); k = d.fly ? 5 : 8; kl = 13;
  }
  if (cp.distanceTo(wp) > 120) { cp.copy(wp); cl.copy(wl); } cp.lerp(wp, 1 - Math.exp(-k * dt)); cl.lerp(wl, 1 - Math.exp(-kl * dt)); if (G.mode !== 'title') { const g = surfaceAt(cp.x, cp.z, cp.y + 1, 1.5, t).y + 1.0; if (cp.y < g) cp.y = g; } shake = Math.max(0, shake - dt * 2.2); cam.position.copy(cp); if (shake > 0) { cam.position.x += Math.sin(t * 71) * shake * 0.3; cam.position.y += Math.sin(t * 93) * shake * 0.3; } cam.lookAt(cl);
}
// ---------- sounds and sparks ----------
const TA = 1.62;
const buzz = (v) => { if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(v); };
const near = (p, r = 90) => Math.hypot(p.x - cl.x, p.z - cl.z) < r, dust = ['#e9dcc0', '#d8c79f', '#ffffff'];
function ballEv(k, v, p) {
  const P = p.ballPos({}), mine = p === G.me, vol = (mine ? 1 : 0.4) * (near(P) ? 1 : 0); if (k === 'end') return ballEnd(p); if (!vol) return; const W = p.W;
  if (k === 'wall' || k === 'clack' || k === 'land' || k === 'thump') { sfx(k, vol * clamp(v / 28, 0.05, 0.5)); if (v > 9) fx.burst(P.x, P.y, P.z, Math.min(7, v * 0.35), { s: 0.16, v: 5, up: 5, life: 0.5, cols: [THEME[W.c].railC[0], '#ffffff'] }); if (mine && v > 24) shake = 0.35; }
  else if (k === 'bumper') { sfx(k); fx.burst(P.x, P.y, P.z, 8, { s: 0.22, v: 8, up: 6, life: 0.5 }); if (mine) { shake = 0.3; buzz(15); } } else if (k === 'boost') { sfx(k); if (Math.random() < 0.06) fx.burst(P.x, P.y, P.z, 1, { s: 0.3, v: 2, up: 3, life: 0.4, cols: ['#ffe14d', '#ff9a2e'] }); }
  else if (k === 'jelly') { sfx(k); for (const z of W.H.zones) if (z.k === 'jelly' && Math.hypot(z.x - p.b.x, z.z - p.b.z) < z.r) z.kick = 1; fx.burst(P.x, P.y, P.z, 8, { cols: ['#3fd86a', '#9bffb0'], s: 0.25, life: 0.7 }); }
  else if (k === 'cannon') { sfx(k); fx.burst(P.x, P.y + 1, P.z, 24, { cols: ['#ffffff', '#d5d9de', '#ffb02e'], s: 0.9, v: 9, up: 9, g: 2, life: 1, grow: 1.4 }); if (mine) shake = 0.9; } else if (k === 'portal') { sfx(k); fx.burst(P.x, P.y, P.z, 16, { cols: ['#28f0ff', '#ff3df0', '#ffffff'], s: 0.2, v: 9, up: 8, life: 0.7 }); if (mine) G.wYaw = Math.atan2(p.b.vx * W.ca + p.b.vz * W.sa, -p.b.vx * W.sa + p.b.vz * W.ca); }
  else if (k === 'lip') { sfx(k); if (mine) ui.say('Lipped out. Rude.'); } else if (['geyser', 'pipe', 'pipeout', 'loop', 'load'].includes(k)) sfx(k);
}
const NAMES = { '-3': 'Albatross!', '-2': 'Eagle!', '-1': 'Birdie!', 0: 'Par', 1: 'Bogey', 2: 'Double bogey' }, SAD = ['Splash!', 'Glug.', 'Ball overboard!'], OUT = ['Out of bounds!', 'That one left the park.', 'Gone to live in the grass.'];
function ballEnd(p) {
  const M = G.match, b = p.b, mine = p === G.me, P = p.ballPos({}), W = p.W; if (!M || p.kind === 'net') { if (b.st === 'cup' && near(P)) { sfx('cup'); fx.burst(P.x, P.y + 1, P.z, 30, {}); } return; }
  if (b.st === 'cup') {
    p.fin = true; p.scores[M.i] = p.strokes; const rel = p.strokes - W.par, ace = p.strokes === 1; if (near(P)) { sfx('cup'); if (ace && mine) sfx('ace'); fx.burst(P.x, P.y + 1, P.z, ace ? 90 : 42, { up: ace ? 20 : 14, v: ace ? 13 : 8, life: ace ? 2.4 : 1.6 }); }
    if (mine) { ui.big(ace ? 'Hole in one!' : NAMES[rel] || (rel > 0 ? `${rel} over` : 'Unreal!')); p.cart.mood(rel <= 0 ? 'happy' : 'ok', 4); p.d.hop(9); buzz(ace ? [40, 50, 40, 50, 120] : 40); const tk = ace ? 10 : rel <= -1 ? 4 : rel === 0 ? 2 : 1; M.won += tk; save.tickets += tk; persist(); setTimeout(() => sfx('ticket'), 700); } else { p.cart.mood('happy', 3); if (p.kind === 'cpu') ui.say(ace ? `${p.name} got a hole in one` : `${p.name} finished in ${p.strokes}`); }
    if (mine) G.watch = 1.5; return;
  }
  if (b.st === 'splash' || b.st === 'out') {
    p.strokes++; if (near(P)) { sfx(b.st); const wet = b.st === 'splash', lava = W.c === 3; fx.burst(P.x, P.y, P.z, 26, { cols: wet ? (lava ? ['#ff5a10', '#ffd23f'] : ['#9be8ff', '#ffffff', '#4cc3f0']) : dust, s: 0.35, up: 14, v: 5 }); } if (mine) { ui.say(`${(b.st === 'splash' ? (W.c === 3 ? ['Extra crispy.', 'Lava: 1. You: 0.'] : SAD) : OUT)[Math.floor(Math.random() * 2)]} One stroke penalty.`); p.cart.mood('sad', 3); }
    const s = [b.sx, b.sy - BALL_R, b.sz]; p.b = newBall(s[0], s[1], s[2]); const f = W.sim.floor(s[0], s[2], s[1] + 0.3, clock()); p.b.pc = f.p;
  } else if (mine) { const q = Math.hypot(b.x - W.H.cup.x, b.z - W.H.cup.z); if (q < 3.2) ui.say(['So close.', 'It was thinking about it.', 'Tap-in range.'][Math.floor(Math.random() * 3)]); }
  if (p.strokes >= MAXS) { p.fin = true; p.scores[M.i] = MAXS; p.ball.visible = false; if (mine) { ui.say(`Picked up at ${MAXS} strokes. We never speak of this.`); p.cart.mood('sad', 4); } } if (mine) G.watch = 0.9;
}
function cartEv(p, k, v = 0) {
  const d = p.d, mine = p === G.me, q = near(d, 70); if (!q || G.mode === 'title') return; const b = (n, o) => fx.burst(d.x, d.y + 0.2, d.z, n, o);
  if (k === 'hop') { if (mine) sfx('hop'); p.cart.kick(3.2); } else if (k === 'spring') { sfx('spring'); p.cart.kick(6); p.cart.mood('wow', 1.4); b(14, { cols: dust, s: 0.6, g: 3, up: 4, life: 0.7, grow: 1 }); } else if (k === 'land') { if (v > 5) { sfx('thud', clamp(v / 50, 0.08, 0.35)); p.cart.kick(-Math.min(7, v * 0.35)); b(Math.min(12, v * 0.6), { cols: dust, s: 0.45, g: 3, up: 3, v: 7, life: 0.55, grow: 1 }); } } else if (k === 'step') { p.cart.kick(2.2); if (mine) sfx('thud', 0.08); } else if (k === 'bump') { sfx('thump'); p.cart.kick(-4); p.cart.mood('wow', 0.9); if (mine) { shake = Math.min(0.7, v / 40); buzz(20); } b(8, { s: 0.25, v: 8, up: 8, life: 0.6 }); } else if (k === 'splash') { sfx('splash'); b(20, { cols: ['#9be8ff', '#ffffff'], s: 0.4, up: 13, v: 6, life: 0.8 }); } else if (k === 'boost' && mine) sfx('boost');
}
function honk(p) { sfx('horn'); p.cart.kick(2.5); p.cart.mood('happy', 1); const d = p.d; fx.burst(d.x, d.y + 2.6, d.z, 5, { s: 0.25, up: 7, v: 3, life: 0.7, cols: ['#ffd23f'] }); }
const hookup = (p) => { p.ev = ballEv; p.d.ev = (k, v) => cartEv(p, k, v); return p; };

// ---------- rounds ----------
const nav = (W) => navFor(W);
function startMatch(o) { // {c, from, n, tier|null, id, net}
  leaveAim(); if (G.match) endPlayers(); const M = (G.match = { ...o, i: o.from, phase: 'play', card: 0, won: 0, limit: 0, at: Date.now() }); G.mode = 'play'; ui.hideTitle(); ui.close();
  M.players = [G.me]; if (o.tier != null) { const L = LOOKS[o.tier], p = hookup(new Player(scene, { kind: 'cpu', id: 'cpu', name: TIERS[o.tier].name, ...L })); p.seat = 1; const c = new Cpu(p, o.tier); p.fire = (a, w, T) => { p.shoot(a, w, T); if (near(p.d)) sfx('putt', w); }; G.cpus = [c]; M.players.push(p); }
  if (o.net) for (const p of G.others.values()) if (!p.gone && (p.mid === M.id || p.inv === M.id || p.acc === M.id)) M.players.push(p); const ids = M.players.map((p) => (p === G.me ? save.id : p.id)).sort(); if (o.net) M.players.forEach((p) => (p.seat = ids.indexOf(p === G.me ? save.id : p.id))); else G.me.seat = 0;
  for (const p of M.players) p.scores = Array(18).fill(null); if (o.resume) { G.me.scores = o.resume.me; M.i = o.resume.i; M.won = o.resume.won || 0; if (M.players[1]) M.players[1].scores = o.resume.cpu; } goHole(M.i, true); ui.say(`${COURSES[M.c].name}. ${M.n === 18 ? 'All 18 holes' : `${M.n} holes`}. Drive to your ball!`, 3.4);
}
const SEAT = [0, 2.6, -2.6, 1.3];
function goHole(i, first) {
  const M = G.match, W = worldHole(M.c, i); M.i = i; M.phase = 'play'; M.limit = 0; leaveAim(); G.left = false; G.watch = 0; for (const p of M.players) if (p.kind !== 'net') { p.setHole(W, SEAT[p.seat || 0]); p.b.pc = 0; }
  const T = W.tee; const spot = (p, back, side) => { const x = T.x - Math.sin(T.a) * back + Math.cos(T.a) * side, z = T.z - Math.cos(T.a) * back - Math.sin(T.a) * side; return [x, surfaceAt(x, z, 40, 2, clock()).y, z]; };
  if (first) { let s = null; for (const b of [15, 13, 17, 11, 19, 9]) for (const q of [0, 3, -3, 6, -6]) if (!s) { const p = spot(G.me, b, q); if (holeDist(p[0], p[2]) > 3.5) s = p; } s ||= spot(G.me, 15, 0); if (Math.hypot(G.me.d.x - s[0], G.me.d.z - s[2]) > 40) { G.me.d.put(s[0], s[1], s[2], T.a); G.camYaw = T.a; cp.set(1e5, 0, 0); } for (const c of G.cpus) { const q = spot(c.p, 13, 5); c.p.d.put(q[0], q[1], q[2], T.a); } }
  for (const c of G.cpus) c.newHole(); ui.hole(W); ui.rows(); if (!M.net) { save.match = { c: M.c, from: M.from, n: M.n, tier: M.tier, i, won: M.won, me: G.me.scores, cpu: M.players[1]?.scores || null }; persist(); }
}
function endPlayers() { for (const c of G.cpus) c.p.remove(); G.cpus = []; G.me.clear(); G.me.fin = false; }
function quitMatch(keep) { leaveAim(); if (!keep) { save.match = null; persist(); } endPlayers(); G.match = null; G.mode = 'roam'; G.watch = 0; G.inv = G.acc = null; ui.hole(null); ui.rows(); ui.close(); }
function tickMatch(dt, t) {
  const M = G.match; if (!M) return; const act = M.players.filter((p) => !p.gone); const over = (p) => (p.kind === 'net' ? p.scores[M.i] != null : p.fin);
  if (M.phase === 'play') {
    if (act.every(over) && !G.me.live) { M.card += dt; if (M.card > (G.watch > 0 ? 9 : 1.1) || M.card > 2.6) { M.phase = 'card'; M.card = 0; const last = M.i + 1 >= M.from + M.n; if (last) finish(); else ui.score(last, () => next()); } } else M.card = 0;
    if (M.net && !G.me.fin && act.some((p) => p !== G.me && over(p))) { if (!M.limit) M.limit = t + 90; const s = Math.ceil(M.limit - t); if (s <= 10 && s !== M.ls) { M.ls = s; ui.say(s === 1 ? '1 second left' : `${Math.max(0, s)} seconds left`); } else if (s === 60 && M.ls !== 60) { M.ls = 60; ui.say('Your friend is done. 60 seconds left.'); } if (s <= 0 && !G.me.live) { leaveAim(); G.me.strokes = MAXS; G.me.fin = true; G.me.scores[M.i] = MAXS; G.me.ball.visible = false; ui.say('Out of time. Ball picked up.'); } }
  } else if (M.phase === 'card') { M.card += dt; if (M.card > 7 && ui.kind === 'score') next(); }
}
function next() { const M = G.match; if (!M || M.phase !== 'card') return; ui.close(); if (M.i + 1 >= M.from + M.n) return; goHole(M.i + 1); }
function finish() {
  const M = G.match; M.phase = 'over'; const tot = (p) => p.scores.reduce((a, v) => a + (v || 0), 0), mine = tot(G.me), par = PAR[M.c].slice(M.from, M.from + M.n).reduce((a, b) => a + b, 0), rank = M.players.map((p) => ({ p, s: tot(p) })).sort((a, b) => a.s - b.s), win = rank[0].s === mine && rank.length > 1, tie = win && rank[1].s === mine;
  if (win && !tie) { const b = M.tier != null ? 10 + M.tier * 10 : 20; M.won += b; save.tickets += b; } const k = `${M.c}-${M.n}-${M.from}`, best = save.best[k]; const rec = best == null || mine < best; if (rec) save.best[k] = mine; save.match = null; persist(); sfx(win || rank.length < 2 ? 'win' : 'lose'); G.me.cart.mood(win || rank.length < 2 ? 'happy' : 'sad', 8); if (win || rank.length < 2) for (let i = 0; i < 4; i++) setTimeout(() => fx.burst(G.me.d.x, G.me.d.y + 4, G.me.d.z, 50, { up: 18, v: 12, life: 2.4 }), i * 500);
  ui.finish({ rank, win, tie, par, mine, rec: rec && best != null, M });
}
// ---------- hitting ----------
function enterAim() {
  const me = G.me, W = me.W, b = me.b, n = nav(W); let best = 1e9, ang = Math.atan2(W.H.cup.x - b.x, W.H.cup.z - b.z); const y = b.y - BALL_R; if (n.dist(b.x, y, b.z) > Math.hypot(W.H.cup.x - b.x, W.H.cup.z - b.z) * 1.12 + 2) for (let i = 0; i < 48; i++) { const a = (i / 48) * 6.2832; let r = 0; for (const d of [3, 6, 9]) { const v = n.dist(b.x + Math.sin(a) * d, y, b.z + Math.cos(a) * d); r += v >= 400 ? 25 : v; } if (r < best) { best = r; ang = a; } }
  G.aim = { ang, pow: 0, pull: false, over: false, swing: null, tilt: 0.15, key: 0, prev: null }; G.peek = 0; G.watch = 0; G.camYaw = ang + W.a; me.cart.mood('focus', 999); me.cart.putter(true, 0); sfx('tap'); ui.aim(true); input.reset();
  if (!save.seen.aim) { save.seen.aim = 1; persist(); ui.say('Swipe to aim. Pull the red ball down for power, then let go.', 5); }
}
function leaveAim(away) { if (!G.aim) return; G.aim = null; const me = G.me; me.cart.putter(false); me.cart.mood('ok', 0); ui.aim(false); fx.line(null); if (away) { G.left = true; G.noAim = 0.6; me.d.hop(8); me.d.vx = -Math.sin(me.d.yaw) * 6; me.d.vz = -Math.cos(me.d.yaw) * 6; } }
function release() { const A = G.aim; if (!A || A.swing) return; A.pull = false; if (A.pow < 0.035) { A.pow = 0; return; } A.swing = { t: 0, p: A.pow }; A.over = false; }
function fire(p) { const me = G.me, A = G.aim, T = clock(); const sh = { q: ++G.shotN, i: G.match.i, x: +me.b.x.toFixed(4), y: +me.b.y.toFixed(4), z: +me.b.z.toFixed(4), a: +A.ang.toFixed(5), p: +p.toFixed(4), T: +T.toFixed(4) }; me.b.x = sh.x; me.b.y = sh.y; me.b.z = sh.z; me.shoot(sh.a, sh.p, sh.T); G.sh = sh; sfx('putt', p); buzz(12 + p * 25); G.wYaw = A.ang + me.W.a; fx.burst(me.ball.position.x, me.ball.position.y, me.ball.position.z, 4 + p * 10, { s: 0.16, v: 5 + p * 6, up: 5, life: 0.5, cols: ['#ffffff', THEME[me.W.c].felt[0]] }); if (p > 0.8) shake = 0.25; ui.rows(); push(true); }
const pb = newBall(0, 0, 0), pv = Array.from({ length: 40 }, () => ({}));
function preview(t) { // where the ball would go at first, ignoring moving parts
  const A = G.aim, me = G.me, W = me.W, S = W.sim, dyn = W.H.dyn; Object.assign(pb, me.b); W.H.dyn = []; const pw = A.pull || A.swing ? Math.max(0.12, A.pow) : 0.55; shoot(pb, A.ang, pw); let n = 0, dist = 0, lx = pb.x, lz = pb.z, acc = 0, cap = A.over ? 34 : 20; S.ev = null;
  for (let i = 0; i < 700 && n < pv.length && dist < cap; i++) { const s = S.step(pb, t + i * DT); if (s === 'cup' || s === 'rest' || s === 'splash' || s === 'out' || s === 'held') break; const q = Math.hypot(pb.x - lx, pb.z - lz); acc += q; dist += q; lx = pb.x; lz = pb.z; if (acc > 0.85) { acc = 0; W.toW(pb.x, pb.y + 0.05, pb.z, pv[n++]); } } W.H.dyn = dyn; fx.line(pv.slice(0, n));
}
function tickAim(dt, t) {
  const A = G.aim, me = G.me; me.park(A.ang + me.W.a, dt); A.ang += input.turn(dt);
  if (input.charge) { A.pull = true; A.key += dt * 0.85; A.pow = 1 - Math.abs(1 - (A.key % 2)); } else if (A.key && !A.swing) { A.key = 0; release(); }
  if (A.swing) { const s = A.swing; s.t += dt; const k = s.t / 0.1; if (k < 1) me.cart.putter(true, (0.35 + s.p * 1.25) * (1 - k * k)); else { if (!s.hit) { s.hit = 1; fire(s.p); fx.line(null); ui.pow(0); } me.cart.putter(true, -Math.min(1, (s.t - 0.1) / 0.12) * (0.4 + s.p * 0.8)); if (s.t > 0.42) { leaveAim(); G.watch = 99; } } return; }
  me.cart.putter(true, A.pow * 1.25 + (A.pull ? 0.12 : 0) + Math.sin(t * 2.4) * 0.02); ui.pow(A.pow); preview(t);
}
// ---------- online ----------
const num = (v, a, b, d = 0) => (typeof v === 'number' && isFinite(v) ? clamp(v, a, b) : d); let pushT = 0;
function push(now) { if (!net.up || (!now && pushT > 0)) return; pushT = 0.1; const d = G.me.d, M = G.match, me = G.me, f2 = (v) => Math.round(v * 100) / 100; const o = { n: save.name, k: [save.paint, save.hat, save.ball], p: [f2(d.x), f2(d.y), f2(d.z), f2(d.yaw), f2(d.sp), (d.air ? 1 : 0) | (d.sea ? 2 : 0) | (G.aim ? 4 : 0), f2(d.vx), f2(d.vz)], T: +(performance.now() / 1000 + G.off).toFixed(3), h: G.host ? 1 : 0, e: G.hornN, inv: G.inv, acc: G.acc }; if (M?.net) { const b = me.b; o.m = { id: M.id, i: M.i, s: me.scores, k: me.strokes, f: me.fin ? 1 : 0, l: me.live ? 1 : 0, b: b ? [f2(b.x), f2(b.y), f2(b.z)] : null }; o.sh = G.sh; } net.send(o); }
function peerState(peer) {
  const s = peer.d; let p = G.others.get(peer.id); const k = Array.isArray(s.k) ? s.k : [], look = { name: String(s.n || 'Friend').slice(0, 16), paint: num(k[0], 0, 7) | 0, hat: num(k[1], 0, 7) | 0, ball: num(k[2], 0, 5) | 0 }; if (!Array.isArray(s.p)) return;
  if (!p) { p = hookup(new Player(scene, { kind: 'net', id: peer.id, ...look })); p.fresh = true; p.lastQ = 0; p.hn = num(s.e, 0, 1e9); G.others.set(peer.id, p); ui.say(`${p.name} rolled in`); sfx('horn'); ui.friends(); } p.gone = false; p.dress(look); const v = s.p; const d = p.d, X = num(v[0], -600, 600), Y = num(v[1], -20, 200), Z = num(v[2], -600, 600); p.tx = X; p.ty = Y; p.tz = Z; p.tyaw = num(v[3], -1e4, 1e4); p.tsp = num(v[4], -60, 60); p.fl = num(v[5], 0, 7) | 0; p.tvx = num(v[6], -60, 60); p.tvz = num(v[7], -60, 60); p.tt = performance.now(); if (p.fresh || Math.hypot(d.x - X, d.z - Z) > 90) { d.put(X, Y, Z, p.tyaw); p.fresh = false; }
  if (s.h && !G.host) { const est = num(s.T, 0, 1e9) - performance.now() / 1000; const nw = G.hostEst == null || Math.abs(est - G.hostEst) > 5 ? est : Math.max(G.hostEst - 0.0004, est); const dl = nw - G.off; G.hostEst = nw; G.off = nw; for (const q of [G.me, ...G.others.values()]) if (q.live && Math.abs(dl) > 1) q.T0 += dl; }
  const hn = num(s.e, 0, 1e9); if (hn > p.hn && near(p.d)) honk(p); p.hn = hn; p.inv = typeof s.inv?.id === 'string' ? s.inv.id : null; p.acc = typeof s.acc === 'string' ? s.acc : null; const m = s.m; p.mid = m && typeof m.id === 'string' ? m.id : null;
  if (p.inv && p.inv !== p.asked && !(G.match?.id === p.inv)) { p.asked = p.inv; const c = num(s.inv.c, 0, 4) | 0, n = [3, 9, 18].includes(s.inv.n) ? s.inv.n : 18, from = n === 9 && s.inv.from === 9 ? 9 : 0; ui.invite(p, { id: p.inv, c, n, from }); } if (!p.inv && ui.kind === 'invite' && ui.from === p) ui.close();
  if (G.acc && p.mid === G.acc && G.match?.id !== G.acc && G.pend) { const q = G.pend; G.pend = null; startMatch({ ...q, tier: null, net: true }); }
  const M = G.match; if (M?.net && p.mid === M.id) {
    if (!M.players.includes(p)) { M.players.push(p); p.seat = M.players.length - 1; } const i = num(m.i, 0, 17) | 0; if (!p.W || p.W.c !== M.c || p.W.i !== i) p.setHole(worldHole(M.c, i), 0); if (Array.isArray(m.s)) for (let j = 0; j < 18; j++) p.scores[j] = m.s[j] == null ? null : num(m.s[j], 1, 20) | 0; p.strokes = num(m.k, 0, 30) | 0; const h = s.sh;
    if (h && num(h.q, 0, 1e9) > p.lastQ && h.i === i) { p.lastQ = h.q; const T = num(h.T, 0, 1e9); if (Math.abs(clock() - T) < 25) { const x = p.strokes; p.b = newBall(num(h.x, -400, 400), num(h.y, -50, 80) - BALL_R, num(h.z, -400, 400)); p.shoot(num(h.a, -1e3, 1e3), num(h.p, 0, 1), T); p.strokes = x; if (near(p.d)) sfx('putt', num(h.p, 0, 1) * 0.5); } }
    p.fin = !!m.f; if (!m.l && Array.isArray(m.b)) { p.restT = p.live ? (p.restT || performance.now()) : 0; if (!p.live || performance.now() - p.restT > 1200) { p.live = false; if (p.b.st !== 'cup') { p.b.x += (num(m.b[0], -400, 400) - p.b.x) * 0.5; p.b.y += (num(m.b[1], -50, 80) - p.b.y) * 0.5; p.b.z += (num(m.b[2], -400, 400) - p.b.z) * 0.5; p.b.st = m.f ? 'cup' : 'rest'; } } } else p.restT = 0; ui.rows();
  } else if (p.W) p.clear();
}
net.on = { state: peerState, up: (u) => ui.net(u), left: (q) => { const p = G.others.get(q.id); if (p) { ui.say(`${p.name} left`); p.gone = true; p.cart.group.visible = p.ball.visible = false; ui.rows(); ui.friends(); if (G.pend && p.inv === G.acc) { G.pend = G.acc = null; ui.close(); } } }, join: (q) => { const p = G.others.get(q.id); if (p) { p.cart.group.visible = true; if (p.b) p.ball.visible = true; p.fresh = true; } } };
function tickPeers(dt) { const now = performance.now(); for (const p of G.others.values()) { if (p.gone) continue; const d = p.d, lag = Math.min(0.35, (now - p.tt) / 1000), k = Math.min(1, dt * 9); d.x += (p.tx + p.tvx * lag - d.x) * k; d.y += (p.ty - d.y) * Math.min(1, dt * 14); d.z += (p.tz + p.tvz * lag - d.z) * k; d.steer = clamp(wrap(p.tyaw - d.yaw) * 3, -1, 1); d.yaw = lerpA(d.yaw, p.tyaw, k); d.sp = p.tsp; d.air = !!(p.fl & 1); d.sea = !!(p.fl & 2); if (p.fl & 4) p.cart.putter(true, 0.15 + Math.sin(now * 0.002) * 0.05); else p.cart.putter(false); p.look = p.ballPos(); if (now - peerT(p) > 20000 && !p.gone) net._left(p.id); }
  if (G.inv) { const ps = [...G.others.values()].filter((p) => !p.gone), yes = ps.filter((p) => p.acc === G.inv.id), no = ps.filter((p) => p.acc === '-' + G.inv.id); if (!ps.length || (no.length && no.length === ps.length)) { if (ps.length) ui.say(`${no[0].name} passed on that one`); G.inv = null; ui.close(); } else if (yes.length && yes.length + no.length === ps.length) { const q = G.inv; startMatch({ ...q, tier: null, net: true }); G.inv = null; push(true); } } }
const peerT = (p) => net.peers.get(p.id)?.t || 0;
G.api = {
  startMatch, quitMatch, honk: () => { G.hornN++; honk(G.me); push(true); }, enterAim, leaveAim, release, next, save, persist, net, clock,
  roam() { G.mode = 'roam'; ui.hideTitle(); if (!save.seen.roam) { save.seen.roam = 1; persist(); ui.say('Push the left side to drive. Follow a sign to a course.', 5); } },
  springBall() { const me = G.me, B = me.ballPos({}); if (!B || me.d.fly) return; const a0 = Math.atan2(B.x - me.d.x, B.z - me.d.z); let x = B.x, z = B.z, y = B.y - BALL_R, a = a0; for (let i = 0; i < 12; i++) { const q = a0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.5236, px = B.x - Math.sin(q) * 2, pz = B.z - Math.cos(q) * 2, s = surfaceAt(px, pz, B.y + 0.5, 0.6, clock()); if (s.hole && Math.abs(s.y - y) < 1) { x = px; z = pz; y = s.y; a = q; break; } } G.watch = 0; G.noAim = 0; G.left = false; me.d.spring(x, y, z, a); G.camYaw = a; },
  springGate(c) { const Z = ZONES[c], x = Z.gx - Math.sin(Z.a) * 9, z = Z.gz - Math.cos(Z.a) * 9; G.me.d.spring(x, groundAt(x, z), z, Z.a); G.camYaw = Z.a; }, dress() { G.me.dress({ name: save.name, paint: save.paint, hat: save.hat, ball: save.ball }); push(true); },
  invite(q) { const id = `${save.id.slice(0, 4)}${Date.now().toString(36)}`; G.inv = { id, ...q }; push(true); ui.waiting(); }, cancelInvite() { G.inv = null; push(true); }, answer(q, yes) { if (yes) { G.acc = q.id; G.pend = q; ui.waiting(true); } else { G.acc = '-' + q.id; ui.close(); } push(true); },
  async host() { G.host = true; G.off = 0; for (let k = 0; k < 4; k++) { const { newCode } = await import('./game/net.js'); const c = newCode(), r = await net.join(c, true); if (!r) { push(true); return [c, '']; } if (r !== 'taken') return ['', r]; } return ['', 'offline']; }, async join(c) { G.host = false; G.hostEst = null; const r = await net.join(c, false); if (!r) push(true); return r; }, leaveRoom() { net.leave(); for (const p of G.others.values()) p.remove(); G.others.clear(); if (G.match?.net) quitMatch(); G.host = false; ui.rows(); },
  quality(n) { Qy.dpr = n; size(); },
};
// ---------- tickets to find while driving ----------
const tix = []; let tixM; function makeTix() { const k = new Kit(); k.rbox(1.7, 1.0, 0.16, '#ffc42e', { b: 0.06 }).box(0.9, 0.12, 0.2, '#ff5a45', { p: [0, 0.16, 0] }).box(0.9, 0.12, 0.2, '#ff5a45', { p: [0, -0.16, 0] }); tixM = new THREE.InstancedMesh(k.geometry(), mat.soft, 70); tixM.frustumCulled = false; scene.add(tixM); let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); while (tix.length < 70) { const a = r() * 6.283, d = 52 + r() * 440, x = Math.sin(a) * d, z = Math.cos(a) * d; if (holeDist(x, z) < 5) continue; tix.push({ x, z, y: Math.max(groundAt(x, z), -0.5) + 1.7, on: true }); } }
const tM = new THREE.Matrix4(), tQ = new THREE.Quaternion(), tY = new THREE.Vector3(0, 1, 0), tV = new THREE.Vector3(), tS = new THREE.Vector3(); function tickTix(t) { const d = G.me.d; tix.forEach((q, i) => { if (q.on && Math.abs(q.x - d.x) < 2.6 && Math.abs(q.z - d.z) < 2.6 && Math.abs(q.y - d.y) < 4 && G.mode !== 'title') { q.on = false; save.tickets += 2; persist(); sfx('ticket'); fx.burst(q.x, q.y, q.z, 14, { cols: ['#ffc42e', '#fff'], s: 0.25 }); ui.say(`2 prize tickets. You have ${save.tickets}.`); setTimeout(() => (q.on = true), 240000); } tM.compose(tV.set(q.x, q.y + Math.sin(t * 2 + i) * 0.25, q.z), tQ.setFromAxisAngle(tY, t * 1.8 + i), tS.setScalar(q.on ? 1.3 : 0)); tixM.setMatrixAt(i, tM); }); tixM.instanceMatrix.needsUpdate = true; }
// ---------- main loop ----------
let last = 0, slow = 0, fast = 0, wd = 0; G.frame = 0; G.stats = { ms: 16, q: 16 }; G.busy = 60;
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; if ((document.hidden && !G.force) || G.freeze) return; step(Math.min(0.05, Math.max(0.001, raw)), raw);
}
function step(dt, raw = dt) {
  G.frame++; const t = clock(), me = G.me, d = me.d; pushT -= dt; G.stats.ms += (raw * 1000 - G.stats.ms) * 0.05;
  if (G.ready && raw < 0.09 && G.frame > G.busy) { G.stats.q += (raw * 1000 - G.stats.q) * 0.03; if (G.stats.q > 25) slow += dt; else slow = Math.max(0, slow - dt * 2); if (slow > 3) { slow = 0; G.stats.q = 18; if (Qy.dpr > 1.01) { Qy.dpr = Math.max(1, Qy.dpr - 0.25); size(); } else if (grass.mesh.geometry.instanceCount > 1200) grass.mesh.geometry.instanceCount = Math.round(grass.mesh.geometry.instanceCount * 0.6); else if (R.shadowMap.enabled) { R.shadowMap.enabled = false; sun.castShadow = false; scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); } } }
  G.noAim = Math.max(0, (G.noAim || 0) - dt); const I = input.read(G.camYaw);
  if (G.mode === 'title') { d.update(dt, { mag: 0, dir: d.yaw }, t); if ((G.idle = (G.idle ?? 2.5) - dt) < 0) { G.idle = 2.4 + Math.random() * 2.6; const r = Math.random(); if (r < 0.45) { d.hop(9 + Math.random() * 5); me.cart.mood('happy', 1.4); } else if (r < 0.7) { me.cart.kick(4); me.cart.mood('wow', 1); } else me.cart.mood(r < 0.85 ? 'happy' : 'sleepy', 2); } me.look = { x: cp.x, y: cp.y, z: cp.z }; }
  else if (G.aim) { tickAim(dt, t); me.look = me.ballPos(); }
  else { if (I.mag > 0.15 && G.watch && G.watch < 98.6) G.watch = 0; d.update(dt, ui.open || G.watch > 98.7 ? { mag: 0, dir: d.yaw } : I, t); if (G.watch) { if (!me.live) G.watch = Math.max(0, Math.min(G.watch, 1.6) - dt); else if (G.watch > 98) G.watch = Math.max(98, G.watch - dt * 2); if (G.watch < 0.02) { G.watch = 0; } } me.look = me.b && !me.fin ? me.ballPos() : G.match ? me.W?.cup : null; }
  me.tick(t); for (const c of G.cpus) { c.update(dt, t, me.fin, phone ? 3 : 5); c.p.tick(t); if (!c.p.live && c.s !== 'aim' && c.p.swing > 0) c.p.swing -= dt; if (c.s === 'go' && !c.p.live) c.p.cart.putter(false); } for (const p of G.others.values()) if (!p.gone) p.tick(t); tickPeers(dt); tickMatch(dt, t);
  if (G.match?.phase === 'play' && !G.aim && !me.live && !me.fin && me.b?.st === 'rest' && !G.noAim && !d.fly && !ui.open && !G.watch) { const B = me.ballPos(T1); const q = Math.hypot(B.x - d.x, B.z - d.z); if (q > 4.5) G.left = false; if (q < 2.5 && !G.left && Math.abs(B.y - d.y) < 2.6) enterAim(); }
  me.draw(dt, t); for (const c of G.cpus) c.p.draw(dt, t); for (const p of G.others.values()) if (!p.gone) p.draw(dt, t);
  camera(dt, t); const f = G.aim || G.watch ? cl : { x: d.x, y: d.y, z: d.z }; const made = tickHoles(f, t, dt); if (made) G.busy = G.frame + 12; if (!G.ready && !made && G.frame > 3) { G.ready = true; ui.loaded(); }
  tickEnv(cam.position, dt); tickFlow(t); sky.tick(t, cam.position); ground.tick(t); park.tick(t); tickTix(t); const gs = Math.round(f.x / 2) * 2, gz = Math.round(f.z / 2) * 2; sun.target.position.set(gs, f.y, gz); sun.position.set(gs + 62, f.y + 78, gz + 44); grass.u.f.value.set(f.x + Math.sin(G.camYaw) * 14, 0, f.z + Math.cos(G.camYaw) * 14); grass.u.c.value.set(d.x, d.y, d.z); grass.u.t.value = t;
  wd += dt; if (Math.abs(d.sp) > 14 && !d.air && wd > (d.boosting ? 0.03 : 0.09) && G.mode !== 'title') { wd = 0; const c = d.boosting ? ['#ffb02e', '#ff5a45', '#ffe14d'] : d.sea ? ['#ffffff'] : [THEME[Math.max(0, G.zone)]?.path || '#e2cfa2', '#ffffff']; fx.put(d.x - Math.sin(d.yaw) * 1.4 + (Math.random() - 0.5), d.y + 0.3, d.z - Math.cos(d.yaw) * 1.4 + (Math.random() - 0.5), 0, 2.5, 0, d.boosting ? 0.55 : 0.4, c[Math.floor(Math.random() * c.length)], 0.5, 2, 4, 1.2); }
  let tgt = null; if (G.match && G.match.phase === 'play' && !me.live && !me.fin && !G.aim && G.watch < 0.1) { const B = me.ballPos({}); tgt = { x: B.x, y: B.y, z: B.z }; } fx.target(tgt); fx.tick(dt, t); engine(d.sp, G.mode !== 'title' && !G.aim && !ui.open); ui.tick(dt, tgt, cam); push(); if (!G.blind) R.render(scene, cam);
}
G.step = step; G.size = size; G.R = R;
async function boot() {
  size(); const wait = () => new Promise((r) => setTimeout(r, 16)); ui = makeUI(G); input = makeInput(G, ui); G.ui = ui; G.input = input; await Promise.race([Promise.all([document.fonts.load('40px "Lilita One"'), document.fonts.load('700 16px Rubik')]).catch(() => {}), new Promise((r) => setTimeout(r, 2500))]); await wait();
  initTerrain(); await wait(); initHoleMats(); initFlow(); sky = makeSky(scene); ground = makeGround(scene); ui.load('Planting oversized flowers…'); await wait(); grass = makeGrass(scene, Qy.grass); makeProps(scene); ui.load('Inflating the rubber ducks…'); await wait(); park = makePark(scene); fx = new Fx(scene); makeTix(); G.me = hookup(new Player(scene, { kind: 'me', id: save.id, name: save.name, paint: save.paint, hat: save.hat, ball: save.ball })); G.me.d.put(Math.sin(TA) * 25, 0.12, Math.cos(TA) * 25, TA + 0.35); G.camYaw = TA + Math.PI; addEventListener('pointerdown', unlock); addEventListener('keydown', unlock); document.addEventListener('visibilitychange', () => hush(document.hidden));
  last = performance.now(); requestAnimationFrame(frame); const q = new URLSearchParams(location.search).get('room'); if (q) ui.joinLink(q);
}
boot().catch((e) => { console.error(e); $('load').textContent = 'This browser could not start 3D graphics. Try Chrome or Safari on a newer phone.'; });
