// link.js – WebSocket-forbindelse til Jetkill-serveren (server.js): opret/deltag i et rum med kode.
//
// Serveren sender beskeder uændret videre til den anden spiller. Link skelner kun mellem
// serverens egne beskeder (rum, tilslutning, fejl) og spillets beskeder (onmsg).

const SERVER_MSG = new Set(['room', 'joined', 'peer-join', 'peer-leave', 'error']);

/** Adressen til serverens WebSocket ud fra sidens adresse. */
export function wsUrl(loc = location) {
  const base = loc.pathname.replace(/[^/]*$/, '');
  return `${loc.protocol === 'https:' ? 'wss' : 'ws'}://${loc.host}${base}ws`;
}

/** Spørg serveren om netværksspil er muligt (og computerens adresser). null = nej. */
export async function netInfo() {
  try {
    const res = await fetch('net-info', { cache: 'no-store' });
    if (!res.ok) return null;
    const j = await res.json();
    return j && j.server === 'jetkill' ? j : null;
  } catch (_) {
    return null;
  }
}

export class Link {
  constructor() {
    this.ws = null;
    this.state = 'idle'; // idle | connecting | waiting (vært uden gæst) | connected | left | error | closed
    this.role = null;    // 'host' | 'guest'
    this.code = '';
    this.error = '';
    this.onmsg = null;   // (msg) => void
    this.onstate = null; // (state) => void
  }

  setState(s, err) {
    this.state = s;
    if (err) this.error = err;
    if (this.onstate) this.onstate(s);
  }

  /** role 'host' opretter et rum; 'guest' deltager med code. */
  open(role, code, url = wsUrl()) {
    this.close();
    this.role = role;
    this.code = code || '';
    this.error = '';
    this.setState('connecting');
    let ws;
    try {
      ws = new WebSocket(url);
    } catch (e) {
      this.setState('error', 'KAN IKKE FORBINDE TIL SERVEREN');
      return;
    }
    this.ws = ws;
    ws.onopen = () => ws.send(JSON.stringify(role === 'host' ? { t: 'host' } : { t: 'join', code: this.code }));
    ws.onmessage = (ev) => {
      let m;
      try {
        m = JSON.parse(ev.data);
      } catch (_) {
        return;
      }
      if (!m || !SERVER_MSG.has(m.t)) {
        if (this.onmsg) this.onmsg(m);
        return;
      }
      if (m.t === 'room') {
        this.code = m.code;
        this.setState('waiting');
      } else if (m.t === 'joined' || m.t === 'peer-join') {
        this.setState('connected');
      } else if (m.t === 'peer-leave') {
        this.setState('left', 'MODSTANDEREN FORLOD KAMPEN');
      } else if (m.t === 'error') {
        this.setState('error', m.msg || 'FEJL');
      }
    };
    ws.onerror = () => {
      if (this.state === 'connecting') this.setState('error', 'KAN IKKE FORBINDE TIL SERVEREN');
    };
    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.ws = null;
      if (this.state === 'connected' || this.state === 'waiting' || this.state === 'connecting') this.setState('closed', 'FORBINDELSEN BLEV AFBRUDT');
    };
  }

  send(obj) {
    if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(obj));
  }

  close() {
    const ws = this.ws;
    this.ws = null;
    if (ws) {
      try {
        ws.close();
      } catch (_) { /* allerede lukket */ }
    }
    this.state = 'idle';
  }
}
