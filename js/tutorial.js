// tutorial.js – "Lær at flyve": en guidet flyvetur i F-16 med et målfly, trin for trin.
//
// Hvert trin har en forklaring, de taster der skal bruges, og en betingelse, der tjekkes hvert tik
// ud fra flyets tilstand og hændelserne. Når betingelsen er opfyldt, vises "GODT!", og næste trin
// starter. N springer et trin over. Tutorialen kører i flyvetest-verdenen (ikke over netværk), så
// den må gerne flytte målflyet og sende et øvemissil afsted.

import { cosT, sinT } from './sim/fixedmath.js';
import { missileIndex } from './data/missiles.js';
import { WORLD_W, HELI_GROUND } from './sim/flight.js';

export const TUTORIAL_PLANE = 'f16';
export const TUTORIAL_HELI = 'ah64';
export const TUTORIAL_HELI_TARGET = 'mi24'; // et langsomt mål, som en helikopter kan følge

/** Flyt målflyet ind foran spilleren, så det er let at ramme. */
function targetAhead(world, dist, y) {
  const s = world.players[0].s;
  const t = world.players[1].s;
  const dir = cosT(s.a) >= 0 ? 1 : -1;
  t.alive = 1;
  t.dying = 0;
  t.hp = 110;
  let x = s.x + dir * dist;
  x -= Math.floor(x / WORLD_W) * WORLD_W;
  t.x = x;
  t.y = y !== undefined ? y : s.y;
  t.a = dir > 0 ? 0 : 0.5;
  t.inv = dir > 0 ? 0 : 1;
  t.v = 170;
  t.thr = 0.55;
  t.vx = dir * t.v;
  t.vy = 0;
}

/** Send et gammelt IR-missil (let at narre) mod spilleren bagfra. */
function enemyMissile(world) {
  const s = world.players[0].s;
  const dir = cosT(s.a) >= 0 ? 1 : -1;
  let x = s.x - dir * 650;
  x -= Math.floor(x / WORLD_W) * WORLD_W;
  world.missiles.push({
    id: world.nextId++, type: missileIndex('aim9b'), owner: 1, tgt: 0, decoy: -1,
    x, y: s.y - 40, a: dir > 0 ? 0 : 0.5, v: 420, t: 0.3,
    lx: s.x, ly: s.y, lvx: s.vx, lvy: s.vy, active: 1, lit: 0, notchT: 0, w: 0, los: dir > 0 ? 0 : 0.5, near: 0,
  });
  world.events.push({ t: 'mlaunch', p: 1, tgt: 0, kind: 'ir' });
}

