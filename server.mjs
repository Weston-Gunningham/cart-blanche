// Serves the game and relays messages between friends in the same room. Holds nothing on disk.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { fileURLToPath } from 'node:url'; import { WebSocketServer } from 'ws';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public'), PORT = +process.env.PORT || 8790, MAX = 4;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, r) => {
  let p; try { p = decodeURIComponent(new URL(q.url, 'http://x').pathname); } catch { r.writeHead(400).end(); return; }
  if (p === '/health') { r.writeHead(200).end('ok'); return; }
  if (p.endsWith('/')) p += 'index.html';
  const f = path.normalize(path.join(ROOT, p)); if (!f.startsWith(ROOT + path.sep)) { r.writeHead(403).end(); return; }
  fs.stat(f, (e, s) => {
    if (e || !s.isFile()) { r.writeHead(404, { 'content-type': 'text/plain' }).end('Not found'); return; }
    const x = path.extname(f), tag = `"${s.size.toString(36)}-${Math.round(s.mtimeMs).toString(36)}"`, h = { 'content-type': TYPES[x] || 'application/octet-stream', etag: tag, 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' };
    if (q.headers['if-none-match'] === tag) { r.writeHead(304, h).end(); return; }
    const gz = /gzip/.test(q.headers['accept-encoding'] || '') && /\.(js|css|html|json|svg)$/.test(f); if (gz) h['content-encoding'] = 'gzip';
    r.writeHead(200, h); if (q.method === 'HEAD') { r.end(); return; } const st = fs.createReadStream(f); st.on('error', () => r.destroy()); (gz ? st.pipe(zlib.createGzip()) : st).pipe(r);
  });
});
const rooms = new Map(), wss = new WebSocketServer({ server, path: '/ws', maxPayload: 16384 });
const send = (w, o) => { if (w.readyState === 1 && w.bufferedAmount < 1e6) w.send(JSON.stringify(o)); };
wss.on('connection', (w) => {
  if (wss.clients.size > 600) { w.close(1013); return; } setTimeout(() => { if (!w.room) w.terminate(); }, 15000).unref(); // no idle strangers
  w.alive = true; w.n = 0; w.t0 = Date.now(); w.on('pong', () => (w.alive = true)); w.on('error', () => {});
  w.on('message', (raw) => {
    const now = Date.now(); if (now - w.t0 > 1000) { w.t0 = now; w.n = 0; } if (++w.n > 90) return; // one phone sends about 15 a second
    let m; try { m = JSON.parse(raw); } catch { return; } if (!m || typeof m !== 'object') return;
    if (m.t === 'hi' && !w.room) {
      const code = String(m.room || '').toUpperCase(), id = String(m.id || ''); if (!/^[A-Z0-9]{4,6}$/.test(code) || !/^[a-z0-9]{6,16}$/.test(id)) return send(w, { t: 'no', why: 'bad' });
      let R = rooms.get(code); if (!R) { if (!m.make) return send(w, { t: 'no', why: 'missing' }); if (rooms.size > 5000) return send(w, { t: 'no', why: 'busy' }); rooms.set(code, (R = new Map())); }
      else if (m.make && !R.has(id)) return send(w, { t: 'no', why: 'taken' });
      const old = R.get(id); if (old && old !== w) { old.room = null; old.close(); } else if (!old && R.size >= MAX) return send(w, { t: 'no', why: 'full' });
      R.set(id, w); w.room = code; w.id = id; send(w, { t: 'in', ids: [...R.keys()] }); for (const [k, o] of R) if (k !== id) send(o, { t: 'join', id });
    } else if (m.t === 'bye') { leave(w); w.close(1000); }
    else if (m.t === 'm' && w.room) for (const [k, o] of rooms.get(w.room) || []) if (k !== w.id && (!m.to || m.to === k)) send(o, { t: 'm', f: w.id, d: m.d });
  });
  w.on('close', () => leave(w));
});
// Hosts can take 10 seconds to report a closed connection, so a leaving player also says 'bye'.
function leave(w) { const code = w.room, R = rooms.get(code); w.room = null; if (!R || R.get(w.id) !== w) return; R.delete(w.id); for (const o of R.values()) send(o, { t: 'left', id: w.id }); if (!R.size) setTimeout(() => { if (!R.size && rooms.get(code) === R) rooms.delete(code); }, 60000).unref(); }
setInterval(() => { for (const w of wss.clients) { if (!w.alive) { w.terminate(); continue; } w.alive = false; w.ping(); } }, 20000).unref();
// Outlive the host's proxy connections, and finish open requests when the host replaces this copy.
server.keepAliveTimeout = 120000; server.headersTimeout = 125000;
process.on('SIGTERM', () => { server.close(); for (const w of wss.clients) w.close(1012); setTimeout(() => process.exit(0), 5000).unref(); });
server.listen(PORT, () => console.log(`Cart Blanche on http://localhost:${PORT}`));
