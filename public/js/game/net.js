// Online play. Every player streams one small "this is my whole state" object, so lost or late
// messages never matter. Works over this game's own server, or a Claude artifact's live room.
export const newCode = () => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ', v = crypto.getRandomValues(new Uint8Array(4)); return [...v].map((n) => A[n % 24]).join(''); };
export class Net {
  constructor(id) { this.id = id; this.peers = new Map(); this.code = null; this.up = false; this.on = {}; this.want = false; this.last = null; addEventListener('pagehide', () => this._bye()); }
  _bye() { if (this.ws?.readyState === 1) this.ws.send('{"t":"bye"}'); }
  get claude() { return !!window.claude?.use; }
  // resolves with '' or a reason: missing, full, taken, offline
  async join(code, make) {
    this.leave(); this.code = code; this.want = true; this.make = make;
    return this.claude ? this._room(code) : this._ws(code, make);
  }
  _seen(id, d) { let p = this.peers.get(id); const fresh = !p || p.gone; if (!p) this.peers.set(id, (p = { id })); p.d = d; p.t = performance.now(); p.gone = false; if (fresh) this.on.join?.(p); this.on.state?.(p); }
  _left(id) { const p = this.peers.get(id); if (p && !p.gone) { p.gone = true; this.on.left?.(p); } }
  // First connection resolves the promise; after that the socket quietly reconnects by itself.
  _ws(code, make) {
    return new Promise((ok) => {
      let settled = false; const fin = (r) => { if (settled) return; settled = true; clearTimeout(limit); if (r) this.want = false; ok(r); };
      const limit = setTimeout(() => fin('offline'), 60000); // a sleeping free server can take most of a minute to wake
      const open = (mk) => {
        if (!this.want || this.code !== code) return; let w; try { w = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`); } catch { return fin('offline'); } this.ws = w; let again = mk;
        w.onopen = () => w.send(JSON.stringify({ t: 'hi', room: code, id: this.id, make: mk }));
        w.onmessage = (e) => {
          if (this.ws !== w) return; let m; try { m = JSON.parse(e.data); } catch { return; }
          if (m.t === 'in') { this.up = true; fin(''); this.on.up?.(true); if (this.last) this.send(this.last); }
          else if (m.t === 'no') { if (!settled) return fin(m.why); again = m.why === 'missing'; } // room expired while away: open it again
          else if (m.t === 'join') { if (this.last) this.send(this.last); } else if (m.t === 'left') this._left(m.id);
          else if (m.t === 'm' && m.d && typeof m.d === 'object') this._seen(m.f, m.d);
        };
        w.onclose = () => { if (this.ws !== w) return; const was = this.up; this.up = false; if (was) this.on.up?.(false); if (this.want) setTimeout(() => open(settled ? (was ? false : again) : mk), settled ? 1500 : 2500); };
        w.onerror = () => {};
      }; open(make);
    });
  }
  async _room(code) {
    try {
      const room = await window.claude.use('room'); if (!room) return 'offline'; for (let i = 0; i < 60 && !room.connected(); i++) await new Promise((r) => setTimeout(r, 100)); if (!room.connected()) return 'offline';
      this.room = await room.join('cb-' + code.toLowerCase()); const R = this.room; this.up = true;
      R.onPeers((c) => { if (this.room !== R) return; for (const p of c.peers) if (!p.sameTab && p.kind === 'viewer' && p.presence?.s) this._seen(p.peer, p.presence.s); for (const p of c.left) this._left(p.peer); }, () => { this.up = false; this.on.up?.(false); });
      R.onConnection((u) => { if (this.room !== R) return; this.up = u; this.on.up?.(u); }); if (this.last) this.send(this.last); return '';
    } catch { this.want = false; return 'offline'; }
  }
  send(o) { this.last = o; if (!this.up) return; if (this.room) this.room.presence({ s: o }).catch(() => {}); else if (this.ws?.readyState === 1 && this.ws.bufferedAmount < 65536) this.ws.send(JSON.stringify({ t: 'm', d: o })); }
  leave() { this.want = false; this._bye(); this.up = false; this.retry = false; const w = this.ws, r = this.room; this.ws = this.room = null; if (w) w.close(); if (r) r.leave().catch(() => {}); this.peers.clear(); this.code = null; this.last = null; }
}