// Trin: title, lines (forklaring), keys (taster), start(world, T) og done(world, T, events) -> true
const STEPS = [
  {
    title: 'VELKOMMEN TIL JETKILL',
    lines: ['DU FLYVER EN F-16. FLYET FLYVER ALTID DERHEN, NÆSEN PEGER.', 'TRÆK NÆSEN OP OG STIG 150 PX.'],
    keys: 'W = TRÆK OP',
    start: (w, T) => { T.y0 = w.players[0].s.y; },
    done: (w, T) => w.players[0].s.y > T.y0 + 150,
  },
  {
    title: 'DYK',
    lines: ['SKUB NÆSEN NED OG DYK 150 PX.', 'PAS PÅ JORDEN. HØJDEN STÅR NEDERST TIL VENSTRE.'],
    keys: 'S = SKUB NED',
    start: (w, T) => { T.y0 = w.players[0].s.y; },
    done: (w, T) => w.players[0].s.y < T.y0 - 150,
  },
  {
    title: 'VEND OM',
    lines: ['TRÆK HELE VEJEN OP OG OVER TOPPEN, TIL DU FLYVER DEN ANDEN VEJ.', 'NU ER DU PÅ RYGGEN: TRYK Q FOR AT RULLE PÅ RET KØL (IMMELMANN).'],
    keys: 'HOLD W ... SLIP OG TRYK Q',
    start: (w, T) => { T.dir = cosT(w.players[0].s.a) >= 0 ? 1 : -1; },
    done: (w, T) => (cosT(w.players[0].s.a) >= 0 ? 1 : -1) !== T.dir && Math.abs(sinT(w.players[0].s.a)) < 0.3,
  },
  {
    title: 'FULD GAS',
    lines: ['SIDETASTERNE STYRER GASSEN. HOLD TASTEN I FLYVERETNINGEN = MERE GAS.', 'DOBBELTKLIK I FLYVERETNINGEN = FULD GAS MED EFTERBRÆNDER.'],
    keys: 'HOLD ELLER DOBBELTKLIK A / D (SAMME VEJ SOM DU FLYVER)',
    done: (w) => w.players[0].s.thr > 1.15,
  },
  {
    title: 'GAS NED OG LUFTBREMSE',
    lines: ['HOLD SIDETASTEN MOD FLYVERETNINGEN = MINDRE GAS. HOLD VIDERE I TOMGANG', '= LUFTBREMSE. BREMS NED UNDER 160 FART. (R OG F VIRKER OGSÅ.)'],
    keys: 'HOLD A / D (MOD FLYVERETNINGEN)',
    done: (w) => w.players[0].s.v < 160,
  },
  {
    title: 'STALL',
    lines: ['FOR LAV FART = STALL: NÆSEN FALDER, OG FLYET KAN IKKE STYRES.', 'FLYV STEJLT OPAD I TOMGANG TIL DU STALLER. RET OP VED AT DYKKE OG GIVE GAS.'],
    keys: 'W + F (FREMKALD STALL)   S + R (RET OP)',
    start: (w, T) => { T.stalled = false; },
    done: (w, T, ev) => {
      const s = w.players[0].s;
      if (ev.some((e) => e.t === 'stall' && e.p === 0) || s.stall) T.stalled = true;
      return T.stalled && !s.stall && s.v > 140;
    },
  },
  {
    title: 'FLADT SVING',
    lines: ['DOBBELTKLIK MOD FLYVERETNINGEN = FLADT SVING: FLYET VENDER I SAMME HØJDE.', 'DET KOSTER FART, OG DU KAN IKKE SKYDE IMENS. JETFLY SVINGER BREDT.'],
    keys: 'DOBBELTKLIK A ELLER D (MOD FLYVERETNINGEN)',
    done: (w, T, ev) => ev.some((e) => e.t === 'flat' && e.p === 0),
  },
  {
    title: 'HALVRUL',
    lines: ['HALVRUL VENDER FLYET OM PÅ RYGGEN. NU DREJER TRÆK DEN ANDEN VEJ.', 'RUL OM PÅ RYGGEN OG TILBAGE IGEN.'],
    keys: 'Q = HALVRUL',
    start: (w, T) => { T.n = 0; T.inv = w.players[0].s.inv; },
    done: (w, T) => {
      const s = w.players[0].s;
      if (s.inv !== T.inv) { T.n++; T.inv = s.inv; }
      return T.n >= 2 && s.roll <= 0;
    },
  },
  {
    title: 'KANONEN',
    lines: ['MÅLFLYET (ORANGE) ER LIGE FORAN DIG. SIGT MED NÆSEN OG SKYD.', 'SIGTEKORSET VISER HVOR SKUDDENE RAMMER. RAM DET 5 GANGE.'],
    keys: 'MELLEMRUM = SKYD',
    start: (w, T) => { T.n = 0; targetAhead(w, 260); },
    done: (w, T, ev) => {
      T.n += ev.filter((e) => e.t === 'hit' && e.by === 0).length;
      return T.n >= 5;
    },
  },
  {
    title: 'IR-MISSIL',
    lines: ['HOLD MISSILTASTEN. SØGEREN BRUMMER, OG FIRKANTEN STRAMMES OM MÅLET.', 'VED LÅST BLIVER TONEN HØJ OG FAST. SLIP TASTEN FOR AT AFFYRE.'],
    keys: 'HOLD X ... SLIP VED LÅST',
    start: (w) => targetAhead(w, 550),
    done: (w, T, ev) => ev.some((e) => e.t === 'mlaunch' && e.p === 0),
  },
  {
    title: 'SKIFT MISSIL',
    lines: ['F-16 HAR OGSÅ RADARMISSILER (AIM-120): LÆNGERE RÆKKEVIDDE, LANGSOMMERE LÅS.', 'SKIFT MISSILTYPE. VALGET STÅR NEDERST TIL HØJRE.'],
    keys: 'C = SKIFT MISSIL',
    start: (w, T) => { T.m = w.players[0].s.msel; },
    done: (w, T) => w.players[0].s.msel !== T.m,
  },
  {
    title: 'RADARMISSIL',
    lines: ['LÅS MED RADAREN OG AFFYR. RADAREN TIKKER, MENS DEN SØGER.', 'MÅLET FÅR ADVARSEL PÅ SIN RADARADVARSEL (RWR).'],
    keys: 'HOLD X ... SLIP VED LÅST',
    start: (w) => { const s = w.players[0].s; if (s.m1 <= 0) s.m1 = 2; s.msel = 1; targetAhead(w, 900); },
    done: (w, T, ev) => ev.some((e) => e.t === 'mlaunch' && e.p === 0),
  },
  {
    title: 'MISSIL PÅ VEJ!',
    lines: ['ET IR-MISSIL JAGTER DIG. DU HØRER ADVARSLEN, OG EN RØD PIL VISER HVORFRA.', 'SKYD FLARES OG TAG GASSEN AF (MINDRE VARME). SVING HÅRDT, NÅR DET ER TÆT PÅ.'],
    keys: 'V = FLARES + CHAFF    F = GAS NED    W/S = SVING',
    start: (w, T) => {
      const s = w.players[0].s;
      if (s.flares < 6) s.flares = 6;
      if (s.chaff < 6) s.chaff = 6;
      T.hit = false;
      T.wait = 0.8;
    },
    tick: (w, T) => {
      if (T.wait > 0) { T.wait -= 1 / 60; if (T.wait <= 0) enemyMissile(w); }
    },
    done: (w, T, ev) => {
      if (ev.some((e) => (e.t === 'mhit' || e.t === 'kill') && e.p === 0)) T.hit = true;
      if (T.wait > 0) return false;
      if (T.hit) {
        // ramt: prøv igen
        const s = w.players[0].s;
        if (s.alive && !s.dying) { T.hit = false; T.wait = 1.5; T.again = true; }
        return false;
      }
      return !w.missiles.some((m) => m.owner === 1);
    },
  },
  {
    title: 'SKYD DET NED',
    lines: ['BRUG DET HELE: KANON OG MISSILER. MÅLFLYET FLYVER SIN VEJ, SÅ FIND DET', 'MED PILEN VED SKÆRMKANTEN OG MINIKORTET ØVERST.'],
    keys: 'MELLEMRUM = SKYD    X = MISSIL',
    start: (w) => {
      const s = w.players[0].s;
      s.m0 = Math.max(s.m0, 2);
      s.m1 = Math.max(s.m1, 2);
      s.ammo = Math.max(s.ammo || 0, 150);
      targetAhead(w, 700);
    },
    done: (w, T, ev) => ev.some((e) => e.t === 'kill' && e.p === 1) || !!w.players[1].s.dying,
  },
  {
    title: 'TUTORIAL GENNEMFØRT!',
    lines: ['NU KAN DU DET VIGTIGSTE. PRØV DE ANDRE 24 FLY I FLYVETEST,', 'ELLER UDFORDR EN VEN I DUEL. TRYK BACKSPACE FOR AT GÅ TIL MENUEN.'],
    keys: 'BACKSPACE = MENU',
    done: () => false,
  },
];

