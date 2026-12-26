// music.js – tidstypisk baggrundsmusik, spillet live med WebAudio (egne kompositioner, ingen lydfiler).
//
// Hver æra har sit eget lille stykke:
//   ww1     militærmarch: piccolofløjte, lilletromme og "um-pa"-bas
//   ww2     swing: walking bass, blæserstød, ride-bækken med swing
//   korea   filmavis fra 50'erne: heroisk mol, pauker og messing
//   vietnam surfrock fra 60'erne: tremologuitar, rockbas og trommer
//   modern  synth: arpeggio, pulserende bas og fire-på-gulvet
//   sky     (menu og himmelbanen) roligt synthtæppe
// Noderne står som ottendedele pr. takt: "C5" = node, "-" = hold den forrige, "." = pause.

const SONGS = {
  sky: {
    bpm: 84, swing: 0, lead: 'soft', bass: 'pad', comp: 'pad', drums: null,
    prog: ['C', 'Am', 'F', 'G'],
    mel: ['E5 - - . G5 - - .', 'C5 - - . E5 - - .', 'A4 - - . C5 - D5 .', 'B4 - - . . . . .'],
  },
  ww1: {
    bpm: 112, swing: 0, lead: 'fife', bass: 'oompah', comp: null, drums: 'march',
    prog: ['C', 'C', 'G', 'G7', 'C', 'F', 'G7', 'C'],
    mel: [
      'G5 . E5 G5 C6 . G5 .', 'E5 F5 G5 E5 C5 . . .', 'D5 . B4 D5 G5 . F5 .', 'D5 E5 F5 D5 B4 . . .',
      'C5 E5 G5 C6 E6 . D6 C6', 'A5 . F5 A5 C6 . A5 .', 'G5 . F5 . D5 . B4 .', 'C5 . G4 . C5 . . .',
    ],
  },
  ww2: {
    bpm: 138, swing: 0.33, lead: 'brass', bass: 'walk', comp: 'stab', drums: 'swing',
    prog: ['F', 'D7', 'Gm7', 'C7', 'F', 'Bb', 'C7', 'F'],
    mel: [
      'A4 C5 . F5 - . E5 F5', 'F#5 . D5 . A4 - . .', 'G4 Bb4 . D5 F5 . D5 Bb4', 'C5 - . . E4 G4 Bb4 .',
      'A4 . C5 . F5 . A5 .', 'G5 F5 D5 Bb4 . . D5 .', 'C5 . E5 G5 - . Bb5 .', 'A5 - - . F5 . . .',
    ],
  },
  korea: {
    bpm: 100, swing: 0, lead: 'horn', bass: 'oompah', comp: 'brasspad', drums: 'newsreel',
    prog: ['Dm', 'Dm', 'Bb', 'C', 'Dm', 'Gm', 'A7', 'Dm'],
    mel: [
      'D5 . . A4 D5 . F5 .', 'E5 . D5 . A4 . . .', 'F5 . . D5 F5 . Bb5 .', 'G5 . F5 . E5 . . .',
      'A5 . . F5 D5 . A5 .', 'Bb5 . A5 G5 D5 . . .', 'E5 . C#5 . A4 . E5 .', 'D5 - - - . . . .',
    ],
  },
  vietnam: {
    bpm: 150, swing: 0, lead: 'twang', bass: 'root8', comp: 'chop', drums: 'rock',
    prog: ['Em', 'Em', 'G', 'A', 'Em', 'Em', 'C', 'B7'],
    mel: [
      'E5 . G5 . A5 . B5 .', 'B5 A5 G5 E5 . . D5 .', 'D5 . G5 . B5 . D6 .', 'C#6 B5 A5 . E5 . . .',
      'E5 . G5 . A5 . B5 .', 'D6 . B5 . G5 A5 B5 .', 'C6 . B5 . G5 . E5 .', 'D#5 . F#5 . B5 . . .',
    ],
  },
  modern: {
    bpm: 118, swing: 0, lead: 'synth', bass: 'pulse16', comp: 'arp', drums: 'synth',
    prog: ['Am', 'F', 'C', 'G', 'Am', 'F', 'G', 'E'],
    mel: [
      'A5 - . E5 . A5 . B5', 'C6 - . A5 . F5 . .', 'G5 - . E5 . G5 . C6', 'B5 - - . D6 . B5 .',
      'A5 - . E5 . A5 . B5', 'C6 . D6 . E6 . F6 .', 'E6 - . D6 . B5 . G5', 'G#5 - - . B5 . E6 .',
    ],
  },
};

