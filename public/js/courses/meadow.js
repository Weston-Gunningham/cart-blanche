import { ridge, mound, waves, bowl, dome, wobble, sum, trough } from '../sim/builder.js';
export default {
  id: 'meadow', name: 'Windmill Meadows', level: 'Easy', blurb: 'Bricks, blossoms and a lot of windmills.',
  holes: [
    ['First Putt', {}, (h) => h.f(30).green(8)],
    ['Round the Daisy', {}, (h) => h.f(20).l(90, 10).f(10).green(8)],
    ['The Old Mill', {}, (h) => h.f(20).f(18).mill(4).f(8).green(8.5)],
    ['Rolling Hills', {}, (h) => h.f(12).f(36, { f: waves(36, 3, 1.5) }).green(8)],
    ['Garden Gate', {}, (h) => h.f(18).f(14).slide(7, { size: 4.4, per: 5, skin: 'gate' }).f(8).green(8)],
    ['Flower Bed', {}, (h) => { h.f(14).room(30, 20); [[6, -5], [6, 3], [12, 0], [12, 7], [12, -7], [18, -3.5], [18, 4], [24, 0], [24, 7], [24, -7]].forEach(([s, u]) => h.post(s, u, 0.9, { skin: 'flower' })); return h.f(6).green(7.5); }],
    ['Beehive Bend', {}, (h) => h.f(24).l(180, 11, { bank: 2.4 }).f(18).green(8)],
    ['Molehill', {}, (h) => h.f(26).disc(13, { f: dome(13, 1.9, 3.2) }).cup(0)],
    ['Over the Brook', { wet: true }, (h) => h.f(22).f(7, { dy: 1.9, lin: true }).gap(7, -1.4).f(16).green(9)],
    ['Ladybug Lane', {}, (h) => h.f(14).f(26, { w: 12 }).mover([[5, -4.6], [5, 4.6]], { sp: 4.5, skin: 'ladybug' }).mover([[13, 4.6], [13, -4.6]], { sp: 6, skin: 'ladybug', ph: 0.3 }).mover([[21, -4.6], [21, 4.6]], { sp: 5, skin: 'ladybug', ph: 0.6 }).f(6).green(8)],
    ['Garden Hose', {}, (h) => h.f(14).r(75, 13).l(75, 13).f(6).green(8).trap(-3, 4.4, 2.2)],
    ['Twin Mills', {}, (h) => h.f(16).f(16).mill(3, { sp: 0.8 }).f(18).mill(5, { sp: -1.05, ph: 0.6 }).f(6).green(8.5)],
    ['Hollow Log', {}, (h) => h.f(14).room(20, 20).block(12, 0, 2, 9, { skin: 'planter' }).mark('a', 18.4, 7.5).block(18.4, 4.6, 3, 0.9, { h: 2.2 }).f(6).l(90, 9).f(16).r(90, 9).f(10).green(9).mark('b', -7, 3, 0).pipe('a', 'b', { h: 4.5, r: 2, skin: 'log' })],
    ['Teeter Bridge', {}, (h) => h.f(16).f(24, { w: 9, f: wobble(24, 0.17, 1.1), live: true, surf: 'wood' }).f(8).green(8)],
    ['Picket Weave', {}, (h) => h.f(12).f(44, { w: 15 }).block(8, -3.5, 1.4, 8, { skin: 'picket' }).block(17, 3.5, 1.4, 8, { skin: 'picket' }).block(26, -3.5, 1.4, 8, { skin: 'picket' }).block(35, 3.5, 1.4, 8, { skin: 'picket' }).f(4).green(8)],
    ['Watering Can', {}, (h) => h.up(7).f(20).disc(11, { f: bowl(11, 2.6) }).mark('a', 0, 0).up(-7).shift(0, 3).f(12, { openStart: false }).mark('b', 2.2).f(10).green(9).pipe('a', 'b', { h: -4.6, r: 1.5, any: true, drop: true, skin: 'pipe' })],
    ['Long Meadow', {}, (h) => h.f(34).trap(24, -3, 2.6).r(50, 18).f(26, { f: ridge(13, 9, 1.6) }).l(50, 18).trap(8, 3, 2.4).f(16).pond(9, -3.2, 2.2).green(9)],
    ['The Grand Mill', {}, (h) => h.f(16).f(18).mill(4, { hub: 11, door: 4, sp: 0.75, n: 4 }).room(22, 20).spin(11, 0, 7.5, { sp: 1.1, arms: 2, skin: 'vane' }).f(10, { dy: 1.6 }).disc(11, { f: bowl(11, 1.5) }).cup(0)],
  ],
};
