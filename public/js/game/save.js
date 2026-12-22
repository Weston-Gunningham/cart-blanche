const K = 'cart-blanche-1', A = ['Sir', 'Turbo', 'Lil', 'Captain', 'Doc', 'Mega', 'Cosmic', 'Salty'], B = ['Putts', 'Divot', 'Bogey', 'Fairway', 'Dimple', 'Caddy', 'Mulligan', 'Gimme'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const save = { name: `${pick(A)} ${pick(B)}`, paint: 0, hat: 0, ball: 0, tickets: 0, own: ['p0', 'h0', 'b0'], best: {}, sound: true, music: true, match: null, seen: {}, id: Array.from(crypto.getRandomValues(new Uint8Array(10)), (n) => 'abcdefghijklmnopqrstuvwxyz0123456789'[n % 36]).join('') };
try { const o = JSON.parse(localStorage.getItem(K) || 'null'); if (o && typeof o === 'object') Object.assign(save, o); } catch { /* private mode */ }
// One id per tab, so two tabs on one machine can play each other. A refresh keeps it.
try { const s = sessionStorage.getItem(K); if (s) save.id = s; else { save.id = Array.from(crypto.getRandomValues(new Uint8Array(10)), (n) => 'abcdefghijklmnopqrstuvwxyz0123456789'[n % 36]).join(''); sessionStorage.setItem(K, save.id); } } catch { /* private mode */ }
export const persist = () => { try { localStorage.setItem(K, JSON.stringify(save)); } catch { /* private mode */ } };
