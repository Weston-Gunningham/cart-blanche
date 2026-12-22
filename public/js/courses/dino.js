import { ridge, mound, waves, bowl, dome, wobble, sum, trough, bell } from '../sim/builder.js';
const crater = (R, H, r0, dip) => (s, u) => { const d = Math.hypot(s, u); return d > r0 ? H * bell(Math.min(1, (d - r0) / (R - r0))) : H - dip * bell(d / r0); };
const L = { skin: 'lava' };
export default {
  id: 'dino', name: 'Dino Dig', level: 'Hard', blurb: 'Tar, teeth and a volcano that is probably fine.',
  holes: [
    ['Footprints', {}, (h) => h.f(12).f(32, { w: 13, f: sum(mound(7, -3, 3.4, -0.9), mound(14, 3, 3.4, -0.9), mound(21, -3, 3.4, -0.9), mound(28, 3, 3.4, -0.9)) }).green(8)],
    ['Rib Cage', {}, (h) => { h.f(14).f(34, { w: 14 }); for (let i = 0; i < 5; i++) { h.post(5 + i * 6, -3.4, 0.9, { skin: 'rib', h: 4 }).post(5 + i * 6, 3.4, 0.9, { skin: 'rib', h: 4 }); if (i % 2) h.post(8 + i * 6, 0, 0.9, { skin: 'bone', h: 2 }); } return h.f(4).green(8); }],
    ['Tar Pit', {}, (h) => h.f(14).room(32, 18).puddle(8, -4, 4, { skin: 'tar' }).puddle(18, 4.6, 4.2, { skin: 'tar' }).puddle(27, -4.6, 3.6, { skin: 'tar' }).f(4).green(8).puddle(-3, 4, 2, { skin: 'tar' })],
    ['Boulder Alley', {}, (h) => h.f(14).f(38, { w: 13 }).mover([[7, -4.8], [7, 4.8]], { sp: 7, r: 1.7, skin: 'boulder', h: 3.2 }).mover([[15, 4.8], [15, -4.8]], { sp: 8, r: 1.7, skin: 'boulder', h: 3.2, ph: 0.2 }).mover([[23, -4.8], [23, 4.8]], { sp: 9, r: 1.7, skin: 'boulder', h: 3.2, ph: 0.5 }).mover([[31, 4.8], [31, -4.8]], { sp: 7.5, r: 1.7, skin: 'boulder', h: 3.2, ph: 0.8 }).green(8)],
    ['Old Faithful', {}, (h) => h.f(18).f(12).geyser(6, 0, 3, { vy: 21, push: 15, per: 3, on: 0.5 }).mark('p', 6).up(4).gap(3, 0).f(16, { w: 13, openStart: true }).mark('q', 5).link('p', 'q').green(10)],
    ['Fossil Fork', {}, (h) => h.f(16).room(12, 22).push().shift(-6, 0).f(34, { w: 6 }).water(10, 1.6, 7, 2.8, L).water(22, -1.6, 7, 2.8, L).pop().shift(6, 0).r(45, 12, { w: 7 }).l(90, 12, { w: 7 }).r(45, 12, { w: 7 }).shift(-6, 0).w(20).room(8, 22).w(10).green(8.5)],
    ['Rex Jaws', {}, (h) => h.f(18).f(8, { dy: 1.2 }).f(16).stomp(8, 0, 6, 9.6, { per: 2.6, open: 0.5, skin: 'rex', lift: 4 }).f(10, { dy: -1.2 }).f(6).green(8)],
    ['Mount Cuppa', {}, (h) => h.f(30).disc(16, { f: crater(16, 3, 5.6, 1.7) }).cup(0)],
    ['Raptor Run', {}, (h) => h.f(16).boost(11, 0, { v: 36 }).l(120, 14, { bank: 3 }).f(10).r(150, 14, { bank: 3 }).f(16, { f: ridge(8, 6, 1.4) }).green(9)],
    ['Lava Lanes', {}, (h) => h.f(14).f(36, { w: 16 }).water(8, -4.6, 6, 6.4, L).water(18, 4.6, 6, 6.4, L).water(28, -4.6, 6, 6.4, L).f(4).green(8)],
    ['Egg Nest', {}, (h) => { h.f(20).f(8, { dy: 1.6 }).disc(15, { f: bowl(15, 2, 3) }); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283 + 0.52; h.post(7.4 * Math.cos(a), 7.4 * Math.sin(a), 1.5, { skin: 'egg', h: 3 }); } return h.cup(0); }],
    ['Tail Whip', {}, (h) => h.f(16).room(30, 20).spin(6, 0, 8.6, { osc: 1.2, sp: 1.6, arms: 1, skin: 'tail', yaw: 0 }).spin(22, 0, 8.6, { osc: 1.2, sp: 1.9, arms: 1, skin: 'tail', yaw: 180, ph: 0.4 }).f(6).green(8)],
    ['Bone Bridge', {}, (h) => h.f(16).f(14, { w: 6.5, rails: '', surf: 'wood' }).f(5, { w: 6.5, dy: 1.2, lin: true, rails: '', surf: 'wood' }).gap(6, -1).f(14, { w: 8, rails: '', surf: 'wood' }).green(9.5)],
    ['Amber Tubes', {}, (h) => h.up(4).f(14).room(14, 20).mark('a', 12, -6.5).mark('b', 12, 0).mark('c', 12, 6.5).block(11, -3.2, 5, 1, { skin: 'rock' }).block(11, 3.2, 5, 1, { skin: 'rock' }).up(-4).gap(22, 0, false).room(14, 20).mark('x', 2, 6.5).mark('y', 2, 0).mark('z', 2, -6.5).block(8, 0, 1.6, 9, { skin: 'rock' }).f(4).green(8).pipe('a', 'x', { h: 3, r: 1.9, skin: 'amber' }).pipe('b', 'z', { h: 5, r: 1.9, skin: 'amber' }).pipe('c', 'y', { h: 1.5, r: 1.9, skin: 'amber' })],
    ['Stampede', {}, (h) => h.f(12).f(46, { w: 17 }).mover([[2, -5.5], [44, -5.5]], { sp: 13, r: 1.6, skin: 'trike', loop: true }).mover([[44, 0], [2, 0]], { sp: 11, r: 1.6, skin: 'trike', loop: true, ph: 0.4 }).mover([[2, 5.5], [44, 5.5]], { sp: 15, r: 1.6, skin: 'trike', loop: true, ph: 0.7 }).block(15, -2.8, 7, 1, { skin: 'rock' }).block(30, 2.8, 7, 1, { skin: 'rock' }).green(9)],
    ['Dig Site Drop', {}, (h) => h.up(9).f(16).up(-2.2).f(12, { w: 14 }).trap(6, 4, 2.4).up(-2.2).side('R', 6).up(-0.01).f(16, { w: 12 }).up(-2.2).f(12, { w: 14 }).pond(6, -4, 2.2, L).side('L', 6).up(-2.2).f(16, { w: 12 }).green(9)],
    ['Longneck Loops', {}, (h) => h.w(8).f(22).boost(12, 0, { v: 38 }).f(22, { w: 7 }).loop(9, { R: 4.6, r: 3.4 }).f(10, { w: 7 }).boost(4, 0, { v: 38 }).f(22, { w: 7 }).loop(9, { R: 4.6, r: 3.4 }).w(11).f(14).green(11).trap(4, 6, 2.6)],
    ['Extinction', {}, (h) => h.f(18).f(16).stomp(8, 0, 6, 9.6, { per: 3.2, open: 0.64, skin: 'rex', lift: 4 }).l(90, 12, { bank: 1.6 }).f(28, { w: 14 }).water(8, -5.2, 5, 3.6, L).water(20, 5.2, 5, 3.6, L).mover([[14, -5], [14, 5]], { sp: 7, r: 1.5, skin: 'boulder', h: 3.2 }).f(6).disc(15, { f: crater(15, 2.5, 5.6, 1.6) }).cup(0)],
  ],
};
