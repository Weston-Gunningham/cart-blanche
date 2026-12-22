// Turtle-style track builder. A hole is a chain of floor pieces plus gimmicks.
// Everything here is plain data and pure maths: no rendering, no clock, no random.
// Local hole space: tee at the origin, first lane runs toward +z.
// heading a: forward = (sin a, cos a), right = (-cos a, sin a). u is distance to the right.

export const BALL_R = 0.42;
export const CUP_R = 1.05;
const D = Math.PI / 180;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const ease = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };

// ---------- height shapes (used as f(s,u,t)) ----------
export const bell = (d) => (d >= 1 || d <= -1 ? 0 : 0.5 + 0.5 * Math.cos(Math.PI * d));
export const ridge = (s0, half, amp) => (s) => amp * bell((s - s0) / half);
export const mound = (s0, u0, r, amp) => (s, u) => amp * bell(Math.hypot(s - s0, u - u0) / r);
export const waves = (L, n, amp) => (s) => amp * (0.5 - 0.5 * Math.cos((2 * Math.PI * n * clamp(s, 0, L)) / L));
export const trough = (L, k) => (s, u) => k * u * u * Math.sin(Math.PI * clamp(s / L, 0, 1));
export const bowl = (R, depth, flat = 0) => (s, u) => {
  const d = Math.hypot(s, u); return -depth * bell(clamp((d - flat) / (R - flat), 0, 1));
};
export const dome = (R, amp, top = 0) => (s, u) => {
  const d = Math.hypot(s, u); return amp * (d <= top ? 1 : bell(clamp((d - top) / (R - top), 0, 1)));
};
export const wobble = (L, amp, speed, ph = 0) => (s, u, t) =>
  amp * u * Math.sin(speed * t + ph) * Math.sin(Math.PI * clamp(s / L, 0, 1));
export const sum = (...fs) => (s, u, t) => { let y = 0; for (const f of fs) y += f(s, u, t); return y; };

// ---------- piece maths ----------
const O = { s: 0, u: 0 };
export function toLocal(p, x, z, o = O) {
  const dx = x - p.x, dz = z - p.z;
  if (p.k === 1) {
    const rho = Math.sqrt(dx * dx + dz * dz);
    let phi;
    if (p.sg > 0) { o.u = rho - p.R; phi = Math.atan2(dz, -dx) - p.a; } else { o.u = p.R - rho; phi = p.a - Math.atan2(-dz, dx); }
    while (phi > Math.PI + p.mid) phi -= 2 * Math.PI;
    while (phi < -Math.PI + p.mid) phi += 2 * Math.PI;
    o.s = phi * p.R;
  } else {
    o.s = dx * p.sa + dz * p.ca;
    o.u = -dx * p.ca + dz * p.sa;
  }
  return o;
}
export function inside(p, s, u, e = 0.04) {
  if (p.k === 2) { const d2 = s * s + u * u; return d2 <= (p.R + e) * (p.R + e) && d2 >= p.inner * p.inner; }
  if (s < -e || s > p.L + e) return false;
  const w = p.w0 === p.w1 ? p.w0 : p.w0 + (p.w1 - p.w0) * clamp(s / p.L, 0, 1);
  return u <= w / 2 + e && u >= -w / 2 - e;
}
export function height(p, s, u, t) {
  let y = p.y0;
  if (p.y1 !== p.y0) { const k = clamp(s / p.L, 0, 1); y += (p.y1 - p.y0) * (p.lin ? k : k * k * (3 - 2 * k)); }
  return p.f ? y + p.f(s, u, t) : y;
}
export function toWorld(p, s, u) { // piece (s,u) -> hole space point and heading
  if (p.k === 1) {
    const h = p.a + (p.sg * s) / p.R, rx = -Math.cos(h), rz = Math.sin(h);
    const k = p.sg > 0 ? p.R + u : -(p.R - u);
    return { x: p.x + rx * k, z: p.z + rz * k, a: h };
  }
  return { x: p.x + p.sa * s - p.ca * u, z: p.z + p.ca * s + p.sa * u, a: p.a };
}
const wAt = (p, s) => p.w0 + (p.w1 - p.w0) * clamp(s / p.L, 0, 1);

