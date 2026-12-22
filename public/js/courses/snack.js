import { ridge, mound, waves, bowl, dome, wobble, sum, trough, bell } from '../sim/builder.js';
const waffle = (L, W, a) => (s, u) => a * (0.5 - 0.5 * Math.cos((s / 3) * Math.PI * 2)) * (0.5 - 0.5 * Math.cos((u / 3) * Math.PI * 2)) * Math.min(1, Math.max(0, Math.min(s, L - s) / 2)) * Math.min(1, Math.max(0, (W / 2 - Math.abs(u)) / 1.5));
export default {
  id: 'snack', name: 'Snack Attack', level: 'Medium', blurb: 'Dropped lunch, now par 3. Mind the ketchup.',
  holes: [
    ['Appetiser', {}, (h) => h.f(28).bumper(14, -2.6, 1.2).bumper(21, 2.6, 1.2).green(8)],
    ['Donut Run', {}, (h) => h.f(14).disc(16, { out: 0 }).post(0, 0, 6.2, { skin: 'donut', h: 3 }).f(8).green(8)],
    ['Ketchup Slick', {}, (h) => h.f(14).f(34, { w: 13 }).puddle(7, -3, 3).puddle(15, 3.4, 3).puddle(24, -2.6, 3.4).f(4).green(8)],
    ['Fry Forest', {}, (h) => { h.f(12).room(30, 18); for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) h.post(5 + i * 5, -5.6 + j * 5.6 + (i % 2 ? 1.8 : -0.9), 0.7, { skin: 'fry', h: 5 }); return h.f(6).green(8); }],
    ['Sushi Belt', {}, (h) => h.f(14).f(32, { w: 14 }).belt(6, 0, 6, 14, 8, { yaw: 90 }).belt(16, 0, 6, 14, 9, { yaw: -90 }).belt(26, 0, 6, 14, 10, { yaw: 90 }).f(6).green(8)],
    ['Jelly Jump', {}, (h) => h.f(20).f(16).jelly(4, 0, 2.6, { vy: 16 }).block(10, 0, 2, 10, { h: 2.6, skin: 'cake' }).hop(4, 14).f(14).green(9)],
    ['Pizza Cutter', {}, (h) => h.f(16).room(26, 22).spin(13, 0, 9, { sp: 0.9, arms: 3, skin: 'cutter' }).f(8).green(8)],
    ['Bendy Straw', {}, (h) => h.f(18).mark('a', 14).l(90, 9).f(22).l(90, 9).f(12).green(9).mark('b', -5.5, 0).pipe('a', 'b', { h: 6, r: 1.9, skin: 'straw' })],
    ['Gumball Bounce', {}, (h) => h.f(12).room(30, 24).bumper(8, -6).bumper(8, 6).bumper(14, 0, 1.8).bumper(20, -6).bumper(20, 6).bumper(25, 0).f(6).green(8)],
    ['Brain Freeze', {}, (h) => h.up(4).f(14).f(20, { dy: -3, surf: 'ice' }).l(120, 13, { surf: 'ice', bank: 2.2 }).f(12, { surf: 'ice' }).f(8).green(9)],
    ['Burger Press', {}, (h) => h.f(16).f(30, { w: 11 }).stomp(6, 0, 4, 10.6, { per: 3.4, skin: 'bun' }).stomp(16, 0, 4, 10.6, { per: 3.4, ph: 0.4, skin: 'patty' }).stomp(25, 0, 3, 10.6, { per: 2.8, ph: 0.15, skin: 'bun' }).f(6).green(8)],
    ['Waffle Iron', {}, (h) => h.f(14).room(30, 18, { f: waffle(30, 18, 0.8) }).puddle(15, 0, 2.4, { skin: 'syrup' }).f(6).green(8)],
    ['Popcorn Popper', {}, (h) => { h.f(12).room(32, 18); [[6, -4], [6, 4], [13, 0], [19, -5], [19, 5], [26, 0]].forEach(([s, u], i) => h.geyser(s, u, 2.1, { per: 2.6, ph: i * 0.23, on: 0.45, vy: 13, skin: 'pop' })); return h.f(6).green(8); }],
    ['Noodle Bowl', {}, (h) => h.up(5).f(16).r(180, 12, { dy: -2.4, bank: 1.2 }).f(22).r(100, 12, { dy: -2, bank: 1.2 }).disc(13, { f: bowl(13, 1.7) }).post(3, 5, 1.1, { skin: 'meatball' }).post(-4, -4, 1.1, { skin: 'meatball' }).cup(0)],
    ['Swiss Cheese', {}, (h) => h.f(16).room(16, 18).mark('a', 14, -6).mark('b', 14, 0).mark('c', 14, 6).gap(14, 0, false).disc(12).mark('x', 2, 5, 0).mark('y', -6, 0).mark('z', -4, -7, 40).cup(3, 0).trap(-1, -5, 2.6).pipe('a', 'z', { h: -3.5, r: 1.7, any: true, drop: true, skin: 'hole' }).pipe('b', 'x', { h: -3.5, r: 1.4, any: true, drop: true, skin: 'hole', vmin: 7, exitV: 5 }).pipe('c', 'y', { h: -3.5, r: 1.7, any: true, drop: true, skin: 'hole' })],
    ['Cookie Factory', {}, (h) => h.f(14).f(40, { w: 9 }).belt(20, 0, 36, 9, 7).stomp(12, 0, 3.4, 8.6, { per: 2.8, skin: 'cookie' }).stomp(24, 0, 3.4, 8.6, { per: 2.8, ph: 0.5, skin: 'cookie' }).l(90, 9).f(8).green(8)],
    ['Sprinkle Loop', {}, (h) => h.w(8).f(20).boost(12, 0, { v: 36 }).f(24, { w: 7 }).loop(10, { R: 4.4, r: 3.4 }).w(10).f(16).green(10).bumper(4, -4.5, 1.1).bumper(4, 4.5, 1.1)],
    ['The Whole Menu', {}, (h) => h.f(14).f(14).stomp(7, 0, 4, 9.6, { per: 3.2, skin: 'bun' }).l(90, 10).room(22, 18).spin(11, 0, 7, { sp: 1.2, arms: 2, skin: 'cutter' }).r(90, 10).f(16).jelly(4, 0, 2.6, { vy: 15 }).block(10, 0, 2, 10, { h: 2.4, skin: 'cake' }).hop(4, 14).disc(15, {}).post(-4, 0, 3.2, { skin: 'donut', h: 2.4 }).cup(6, 0)],
  ],
};
