// sfx.js – lyd: lydfiler fra Juhani Junkala-biblioteket (CC0) og syntetiske advarsler.
//
// Hver spiller har sin egen "lydplads" med motor, efterbrænder, kanonløkke og alarm.
// På delt skærm panoreres spiller 1 til venstre og spiller 2 til højre.

const FILES = {
  prop: 'assets/sfx/motor-propel.wav',
  jet: 'assets/sfx/motor-jet.wav',
  'mg-let': 'assets/sfx/mg-let.wav',
  'mg-tung': 'assets/sfx/mg-tung.wav',
  'mg-gatling': 'assets/sfx/mg-gatling.wav',
  alarm: 'assets/sfx/alarm-skade.wav',
  boom: 'assets/sfx/eksplosion.ogg',
  boomAir: 'assets/sfx/eksplosion-luft.ogg',
  hit1: 'assets/sfx/traef1.ogg',
  hit2: 'assets/sfx/traef2.ogg',
  click: 'assets/sfx/klik-tom.ogg',
  count: 'assets/sfx/nedtaelling.ogg',
  go: 'assets/sfx/start.ogg',
  round: 'assets/sfx/runde-vundet.ogg',
  match: 'assets/sfx/kamp-vundet.ogg',
  move: 'assets/sfx/menu-flyt.ogg',
  select: 'assets/sfx/menu-vaelg.ogg',
  mlaunch: 'assets/sfx/missil-affyr.wav',
  mboom: 'assets/sfx/missil-eksplosion.wav',
  flare: 'assets/sfx/flare.wav',
  whistle: 'assets/sfx/bombe-floejt.ogg',
  flakGun: 'assets/sfx/flak-skud.ogg',
  shot: 'assets/sfx/skud-jord.ogg',
  flakBurst: 'assets/sfx/flak-brag.ogg',
  scream: 'assets/sfx/skrig.ogg', // læg din egen fil her for et andet skrig
};

const GUN_RATE = { 'mg-let': 0.9, 'mg-tung': 1.0, 'mg-gatling': 1.7 };

export class Sfx {
  constructor() {
    this.ctx = null;
    this.buffers = {};
    this.muted = false;
    this.slots = [];
    this.loading = null;
    this.vol = 1; // lydeffekternes styrke 0..1 (indstillinger)
  }

