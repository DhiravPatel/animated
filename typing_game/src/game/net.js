// Two-player rooms with no server of our own. The browsers talk directly over a WebRTC data
// channel; PeerJS's free public broker is only used to introduce them by room code.
const PREFIX = 'tr2p-v1-'; // keeps our short codes apart from other apps on the broker
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O, 1/I/L
export const CODE_LENGTH = 5;
const BEAT = 1000;
const LOST_AFTER = 12000;
const JOIN_TIMEOUT = 20000;

export const cleanCode = (s) =>
  String(s || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, CODE_LENGTH);

function newCode() {
  const r = crypto.getRandomValues(new Uint32Array(CODE_LENGTH));
  return Array.from(r, (n) => ALPHABET[n % ALPHABET.length]).join('');
}

const REASONS = {
  'peer-unavailable': 'No room with that code. Check it, and that your friend still has the room open.',
  'browser-incompatible': 'This browser cannot make a direct connection. Try a current Chrome, Edge, Firefox or Safari.',
  network: 'Could not reach the matchmaking service. Check your internet connection.',
  'server-error': 'The matchmaking service is not answering. Try again in a minute.',
  'socket-error': 'Could not reach the matchmaking service. Check your internet connection.',
  'socket-closed': 'Could not reach the matchmaking service. Check your internet connection.',
};

// Handlers: onOpen(code), onPeer(), onMessage(msg), onPeerGone(), onError(text)
export class Room {
  constructor(role, handlers) {
    this.role = role; // 'host' | 'guest'
    this.on = handlers;
    this.rtt = 0;
    this.closed = false;
    this.leave = () => this.close();
    window.addEventListener('pagehide', this.leave);
  }

  async open(code) {
    let Peer;
    try {
      ({ Peer } = await import('peerjs')); // loaded only when someone plays online
    } catch {
      return this._fail('network');
    }
    if (this.closed) return;
    this.code = this.role === 'host' ? newCode() : code;
    const peer = (this.peer = this.role === 'host' ? new Peer(PREFIX + this.code) : new Peer());
    peer.on('open', () => {
      if (this.closed || peer !== this.peer) return;
      if (this.role === 'host') return this.on.onOpen(this.code);
      if (this.conn) return; // the broker came back; the race link never needed it
      const conn = peer.connect(PREFIX + this.code, { reliable: true });
      this.joinTimer = setTimeout(() => {
        if (!this.ready) this._fail(null, 'Found the room but could not connect to it. One of your networks may be blocking direct connections; try another Wi-Fi or a phone hotspot.');
      }, JOIN_TIMEOUT);
      this._wire(conn);
    });
    peer.on('connection', (conn) => {
      if (this.role !== 'host' || this.conn) {
        // Already two drivers in here
        conn.on('open', () => {
          conn.send({ type: 'full' });
          setTimeout(() => conn.close(), 500);
        });
        return;
      }
      this._wire(conn);
    });
    // Losing the broker does not matter to a connected pair, but a host needs it to be found.
    peer.on('disconnected', () => {
      if (!this.closed && !peer.destroyed) setTimeout(() => !this.closed && !peer.destroyed && peer.disconnected && peer.reconnect(), 1500);
    });
    peer.on('error', (err) => {
      if (this.closed || peer !== this.peer) return;
      if (err.type === 'unavailable-id' && this.role === 'host' && !this.opened) {
        peer.destroy();
        this.open(); // code already taken: draw another
        return;
      }
      if (this.ready || (this.role === 'host' && err.type === 'peer-unavailable')) return;
      if (this.role === 'host' && this.opened) return; // the reconnect above deals with it
      this._fail(err.type);
    });
    peer.on('open', () => (this.opened = true));
  }

  _wire(conn) {
    this.conn = conn;
    const gone = () => {
      if (this.conn !== conn) return;
      this._drop();
      if (!this.closed) this.on.onPeerGone();
    };
    conn.on('open', () => {
      if (this.conn !== conn) return;
      clearTimeout(this.joinTimer);
      this.ready = true;
      this.heard = performance.now();
      this.beat = setInterval(() => {
        if (performance.now() - this.heard > LOST_AFTER) return gone();
        this.send({ type: 'ping', at: performance.now() });
      }, BEAT);
      this.send({ type: 'ping', at: performance.now() });
      this.on.onPeer();
    });
    conn.on('data', (msg) => {
      if (this.conn !== conn || !msg || typeof msg !== 'object') return;
      this.heard = performance.now();
      if (msg.type === 'ping') return this.send({ type: 'pong', at: msg.at });
      if (msg.type === 'pong') {
        const rtt = performance.now() - msg.at;
        if (rtt >= 0 && rtt < 5000) this.rtt = this.rtt ? this.rtt * 0.7 + rtt * 0.3 : rtt;
        return;
      }
      if (msg.type === 'full') return this._fail(null, 'That room already has two drivers.');
      this.on.onMessage(msg);
    });
    conn.on('close', gone);
    conn.on('error', gone);
  }

  _drop() {
    clearInterval(this.beat);
    clearTimeout(this.joinTimer);
    const c = this.conn;
    this.conn = null;
    this.ready = false;
    this.rtt = 0;
    c?.close();
  }

  _fail(type, text) {
    if (this.closed) return;
    this.close();
    this.on.onError(text || REASONS[type] || 'The connection failed. Try again.');
  }

  send(msg) {
    if (this.ready && this.conn?.open) this.conn.send(msg);
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    window.removeEventListener('pagehide', this.leave);
    this._drop();
    this.peer?.destroy();
  }
}

// ---------- everything a friend's browser sends is checked before it is used ----------

const num = (v, lo, hi) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo);

export const readDriver = (m) => ({
  name: String(m.name || '').trim().slice(0, 14) || 'Friend',
  color: String(m.color || ''),
  vehicle: String(m.vehicle || ''),
});

export const readStart = (m) => {
  const lengthChars = Math.round(num(m.lengthChars, 0, 1000));
  if (typeof m.text !== 'string' || lengthChars < 20 || m.text.length < lengthChars || m.text.length > 8000) return null;
  return { text: m.text, lengthChars };
};

export const readState = (m) => ({
  t: num(m.t, 0, 1e5),
  pos: num(m.pos, 0, 1e5),
  vel: num(m.vel, 0, 400),
  nitro: num(m.nitro, 0, 10),
  typed: num(m.typed, 0, 1e5),
  errors: num(m.errors, 0, 1e5),
  topVel: num(m.topVel, 0, 400),
  maxCombo: num(m.maxCombo, 0, 1e5),
  finish: Number.isFinite(m.finish) && m.finish > 0 ? m.finish : null,
});
