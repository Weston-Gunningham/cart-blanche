import { ridge, mound, waves, bowl, dome, wobble, sum, trough } from '../sim/builder.js';
const G = 0.55;
export default {
  id: 'galaxy', name: 'Glow Galaxy', level: 'Expert', blurb: 'Blacklight golf. Low gravity, no refunds.', night: true,
  holes: [
    ['Lift Off', { gf: G }, (h) => h.f(22).f(8, { dy: 2.2, lin: true }).gap(12, -1.6).f(16, { w: 12 }).green(9)],
    ['Wormhole', { gf: G }, (h) => h.f(20).mark('a', 16).gap(20, 0, false).shift(16).turn(-90).f(16).mark('b', 2.5).green(8.5).portal('a', 'b', { r: 2.2, vmin: 11 })],
    ['Magnet Moon', { gf: G }, (h) => h.f(18).r(90, 16, { w: 13 }).magnet(12, 5.5, 9, 20, { skin: 'moon' }).f(14).green(8.5)],
    ['Laser Grid', { gf: G }, (h) => h.f(14).f(38, { w: 12 }).stomp(7, 0, 0.8, 11.6, { per: 2.4, open: 0.5, skin: 'laser', h: 2.4, lift: 3 }).stomp(16, 0, 0.8, 11.6, { per: 2.4, ph: 0.35, open: 0.5, skin: 'laser', h: 2.4, lift: 3 }).stomp(25, 0, 0.8, 11.6, { per: 2, ph: 0.6, open: 0.5, skin: 'laser', h: 2.4, lift: 3 }).f(4).green(8)],
    ["Saturn's Ring", { gf: G }, (h) => h.f(16).disc(17).table(0, 0, 16.4, 0.75).post(0, 0, 6.4, { skin: 'saturn', h: 6 }).f(10).green(8.5)],
    ['Asteroid Belt', { gf: G }, (h) => { h.f(14).disc(17); for (let j = 0; j < 5; j++) { const p = []; for (let i = 0; i <= 24; i++) { const a = (i / 24) * 6.2832; p.push([11 * Math.cos(a), 11 * Math.sin(a)]); } h.mover(p, { loop: true, sp: 9, r: 1.5, ph: j / 5, skin: 'asteroid', h: 3 }); } return h.post(0, 0, 3, { skin: 'planet', h: 5 }).f(8).green(8); }],
    ['Black Hole', { gf: G }, (h) => h.f(16).room(34, 26).magnet(17, 0, 13, 24, { skin: 'hole' }).mark('a', 17, 0).mark('b', 2.5, -9).f(8).green(8.5).portal('a', 'b', { r: 1.8, vmin: 7, col: 3 })],
    ['Tractor Beam', { gf: G }, (h) => h.f(18).f(14).geyser(7, 0, 3.4, { vy: 17, push: 13, per: 3.4, on: 0.55, skin: 'ufo' }).mark('p', 7).up(5).gap(4, 0).f(16, { w: 13, openStart: true }).mark('q', 5).link('p', 'q').green(10)],
    ['Moon Hops', { gf: G }, (h) => h.f(18).f(6, { dy: 1.6, lin: true }).gap(10, -1.2).f(16, { w: 11 }).f(6, { dy: 1.6, lin: true }).gap(12, -1.2).f(16, { w: 13 }).green(10)],
    ['Big Dish', { gf: G }, (h) => h.f(18).f(10, { dy: 2.6 }).disc(18, { f: bowl(18, 3.4) }).post(6, 6, 1.2, { skin: 'crystal', h: 3 }).post(-5, 7, 1.2, { skin: 'crystal', h: 3 }).post(1, -8, 1.2, { skin: 'crystal', h: 3 }).cup(0)],
    ['Portal Panic', { gf: G }, (h) => h.f(12).room(18, 22).mark('a', 15.5, -7.5).mark('b', 15.5, 0).mark('c', 15.5, 7.5).gap(16, 0, false).disc(14).mark('x', -9, -5).mark('y', 5, 8, 180).mark('z', -4, 9.5, -90).cup(5, -3).bumper(0, 0, 1.4).portal('a', 'y', { col: 0, r: 1.9 }).portal('b', 'x', { col: 1, r: 1.9 }).portal('c', 'z', { col: 2, r: 1.9 })],
    ['Comet Run', { gf: G }, (h) => h.f(18).boost(12, 0, { v: 40 }).r(140, 15, { bank: 3.4 }).f(14).boost(7, 0, { v: 38 }).l(180, 13, { bank: 3.4 }).f(14).green(10)],
    ['Repulsor', { gf: G }, (h) => h.f(14).f(40, { w: 18 }).magnet(10, -4, 6, -26, { skin: 'repel' }).magnet(20, 4, 6, -26, { skin: 'repel' }).magnet(30, -3, 6, -26, { skin: 'repel' }).f(4).green(8.5)],
    ['Solar Wind', { gf: G }, (h) => h.f(14).f(42, { w: 13 }).fan(8, 0, 12, 13, 13, { yaw: 90, skin: 'wind' }).fan(21, 0, 12, 13, 13, { yaw: -90, skin: 'wind' }).fan(34, 0, 12, 13, 13, { yaw: 90, skin: 'wind' }).green(8.5)],
    ['Robot Press', { gf: G }, (h) => h.f(14).f(42, { w: 10 }).belt(8, 0, 8, 10, -6).belt(20, 0, 8, 10, -7).belt(32, 0, 8, 10, -8).stomp(8, 0, 4, 9.6, { per: 2.4, skin: 'press' }).stomp(20, 0, 4, 9.6, { per: 2.4, ph: 0.35, skin: 'press' }).stomp(32, 0, 4, 9.6, { per: 2.4, ph: 0.7, skin: 'press' }).f(4).green(8.5)],
    ['Figure Eight', { gf: G }, (h) => h.w(8).f(20).boost(12, 0, { v: 38 }).f(24, { w: 7 }).loop(10, { R: 7, r: 3.4 }).f(8, { dy: 1.8, lin: true }).gap(12, -1.4).w(12).f(14).green(10).bumper(-5, 5, 1.3).bumper(-5, -5, 1.3)],
    ['Event Horizon', { gf: G }, (h) => h.f(22).l(180, 25, { w: 9 }).l(180, 14, { w: 9 }).f(4, { w: 9 }).disc(9).magnet(0, 0, 8.5, 9, { skin: 'hole' }).cup(0)],
    ['The Big Bang', { gf: G }, (h) => h.f(16).f(14).stomp(7, 0, 0.8, 9.6, { per: 2.2, open: 0.5, skin: 'laser', h: 2.4, lift: 3 }).f(8, { dy: 2, lin: true }).gap(12, -1.6).room(26, 22).spin(13, 0, 8.6, { sp: 1.3, arms: 3, skin: 'laserbar' }).mark('a', 23.5, 0).gap(18, 0, false).disc(15, { f: bowl(15, 2.2) }).mark('b', -12, 0).post(-4, 5, 1.2, { skin: 'crystal' }).post(-4, -5, 1.2, { skin: 'crystal' }).cup(0).portal('a', 'b', { r: 2.4, vmin: 12 })],
  ],
};