// ---------- helikopteren: sin egen styring ----------
const face = (s) => (s.inv ? -1 : 1);
export const HELI_STEPS = [
  {
    title: 'HELIKOPTEREN',
    lines: ['EN HELIKOPTER STYRES IKKE SOM ET FLY. PILENE VIRKER PÅ SKÆRMEN.', 'HOLD ↑ FOR AT STIGE. SLIP, OG DEN SVÆVER I SAMME HØJDE. STIG 80 PX.'],
    keys: '↑ / W = STIG',
    start: (w, T) => { T.y0 = w.players[0].s.y; },
    done: (w, T) => w.players[0].s.y > T.y0 + 80,
  },
  {
    title: 'FLYV FREM',
    lines: ['→ OG ← FLYVER DEN VEJ. NÆSEN TIPPER NED, NÅR DEN TRÆKKER FREMAD.', 'FLYV 300 PX TIL SIDEN.'],
    keys: '→ / D ELLER ← / A',
    start: (w, T) => { T.x0 = w.players[0].s.x; },
    done: (w, T) => {
      let dx = w.players[0].s.x - T.x0;
      dx -= Math.round(dx / WORLD_W) * WORLD_W;
      return Math.abs(dx) > 300;
    },
  },
  {
    title: 'BREMS OG SVÆV',
    lines: ['SLIP PILETASTEN: HELIKOPTEREN BREMSER SELV OP OG BLIVER HÆNGENDE.', 'STÅ HELT STILLE I LUFTEN.'],
    keys: 'SLIP ALLE PILE',
    start: (w, T) => { T.t = 0; },
    done: (w, T) => {
      const s = w.players[0].s;
      T.t = Math.abs(s.vx) < 6 && Math.abs(s.vy) < 6 ? T.t + 1 / 60 : 0;
      return T.t > 0.5;
    },
  },
  {
    title: 'VEND OM',
    lines: ['HOLD PILEN DEN ANDEN VEJ. HELIKOPTEREN BREMSER, DREJER SELV RUNDT', 'OG FLYVER DEN NYE VEJ.'],
    keys: 'HOLD PILEN BAGUD',
    start: (w, T) => { T.f = face(w.players[0].s); },
    done: (w, T) => {
      const s = w.players[0].s;
      return face(s) !== T.f && s.vx * face(s) > 60;
    },
  },
  {
    title: 'VEND PÅ STEDET',
    lines: ['TRYK Q (UDEN PILETAST): HELIKOPTEREN DREJER RUNDT PÅ STEDET.', 'BRUG DET TIL HURTIGT AT SIGTE DEN ANDEN VEJ.'],
    keys: 'Q = VEND',
    done: (w, T, ev) => ev.some((e) => e.t === 'flat' && e.p === 0) && Math.abs(w.players[0].s.vx) < 50,
  },
  {
    title: 'FLYV BAGLÆNS',
    lines: ['HOLD Q OG HOLD PILEN BAGUD: HELIKOPTEREN FLYVER BAGLÆNS (LANGSOMT)', 'OG BLIVER VED MED AT SIGTE FREMAD. GODT, NÅR NOGEN JAGTER DIG.'],
    keys: 'HOLD Q + PIL BAGUD',
    done: (w) => {
      const s = w.players[0].s;
      return s.vx * face(s) < -30;
    },
  },
  {
    title: 'SIGT MED NÆSEN',
    lines: ['R OG F VIPPER NÆSEN OP OG NED. MISSILER OG RAKETTER FLYVER DERHEN,', 'NÆSEN PEGER, OG TÅRNKANONEN FØLGER MED. VIP NÆSEN OP OG SÅ NED.'],
    keys: 'R = NÆSE OP    F = NÆSE NED',
    start: (w, T) => { T.up = false; },
    done: (w, T) => {
      const s = w.players[0].s;
      if (s.trim > 0.04) T.up = true;
      return T.up && s.trim < -0.04;
    },
  },
  {
    title: 'TÅRNKANONEN',
    lines: ['KANONEN SIDDER I ET TÅRN OG SIGTER SELV EFTER FJENDER FORAN DIG.', 'VIP NÆSEN LIGE (R/F) OG SKYD PÅ MÅLFLYET. RAM DET 5 GANGE.'],
    keys: 'MELLEMRUM = SKYD',
    start: (w, T) => { T.n = 0; targetAhead(w, 240); slowTarget(w); },
    done: (w, T, ev) => {
      T.n += ev.filter((e) => e.t === 'hit' && e.by === 0).length;
      return T.n >= 5;
    },
  },
  {
    title: 'RAKETTER',
    lines: ['APACHEN HAR HELLFIRE MOD KØRETØJER OG 70 MM RAKETTER. SKIFT TIL RAKETTERNE (C)', 'OG HOLD MISSILTASTEN: EN SALVE FLYVER LIGE UD, HVOR NÆSEN PEGER. RAM MÅLFLYET.'],
    keys: 'C = SKIFT VÅBEN    HOLD X = SALVE',
    start: (w) => { targetAhead(w, 220); slowTarget(w); },
    done: (w, T, ev) => ev.some((e) => e.t === 'rocket' && e.p === 0),
  },
  {
    title: 'LAND',
    lines: ['HOLD ↓ OG SYNK HELT NED. TÆT PÅ JORDEN BREMSER DEN SELV, SÅ DEN', 'LANDER BLØDT. I MISSIONEN REDNINGEN SKAL DU LANDE VED EN PILOT.'],
    keys: '↓ / S = SYNK',
    done: (w) => {
      const s = w.players[0].s;
      return s.alive && s.y <= HELI_GROUND + 1;
    },
  },
  {
    title: 'TUTORIAL GENNEMFØRT!',
    lines: ['PRØV DE ANDRE HELIKOPTRE I FLYVETEST, ELLER VÆLG MISSIONER', 'OG REDNINGEN. TRYK BACKSPACE FOR AT GÅ TIL MENUEN.'],
    keys: 'BACKSPACE = MENU',
    done: () => false,
  },
];

