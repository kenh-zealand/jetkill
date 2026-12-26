// tones.js – syntetiske låse- og advarselslyde (WebAudio). Opdateres hver frame ud fra tilstanden.
//
//   IR-søger:   lav, brummende "growl", der bliver højere og lysere mens låsen bygges op,
//               og en ren, høj tone (ca. 1.150 Hz), når missilet er låst.
//   Radar:      tikker hurtigere og hurtigere mens låsen bygges op; låst = hurtig pulserende tone.
//   RWR:        (kun fly med radaradvarsel) enkelt blip når fjendens radar ser én, dobbeltblip ved lås,
//               vedvarende tone når et radarmissil er på vej.
//   Missil:     alle fly: skrigende vekseltone, der bliver hurtigere og højere jo tættere missilet er.

import { selectedMissile } from '../sim/missiles.js';

export class Tones {
  constructor(sfx) {
    this.sfx = sfx;
    this.slots = [];
  }

  build(slot) {
    const ctx = this.sfx.ctx;
    const out = slot.pan;
    const mk = (type) => {
      const o = ctx.createOscillator();
      o.type = type;
      const g = ctx.createGain();
      g.gain.value = 0;
      o.connect(g);
      o.start();
      return { o, g };
    };
    // growl: savtak gennem lavpas, amplitude moduleret af en hurtig LFO
    const growl = mk('sawtooth');
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1200;
    const trem = ctx.createGain();
    trem.gain.value = 0.5;
    const lfo = ctx.createOscillator();
    lfo.type = 'square';
    lfo.frequency.value = 14;
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = 0.5;
    lfo.connect(lfoDepth).connect(trem.gain);
    lfo.start();
    growl.g.connect(lp).connect(trem).connect(out);

    const lock = mk('sine');
    lock.o.frequency.value = 1150;
    lock.g.connect(out);
    const radar = mk('square');
    radar.o.frequency.value = 1750;
    const rlp = ctx.createBiquadFilter();
    rlp.type = 'lowpass';
    rlp.frequency.value = 3000;
    radar.g.connect(rlp).connect(out);
    const warn = mk('square');
    const wlp = ctx.createBiquadFilter();
    wlp.type = 'lowpass';
    wlp.frequency.value = 2600;
    warn.g.connect(wlp).connect(out);
    const rwr = mk('triangle');
    rwr.o.frequency.value = 1350;
    rwr.g.connect(out);
    return { growl, lp, lfo, lock, radar, warn, rwr, nextTick: 0, nextRwr: 0 };
  }

  silence(i) {
    const n = this.slots[i];
    if (!n) return;
    const t = this.sfx.ctx.currentTime;
    for (const k of ['growl', 'lock', 'radar', 'warn', 'rwr']) n[k].g.gain.setTargetAtTime(0, t, 0.02);
  }

  /** Opdatér lydene for spiller i (slot i). active = spillet kører. */
  update(i, pl, s, active, time) {
    const sfx = this.sfx;
    if (!sfx.ctx || !sfx.slots[i]) return;
    if (!this.slots[i]) this.slots[i] = this.build(sfx.slots[i]);
    const n = this.slots[i];
    const t = sfx.ctx.currentTime;
    const set = (node, v, tc = 0.015) => node.g.gain.setTargetAtTime(v, t, tc);
    if (!active || !s.alive || s.dying) {
      this.silence(i);
      return;
    }

    // ---- egen søger ----
    const def = selectedMissile(pl, s);
    const seeking = def && s.mslBtn;
    if (seeking && def.kind === 'ir') {
      if (s.locked) {
        set(n.growl, 0);
        set(n.lock, 0.11);
      } else {
        const f = s.seekTgt >= 0 ? 330 + 420 * s.seek : 300;
        n.growl.o.frequency.setTargetAtTime(f, t, 0.03);
        n.lfo.frequency.setTargetAtTime(s.seekTgt >= 0 ? 14 + 16 * s.seek : 9, t, 0.05);
        n.lp.frequency.setTargetAtTime(s.seekTgt >= 0 ? 1200 + 1800 * s.seek : 700, t, 0.05);
        set(n.growl, s.seekTgt >= 0 ? 0.05 + 0.06 * s.seek : 0.025);
        set(n.lock, 0);
      }
    } else {
      set(n.growl, 0);
      set(n.lock, 0);
    }
    if (seeking && (def.kind === 'radar' || def.kind === 'arm' || def.kind === 'atgm')) {
      if (s.locked) {
        // hurtig pulserende tone
        set(n.radar, Math.floor(time * 16) % 2 ? 0.05 : 0, 0.003);
      } else {
        set(n.radar, 0, 0.005);
        if ((s.seekTgt >= 0 || s.seekG >= 0) && t >= n.nextTick) {
          sfx.beep(1600, 0.025, 0.05, sfx.slots[i].pan.pan.value);
          n.nextTick = t + 0.35 - 0.28 * s.seek;
        }
      }
    } else set(n.radar, 0, 0.005);

    // ---- missil på vej mod mig ----
    if (s.mwarn > 0) {
      const close = Math.max(0, Math.min(1, 1 - s.mwarn / 1400));
      const rate = 3 + 15 * close;
      const hi = Math.floor(time * rate) % 2;
      n.warn.o.frequency.setTargetAtTime((hi ? 1250 : 850) * (1 + 0.35 * close), t, 0.004);
      set(n.warn, 0.045 + 0.06 * close, 0.01);
      set(n.rwr, 0);
      return;
    }
    set(n.warn, 0, 0.03);

    // ---- radaradvarsel (kun fly med RWR) ----
    if (!pl.rwr || !s.rwr) {
      set(n.rwr, 0);
      return;
    }
    if (s.rwr >= 3) {
      set(n.rwr, 0.06);
    } else {
      set(n.rwr, 0, 0.005);
      if (t >= n.nextRwr) {
        const pan = sfx.slots[i].pan.pan.value;
        if (s.rwr >= 2) {
          sfx.beep(1300, 0.04, 0.06, pan);
          setTimeout(() => sfx.beep(1300, 0.04, 0.06, pan), 80);
          n.nextRwr = t + 0.35;
        } else {
          sfx.beep(1000, 0.05, 0.045, pan);
          n.nextRwr = t + 1.4;
        }
      }
    }
  }
}
