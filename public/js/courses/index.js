import { Hole } from '../sim/builder.js';
import meadow from './meadow.js'; import snack from './snack.js'; import cove from './cove.js'; import dino from './dino.js'; import galaxy from './galaxy.js';
export const COURSES = [meadow, snack, cove, dino, galaxy];
const cache = new Map();
export function getHole(c, i) {
  const k = c * 100 + i; if (!cache.has(k)) { const C = COURSES[c], [name, opt, fn] = C.holes[i], h = new Hole(name, { ...opt, sea: C.sea || opt.wet }); fn(h); h.build(); h.course = c; h.index = i; cache.set(k, h); }
  return cache.get(k);
}
