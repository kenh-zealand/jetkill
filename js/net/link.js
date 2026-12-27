// link.js – forbindelsen mellem de to spillere i netværksduel: opret/deltag i en kamp med en kode.
//
// To måder (samme beskeder, samme koder):
//  1. Over internettet (standard): WebRTC direkte mellem de to browsere via PeerJS, som Robotjagt.
//     PeerJS' gratis offentlige server bruges kun til at de to finder hinanden; selve kampen går
//     direkte mellem browserne. Virker på keha.dk/jetkill og lokalt, også på hver sit netværk.
//  2. Reserve: WebSocket til Jetkill-serveren (server.js), som sender beskederne videre. Bruges, hvis
//     PeerJS ikke kan hentes (ingen internetforbindelse), og når der gives en server-adresse (test).
//
// Link skelner kun mellem forbindelsens egne beskeder (rum, tilslutning, fejl) og spillets beskeder (onmsg).

const SERVER_MSG = new Set(['room', 'joined', 'peer-join', 'peer-leave', 'error']);
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // samme som server.js (ingen I/O)
const PEER_PREFIX = 'jetkill-duel-v1-';
const PEERJS_SRC = ['https://unpkg.com/peerjs@1.5.5/dist/peerjs.min.js', 'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js'];

/** Adressen til serverens WebSocket ud fra sidens adresse. */
export function wsUrl(loc = location) {
  const base = loc.pathname.replace(/[^/]*$/, '');
  return `${loc.protocol === 'https:' ? 'wss' : 'ws'}://${loc.host}${base}ws`;
}

/** Spørg Jetkill-serveren om dens adresser på netværket. null = spillet kører ikke på Jetkill-serveren. */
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

/** Henter PeerJS (én gang). Afvises, hvis det ikke kan hentes. */
let peerjsLoad = null;
function loadPeerJS() {
  if (typeof window === 'undefined') return Promise.reject(new Error('ingen browser'));
  if (window.Peer) return Promise.resolve();
  if (!peerjsLoad) {
    peerjsLoad = PEERJS_SRC.reduce((pr, src) => pr.catch(() => new Promise((ok, fail) => {
      const el = document.createElement('script');
      el.src = src;
      el.onload = () => (window.Peer ? ok() : fail());
      el.onerror = fail;
      document.head.appendChild(el);
    })), Promise.reject());
    peerjsLoad.catch(() => { peerjsLoad = null; });
  }
  return peerjsLoad;
}

function newCode() {
  let c = '';
  const r = new Uint32Array(4);
  crypto.getRandomValues(r);
  for (let i = 0; i < 4; i++) c += CODE_ALPHABET[r[i] % CODE_ALPHABET.length];
  return c;
}