/** Målflyet langsomt, så en helikopter kan følge med. */
function slowTarget(world) {
  const t = world.players[1].s;
  const dir = t.vx >= 0 ? 1 : -1;
  t.v = 60;
  t.vx = dir * 60;
  t.thr = 0.3;
}

export class Tutorial {
  constructor(steps = STEPS) {
    this.steps = steps;
    this.step = 0;
    this.T = {};
    this.good = 0;      // tid tilbage af "GODT!"
    this.started = false;
  }

  get total() {
    return this.steps.length;
  }

  get current() {
    return this.steps[this.step];
  }

  begin(world) {
    this.step = 0;
    this.T = {};
    this.good = 0;
    this.started = false;
    this.startStep(world);
  }

  startStep(world) {
    this.T = {};
    const st = this.steps[this.step];
    if (st && st.start) st.start(world, this.T);
  }

  /** Kaldes efter hvert tik med tikkets hændelser. Returnerer true, når et trin er klaret. */
  update(world, events) {
    const st = this.steps[this.step];
    if (!st) return false;
    if (this.good > 0) {
      this.good -= 1 / 60;
      if (this.good <= 0) {
        this.step = Math.min(this.step + 1, this.steps.length - 1);
        this.startStep(world);
      }
      return false;
    }
    const s = world.players[0].s;
    if (!s.alive || s.dying) return false; // vent til det nye fly er klar
    if (st.tick) st.tick(world, this.T);
    if (st.done(world, this.T, events)) {
      this.good = 1.4;
      return true;
    }
    return false;
  }

  /** Spring trinnet over (N). */
  skip(world) {
    if (this.step >= this.steps.length - 1) return;
    this.good = 0;
    this.step++;
    this.startStep(world);
  }
}

