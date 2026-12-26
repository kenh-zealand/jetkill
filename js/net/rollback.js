// rollback.js – rollback-netkode til 1 mod 1 (som i kampspil).
//
// Begge computere kører den samme deterministiske simulering. Det eneste der sendes, er
// tasternes tilstand for hvert tik. Egne taster bruges med DELAY tiks forsinkelse (udjævner
// netværket). Kendes modstanderens taster for et tik endnu ikke, gættes der på, at han
// stadig trykker det samme. Viser gættet sig forkert, spoles simuleringen tilbage til det tik,
// og der regnes forfra med de rigtige taster (højst MAX_ROLLBACK tiks; ellers venter spillet).
//
// Beskeder (JSON):
//   {t:'i', k, b, n}   taster b for tik k; n = afsenderens nuværende tik (til tidssynkronisering)
//   {t:'cs', k, h}     kontrolsum af tilstanden før tik k (k deleligt med 60, når alt er bekræftet)
//   {t:'sync', k, w}   fuld tilstand før tik k (værten sender, hvis gæsten melder ude af trit)
//   {t:'syncreq'}      gæsten beder om fuld tilstand
//   {t:'ping', ts} / {t:'pong', ts}   måling af svartid

import { stepWorld, cloneWorld, checksum } from '../sim/state.js';
import { DT } from '../sim/flight.js';

export const DELAY = 2;
export const MAX_ROLLBACK = 12;
const KEEP = 300;            // tiks historik (til resync)
const CS_EVERY = 60;
// hændelser der skal høres/ses, selv hvis de først opstår ved en omregning
const IMPORTANT = new Set(['kill', 'crash', 'collide', 'mhit', 'mlaunch', 'roundWin', 'roundDraw', 'matchEnd', 'round', 'go', 'count']);

export class NetSession {
  /**
   * world: startverdenen (ens på begge computere). local: 0 (vært) eller 1 (gæst).
   * send: (obj) => void sender en besked til den anden computer.
   */
  constructor(world, local, send) {
    this.world = world;
    this.local = local;
    this.remote = 1 - local;
    this.send = send;
    this.localIn = new Map();
    this.remoteIn = new Map();
    this.used = new Map();     // modstanderens taster, som simuleringen brugte (gæt eller kendt)
    this.snaps = new Map();    // tilstand før tik t
    this.played = new Map();   // tik -> hændelser der allerede er afspillet
    this.myCs = new Map();
    this.theirCs = new Map();
    this.start = world.tick;
    for (let t = this.start; t < this.start + DELAY; t++) {
      this.localIn.set(t, 0);
      this.remoteIn.set(t, 0);
    }
    this.confirmed = this.start + DELAY - 1; // højeste tik, hvor alle modstanderens taster op til er kendt
    this.rollFrom = Infinity;
    this.remoteTick = this.start;  // modstanderens tik ifølge seneste besked
    this.rtt = 0;
    this.lastRecv = 0;              // tid (ms) for seneste besked
    this.lastPing = 0;
    this.nextCs = this.start + CS_EVERY;
    this.desync = -1;               // tik hvor kontrolsummerne var forskellige
    this.stats = { rollbacks: 0, resimTicks: 0, maxDepth: 0, stalls: 0, syncs: 0 };
  }

  get tick() {
    return this.world.tick;
  }

  /** Må simuleringen gå et tik frem? (Ellers er vi for langt foran modstanderens taster.) */
  canAdvance() {
    return this.tick - this.confirmed <= MAX_ROLLBACK;
  }

  /** Hvor mange tiks vi er foran modstanderen (positivt = vi bør sætte farten lidt ned). */
  advantage() {
    return this.tick - (this.remoteTick + this.rtt / 2 / (DT * 1000));
  }

  /** Simuleringsfart: den der er foran, går lidt langsommere, så begge følges ad. */
  speed() {
    const a = this.advantage();
    return a > 2 ? 0.85 : a > 1 ? 0.95 : 1;
  }

  /** Modtag en besked fra den anden computer. */
  receive(m, now = 0) {
    this.lastRecv = now;
    switch (m.t) {
      case 'i': {
        if (this.remoteIn.has(m.k)) break;
        this.remoteIn.set(m.k, m.b | 0);
        if (typeof m.n === 'number' && m.n > this.remoteTick) this.remoteTick = m.n;
        while (this.remoteIn.has(this.confirmed + 1)) this.confirmed++;
        if (m.k < this.tick && this.used.get(m.k) !== (m.b | 0)) this.rollFrom = Math.min(this.rollFrom, m.k);
        break;
      }
      case 'cs':
        this.theirCs.set(m.k, m.h);
        this.compareCs(m.k);
        break;
      case 'ping':
        this.send({ t: 'pong', ts: m.ts });
        break;
      case 'pong':
        if (now && m.ts) this.rtt = this.rtt ? this.rtt * 0.8 + (now - m.ts) * 0.2 : now - m.ts;
        break;
      case 'syncreq':
        if (this.local === 0) this.sendSync();
        break;
      case 'sync':
        this.applySync(m);
        break;
    }
  }