// trommemønstre: 16 sekstendedele pr. takt (x = slag, o = svagt slag)
const DRUMS = {
  march: { k: 'x.......x.......', s: 'x..xo.x.x..xo.x.', h: '................' },
  swing: { k: 'o.......o.......', s: '....o.......o...', h: 'x...x.x.x...x.x.' },
  newsreel: { t: 'x.......x.......', s: '....x.......x.oo', h: 'o.o.o.o.o.o.o.o.' },
  rock: { k: 'x.....x.x.......', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' },
  synth: { k: 'x...x...x...x...', s: '....x.......x...', h: '..x...x...x...x.' },
};

const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midiOf = (n) => {
  const m = /^([A-G])(#|b)?(\d)$/.exec(n);
  return 12 * (+m[3] + 1) + SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
};
const freq = (midi) => 440 * Math.pow(2, (midi - 69) / 12);
/** Akkord, fx 'Gm7' -> grundtone (midi i oktav 3) og intervaller. */
function chord(name) {
  const m = /^([A-G])(#|b)?(m7|m|7)?$/.exec(name);
  const root = 48 + SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  const iv = { m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10] }[m[3]] || [0, 4, 7];
  return { root, iv };
}
const parsed = {};
function song(id) {
  if (parsed[id]) return parsed[id];
  const S = SONGS[id];
  const mel = S.mel.map((bar) => {
    const tok = bar.split(/\s+/);
    const out = [];
    tok.forEach((t, i) => {
      if (t === '-' || t === '.') return;
      let len = 1;
      while (tok[i + len] === '-') len++;
      out.push({ step: i * 2, midi: midiOf(t), len });
    });
    return out;
  });
  parsed[id] = { ...S, mel, chords: S.prog.map(chord) };
  return parsed[id];
}

export class Music {
  constructor(sfx) {
    this.sfx = sfx;
    this.id = null;
    this.bus = null;
    this.on = true;
    this.vol = 0.5; // 0..1 (indstillinger)
    this.timer = null;
  }

  get ctx() {
    return this.sfx.ctx;
  }

  /** Vælg stykke (eller null for stilhed). Skifter blødt. */
  set(id, quiet) {
    if (!this.ctx || !this.sfx.out) return;
    if (!this.on) id = null;
    const level = this.vol * (quiet ? 0.13 : 0.2);
    if (id === this.id) {
      if (this.bus) this.bus.gain.setTargetAtTime(level, this.ctx.currentTime, 0.4);
      return;
    }
    const t = this.ctx.currentTime;
    if (this.bus) {
      const old = this.bus;
      old.gain.setTargetAtTime(0, t, 0.35);
      setTimeout(() => old.disconnect(), 2500);
    }
    this.id = id;
    this.bus = null;
    if (!id || !SONGS[id]) return;
    this.bus = this.ctx.createGain();
    this.bus.gain.value = 0;
    this.bus.gain.setTargetAtTime(level, t, 0.5);
    this.bus.connect(this.sfx.out);
    this.song = song(id);
    this.step = 0;
    this.next = t + 0.15;
    if (!this.noise) {
      const n = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
      const d = n.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.noise = n;
    }
    if (!this.timer) this.timer = setInterval(() => this.schedule(), 40);
  }

  schedule() {
    if (!this.bus || !this.ctx) return;
    const S = this.song;
    const sd = 60 / S.bpm / 4; // sekstendedel
    while (this.next < this.ctx.currentTime + 0.25) {
      const bar = Math.floor(this.step / 16) % S.prog.length;
      const st = this.step % 16;
      // swing: ottendedelene på "og" (sekstendedel 2, 6, 10, 14) kommer lidt senere
      const t = this.next + (st % 4 === 2 ? S.swing * sd * 2 : 0);
      this.playStep(S, bar, st, t, sd);
      this.step++;
      this.next += sd;
    }
  }

  playStep(S, bar, st, t, sd) {
    const ch = S.chords[bar];
    const nextRoot = S.chords[(bar + 1) % S.chords.length].root;
    // melodi
    for (const n of S.mel[bar % S.mel.length]) if (n.step === st) this.lead(S.lead, freq(n.midi), t, n.len * 2 * sd * 0.92);
    // bas
    const b = ch.root - 12;
    switch (S.bass) {
      case 'oompah':
        if (st % 4 === 0) this.tone('triangle', freq(st % 8 === 0 ? b : b + 7), t, sd * 2.5, 0.5, 900);
        break;
      case 'walk':
        if (st % 4 === 0) {
          const k = st / 4;
          const m = k === 3 ? nextRoot - 12 - 1 : b + [0, ch.iv[1], 7][k];
          this.tone('triangle', freq(m), t, sd * 3.6, 0.55, 700);
        }
        break;
      case 'root8':
        if (st % 2 === 0) this.tone('sawtooth', freq(st === 12 ? b + 7 : b), t, sd * 1.7, 0.32, 520);
        break;
      case 'pulse16':
        this.tone('square', freq(b), t, sd * 0.8, 0.2, 420);
        break;
      case 'pad':
        if (st === 0) this.tone('sine', freq(b), t, sd * 15, 0.45, 600, 0.3);
        break;
    }
    // akkorder
    switch (S.comp) {
      case 'stab':
        if (st === 6 || st === 14) for (const i of ch.iv) this.tone('sawtooth', freq(ch.root + 12 + i), t, sd * 1.2, 0.08, 1500);
        break;
      case 'brasspad':
        if (st === 0) for (const i of ch.iv) this.tone('sawtooth', freq(ch.root + i), t, sd * 15, 0.06, 800, 0.25);
        break;
      case 'chop':
        if (st === 4 || st === 12) for (const i of ch.iv) this.tone('square', freq(ch.root + 12 + i), t, sd * 1.0, 0.06, 1800);
        break;
      case 'arp': {
        const iv = ch.iv;
        this.tone('square', freq(ch.root + 12 + iv[st % iv.length] + (st % 8 >= 4 ? 12 : 0)), t, sd * 0.7, 0.07, 2200);
        break;
      }
      case 'pad':
        if (st === 0) for (const i of ch.iv) this.tone('triangle', freq(ch.root + 12 + i), t, sd * 15.5, 0.11, 1200, 0.6);
        break;
    }
    // trommer
    const D = S.drums && DRUMS[S.drums];
    if (D) {
      const at = (p) => (p ? p[st] : '.');
      const v = (c) => (c === 'x' ? 1 : c === 'o' ? 0.45 : 0);
      if (v(at(D.k))) this.kick(t, v(at(D.k)));
      if (v(at(D.t))) this.timp(t, v(at(D.t)), freq(ch.root - 12));
      if (v(at(D.s))) this.snare(t, v(at(D.s)));
      if (v(at(D.h))) this.hat(t, v(at(D.h)), S.drums === 'swing');
    }
  }

  lead(kind, f, t, dur) {
    switch (kind) {
      case 'fife': // piccolofløjte: kantet tone med vibrato
        this.tone('square', f, t, dur, 0.13, 3500, 0.01, 5.5);
        break;
      case 'brass': // trompet/saxofon: savtak med filter der åbner
        this.tone('sawtooth', f, t, dur, 0.15, 2200, 0.03, 4.5);
        break;
      case 'horn':
        this.tone('sawtooth', f, t, dur, 0.15, 1300, 0.05, 4);
        break;
      case 'twang': // surfguitar: hurtigt anslag og tremolo
        this.tone('sawtooth', f, t, dur, 0.15, 2600, 0.005, 0, 9);
        break;
      case 'synth':
        this.tone('square', f, t, dur, 0.1, 2800, 0.01, 5);
        this.tone('sawtooth', f * 1.006, t, dur, 0.06, 2000, 0.01);
        break;
      default:
        this.tone('triangle', f, t, dur, 0.18, 2000, 0.15);
    }
  }

  /** Én tone: bølge, frekvens, start, varighed, styrke, lavpasfilter, anslag, vibrato (Hz), tremolo (Hz). */
  tone(type, f, t, dur, vol, cut = 2000, att = 0.01, vib = 0, trem = 0) {
    const c = this.ctx;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.value = f;
    const fl = c.createBiquadFilter();
    fl.type = 'lowpass';
    fl.frequency.value = cut;
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + att);
    g.gain.setTargetAtTime(vol * 0.7, t + att, dur * 0.4);
    g.gain.setTargetAtTime(0, t + dur, 0.04);
    o.connect(fl).connect(g).connect(this.bus);
    const extra = [];
    if (vib) {
      const l = c.createOscillator();
      const lg = c.createGain();
      l.frequency.value = vib;
      lg.gain.value = f * 0.008;
      l.connect(lg).connect(o.frequency);
      extra.push(l);
    }
    if (trem) {
      const l = c.createOscillator();
      const lg = c.createGain();
      l.frequency.value = trem;
      lg.gain.value = vol * 0.4;
      l.connect(lg).connect(g.gain);
      extra.push(l);
    }
    for (const x of [o, ...extra]) {
      x.start(t);
      x.stop(t + dur + 0.25);
    }
  }

  noiseHit(t, vol, type, fq, dec) {
    const c = this.ctx;
    const s = c.createBufferSource();
    s.buffer = this.noise;
    const fl = c.createBiquadFilter();
    fl.type = type;
    fl.frequency.value = fq;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dec);
    s.connect(fl).connect(g).connect(this.bus);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dec + 0.02);
  }

  kick(t, v) {
    const c = this.ctx;
    const o = c.createOscillator();
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    const g = c.createGain();
    g.gain.setValueAtTime(0.6 * v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    o.connect(g).connect(this.bus);
    o.start(t);
    o.stop(t + 0.3);
  }

  timp(t, v, f) {
    const c = this.ctx;
    const o = c.createOscillator();
    o.frequency.setValueAtTime(f * 1.05, t);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.1);
    const g = c.createGain();
    g.gain.setValueAtTime(0.5 * v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
    o.connect(g).connect(this.bus);
    o.start(t);
    o.stop(t + 0.75);
  }

  snare(t, v) {
    this.noiseHit(t, 0.3 * v, 'bandpass', 1800, 0.13);
  }

  hat(t, v, ride) {
    this.noiseHit(t, (ride ? 0.09 : 0.07) * v, 'highpass', ride ? 5000 : 7500, ride ? 0.18 : 0.04);
  }
}

export const MUSIC_IDS = Object.keys(SONGS);
