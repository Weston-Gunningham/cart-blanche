// One golfer: a cart plus a ball. Used for you, computer players and friends.
import { makeCart, makeBall, BALLS } from '../gfx/cart.js'; import { THREE } from '../gfx/kit.js'; import { newBall, shoot, DT, done } from '../sim/physics.js'; import { Driver } from './driver.js'; import { BALL_R } from '../sim/builder.js';
export const MAXS = 10; const A = new THREE.Vector3(), Qt = new THREE.Quaternion(), P = {}, O = {};
export const COLS = ['#ff5a45', '#3aa7ff', '#7ed957', '#ffb02e'];
export class Player {
  constructor(scene, o) { this.scene = scene; this.kind = o.kind; this.id = o.id; this.d = new Driver(); this.scores = Array(18).fill(null); this.b = null; this.W = null; this.strokes = 0; this.fin = false; this.live = false; this.look = null; this.ev = () => {}; this.dress(o); this.swing = 0; }
  dress(o) { const k = `${o.paint}|${o.hat}|${o.ball}`; this.name = o.name; if (this.kit === k) return; this.kit = k; this.paint = o.paint; this.hat = o.hat; this.ballC = o.ball; if (this.cart) this.scene.remove(this.cart.group); if (this.ball) this.scene.remove(this.ball); this.cart = makeCart(o.paint, o.hat); this.scene.add(this.cart.group); this.ball = makeBall((BALLS[o.ball] || BALLS[0])[1]); this.ball.visible = !!this.b; this.scene.add(this.ball); }
  remove() { this.scene.remove(this.cart.group); this.scene.remove(this.ball); }
  setHole(W, at) { this.W = W; this.strokes = 0; this.fin = false; this.live = false; const T = W.H.tee; this.b = newBall(T.x + (at || 0) * Math.cos(T.a), T.y, T.z - (at || 0) * Math.sin(T.a)); this.ball.visible = true; this.fade = 1; }
  clear() { this.W = null; this.b = null; this.live = false; this.ball.visible = false; }
  shoot(a, p, T) { const b = this.b; const f = this.W.sim.floor(b.x, b.z, b.y - BALL_R + 0.4, T); if (f.p >= 0 && this.W.H.pieces[f.p].live) b.y = f.y + BALL_R; shoot(b, a, p); this.T0 = T; this.n = 0; this.live = true; this.strokes++; }
  // Advance the ball to the shared clock. Catches up after a slow frame or a late message.
  tick(clock) {
    if (!this.live) return; const S = this.W.sim, b = this.b, goal = Math.floor((clock - this.T0) / DT); let k = 0; S.ev = (e, v) => this.ev(e, v, this); const x = b.x, z = b.z;
    while (this.n < goal && k < 260) { const s = S.step(b, this.T0 + this.n * DT); this.n++; k++; if (s !== 'roll' && s !== 'path' && s !== 'held') { this.live = false; break; } } S.ev = null;
    const dx = b.x - x, dz = b.z - z, d = Math.hypot(dx, dz); if (d > 1e-4) { const wx = dx * this.W.ca + dz * this.W.sa, wz = -dx * this.W.sa + dz * this.W.ca; Qt.setFromAxisAngle(A.set(wz / d, 0, -wx / d), d / BALL_R); this.ball.quaternion.premultiply(Qt); }
    if (!this.live) this.ev('end', b.st, this);
  }
  ballPos(o = {}) { return this.b ? this.W.toW(this.b.x, this.b.y, this.b.z, o) : null; }
  draw(dt, clock) {
    const d = this.d, G = this.cart.group; G.position.set(d.x, d.y, d.z); G.rotation.y = d.yaw;
    if (this.b) { const b = this.b, w = this.W; if (!this.live && b.st === 'rest' && w.H.pieces[b.pc]?.live) b.y = w.sim.hAt(b.pc, b.x, b.z, clock) + BALL_R; w.toW(b.x, b.y, b.z, P); if (b.st === 'cup') { this.sink = Math.min(1, (this.sink || 0) + dt * 3.2); this.ball.position.set(P.x + (w.cup.x - P.x) * this.sink, P.y - this.sink * 0.9, P.z + (w.cup.z - P.z) * this.sink); this.ball.scale.setScalar(Math.max(0.001, 1 - this.sink)); } else { this.sink = 0; this.ball.scale.setScalar(b.st === 'held' ? 0.001 : 1); this.ball.position.set(P.x, P.y, P.z); } }
    let L = null; const t = this.look; if (t) { const dx = t.x - d.x, dz = t.z - d.z, c = Math.cos(d.yaw), s = Math.sin(d.yaw), lx = dx * c - dz * s, lz = dx * s + dz * c, q = Math.hypot(lx, lz) || 1; L = [Math.max(-1, Math.min(1, (lx / q) * 1.6 * (lz < 0 ? Math.sign(lx) * Math.sign(lx) : 1))), Math.max(-1, Math.min(0.7, ((t.y - d.y - 1) / q) * 1.4))]; }
    this.cart.update(dt, { speed: d.sp, steer: d.steer, accel: d.acc, air: d.air, sea: d.sea, look: L });
  }
}
// Parked beside the ball with the putter lined up. Ball sits in front of the putter head.
Player.prototype.park = function (yaw, dt) { const B = this.ballPos(O), d = this.d, lx = -1.05, lz = 0.92, tx = B.x - (lx * Math.cos(yaw) + lz * Math.sin(yaw)), tz = B.z - (-lx * Math.sin(yaw) + lz * Math.cos(yaw)), k = Math.min(1, dt * 12); d.x += (tx - d.x) * k; d.z += (tz - d.z) * k; d.y += (B.y - BALL_R - d.y) * k; d.yaw += Math.atan2(Math.sin(yaw - d.yaw), Math.cos(yaw - d.yaw)) * k; d.vx = d.vz = d.vy = 0; d.sp = 0; d.steer = 0; d.acc = 0; d.air = false; d.sea = false; };