  /** Skal kaldes fra et tastetryk (browserens regler for autoplay). */
  start() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return this.loading;
    }
    const ctx = new AudioContext();
    this.ctx = ctx;
    // out = al lyd (M slår den fra), master = lydeffekter (musikken har sin egen kanal ind i out)
    this.out = ctx.createGain();
    this.out.gain.value = this.muted ? 0 : 1;
    this.out.connect(ctx.destination);
    this.master = ctx.createGain();
    this.master.gain.value = 0.7 * this.vol;
    this.master.connect(this.out);
    this.loading = Promise.all(
      Object.entries(FILES).map(async ([k, url]) => {
        try {
          const res = await fetch(url);
          this.buffers[k] = await ctx.decodeAudioData(await res.arrayBuffer());
        } catch (e) {
          console.warn('Kunne ikke hente lyd', url, e);
        }
      }),
    ).then(() => {
      this.slots = [this.buildSlot(), this.buildSlot()];
    });
    return this.loading;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.out) this.out.gain.setTargetAtTime(this.muted ? 0 : 1, this.ctx.currentTime, 0.02);
  }

  setVolume(v) {
    this.vol = v;
    if (this.master) this.master.gain.setTargetAtTime(0.7 * v, this.ctx.currentTime, 0.02);
  }

  loop(buf, dest) {
    if (!buf) return null;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const g = this.ctx.createGain();
    g.gain.value = 0;
    src.connect(g).connect(dest);
    src.start();
    return { src, g };
  }

  buildSlot() {
    const ctx = this.ctx;
    const pan = ctx.createStereoPanner();
    pan.connect(this.master);
    const slot = {
      pan,
      prop: this.loop(this.buffers.prop, pan),
      jet: this.loop(this.buffers.jet, pan),
      alarm: this.loop(this.buffers.alarm, pan),
      guns: {},
      nextBeep: 0,
    };
    for (const k of Object.keys(GUN_RATE)) slot.guns[k] = this.loop(this.buffers[k], pan);

    // efterbrænder: brun støj gennem lavpasfilter
    const len = ctx.sampleRate * 2;
    const nb = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = nb.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      d[i] = last * 3.5;
    }
    const ns = ctx.createBufferSource();
    ns.buffer = nb;
    ns.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 500;
    const ng = ctx.createGain();
    ng.gain.value = 0;
    ns.connect(lp).connect(ng).connect(pan);
    ns.start();
    slot.ab = { g: ng, lp };
    return slot;
  }

  /** Panorering: 0 = midt (flyvetest), ellers -0.45 / +0.45. */
  setPan(slotIdx, v) {
    const sl = this.slots[slotIdx];
    if (sl) sl.pan.pan.setTargetAtTime(v, this.ctx.currentTime, 0.05);
  }

  /** Opdatér motor, efterbrænder, kanoner og skadesalarm for en spiller hver frame. */
  update(slotIdx, pl, s, active, vol = 1) {
    const sl = this.slots[slotIdx];
    if (!sl) return;
    const t = this.ctx.currentTime;
    const on = active && s.alive && !s.dying;
    const mil = Math.min(1, s.thr);
    const vr = Math.min(1.2, s.v / pl.vmax);
    if (sl.prop) {
      // helikopteren bruger propellyden langsomt afspillet: dybt "vop-vop" fra rotoren
      const heli = pl.engine === 'heli';
      sl.prop.g.gain.setTargetAtTime(on && (pl.engine === 'prop' || heli) ? (heli ? 0.3 + mil * 0.15 : 0.16 + mil * 0.26) * vol : 0, t, 0.05);
      sl.prop.src.playbackRate.setTargetAtTime(heli ? 0.32 + mil * 0.12 : 0.55 + mil * 0.55 + vr * 0.35, t, 0.05);
    }
    if (sl.jet) {
      sl.jet.g.gain.setTargetAtTime(on && pl.engine === 'jet' ? (0.13 + mil * 0.22) * vol : 0, t, 0.05);
      sl.jet.src.playbackRate.setTargetAtTime(0.6 + mil * 0.5 + vr * 0.25, t, 0.08);
    }
    const abAmt = on && s.thr > 1 ? (s.thr - 1) / 0.25 : 0;
    sl.ab.g.gain.setTargetAtTime(abAmt * 0.5 * vol, t, 0.08);
    sl.ab.lp.frequency.setTargetAtTime(300 + abAmt * 900, t, 0.08);

    // kanonløkke: kører så længe der blev skudt for nylig
    if (s.firing > 0) sl.lastShot = t;
    const shooting = active && sl.lastShot && t - sl.lastShot < 0.06;
    for (const [k, node] of Object.entries(sl.guns)) {
      if (!node) continue;
      // GAU-8 (A-10): dybere og højere "BRRRT"
      const av = pl.gun && pl.gun.avenger;
      const want = shooting && pl.gun && pl.gun.sound === k ? (av ? 0.7 : 0.42) * vol : 0;
      node.g.gain.setTargetAtTime(want, t, want ? 0.005 : 0.03);
      node.src.playbackRate.value = av ? 1.15 : GUN_RATE[k];
    }

    // skadesalarm ved lavt helbred
    const low = active && s.alive && !s.dying && pl.hp && s.hp < pl.hp * 0.3;
    if (sl.alarm) sl.alarm.g.gain.setTargetAtTime(low ? 0.08 * vol : 0, t, 0.05);
  }

  silenceAll() {
    if (!this.ctx) return;
    this.slots.forEach((_, i) => this.update(i, { vmax: 1, engine: 'none', hp: 1 }, { alive: 0, thr: 0, v: 0, firing: 0, hp: 1 }, false));
  }

  play(name, vol = 1, rate = 1, pan = 0) {
    if (!this.ctx || !this.buffers[name]) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.buffers[name];
    src.playbackRate.value = rate;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    const p = this.ctx.createStereoPanner();
    p.pan.value = pan;
    src.connect(g).connect(p).connect(this.master);
    src.start();
  }

  /** Sus ved fladt sving: støj gennem et båndpasfilter, der glider ned. */
  whoosh(pan = 0) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.6);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.2;
    bp.frequency.setValueAtTime(2400, t);
    bp.frequency.exponentialRampToValueAtTime(500, t + 0.55);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.35, t + 0.12);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.58);
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    src.connect(bp).connect(g).connect(p).connect(this.master);
    src.start(t);
    src.stop(t + 0.6);
  }

  beep(freq, dur, vol = 0.15, pan = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'square';
    o.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.setValueAtTime(vol, t + dur * 0.8);
    g.gain.linearRampToValueAtTime(0, t + dur);
    const p = this.ctx.createStereoPanner();
    p.pan.value = pan;
    o.connect(g).connect(p).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.01);
  }

  /** Stall-advarsel: bipper hurtigere jo tættere på stall. level 0..1 (1 = staller). */
  stallWarning(slotIdx, level, pan = 0) {
    const sl = this.slots[slotIdx];
    if (!sl || level <= 0) return;
    const t = this.ctx.currentTime;
    if (t < sl.nextBeep) return;
    const interval = level >= 1 ? 0.12 : 0.45 - level * 0.3;
    this.beep(level >= 1 ? 1100 : 880, 0.06, 0.07, pan);
    sl.nextBeep = t + interval;
  }
}
