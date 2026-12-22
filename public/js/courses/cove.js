import { ridge, mound, waves, bowl, dome, wobble, sum, trough } from '../sim/builder.js';
export default {
  id: 'cove', name: 'Shipwreck Shores', level: 'Medium', blurb: 'Planks, cannons and damp golf balls.', sea: true,
  holes: [
    ['Gangplank', {}, (h) => h.f(16).f(18, { w: 7, rails: '', surf: 'wood' }).green(9)],
    ['Crab Walk', {}, (h) => h.f(14).f(28, { w: 13 }).mover([[6, -5], [6, 5]], { sp: 5, skin: 'crab', r: 1.4 }).mover([[14, 5], [14, -5]], { sp: 7, skin: 'crab', r: 1.4, ph: 0.25 }).mover([[22, -5], [22, 5]], { sp: 6, skin: 'crab', r: 1.4, ph: 0.7 }).f(4).green(8)],
    ['Cannon Call', {}, (h) => h.f(20).mark('a', 16).gap(26, 0, false).disc(12).mark('b', -4, 0).cup(4, 0).cannon('a', 'b', { r: 2.6, el: 55, keep: 0.25 })],
    ['Anchors Away', {}, (h) => h.f(16).f(16).pend(8, { skin: 'anchor', sp: 1.7 }).f(14).pend(7, { skin: 'anchor', sp: 1.7, ph: 1.6 }).f(4).green(8)],
    ['Whirlpool', {}, (h) => h.up(6).f(18).disc(13, { f: bowl(13, 2.4) }).table(0, 0, 11, 0.9).mark('a', 0, 0).up(-6).shift(0, 4).f(12, { openStart: false }).mark('b', 2.2).green(9).pipe('a', 'b', { h: -4, r: 1.7, any: true, drop: true })],
    ['Crate Steps', {}, (h) => h.up(6).f(18).up(-1.8).f(14, { w: 12 }).up(-1.8).f(14, { w: 14 }).pond(7, 4, 2.2).up(-1.8).f(8, { w: 14 }).green(9)],
    ['Shark Bite', {}, (h) => h.f(18).f(20, { w: 10 }).stomp(9, 0, 5, 9.6, { per: 3, open: 0.6, skin: 'shark' }).f(6).green(8.5)],
    ['Message in a Bottle', {}, (h) => h.f(16).mark('a', 13.5).side('R', 6).f(16, { w: 7 }).l(90, 8).f(26, { w: 7 }).l(90, 8).w(8).f(8).green(9).mark('b', -4, -5, 90).pipe('a', 'b', { h: 5, r: 1.8, skin: 'bottle' })],
    ["Crow's Nest", {}, (h) => h.f(14).l(180, 19, { dy: 2.6, bank: 1 }).l(180, 10.5, { dy: 2.6, bank: 1 }).green(8)],
    ['Sea Breeze', {}, (h) => h.f(14).f(34, { w: 14, f: waves(34, 2, 1.2) }).fan(17, 0, 30, 14, 9, { yaw: 90, per: 5, skin: 'fan' }).f(6).green(8)],
    ['Double Barrel', {}, (h) => h.f(14).room(14, 18).mark('a', 11, -5).mark('b', 11, 5).block(10, 0, 6, 1.4, { h: 2, skin: 'crate' }).gap(30, 0, false).disc(14).mark('x', 0, -6).mark('y', -4, 6).pond(3, 5, 2.4).cup(5, -3).cannon('a', 'x', { r: 2.2, el: 58, keep: 0.2, sweep: 5 }).cannon('b', 'y', { r: 2.2, el: 45, keep: 0.3 })],
    ['Rope Bridge', {}, (h) => h.f(16).f(28, { w: 9, rails: '', surf: 'wood', live: true, f: sum(wobble(28, 0.1, 1.0), (s) => -1.2 * Math.sin(Math.PI * Math.min(1, Math.max(0, s / 28)))) }).f(8).green(9)],
    ['Kraken', {}, (h) => h.f(16).room(34, 18).stomp(8, -4.5, 3, 8, { per: 3.2, skin: 'tentacle' }).stomp(8, 4.5, 3, 8, { per: 3.2, ph: 0.5, skin: 'tentacle' }).stomp(18, -4.5, 3, 8, { per: 2.8, ph: 0.4, skin: 'tentacle' }).stomp(18, 4.5, 3, 8, { per: 2.8, ph: 0.9, skin: 'tentacle' }).stomp(28, 0, 3, 8, { per: 2.5, skin: 'tentacle' }).f(4).green(8)],
    ['Poop Deck', {}, (h) => h.f(12).room(36, 20, { live: true, surf: 'wood', f: wobble(36, 0.16, 0.8) }).post(10, -4, 1.1, { skin: 'barrel' }).post(18, 4, 1.1, { skin: 'barrel' }).post(26, -3, 1.1, { skin: 'barrel' }).post(18, -7, 1.1, { skin: 'barrel' }).f(6).green(8)],
    ['Smugglers Maze', {}, (h) => h.f(12).room(34, 24).block(7, -4, 1.6, 16, { skin: 'crate' }).block(15, 4, 1.6, 16, { skin: 'crate' }).block(23, -8, 1.6, 8, { skin: 'crate' }).block(23, 7, 1.6, 10, { skin: 'crate' }).trap(19, 7, 2.6).f(6).green(8)],
    ['Driftwood Dash', {}, (h) => h.f(18).boost(13, 0, { v: 33 }).f(8, { dy: 2.6, lin: true }).gap(14, -2).f(18, { w: 13 }).r(60, 12).f(4).green(9)],
    ['Ship Wheel', {}, (h) => h.f(16).room(28, 24).spin(14, 0, 10, { sp: 0.55, arms: 6, skin: 'wheel', hubR: 2 }).f(8).green(8)],
    ['Broadside', {}, (h) => h.f(18).mark('a', 14).gap(24, 5, false).room(18, 16).mark('b', 5).f(16).pend(8, { skin: 'anchor', sp: 1.8 }).disc(13, { f: bowl(13, 2) }).table(0, 0, 9, 0.7).cup(0).cannon('a', 'b', { r: 2.6, el: 60, keep: 0.25 })],
  ],
};