  compareCs(k) {
    if (!this.myCs.has(k) || !this.theirCs.has(k)) return;
    if (this.myCs.get(k) !== this.theirCs.get(k) && this.desync < 0) {
      this.desync = k;
      console.warn(`Jetkill: ude af trit ved tik ${k}`);
      if (this.local === 1) this.send({ t: 'syncreq' });
      else this.sendSync();
    }
  }

  sendSync() {
    // seneste tilstand hvor alle taster er kendt
    const k = Math.min(this.confirmed + 1, this.tick);
    const w = this.snaps.get(k) || (k === this.tick ? this.world : null);
    if (!w) return;
    this.send({ t: 'sync', k, w: cloneWorld(w) });
    // start forfra med kontrolsummerne, så en senere fejl også opdages
    this.desync = -1;
    this.myCs.clear();
    this.theirCs.clear();
    this.nextCs = Math.ceil((k + 1) / CS_EVERY) * CS_EVERY;
    this.stats.syncs++;
  }

  applySync(m) {
    if (this.local === 0) return; // værten har altid ret
    const w = m.w;
    w.events = [];
    if (m.k >= this.tick) {
      // vi er bagud (eller lige ved): spring frem til værtens tilstand
      this.world = cloneWorld(w);
      this.snaps.clear();
      this.rollFrom = Infinity;
    } else {
      this.snaps.set(m.k, cloneWorld(w));
      this.rollFrom = Math.min(this.rollFrom, m.k);
    }
    this.desync = -1;
    this.myCs.clear();
    this.theirCs.clear();
    this.nextCs = Math.ceil((m.k + 1) / CS_EVERY) * CS_EVERY;
    this.stats.syncs++;
  }

  /** Regn ét tik. resim = omregning efter rollback. Returnerer de hændelser der skal afspilles. */
  simulate(resim) {
    const t = this.tick;
    this.snaps.set(t, cloneWorld(this.world));
    const mine = this.localIn.has(t) ? this.localIn.get(t) : 0;
    let theirs = this.remoteIn.get(t);
    if (theirs === undefined) theirs = this.remoteIn.get(this.confirmed) || 0; // gæt: samme som sidst
    this.used.set(t, theirs);
    const inputs = this.local === 0 ? [mine, theirs] : [theirs, mine];
    const events = stepWorld(this.world, inputs);
    const key = (e) => `${e.t}:${e.p === undefined ? '' : e.p}`;
    if (!resim) {
      this.played.set(t, new Set(events.map(key)));
      return events;
    }
    // ved omregning: kun vigtige hændelser, der ikke allerede er afspillet
    const seen = this.played.get(t) || new Set();
    const fresh = events.filter((e) => IMPORTANT.has(e.t) && !seen.has(key(e)));
    for (const e of fresh) seen.add(key(e));
    this.played.set(t, seen);
    return fresh;
  }

  /**
   * Gå ét tik frem med egne taster localBits. Returnerer hændelser, eller null hvis vi må vente
   * på modstanderen. now = tid i ms (til ping og svartid).
   */
  advance(localBits, now = 0) {
    // 1) ret gæt der viste sig forkerte
    const out = this.resolve();
    this.checksums();

    if (!this.canAdvance()) {
      this.stats.stalls++;
      if (now - this.lastPing > 500) this.ping(now);
      return out.length ? out : null;
    }

    // 2) egne taster til tik + DELAY
    const k = this.tick + DELAY;
    if (!this.localIn.has(k)) {
      this.localIn.set(k, localBits | 0);
      this.send({ t: 'i', k, b: localBits | 0, n: this.tick });
    }
    // 3) regn tikket
    out.push(...this.simulate(false));
    if (now - this.lastPing > 1000) this.ping(now);
    this.prune();
    return out;
  }

  /** Spol tilbage og regn forfra, hvis et gæt viste sig forkert. Returnerer nye hændelser. */
  resolve() {
    const out = [];
    if (this.rollFrom < this.tick) {
      const target = this.tick;
      const from = this.rollFrom;
      const snap = this.snaps.get(from);
      if (snap) {
        this.world = cloneWorld(snap);
        this.stats.rollbacks++;
        this.stats.resimTicks += target - from;
        this.stats.maxDepth = Math.max(this.stats.maxDepth, target - from);
        while (this.tick < target) out.push(...this.simulate(true));
      }
    }
    this.rollFrom = Infinity;
    return out;
  }

  ping(now) {
    this.lastPing = now;
    this.send({ t: 'ping', ts: now });
  }

  /** Send kontrolsum for tik, hvor alle taster før er kendt. */
  checksums() {
    while (this.nextCs <= this.confirmed + 1 && this.nextCs < this.tick) {
      const k = this.nextCs;
      const w = this.snaps.get(k);
      if (w) {
        const h = checksum(w);
        this.myCs.set(k, h);
        this.send({ t: 'cs', k, h });
        this.compareCs(k);
      }
      this.nextCs += CS_EVERY;
    }
  }

  prune() {
    const old = Math.min(this.confirmed, this.tick) - KEEP;
    if (old <= this.start) return;
    for (const m of [this.snaps, this.localIn, this.remoteIn, this.used, this.played]) {
      for (const k of m.keys()) if (k < old) m.delete(k);
    }
    for (const m of [this.myCs, this.theirCs]) for (const k of m.keys()) if (k < old) m.delete(k);
  }
}