export class Hole {
  constructor(name, opt = {}) {
    this.name = name; this.opt = opt;
    this.pieces = []; this.dyn = []; this.zones = []; this.blocks = []; this.cyls = [];
    this.paths = []; this.portals = []; this.cannons = []; this.links = []; this.deco = [];
    this.gf = opt.gf ?? 1;
    this.T = { x: 0, z: 0, a: 0, y: 0, w: opt.w ?? 10 };
    this.stack = []; this.marks = {}; this.later = [];
  }
  // ----- floor pieces -----
  _add(p, o) {
    p.i = this.pieces.length; p.rails = o.rails; p.air = !!o.air; p.surf = o.surf || 'felt';
    p.openEnd = !!o.openEnd; p.openStart = !!o.openStart || !!this._openNext; this._openNext = false;
    p.railH = o.railH ?? this.opt.railH ?? 1.1; p.tint = o.tint;
    p.live = !!o.live;
    this.pieces.push(p); this.p = p; return this;
  }
  w(v) { this.T.w = v; return this; }
  f(L, o = {}) {
    const T = this.T, w0 = o.w ?? T.w, w1 = o.w1 ?? w0, dy = o.dy ?? 0;
    const p = { k: 0, x: T.x, z: T.z, a: T.a, sa: Math.sin(T.a), ca: Math.cos(T.a), L, w0, w1, y0: T.y, y1: T.y + dy, lin: o.lin, f: o.f || null };
    this._add(p, o);
    T.x += p.sa * L; T.z += p.ca * L; T.y += dy;
    if (o.w1 !== undefined) T.w = w1;
    return this;
  }
  _arc(sg, deg, R, o) {
    const T = this.T, th = deg * D, w = o.w ?? T.w, rx = -Math.cos(T.a), rz = Math.sin(T.a), L = th * R;
    let f = o.f || null;
    if (o.bank) { const b = o.bank, g = f; f = (s, u, t) => b * Math.pow(clamp(0.5 + (sg * u) / w, 0, 1), 1.6) * Math.sin(Math.PI * clamp(s / L, 0, 1)) + (g ? g(s, u, t) : 0); }
    const p = { k: 1, sg, R, a: T.a, L, mid: th / 2, w0: w, w1: w, x: T.x - sg * rx * R, z: T.z - sg * rz * R, y0: T.y, y1: T.y + (o.dy ?? 0), lin: o.lin, f };
    this._add(p, o);
    const e = toWorld(p, L, 0); T.x = e.x; T.z = e.z; T.a = e.a; T.y = p.y1;
    return this;
  }
  l(deg, R = 9, o = {}) { return this._arc(1, deg, R, o); }
  r(deg, R = 9, o = {}) { return this._arc(-1, deg, R, o); }
  // Round pad. out = degrees to turn (right positive) before leaving it.
  disc(R, o = {}) {
    const T = this.T, k = Math.sqrt(Math.max(0, R * R - (T.w * T.w) / 4)) - 0.05;
    const cx = T.x + Math.sin(T.a) * k, cz = T.z + Math.cos(T.a) * k, y = T.y + (o.lift ?? 0);
    this._add({ k: 2, x: cx, z: cz, a: T.a, sa: Math.sin(T.a), ca: Math.cos(T.a), R, inner: o.inner ?? 0, L: R, w0: 2 * R, w1: 2 * R, y0: y, y1: y, f: o.f || null }, o);
    T.a -= (o.out ?? 0) * D;
    T.x = cx + Math.sin(T.a) * k; T.z = cz + Math.cos(T.a) * k; T.y = y;
    return this;
  }
  room(L, W, o = {}) { return this.f(L, { ...o, w: W }); }
  // Leave the last strip through its side at distance s.
  side(d, s) {
    const p = this.p, u = (d === 'R' ? 1 : -1) * wAt(p, s) / 2, q = toWorld(p, s, u);
    this.T.x = q.x; this.T.z = q.z; this.T.a = q.a + (d === 'R' ? -1 : 1) * Math.PI / 2; this.T.y = height(p, s, u, 0);
    return this;
  }
  turn(deg) { this.T.a -= deg * D; return this; }
  shift(du, ds = 0) { const T = this.T; T.x += -Math.cos(T.a) * du + Math.sin(T.a) * ds; T.z += Math.sin(T.a) * du + Math.cos(T.a) * ds; return this; }
  up(dy) { this.T.y += dy; return this; }
  gap(L, dy = 0, link = true) {
    const T = this.T; if (link) this.p.openEnd = true;
    const a = { x: T.x - Math.sin(T.a) * 1.2, z: T.z - Math.cos(T.a) * 1.2, y: T.y };
    (this.gaps ||= []).push({ x: T.x + Math.sin(T.a) * L / 2, z: T.z + Math.cos(T.a) * L / 2, a: T.a, L });
    T.x += Math.sin(T.a) * L; T.z += Math.cos(T.a) * L; T.y += dy; this._openNext = link;
    if (link) this.links.push({ x: a.x, z: a.z, y: a.y, r: 3.2, x2: T.x + Math.sin(T.a) * 3, z2: T.z + Math.cos(T.a) * 3, y2: T.y, c: 6 });
    return this;
  }
  push() { this.stack.push({ ...this.T, p: this.p }); return this; }
  pop() { const s = this.stack.pop(); this.p = s.p; this.T = { x: s.x, z: s.z, a: s.a, y: s.y, w: s.w }; return this; }
  on(i) { this.p = this.pieces[i < 0 ? this.pieces.length + i : i]; return this; }
  // ----- placing things on the last piece -----
  P(s, u = 0, p = this.p) { const q = toWorld(p, s, u); q.y = height(p, s, u, 0); q.pi = p.i; return q; }
  hop(s0, s1, c = 5) { const a = this.P(s0), b = this.P(s1); this.links.push({ x: a.x, z: a.z, y: a.y, r: 2.4, x2: b.x, z2: b.z, y2: b.y, c }); return this; }
  mark(n, s, u = 0, turn = 0) { const q = this.P(s, u); q.a -= turn * D; this.marks[n] = q; return this; }
  cup(s, u = 0) { const q = this.P(s, u); this.cupAt = q; return this; }
  green(R = 8, o = {}) { this.disc(R, o); return this.cup(o.cs ?? 0, o.cu ?? 0); }
  block(s, u, l, w, o = {}) {
    const q = this.P(s, u);
    this.blocks.push({ x: q.x, z: q.z, a: q.a - (o.yaw ?? 0) * D, l, w, y: q.y, h: o.h ?? 1.6, skin: o.skin, hide: o.hide, bounce: o.bounce }); return this;
  }
  post(s, u, r = 0.8, o = {}) { const q = this.P(s, u); this.cyls.push({ x: q.x, z: q.z, y: q.y, r, h: o.h ?? 2, kick: o.kick ?? 0, skin: o.skin || 'post' }); return this; }
  bumper(s, u, r = 1.3, o = {}) { return this.post(s, u, r, { kick: 13, skin: 'bumper', ...o }); }
  _dyn(k, s, u, o) { const q = this.P(s, u); this.dyn.push({ k, x: q.x, z: q.z, y: q.y, a: q.a - (o.yaw ?? 0) * D, ph: 0, ...o }); return this; }
  // Windmill straddling the lane: solid house with a doorway and turning blades in front.
  mill(s, o = {}) {
    const p = this.p, w = wAt(p, s), door = o.door ?? 3.6, dep = o.depth ?? 5, sw = (w - door) / 2, u = o.u ?? 0;
    const hub = o.hub ?? 9;
    const sl = (w / 2 + u) - door / 2, sr = (w / 2 - u) - door / 2;
    if (sl > 0.2) this.block(s + dep / 2 + 0.9, u - door / 2 - sl / 2, dep, sl, { h: 5, hide: true });
    if (sr > 0.2) this.block(s + dep / 2 + 0.9, u + door / 2 + sr / 2, dep, sr, { h: 5, hide: true });
    return this._dyn('mill', s, u, { hub, len: hub - 1.0, n: o.n ?? 4, sp: o.sp ?? 0.9, door, dep, w, skin: o.skin || 'mill', ph: o.ph ?? 0, sw });
  }
  spin(s, u, len, o = {}) { return this._dyn('spin', s, u, { len, sp: 1.2, arms: 2, ...o }); }
  slide(s, o = {}) { const w = wAt(this.p, s); return this._dyn('slide', s, 0, { u0: -w / 2 + (o.size ?? 4) / 2, u1: w / 2 - (o.size ?? 4) / 2, size: 4, l: 1.6, h: 2.4, per: 4, ...o }); }
  pend(s, o = {}) { return this._dyn('pend', s, o.u ?? 0, { H: 11, len: 9.4, r: 1.5, amp: 0.75, sp: 1.6, ...o }); }
  stomp(s, u, l, w, o = {}) { return this._dyn('stomp', s, u, { l, w, h: 3, lift: 3.4, per: 3.2, open: 0.55, ...o }); }
  mover(pts, o = {}) {
    const ps = pts.map(([s, u]) => { const q = this.P(s, u); return [q.x, q.y, q.z]; });
    const q = this.P(pts[0][0], pts[0][1]);
    let len = 0; for (let i = 1; i < ps.length; i++) len += Math.hypot(ps[i][0] - ps[i - 1][0], ps[i][2] - ps[i - 1][2]);
    this.dyn.push({ k: 'mover', x: q.x, z: q.z, y: q.y, a: q.a, pts: ps, len, r: 1.2, h: 2.2, sp: 5, ph: 0, ...o }); return this;
  }
  _zone(k, s, u, L, W, o) { const q = this.P(s, u); this.zones.push({ k, x: q.x, z: q.z, y: q.y, a: q.a - (o.yaw ?? 0) * D, L, W, r: o.r ?? 0, pi: this.p.i, ...o }); return this; }
  water(s, u, L, W, o = {}) { return this._zone('water', s, u, L, W, o); }
  pond(s, u, r, o = {}) { return this._zone('water', s, u, 0, 0, { ...o, r }); }
  sand(s, u, L, W, o = {}) { return this._zone('sand', s, u, L, W, o); }
  trap(s, u, r, o = {}) { return this._zone('sand', s, u, 0, 0, { ...o, r }); }
  goo(s, u, L, W, o = {}) { return this._zone('goo', s, u, L, W, o); }
  puddle(s, u, r, o = {}) { return this._zone('goo', s, u, 0, 0, { ...o, r }); }
  boost(s, u = 0, o = {}) { return this._zone('boost', s, u, o.L ?? 5, o.W ?? 4, { v: 34, ...o }); }
  belt(s, u, L, W, v, o = {}) { return this._zone('belt', s, u, L, W, { v, ...o }); }
  fan(s, u, L, W, acc, o = {}) { return this._zone('fan', s, u, L, W, { acc, ...o }); }
  jelly(s, u, r, o = {}) { return this._zone('jelly', s, u, 0, 0, { r, vy: 15, ...o }); }
  geyser(s, u, r, o = {}) { return this._zone('geyser', s, u, 0, 0, { r, vy: 18, per: 3, on: 0.4, ph: 0, ...o }); }
  magnet(s, u, r, pull, o = {}) { return this._zone('magnet', s, u, 0, 0, { r, pull, ...o }); }
  table(s, u, r, om, o = {}) { return this._zone('table', s, u, 0, 0, { r, om, ...o }); }
  // ----- transport, resolved once every mark exists -----
  pipe(a, b, o = {}) { this.later.push(['pipe', a, b, o]); return this; }
  portal(a, b, o = {}) { this.later.push(['portal', a, b, o]); return this; }
  cannon(a, b, o = {}) { this.later.push(['cannon', a, b, o]); return this; }
  link(a, b, o = {}) { this.later.push(['link', a, b, o]); return this; }
  loop(s, o = {}) {
    const R = o.R ?? 4.2, sh = o.shift ?? 0, q = this.P(s, 0), rx = -Math.cos(q.a), rz = Math.sin(q.a), fx = Math.sin(q.a), fz = Math.cos(q.a), pts = [];
    const n = 40;
    for (let i = 0; i <= n; i++) {
      const th = (2 * Math.PI * i) / n, f = R * Math.sin(th) + (i / n - 0.5) * 3 + 1.5, y = R * (1 - Math.cos(th)), l = sh * ease(i / n);
      pts.push([q.x + fx * f + rx * l, q.y + BALL_R + y, q.z + fz * f + rz * l]);
    }
    this.paths.push({ skin: 'loop', pts, r: o.r ?? 2.6, a: q.a, vmin: 0, exitV: 0, R, keep: true, x: q.x, z: q.z, y: q.y, sh, w: o.r ?? 2.6 });
    return this;
  }
  _finish() {
    for (const [k, a, b, o] of this.later) {
      const A = this.marks[a], B = this.marks[b];
      if (!A || !B) throw new Error(`${this.name}: missing mark ${a} or ${b}`);
      if (k === 'link') this.links.push({ x: A.x, z: A.z, y: A.y, r: o.r ?? 3, x2: B.x, z2: B.z, y2: B.y, c: o.c ?? 6 });
      else if (k === 'portal') this.portals.push({ x: A.x, z: A.z, y: A.y, a: A.a, x2: B.x, z2: B.z, y2: B.y, a2: B.a, r: o.r ?? 1.5, vmin: o.vmin ?? 9, col: o.col ?? 0, two: !!o.two });
      else if (k === 'cannon') {
        const dx = B.x - A.x, dz = B.z - A.z, d = Math.hypot(dx, dz), el = (o.el ?? 52) * D, g = 36 * this.gf;
        const y0 = A.y + (o.my ?? 2.2), dy = B.y + BALL_R - y0;
        const v = Math.sqrt((g * d * d) / (2 * Math.cos(el) ** 2 * (d * Math.tan(el) - dy)));
        this.cannons.push({ x: A.x, z: A.z, y: A.y, a: Math.atan2(dx, dz), el, v, my: o.my ?? 2.2, r: o.r ?? 1.7, wait: o.wait ?? 0.9, sweep: (o.sweep ?? 0) * D, sp: o.sp ?? 1.3, keep: o.keep ?? 0.35, x2: B.x, z2: B.z, y2: B.y, skin: o.skin });
      } else {
        const ctl = [], fa = [Math.sin(A.a), Math.cos(A.a)], fb = [Math.sin(B.a), Math.cos(B.a)], h = o.h ?? 0, r = BALL_R;
        ctl.push([A.x, A.y + r, A.z]);
        if (o.via) { ctl.push([A.x + fa[0] * 2, A.y + r, A.z + fa[1] * 2]); for (const v of o.via) { const m = typeof v === 'string' ? this.marks[v] : null; ctl.push(m ? [m.x, m.y + r + (o.viaH ?? 3), m.z] : v); } ctl.push([B.x - fb[0] * 2, B.y + r, B.z - fb[1] * 2]); }
        else if (h) {
          const mx = (A.x + B.x) / 2, mz = (A.z + B.z) / 2, my = Math.max(A.y, B.y) + h;
          ctl.push([A.x + fa[0] * 2.5, A.y + r + 0.3 * Math.sign(h), A.z + fa[1] * 2.5]);
          ctl.push([A.x * 0.68 + B.x * 0.32, h > 0 ? my : A.y + h, A.z * 0.68 + B.z * 0.32]);
          if (h > 0) ctl.push([mx, my + 0.4, mz]);
          ctl.push([A.x * 0.32 + B.x * 0.68, h > 0 ? my : B.y + h, A.z * 0.32 + B.z * 0.68]);
          ctl.push([B.x - fb[0] * 2.5, B.y + r + 0.3 * Math.sign(h), B.z - fb[1] * 2.5]);
        }
        ctl.push([B.x, B.y + r, B.z]);
        this.paths.push({ skin: o.skin || 'pipe', pts: catmull(ctl, 10), r: o.r ?? 1.5, a: A.a, vmin: o.vmin ?? 13, exitV: o.exitV ?? 0, any: !!o.any, x: A.x, z: A.z, y: A.y, x2: B.x, z2: B.z, y2: B.y, drop: !!o.drop });
      }
    }
    for (const p of this.paths) {
      p.cum = [0];
      for (let i = 1; i < p.pts.length; i++) p.cum.push(p.cum[i - 1] + Math.hypot(p.pts[i][0] - p.pts[i - 1][0], p.pts[i][1] - p.pts[i - 1][1], p.pts[i][2] - p.pts[i - 1][2]));
      p.len = p.cum[p.cum.length - 1];
      const a = p.pts[0], b = p.pts[p.pts.length - 1];
      this.links.push({ x: a[0], z: a[2], y: a[1] - BALL_R, r: p.r + 1, x2: b[0], z2: b[2], y2: b[1] - BALL_R, c: p.skin === 'loop' ? 14 : 5 });
    }
    for (const p of this.portals) { this.links.push({ x: p.x, z: p.z, y: p.y, r: p.r + 1, x2: p.x2, z2: p.z2, y2: p.y2, c: 4 }); if (p.two) this.links.push({ x: p.x2, z: p.z2, y: p.y2, r: p.r + 1, x2: p.x, z2: p.z, y2: p.y, c: 4 }); }
    for (const c of this.cannons) this.links.push({ x: c.x, z: c.z, y: c.y, r: c.r + 1, x2: c.x2, z2: c.z2, y2: c.y2, c: 5 });
  }
  build() {
    this._finish();
    if (!this.cupAt) throw new Error(this.name + ': no cup');
    const c = this.cupAt; this.cup = { x: c.x, y: c.y, z: c.z, pi: c.pi };
    const ts = this.opt.tee ?? 3.2, p0 = this.pieces[0], tq = toWorld(p0, ts, this.opt.teeU ?? 0);
    this.tee = { x: tq.x, z: tq.z, y: height(p0, ts, 0, 0), a: tq.a };
    this.runs = makeRuns(this.pieces);
    this.walls = [];
    for (const r of this.runs) {
      if (r.type === 'open') continue;
      for (let i = 1; i < r.pts.length; i++) {
        const a = r.pts[i - 1], b = r.pts[i];
        this.walls.push({ x0: a[0], z0: a[1], x1: b[0], z1: b[1], y0: a[2], y1: b[2], h: r.type === 'face' ? Math.max(a[5], b[5]) : r.h, e: 0.76, t: r.type === 'face' ? 2 : 0 });
      }
    }
    for (const b of this.blocks) {
      const fx = Math.sin(b.a) * b.l / 2, fz = Math.cos(b.a) * b.l / 2, rx = -Math.cos(b.a) * b.w / 2, rz = Math.sin(b.a) * b.w / 2;
      const c = [[b.x - fx - rx, b.z - fz - rz], [b.x + fx - rx, b.z + fz - rz], [b.x + fx + rx, b.z + fz + rz], [b.x - fx + rx, b.z - fz + rz]];
      for (let i = 0; i < 4; i++) { const n = c[(i + 1) % 4]; this.walls.push({ x0: c[i][0], z0: c[i][1], x1: n[0], z1: n[1], y0: b.y, y1: b.y, h: b.h, e: b.bounce ?? 0.8, t: 1 }); }
    }
    // extents
    let mn = 1e9, mx = -1e9, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; this.foot = [];
    for (const p of this.pieces) {
      const half = p.k === 2;
      for (let s = half ? -p.R : 0; s <= p.L + 1e-6; s += Math.max(0.5, (half ? 2 * p.R : p.L) / Math.max(1, Math.ceil((half ? 2 * p.R : p.L) / 2)))) {
        const w = half ? 2 * p.R : wAt(p, s), n = Math.max(2, Math.ceil(w / 2));
        for (let i = 0; i <= n; i++) {
          const u = -w / 2 + (w * i) / n; if (!inside(p, s, u)) continue;
          const y = height(p, s, u, 0), q = toWorld(p, s, u);
          if (y < mn) mn = y; if (y > mx) mx = y;
          x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); z0 = Math.min(z0, q.z); z1 = Math.max(z1, q.z);
          this.foot.push([q.x, q.z]);
        }
      }
    }
    for (const p of this.paths) for (let i = 0; i < p.pts.length; i += 3) this.foot.push([p.pts[i][0], p.pts[i][2]]);
    this.lift = 0.55 - mn; this.minY = mn; this.maxY = mx;
    this.box = { x0, x1, z0, z1 };
    this.cx = (x0 + x1) / 2; this.cz = (z0 + z1) / 2; this.rad = Math.hypot(x1 - x0, z1 - z0) / 2 + 4;
    for (const o of this.dyn) o.reach = (o.k === 'mill' ? o.len + 2 : o.k === 'spin' ? o.len + 1.5 : o.k === 'slide' ? Math.max(Math.abs(o.u0), Math.abs(o.u1)) + o.size : o.k === 'pend' ? o.len + 2 : o.k === 'stomp' ? Math.hypot(o.l, o.w) + 1 : o.len + 3);
    delete this.later; delete this.stack;
    return this;
  }
}