export class Link {
  constructor() {
    this.ws = null;
    this.peer = null;    // PeerJS (over internettet)
    this.conn = null;    // PeerJS-forbindelsen til modstanderen
    this.gen = 0;        // tæller op ved hver open/close, så gamle tilbagekald ignoreres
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

  /**
   * role 'host' opretter en kamp; 'guest' deltager med code.
   * Uden url: over internettet med PeerJS (reserve: Jetkill-serveren). Med url: kun Jetkill-serveren.
   */
  open(role, code, url) {
    this.close();
    this.role = role;
    this.code = code || '';
    this.error = '';
    this.setState('connecting');
    const gen = ++this.gen;
    if (url) return this.openWs(role, url);
    loadPeerJS().then(
      () => { if (gen === this.gen) this.openPeer(role); },
      async () => {
        if (gen !== this.gen) return;
        // ingen internetforbindelse: prøv Jetkill-serveren, hvis spillet kører på den
        if (await netInfo()) { if (gen === this.gen) this.openWs(role, wsUrl()); }
        else if (gen === this.gen) this.setState('error', 'INGEN INTERNETFORBINDELSE');
      },
    );
  }

  /** Forbindelsens egne beskeder (samme som server.js sender). */
  control(m) {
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
  }

  receive(text) {
    let m;
    try {
      m = JSON.parse(text);
    } catch (_) {
      return;
    }
    if (!m) return;
    if (SERVER_MSG.has(m.t)) this.control(m);
    else if (this.onmsg) this.onmsg(m);
  }

  // ---------- over internettet: PeerJS (WebRTC) ----------
  openPeer(role, tries = 0) {
    const gen = this.gen;
    const Peer = window.Peer;
    const code = role === 'host' ? newCode() : this.code.toUpperCase().trim();
    const peer = role === 'host' ? new Peer(PEER_PREFIX + code, { debug: 0 }) : new Peer(undefined, { debug: 0 });
    this.peer = peer;
    const alive = () => gen === this.gen && this.peer === peer;
    peer.on('error', (e) => {
      if (!alive()) return;
      const type = e && e.type;
      if (type === 'unavailable-id' && role === 'host' && tries < 5) {
        // koden er i brug: prøv en ny
        try { peer.destroy(); } catch (_) { /* lukket */ }
        this.openPeer(role, tries + 1);
        return;
      }
      if (this.state === 'connected') return; // forbindelsen til mæglerserveren betyder ikke noget nu
      if (type === 'peer-unavailable') this.setState('error', 'UKENDT KODE');
      else if (type === 'browser-incompatible') this.setState('error', 'BROWSEREN KAN IKKE SPILLE OVER NETVÆRK');
      else if (type === 'network' || type === 'server-error' || type === 'socket-error' || type === 'socket-closed') this.setState('error', 'KAN IKKE NÅ FORBINDELSESSERVEREN');
      else this.setState('error', 'FORBINDELSEN MISLYKKEDES');
    });
    peer.on('disconnected', () => {
      // mister forbindelsen til mæglerserveren, mens der ventes: genopret, så gæsten kan finde os
      if (alive() && this.state === 'waiting') try { peer.reconnect(); } catch (_) { /* prøver igen senere */ }
    });
    if (role === 'host') {
      peer.on('open', () => {
        if (!alive()) return;
        this.control({ t: 'room', code });
      });
      peer.on('connection', (conn) => {
        if (!alive()) return;
        if (this.conn) {
          // der er allerede en modstander
          conn.on('open', () => {
            conn.send(JSON.stringify({ t: 'error', code: 'full', msg: 'KAMPEN ER FULD' }));
            setTimeout(() => conn.close(), 500);
          });
          return;
        }
        this.useConn(conn, () => this.control({ t: 'peer-join' }));
      });
    } else {
      peer.on('open', () => {
        if (!alive()) return;
        const conn = peer.connect(PEER_PREFIX + code, { reliable: true });
        this.useConn(conn, () => this.control({ t: 'joined', code }));
        // svarer værten ikke, er koden nok forkert (eller værten bag en meget stram firewall)
        setTimeout(() => {
          if (alive() && this.state === 'connecting') this.setState('error', 'INTET SVAR - TJEK KODEN');
        }, 15000);
      });
    }
  }

  useConn(conn, onOpen) {
    const gen = this.gen;
    this.conn = conn;
    const alive = () => gen === this.gen && this.conn === conn;
    conn.on('open', () => { if (alive()) onOpen(); });
    conn.on('data', (d) => { if (alive()) this.receive(typeof d === 'string' ? d : String(d)); });
    conn.on('close', () => {
      if (!alive()) return;
      this.conn = null;
      if (this.state === 'connected') this.setState('left', 'MODSTANDEREN FORLOD KAMPEN');
      else if (this.state === 'connecting') this.setState('error', 'FORBINDELSEN MISLYKKEDES');
    });
    conn.on('error', () => {
      if (alive() && this.state === 'connecting') this.setState('error', 'FORBINDELSEN MISLYKKEDES');
    });
  }

  // ---------- reserve: Jetkill-serveren (WebSocket) ----------
  openWs(role, url) {
    let ws;
    try {
      ws = new WebSocket(url);
    } catch (e) {
      this.setState('error', 'KAN IKKE FORBINDE TIL SERVEREN');
      return;
    }
    this.ws = ws;
    ws.onopen = () => ws.send(JSON.stringify(role === 'host' ? { t: 'host' } : { t: 'join', code: this.code }));
    ws.onmessage = (ev) => this.receive(ev.data);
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
    if (this.conn) {
      if (this.conn.open) try { this.conn.send(JSON.stringify(obj)); } catch (_) { /* lukker */ }
    } else if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(obj));
  }

  close() {
    this.gen++;
    const conn = this.conn;
    const peer = this.peer;
    this.conn = null;
    this.peer = null;
    if (conn) try { conn.close(); } catch (_) { /* lukket */ }
    // lidt senere, så en sidste besked ("bye") når frem
    if (peer) setTimeout(() => { try { peer.destroy(); } catch (_) { /* lukket */ } }, 300);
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