function catmull(c, n) {
  const out = [], P = (i) => c[clamp(i, 0, c.length - 1)];
  for (let i = 0; i < c.length - 1; i++) {
    const a = P(i - 1), b = P(i), d = P(i + 1), e = P(i + 2);
    for (let j = 0; j < n; j++) {
      const t = j / n, t2 = t * t, t3 = t2 * t;
      out.push([0, 1, 2].map((q) => 0.5 * (2 * b[q] + (d[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * d[q] - e[q]) * t2 + (3 * b[q] - a[q] - 3 * d[q] + e[q]) * t3)));
    }
  }
  out.push(c[c.length - 1].slice());
  return out;
}

// ---------- automatic rails ----------
// Walk every piece's outline. Where another piece continues at the same height the edge stays open,
// where one is lower the ball may drop, where one is higher it gets a solid face, otherwise a rail.
function edgesOf(p) {
  const E = [];
  if (p.k === 2) {
    E.push({ side: 'O', len: 2 * Math.PI * p.R, curved: true, at: (k) => { const th = (k / p.R); const s = p.R * Math.cos(th), u = p.R * Math.sin(th); const q = toWorld(p, s, u); const dx = q.x - p.x, dz = q.z - p.z; return [q.x, q.z, dx / p.R, dz / p.R, s, u]; } });
    return E;
  }
  for (const sg of [1, -1]) {
    const len = p.L;
    E.push({ side: sg > 0 ? 'R' : 'L', len, curved: p.k === 1, at: (s) => { const u = (sg * wAt(p, s)) / 2, q = toWorld(p, s, u); return [q.x, q.z, -Math.cos(q.a) * sg, Math.sin(q.a) * sg, s, u]; } });
  }
  for (const end of [0, 1]) {
    const s = end ? p.L : 0, w = wAt(p, s);
    E.push({ side: end ? 'E' : 'S', len: w, curved: false, at: (k) => { const u = -w / 2 + k, q = toWorld(p, s, u), g = end ? 1 : -1; return [q.x, q.z, Math.sin(q.a) * g, Math.cos(q.a) * g, s, u]; } });
  }
  return E;
}
function makeRuns(pieces) {
  const runs = [], loc = { s: 0, u: 0 };
  for (const p of pieces) {
    const flat = p.y0 === p.y1 && !p.f;
    for (const e of edgesOf(p)) {
      const cls = (k) => {
        const [x, z, nx, nz, s, u] = e.at(k), y = height(p, s, u, 0), px = x + nx * 0.3, pz = z + nz * 0.3;
        let best = 'rail', top = 0;
        for (const q of pieces) {
          if (q === p) continue; toLocal(q, px, pz, loc); if (!inside(q, loc.s, loc.u, 0)) continue;
          const d = height(q, loc.s, loc.u, 0) - y;
          if (Math.abs(d) <= 0.45) return ['open', 0];
          if (d < 0 && d >= -3.2) best = 'open'; else if (d > 0 && d <= 3.2 && best !== 'open') { best = 'face'; top = Math.max(top, d); }
        }
        if (best === 'rail') {
          if (p.rails !== undefined && (e.side === 'L' || e.side === 'R') && !p.rails.includes(e.side)) best = 'open';
          if (e.side === 'O' && p.rails === '') best = 'open';
          if (e.side === 'E' && p.openEnd) best = 'open';
          if (e.side === 'S' && p.openStart) best = 'open';
        }
        return [best, top];
      };
      const n = Math.max(2, Math.ceil(e.len / 0.5)); let k0 = 0, c0 = cls(0), cuts = [[0, c0[0]]];
      for (let i = 1; i <= n; i++) {
        const k = (e.len * i) / n, c = cls(k);
        if (c[0] !== c0[0]) {
          let a = k0, b = k; for (let j = 0; j < 12; j++) { const m = (a + b) / 2; if (cls(m)[0] === c0[0]) a = m; else b = m; }
          cuts.push([(a + b) / 2, c[0]]);
        }
        k0 = k; c0 = c;
      }
      cuts.push([e.len, null]);
      for (let i = 0; i < cuts.length - 1; i++) {
        const [a, type] = cuts[i], b = cuts[i + 1][0]; if (b - a < 0.05) continue;
        const step = e.curved ? 1.1 : flat ? 1e9 : 1.3, m = Math.max(1, Math.ceil((b - a) / step)), pts = [];
        for (let j = 0; j <= m; j++) { const k = a + ((b - a) * j) / m, q = e.at(k), y = height(p, q[4], q[5], 0); pts.push([q[0], q[1], y, q[2], q[3], type === 'face' ? cls(clamp(k, a + 0.02, b - 0.02))[1] : 0]); }
        runs.push({ type, pts, h: p.railH, pi: p.i, side: e.side, closed: e.side === 'O' && cuts.length === 2, air: p.air });
      }
    }
  }
  return runs;
}
