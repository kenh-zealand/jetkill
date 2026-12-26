// missiles.js – søgere, lås, missiler, flares og chaff. Deterministisk (tilfældighed fra world.rng).
//
// Forløb: hold missilknappen → søgeren leder i en kegle foran næsen → målet skal have nok varme (IR)
// eller radarsignatur → låsen bygges op → slip knappen = affyr. IR-missiler styrer selv. Radarmissiler
// styres af flyets radar (som skal blive ved med at se målet) indtil de er tæt på og tænder egen radar.
// Modtræk: flares kan narre IR, chaff bryder radarlås og kan narre aktive radarmissiler.
// Notch: et mål der flyver vinkelret på radaren har næsten ingen radial fart og forsvinder i clutter.

import { DT, WORLD_W, IN, GRAV, killPlane } from './flight.js';
import { sinT, cosT, atan2T, shortest, wrap01, rngNext, clamp, TAU } from './fixedmath.js';
import { MISSILES, missileIndex, isGroundWeapon } from '../data/missiles.js';
import { ARENAS } from '../data/arenas.js';
import { UNIT_TYPES } from '../data/ground.js';
import { solidHit, losClear, sigFactor } from './arena.js';
import { siteSees, unitCenter, blastAt } from './ground.js';

/** Hold: spiller i's hold (0/1). Ukendt spiller (fx jordforsvaret) giver -1. */
export function teamOf(world, i) {
  const p = i >= 0 ? world.players[i] : null;
  return p ? (p.team !== undefined ? p.team : i) : -1;
}

/** Missilets hold (gamle missiler uden tm: ejerens hold). */
function mTeam(world, m) {
  return m.tm !== undefined ? m.tm : teamOf(world, m.owner);
}

// banen for det tik, der regnes lige nu (sættes af stepWorld med useArena)
let AR = ARENAS[0];
export function useArena(ar) {
  AR = ar || ARENAS[0];
}

const CM_INTERVAL = 0.3;     // s mellem modtræk, når knappen holdes
const FLARE_LIFE = 2.6;
const CHAFF_LIFE = 2.4;
const CHAFF_COVER = 1.0;     // s hvor flyets radarsignatur er nedsat efter chaff
export const NOTCH_SPEED = 45; // radial fart (px/s), under hvilken et mål er "i notch"
const RADAR_GIMBAL = 0.17;   // flyradarens synsfelt (±61°)
const RADAR_RANGE = 2200;
const RAIL_TIME = 0.25;      // missilet flyver ligeud lige efter affyring
const ARM_TIME = 0.4;        // før dette kan missilet ikke ramme
const AUTOPILOT_LAG = 0.2;   // s – missilets styring reagerer med forsinkelse (giver chance for at undvige)
const STEER_GAIN = 0.15;     // s – hvor hurtigt missilet vil rette vinkelfejlen ud

function rand(world) {
  const r = rngNext(world.rng);
  world.rng = r.state;
  return r.value;
}

/** Vektor fra (ax, ay) til (bx, by) med banens wrap. */
function delta(ax, ay, bx, by) {
  let dx = bx - ax;
  dx -= Math.round(dx / WORLD_W) * WORLD_W;
  return [dx, by - ay];
}

export function countOf(s, k) {
  return k === 0 ? s.m0 : k === 1 ? s.m1 : k === 2 ? s.m2 | 0 : 0;
}

/** Brug ét af den valgte type. */
function spendSelected(s) {
  if (s.msel === 0) s.m0--;
  else if (s.msel === 1) s.m1--;
  else s.m2--;
}

/** Den valgte missiltype for et fly (eller null). */
export function selectedMissile(pl, s) {
  const e = (pl.missiles || [])[s.msel];
  return e ? MISSILES[missileIndex(e.type)] : null;
}

/** IR-signatur set fra retningen u (enhedsvektor fra skytten mod målet). */
export function irSignature(pl, s, ux, uy, def) {
  const v = s.v > 1 ? s.v : 1;
  const rear = ((s.vx / v) * ux + (s.vy / v) * uy + 1) / 2; // 1 = vi ser lige ind i udstødningen
  const aspect = def.allAspect ? 0.4 + 0.6 * rear : rear * rear;
  let heat = s.thr > 1 ? 1.8 : 0.6 + 0.4 * Math.min(1, s.thr);
  if (pl.fuel && !(s.fuel > 0)) heat = 0.12; // udbrændt raketfly: næsten koldt
  return pl.irSig * heat * aspect * (pl.irK || 1) * sigFactor(AR, s.x, s.y, 'ir');
}

/** Radarsignatur: lav i notch (lille radial fart) og i en chaff-sky. */
export function radarSignature(pl, s, ux, uy, d) {
  // stealth (F-117): radaren ser først flyet helt tæt på
  if (pl.stealthR && d !== undefined && d > pl.stealthR) return 0;
  const radial = s.vx * ux + s.vy * uy;
  // rotorbladene giver doppler-ekko, så en svævende helikopter er ikke helt usynlig i notch
  const notch = radial > -NOTCH_SPEED && radial < NOTCH_SPEED ? (pl.heli ? 0.5 : 0.12) : 1;
  const chaff = s.chaffT > 0 ? 0.2 : 1;
  return pl.rcs * notch * chaff * sigFactor(AR, s.x, s.y, 'radar');
}

function hasRadar(pl) {
  return (pl.missiles || []).some((e) => MISSILES[missileIndex(e.type)].kind === 'radar');
}

/** Kan flyet o's radar se målet t (bruges til midtvejsstyring og RWR)? */
function radarSees(o, t, tpl) {
  const [dx, dy] = delta(o.x, o.y, t.x, t.y);
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 1 || d > RADAR_RANGE) return false;
  if (Math.abs(shortest(atan2T(dy, dx) - o.a)) > RADAR_GIMBAL) return false;
  if (radarSignature(tpl, t, dx / d, dy / d, d) < 0.2) return false;
  return losClear(AR, o.x, o.y, dx, dy);
}

/** Nulstil trusselsinfo i starten af et tik. */
export function clearThreats(world) {
  for (const p of world.players) {
    p.s.rwr = 0;
    p.s.mwarn = 0;
  }
}

/** Søger, lås og affyring for spiller i. */
export function stepSeeker(world, i, input, planes, hot) {
  const s = world.players[i].s;
  const pl = planes[i];
  const list = pl.missiles || [];
  const ev = world.events;

  const cyc = input & IN.CYCLE ? 1 : 0;
  if (cyc && !s.cycBtn && list.length > 1) {
    s.msel = (s.msel + 1) % list.length;
    s.seek = 0;
    s.locked = 0;
    s.seekTgt = -1;
    ev.push({ t: 'msel', p: i });
  }
  s.cycBtn = cyc;
  // den valgte er brugt op: skift til den næste med noget tilbage
  if (list.length > 1 && countOf(s, s.msel) <= 0) {
    for (let k = 1; k < list.length; k++) {
      const n = (s.msel + k) % list.length;
      if (countOf(s, n) > 0) {
        s.msel = n;
        break;
      }
    }
  }

  const def = selectedMissile(pl, s);
  const btn = input & IN.MSL ? 1 : 0;
  const can = !!def && countOf(s, s.msel) > 0 && s.alive && !s.dying && !(s.flat > 0) && hot;
  if (s.mslCd > 0) s.mslCd -= DT;

  // bomber og raketter: ingen lås. Tryk = slip/affyr, hold = flere
  if (def && (def.kind === 'bomb' || def.kind === 'rocket')) {
    s.seek = 0;
    s.locked = 0;
    s.seekTgt = -1;
    s.seekG = -1;
    if (btn && can && !(s.mslCd > 0)) {
      release(world, i, pl, def);
      s.mslCd = def.kind === 'bomb' ? 0.3 : def.rate || 0.12;
    } else if (btn && !s.mslBtn && !can && hot && s.alive && !s.dying) ev.push({ t: 'click', p: i });
    s.mslBtn = btn;
    return;
  }

  if (!btn || !can) {
    if (!btn && s.mslBtn) {
      if (can && s.locked && s.seekTgt >= 0) launch(world, i, pl, def);
      else if (can && s.locked && s.seekG >= 0) launchAG(world, i, pl, def);
      else if (def && hot && s.alive && !s.dying) ev.push({ t: 'click', p: i });
    }
    s.seek = 0;
    s.locked = 0;
    s.seekTgt = -1;
    s.seekG = -1;
    s.seekQ = 0;
    s.mslBtn = btn;
    return;
  }
  s.mslBtn = btn;
  if (def.kind === 'arm' || def.kind === 'atgm') {
    groundSeeker(world, i, s, def);
    return;
  }

  // find det bedste mål i søgekeglen
  let best = -1;
  let bq = 0;
  const team = teamOf(world, i);
  for (let j = 0; j < world.players.length; j++) {
    if (teamOf(world, j) === team) continue;
    const t = world.players[j].s;
    if (!t.alive || t.dying) continue;
    const [dx, dy] = delta(s.x, s.y, t.x, t.y);
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < def.minRange) continue;
    const off = Math.abs(shortest(atan2T(dy, dx) - s.a));
    const cone = s.locked && s.seekTgt === j ? def.cone * 1.6 : def.cone; // en lås følger lidt bredere
    if (off > cone) continue;
    const q = def.kind === 'ir' ? irSignature(planes[j], t, dx / d, dy / d, def) : radarSignature(planes[j], t, dx / d, dy / d, d);
    if (q < def.minSig) continue;
    // radarK: flyets radar (F-14's AWG-9 og F-15's APG-63 ser længere end andres) forlænger radarmissilets låseafstand
    const rk = def.kind === 'radar' ? pl.radarK || 1 : 1;
    if (d > def.range * rk * clamp(Math.sqrt(q), 0.35, 1.2)) continue;
    if (!losClear(AR, s.x, s.y, dx, dy)) continue; // skjult bag en forhindring
    if (q > bq) {
      bq = q;
      best = j;
    }
  }

  // en stærkere varmekilde i keglen (lampen) forstyrrer IR-søgeren
  if (best >= 0 && def.kind === 'ir') {
    for (const h of world.decoys) {
      if (h.kind !== 2) continue;
      const [hx, hy] = delta(s.x, s.y, h.x, h.y);
      const hd = Math.sqrt(hx * hx + hy * hy);
      if (hd < def.range && Math.abs(shortest(atan2T(hy, hx) - s.a)) <= def.cone * 1.6 && h.str > bq) best = -1;
    }
  }

  if (best >= 0) {
    if (best !== s.seekTgt) {
      s.seek = 0;
      s.locked = 0;
    }
    s.seekTgt = best;
    s.seekQ = bq;
    s.seek += DT / (def.lockTime * clamp(0.9 / bq, 0.55, 3));
    if (s.seek >= 1) {
      s.seek = 1;
      if (!s.locked) {
        s.locked = 1;
        ev.push({ t: 'lock', p: i, tgt: best });
      }
    }
    if (def.kind !== 'ir') {
      const t = world.players[best].s;
      t.rwr = Math.max(t.rwr, s.locked ? 2 : 1);
    }
  } else {
    s.seek -= 1.5 * DT;
    if (s.locked && s.seek < 0.6) {
      s.locked = 0;
      ev.push({ t: 'lockLost', p: i });
    }
    if (s.seek <= 0) {
      s.seek = 0;
      s.seekTgt = -1;
      s.seekQ = 0;
    }
  }
}

/** Søger mod jordmål: antiradarmissiler ser kun radarer, panserværnsmissiler alle køretøjer og stillinger. */
function groundSeeker(world, i, s, def) {
  const ev = world.events;
  const team = teamOf(world, i);
  let best = -1;
  let bq = 0;
  for (let k = 0; k < world.ground.length; k++) {
    const u = world.ground[k];
    if (!u.alive || u.side === team) continue;
    const T = UNIT_TYPES[u.k];
    if (T.noHit || u.tgt === 2 || (def.kind === 'arm' && !T.radar) || (def.kind === 'atgm' && T.alt)) continue;
    const [cx, cy] = unitCenter(u);
    const [dx, dy] = delta(s.x, s.y, cx, cy);
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < def.minRange || d > def.range) continue;
    const off = Math.abs(shortest(atan2T(dy, dx) - s.a));
    const cone = s.locked && s.seekG === k ? def.cone * 1.6 : def.cone;
    if (off > cone) continue;
    if (!losClear(AR, s.x, s.y, dx, dy)) continue;
    const q = 1.2 - off / cone - d / (def.range * 4) + (u.tgt ? 0.15 : 0); // nærmest midten foretrækkes
    if (q > bq) {
      bq = q;
      best = k;
    }
  }
  if (best >= 0) {
    if (best !== s.seekG) {
      s.seek = 0;
      s.locked = 0;
    }
    s.seekG = best;
    s.seekTgt = -1;
    s.seek += DT / def.lockTime;
    if (s.seek >= 1) {
      s.seek = 1;
      if (!s.locked) {
        s.locked = 1;
        ev.push({ t: 'lock', p: i, g: best });
      }
    }
  } else {
    s.seek -= 1.5 * DT;
    if (s.locked && s.seek < 0.6) {
      s.locked = 0;
      ev.push({ t: 'lockLost', p: i });
    }
    if (s.seek <= 0) {
      s.seek = 0;
      s.seekG = -1;
    }
  }
}

function useOne(s) {
  spendSelected(s);
}

/** Affyr et styret missil mod et jordmål (antiradar/panserværn). */
function launchAG(world, i, pl, def) {
  const s = world.players[i].s;
  useOne(s);
  const u = world.ground[s.seekG];
  const [cx, cy] = unitCenter(u);
  const nose = pl.hitR + 2;
  world.missiles.push({
    id: world.nextId++, type: MISSILES.indexOf(def), owner: i, tm: teamOf(world, i), tgt: -1, gt: s.seekG, decoy: -1,
    x: s.x + cosT(s.a) * nose, y: s.y + sinT(s.a) * nose, a: s.a, v: s.v + 30, t: 0,
    lx: cx, ly: cy, lvx: u.vx || 0, lvy: 0, active: 1, lit: 0, notchT: 0, w: 0, los: s.a, near: 0,
  });
  world.events.push({ t: 'mlaunch', p: i, tgt: -1, kind: def.kind });
  s.seek = 0;
  s.locked = 0;
  s.seekG = -1;
}

/** Slip en bombe eller affyr en raket. */
function release(world, i, pl, def) {
  const s = world.players[i].s;
  useOne(s);
  const bomb = def.kind === 'bomb';
  let a = s.a;
  let v = s.v;
  let x = s.x;
  let y = s.y;
  if (bomb) {
    // bomben falder fra flyets bug med flyets fart
    a = atan2T(s.vy, s.vx);
    v = Math.sqrt(s.vx * s.vx + s.vy * s.vy);
    y -= pl.hitR * 0.6;
  } else {
    a = s.a + (rand(world) - 0.5) * 0.012;
    v = s.v + 40;
    x += cosT(s.a) * (pl.hitR + 2);
    y += sinT(s.a) * (pl.hitR + 2);
  }
  world.missiles.push({
    id: world.nextId++, type: MISSILES.indexOf(def), owner: i, tm: teamOf(world, i), tgt: -1, gt: -1, decoy: -1,
    x, y, a, v, t: 0, lx: x, ly: y, lvx: 0, lvy: 0, active: 1, lit: 0, notchT: 0, w: 0, los: a, near: 0,
  });
  world.events.push({ t: bomb ? 'bomb' : 'rocket', p: i, x, y });
}

function launch(world, i, pl, def) {
  const s = world.players[i].s;
  spendSelected(s);
  const t = world.players[s.seekTgt].s;
  const nose = pl.hitR + 2;
  world.missiles.push({
    id: world.nextId++,
    type: MISSILES.indexOf(def),
    owner: i,
    tm: teamOf(world, i),
    tgt: s.seekTgt,
    gt: -1,
    decoy: -1,
    x: s.x + cosT(s.a) * nose,
    y: s.y + sinT(s.a) * nose,
    a: s.a,
    v: s.v + 30,
    t: 0,
    lx: t.x,
    ly: t.y,
    lvx: t.vx,
    lvy: t.vy,
    active: def.kind === 'ir' || def.sarh ? 1 : 0, // halvaktiv radar: "aktiv" fra start, men kun så længe flyet lyser målet op
    lit: 0,            // halvaktiv: tid uden at flyets radar ser målet
    notchT: 0,
    w: 0,
    los: s.a,
    near: 0,           // mistede målet helt tæt på: brandrøret er stadig skarpt
  });
  world.events.push({ t: 'mlaunch', p: i, tgt: s.seekTgt, kind: def.kind });
  s.seek = 0;
  s.locked = 0;
  s.seekTgt = -1;
}

/** Flares og chaff for spiller i. Holdes knappen, kommer der et par hvert 0,3 s. */
export function stepCountermeasures(world, i, input, planes) {
  const s = world.players[i].s;
  if (s.cmCd > 0) s.cmCd -= DT;
  if (s.chaffT > 0) s.chaffT -= DT;
  const btn = input & IN.CM ? 1 : 0;
  s.cmBtn = btn;
  if (!btn || s.cmCd > 0 || !s.alive || s.dying) return;
  if (s.flares <= 0 && s.chaff <= 0) {
    if (planes[i].flares || planes[i].chaff) {
      s.cmCd = CM_INTERVAL;
      world.events.push({ t: 'click', p: i });
    }
    return;
  }
  s.cmCd = CM_INTERVAL;
  const ca = cosT(s.a);
  const sa = sinT(s.a);

  if (s.flares > 0) {
    s.flares--;
    const f = {
      id: world.nextId++,
      kind: 0,
      owner: i,
      x: s.x - ca * 6,
      y: s.y - sa * 6,
      vx: s.vx * 0.5 + (rand(world) - 0.5) * 40,
      vy: s.vy * 0.5 - 25,
      life: FLARE_LIFE,
    };
    world.decoys.push(f);
    world.events.push({ t: 'flare', p: i, x: f.x, y: f.y });
    // narrer IR-missiler, der jagter flyet
    const thrF = s.thr < 0.4 ? 1.5 : s.thr > 1 ? 0.55 : 1; // gassen ned = mindre varme end flaren
    for (const m of world.missiles) {
      const def = MISSILES[m.type];
      if (m.tgt !== i || m.decoy >= 0 || def.kind !== 'ir') continue;
      const p = clamp((1 - def.flareRes) * thrF, 0, 0.95);
      if (rand(world) < p) {
        m.decoy = f.id;
        world.events.push({ t: 'decoyed', p: i, by: m.owner });
      }
    }
    // og IR-søgere, der er ved at låse
    world.players.forEach((o, k) => {
      if (k === i || o.s.seekTgt !== i) return;
      const def = selectedMissile(planes[k], o.s);
      if (!def || def.kind !== 'ir') return;
      if (rand(world) < clamp((1 - def.flareRes) * thrF, 0, 0.95)) {
        if (o.s.locked) world.events.push({ t: 'lockLost', p: k });
        o.s.seek = 0;
        o.s.locked = 0;
      }
    });
  }

  if (s.chaff > 0) {
    s.chaff--;
    s.chaffT = CHAFF_COVER;
    const c = {
      id: world.nextId++,
      kind: 1,
      owner: i,
      x: s.x - ca * 4,
      y: s.y - sa * 4,
      vx: s.vx * 0.15,
      vy: s.vy * 0.15,
      life: CHAFF_LIFE,
    };
    world.decoys.push(c);
    world.events.push({ t: 'chaff', p: i, x: c.x, y: c.y });
    for (const m of world.missiles) {
      const def = MISSILES[m.type];
      if (m.tgt !== i || m.decoy >= 0 || def.kind !== 'radar' || !m.active) continue;
      const [dx, dy] = delta(m.x, m.y, s.x, s.y);
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      const notched = radarSignature(planes[i], { ...s, chaffT: 0 }, dx / d, dy / d) < planes[i].rcs * 0.5;
      const p = clamp((1 - def.chaffRes) * (notched ? 2.2 : 0.35), 0, 0.95); // chaff virker næsten kun i notch
      if (rand(world) < p) {
        m.decoy = c.id;
        world.events.push({ t: 'decoyed', p: i, by: m.owner });
      }
    }
  }
}

/** Flares falder og brænder ud; chaff bremser op og driver. */
export function stepDecoys(world) {
  const keep = [];
  for (const d of world.decoys) {
    if (d.kind === 2) {
      keep.push(d); // varmekilde på banen: står stille og brænder altid
      continue;
    }
    if (d.kind === 0) {
      d.vx *= 1 - 0.8 * DT;
      d.vy *= 1 - 0.8 * DT;
      d.vy -= 40 * DT;
    } else {
      d.vx *= 1 - 2.5 * DT;
      d.vy *= 1 - 2 * DT;
      d.vy -= 6 * DT;
    }
    d.x += d.vx * DT;
    d.y += d.vy * DT;
    d.x -= Math.floor(d.x / WORLD_W) * WORLD_W;
    d.life -= DT;
    if (d.life > 0 && d.y > 2) keep.push(d);
  }
  world.decoys = keep;
}

/** Flyt missiler, styr dem og find træffere. */
export function stepMissiles(world, planes) {
  const ev = world.events;
  const keep = [];
  for (const m of world.missiles) {
    const def = MISSILES[m.type];
    m.t += DT;
    if (def.kind === 'bomb') {
      if (!stepBomb(world, m, def)) keep.push(m);
      continue;
    }

    // --- hvad sigter missilet efter? ---
    let tx = 0;
    let ty = 0;
    let tvx = 0;
    let tvy = 0;
    let have = false;
    if (m.decoy >= 0) {
      const d = world.decoys.find((o) => o.id === m.decoy);
      if (d) {
        tx = d.x; ty = d.y; tvx = d.vx; tvy = d.vy;
        have = true;
      } else {
        m.decoy = -1;
        m.tgt = -1; // flaren er brændt ud – missilet er forvildet
      }
    } else if (m.gt >= 0) {
      // jordmål: flyv mod enhedens midte (konvojen kører)
      const u = world.ground[m.gt];
      if (!u || !u.alive) {
        m.gt = -1;
        ev.push({ t: 'mlost', p: m.owner });
      } else {
        const [cx, cy] = unitCenter(u);
        tx = cx; ty = cy; tvx = u.vx || 0; tvy = 0;
        have = true;
      }
    } else if (m.tgt >= 0) {
      const t = world.players[m.tgt].s;
      const tpl = planes[m.tgt];
      if (!t.alive || t.dying) {
        m.tgt = -1;
      } else {
        const [dx, dy] = delta(m.x, m.y, t.x, t.y);
        const d = Math.sqrt(dx * dx + dy * dy) || 1;
        const los = atan2T(dy, dx);
        const off = Math.abs(shortest(los - m.a));
        // søgerens sporingshastighed: krydser målet for hurtigt foran missilet, mister det målet
        const losRate = m.t > RAIL_TIME + DT ? Math.abs(shortest(los - m.los)) * TAU / DT : 0;
        m.los = los;
        const tooFast = losRate > def.trackRate && d > 15;
        let sees = false;
        if (def.kind === 'ir') {
          const q = irSignature(tpl, t, dx / d, dy / d, def);
          sees = !tooFast && off <= def.gimbal && q >= def.minSig * 0.6 && losClear(AR, m.x, m.y, dx, dy);
          // varmekilde (lampen) foran missilet og tættere på end målet: missilet går efter den
          for (const h of world.decoys) {
            if (h.kind !== 2 || !sees) continue;
            const [hx, hy] = delta(m.x, m.y, h.x, h.y);
            const hd = Math.sqrt(hx * hx + hy * hy);
            if (hd < d && hd < 450 && Math.abs(shortest(atan2T(hy, hx) - m.a)) <= def.gimbal && h.str * (1 - def.flareRes * 0.5) > q) {
              m.decoy = h.id;
              ev.push({ t: 'decoyed', p: m.tgt, by: m.owner });
              break;
            }
          }
          if (!sees && m.t > RAIL_TIME) {
            m.tgt = -1;
            m.near = d < 250 ? 1 : 0;
            ev.push({ t: 'mlost', p: m.owner });
          }
        } else if (def.sarh) {
          // halvaktiv radar: følger kun målet, så længe flyets radar ser det (låsen skal holdes)
          // jord-SAM: stationens radar skal se målet (og stationen skal stå endnu)
          const o = m.gnd ? null : world.players[m.owner].s;
          sees = !tooFast && off <= def.gimbal && (m.gnd ? siteSees(world, AR, m, t, tpl) : o.alive && !o.dying && radarSees(o, t, tpl));
          if (!sees) {
            m.lit += DT;
            if (m.lit > 0.5) {
              m.tgt = -1;
              m.near = 0;
              ev.push({ t: 'mlost', p: m.owner });
            }
          } else m.lit = 0;
        } else if (!m.active) {
          // midtvejs: flyets radar styrer missilet, hvis den stadig ser målet
          const o = world.players[m.owner].s;
          sees = o.alive && !o.dying && radarSees(o, t, tpl);
          const [px, py] = delta(m.x, m.y, m.lx, m.ly);
          if (Math.sqrt(px * px + py * py) < def.active) {
            m.active = 1;
            ev.push({ t: 'pitbull', p: m.owner, tgt: m.tgt });
          }
        } else {
          sees = !tooFast && off <= def.gimbal && radarSignature(tpl, t, dx / d, dy / d, d) >= def.minSig * 0.5 && losClear(AR, m.x, m.y, dx, dy);
          if (!sees) {
            m.notchT += DT;
            if (m.notchT > 0.35) {
              m.tgt = -1;
              m.near = 0; // radaren har mistet dopplersporet: missilet er forvildet
              ev.push({ t: 'mlost', p: m.owner });
            }
          } else m.notchT = 0;
        }
        if (sees) {
          m.lx = t.x; m.ly = t.y; m.lvx = t.vx; m.lvy = t.vy;
        } else {
          // flyv mod hvor målet sidst var på vej hen
          m.lx += m.lvx * DT;
          m.ly += m.lvy * DT;
        }
        if (m.tgt >= 0) {
          tx = m.lx; ty = m.ly; tvx = m.lvx; tvy = m.lvy;
          have = true;
        }
      }
    }

    // --- styring: før mod hvor målet vil være ---
    let turned = 0;
    if (have && m.t > RAIL_TIME) {
      const [dx, dy] = delta(m.x, m.y, tx, ty);
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      const mvx = m.v * cosT(m.a);
      const mvy = m.v * sinT(m.a);
      const closing = ((mvx - tvx) * dx + (mvy - tvy) * dy) / d;
      const tgo = clamp(d / (closing > 80 ? closing : 80), 0, 2.5);
      const want = atan2T(dy + tvy * tgo, dx + tvx * tgo);
      const maxTurn = (Math.min(def.turnMax, (def.gLimit * 60) / (m.v > 1 ? m.v : 1)) * DT) / TAU;
      const cmd = clamp(shortest(want - m.a) * (DT / STEER_GAIN), -maxTurn, maxTurn);
      m.w += (cmd - m.w) * (DT / AUTOPILOT_LAG);
    } else {
      m.w *= 1 - DT / AUTOPILOT_LAG;
    }
    turned = m.w;
    m.a = wrap01(m.a + turned);

    // --- fart: motor, luftmodstand, tab i sving, tyngdekraft ---
    if (m.t < def.burn) m.v += def.accel * DT;
    m.v -= def.drag * m.v * m.v * DT;
    m.v -= ((Math.abs(turned) * TAU) / DT) * 0.04 * m.v * DT;
    m.v -= GRAV * 0.5 * sinT(m.a) * DT;
    if (m.v > def.vmax) m.v = def.vmax;

    const vx = m.v * cosT(m.a);
    const vy = m.v * sinT(m.a);
    const x0 = m.x;
    const y0 = m.y;
    m.x += vx * DT;
    m.y += vy * DT;

    // --- træffer? (nærmeste afstand i tikket, i forhold til flyets bevægelse) ---
    let done = false;
    const ag = isGroundWeapon(def);
    if (ag) {
      // våben mod jordmål: sprænger ved en fjendtlig enhed, ved jorden eller ved en forhindring
      const hitU = unitNear(world, m.x, m.y, def.prox, mTeam(world, m));
      if (hitU || m.y < 3 || (AR.solid.length && solidHit(AR, m.x, m.y, 2))) {
        blastAt(world, m.x, Math.max(m.y, 3), def.blast, def.dmg, mTeam(world, m), m.owner);
        done = true;
      }
    }
    // ustyrede raketter rammer også fly (direkte træf eller tidsrør: def.air)
    const rocketAir = def.kind === 'rocket' && def.air && m.t > 0.08 && !done;
    const prox = rocketAir ? def.air : def.prox;
    if ((!ag && m.t > ARM_TIME && m.decoy < 0 && (m.tgt >= 0 || m.near)) || rocketAir) {
      const mt = mTeam(world, m);
      for (let j = 0; j < world.players.length && !done; j++) {
        if (teamOf(world, j) === mt) continue;
        const t = world.players[j].s;
        if (!t.alive || t.dying) continue;
        const tpl = planes[j];
        let rx0 = x0 - (t.x - t.vx * DT);
        rx0 -= Math.round(rx0 / WORLD_W) * WORLD_W;
        const ry0 = y0 - (t.y - t.vy * DT);
        const sx = (vx - t.vx) * DT;
        const sy = (vy - t.vy) * DT;
        const len2 = sx * sx + sy * sy;
        let u = len2 > 0 ? -(rx0 * sx + ry0 * sy) / len2 : 0;
        u = clamp(u, 0, 1);
        const cx = rx0 + sx * u;
        const cy = ry0 + sy * u;
        const dmin = Math.sqrt(cx * cx + cy * cy);
        if (dmin < prox + tpl.hitR) {
          const f = dmin <= tpl.hitR ? 1 : 1 - (0.5 * (dmin - tpl.hitR)) / prox;
          t.hp -= def.dmg * f;
          const hx = t.x + cx;
          const hy = t.y + cy;
          ev.push({ t: 'mhit', p: j, by: m.owner, x: hx, y: hy });
          if (t.hp <= 0) {
            t.hp = 0;
            killPlane(t);
            ev.push({ t: 'kill', p: j, by: m.owner, x: t.x, y: t.y });
          }
          done = true;
        }
      }
    }
    if (m.t > ARM_TIME) {
      // narret: missilet går efter flaren/chaffen og sprænger ved den
      if (!done && m.decoy >= 0) {
        const [dx, dy] = delta(m.x, m.y, tx, ty);
        if (dx * dx + dy * dy < 100) {
          ev.push({ t: 'mpop', p: m.owner, x: m.x, y: m.y });
          done = true;
        }
      }
    }
    if (!done && m.y < 3) {
      ev.push({ t: 'mground', p: m.owner, x: m.x, y: 3 });
      done = true;
    }
    if (!done && AR.solid.length && solidHit(AR, m.x, m.y, 2)) {
      ev.push({ t: 'mground', p: m.owner, x: m.x, y: m.y }); // ramte en forhindring
      done = true;
    }
    // forvildet missil: destruerer sig selv kort efter
    if (m.tgt < 0 && m.decoy < 0 && !(m.gt >= 0) && def.kind !== 'rocket' && m.t < def.life - 1.5) m.t = def.life - 1.5;
    if (!done && (m.t > def.life || (m.t > def.burn && m.v < def.vmin))) {
      ev.push({ t: 'mfizzle', p: m.owner, x: m.x, y: m.y });
      done = true;
    }
    if (done) continue;
    m.x -= Math.floor(m.x / WORLD_W) * WORLD_W;
    keep.push(m);
  }
  world.missiles = keep;
}

/** Er der en fjendtlig jordenhed inden for afstanden prox fra (x, y)? (team = missilets hold) */
function unitNear(world, x, y, prox, team) {
  for (const u of world.ground) {
    if (!u.alive || u.side === team) continue;
    const T = UNIT_TYPES[u.k];
    if (T.noHit) continue;
    const [cx, cy] = unitCenter(u);
    const [dx, dy] = delta(x, y, cx, cy);
    const r = prox + T.r;
    if (dx * dx + dy * dy <= r * r) return true;
  }
  return false;
}

/** Bombe i frit fald. Returnerer true, når den er sprunget. */
function stepBomb(world, m, def) {
  let vx = m.v * cosT(m.a);
  let vy = m.v * sinT(m.a);
  vy -= GRAV * DT; // ingen luftmodstand: bomben følger en ren kastebane
  m.x += vx * DT;
  m.y += vy * DT;
  m.v = Math.sqrt(vx * vx + vy * vy);
  m.a = wrap01(atan2T(vy, vx));
  const tm = mTeam(world, m);
  if (unitNear(world, m.x, m.y, 2, tm) || m.y < 3 || (AR.solid.length && solidHit(AR, m.x, m.y, 2)) || m.t > def.life) {
    blastAt(world, m.x, Math.max(3, m.y), def.blast, def.dmg, tm, m.owner);
    return true;
  }
  m.x -= Math.floor(m.x / WORLD_W) * WORLD_W;
  return false;
}

/**
 * Bombesigte: hvor lander en bombe, der slippes nu? Regner med præcis samme fysik som stepBomb (tik for tik),
 * så sigtet passer, også over bakker, bygninger og balloner. Ændrer intet i verden.
 * Returnerer { x, y, path (punkter hver 6. tik), unit (enheden, bomben rammer, eller -1), t (faldtid) }.
 */
export function predictBomb(world, i, pl) {
  const ARW = ARENAS[world.arena | 0] || AR;
  const s = world.players[i].s;
  const tm = teamOf(world, i);
  let x = s.x;
  let y = s.y - pl.hitR * 0.6;
  let vx = s.vx;
  let vy = s.vy;
  const path = [[x, y]];
  for (let k = 1; k < 25 * 60; k++) {
    vy -= GRAV * DT;
    x += vx * DT;
    y += vy * DT;
    if (k % 6 === 0) path.push([x, y]);
    let unit = -1;
    const tt = k * DT;
    for (let j = 0; j < world.ground.length && unit < 0; j++) {
      const u = world.ground[j];
      if (!u.alive || u.side === tm) continue;
      const T = UNIT_TYPES[u.k];
      if (T.noHit) continue;
      const [cx, cy] = unitCenter(u);
      // køretøjer kører videre, mens bomben falder
      const [dx, dy] = delta(x, y, cx + (u.vx || 0) * tt, cy);
      if (dx * dx + dy * dy <= (T.r + 2) * (T.r + 2)) unit = j;
    }
    if (unit >= 0 || y < 3 || (ARW.solid.length && solidHit(ARW, x, y, 2))) {
      path.push([x, Math.max(3, y)]);
      return { x, y: Math.max(3, y), path, unit, t: k * DT };
    }
  }
  return null;
}

/**
 * Bombemålsøgning (bruges af bombesigtet, computerfly og test): hvor lander bomben, rammer den noget,
 * og hvilket mål forude er det næste, flyet kan bombe?
 * - onTarget: en bombe, der slippes nu, skader et fjendtligt jordmål. Regnet som i blastAt: afstanden fra
 *   nedslaget til målets midte (dér hvor et køretøj er, når bomben lander), minus målets radius, skal være under
 *   70 % af sprængradius. Lander bomben på et tag eller en bakke over målet, tæller det ikke.
 * - best / tgo: det mål forude, nedslagspunktet når først (missionsmål foretrækkes), og om hvor mange sekunder.
 *   Mål bag en forhindring, som bomben ikke kan nå ned til fra denne højde, springes over.
 * Returnerer null, hvis bomben ikke lander inden for 25 s.
 */
export function bombAim(world, i, pl, def) {
  const ARW = ARENAS[world.arena | 0] || AR;
  const s = world.players[i].s;
  const p = predictBomb(world, i, pl);
  if (!p) return null;
  const tm = teamOf(world, i);
  const reach = def.blast * 0.7;
  const at = (u) => {
    const [cx, cy] = unitCenter(u);
    return [cx + (u.vx || 0) * p.t, cy];
  };
  const hurts = (u) => {
    const T = UNIT_TYPES[u.k];
    const [cx, cy] = at(u);
    const [dx, dy] = delta(p.x, p.y, cx, cy);
    return Math.sqrt(dx * dx + dy * dy) - T.r < reach;
  };
  let onTarget = -1;
  if (p.unit >= 0) onTarget = p.unit;
  const dir = s.vx >= 0 ? 1 : -1;
  let best = -1;
  let bestScore = 1e9;
  let tgo = 0;
  world.ground.forEach((u, j) => {
    const T = UNIT_TYPES[u.k];
    if (!u.alive || u.side === tm || T.noHit || T.alt || u.tgt === 2) return;
    if (onTarget < 0 && hurts(u)) onTarget = j;
    // hvornår skal bomben slippes? Faldtiden ned til målets egen højde (uden at tænke på forhindringer
    // undervejs), så nedtællingen passer, selv om nedslaget lige nu ligger på en bakke eller et tag foran
    const [ux, uy] = unitCenter(u);
    const h = s.y - pl.hitR * 0.6 - uy;
    if (h <= 0) return;
    const tf = (s.vy + Math.sqrt(s.vy * s.vy + 2 * GRAV * h)) / GRAV;
    const flatX = s.x + s.vx * tf;
    const cx = ux + (u.vx || 0) * tf;
    const gap = delta(flatX, 0, cx, 0)[0] * dir;
    const close = Math.abs(s.vx) - (u.vx || 0) * dir;
    if (close < 5) return;
    const t = gap / close;
    if (t < -0.15 || t > 8) return;
    // forhindring imellem: rammer en bombe sluppet lige over målet en bygning eller bakke i stedet?
    if (ARW.solid.length && solidHit(ARW, cx, Math.max(4, uy + T.r + 4), 1)) return;
    const score = Math.max(0, t) * (u.tgt ? 0.5 : 1);
    if (score < bestScore) {
      bestScore = score;
      best = j;
      tgo = Math.max(0, t);
    }
  });
  // nedtællingen er nået ned, men bomben rammer noget andet (bakke, bygning) først
  const blocked = onTarget < 0 && best >= 0 && tgo < 0.25;
  return { p, onTarget: onTarget >= 0, hit: onTarget, best, tgo, blocked };
}

/**
 * Raketsigte: hvor rammer en raket, der affyres nu? Samme fysik som stepMissiles for en ustyret raket
 * (lige ud fra næsen, motor, luftmodstand, fartab opad), uden den lille tilfældige spredning.
 * Returnerer { x, y, unit (enheden der rammes, eller -1), hit (sprænger ved jord/mål/forhindring før den
 * brænder ud) }.
 */
export function predictRocket(world, i, pl, def) {
  const ARW = ARENAS[world.arena | 0] || AR;
  const s = world.players[i].s;
  const tm = teamOf(world, i);
  const nose = pl.hitR + 2;
  let x = s.x + cosT(s.a) * nose;
  let y = s.y + sinT(s.a) * nose;
  const ca = cosT(s.a);
  const sa = sinT(s.a);
  let v = s.v + 40;
  for (let k = 1; k < def.life * 60; k++) {
    const t = k * DT;
    if (t < def.burn) v += def.accel * DT;
    v -= def.drag * v * v * DT;
    v -= GRAV * 0.5 * sa * DT;
    if (v > def.vmax) v = def.vmax;
    x += v * ca * DT;
    y += v * sa * DT;
    for (let j = 0; j < world.ground.length; j++) {
      const u = world.ground[j];
      if (!u.alive || u.side === tm) continue;
      const T = UNIT_TYPES[u.k];
      if (T.noHit) continue;
      const [cx, cy] = unitCenter(u);
      const [dx, dy] = delta(x, y, cx + (u.vx || 0) * t, cy);
      const r = def.prox + T.r;
      if (dx * dx + dy * dy <= r * r) return { x, y, unit: j, hit: true };
    }
    if (y < 3 || (ARW.solid.length && solidHit(ARW, x, y, 2))) {
      // rammer jorden: tæller som træf, hvis et mål er inden for sprængradius
      let unit = -1;
      for (let j = 0; j < world.ground.length && unit < 0; j++) {
        const u = world.ground[j];
        const T = UNIT_TYPES[u.k];
        if (!u.alive || u.side === tm || T.noHit || T.alt) continue;
        const [cx, cy] = unitCenter(u);
        const [dx, dy] = delta(x, Math.max(3, y), cx + (u.vx || 0) * t, cy);
        if (Math.sqrt(dx * dx + dy * dy) - T.r < def.blast * 0.7) unit = j;
      }
      return { x, y: Math.max(3, y), unit, hit: true };
    }
    if (t > def.burn && v < def.vmin) break;
  }
  return { x, y, unit: -1, hit: false };
}

/** RWR og missiladvarsel: hvem ser hvem på radar, og hvilke missiler jagter hvem. */
export function updateThreats(world, planes) {
  world.players.forEach((o, i) => {
    if (!o.s.alive || o.s.dying || !hasRadar(planes[i])) return;
    world.players.forEach((t, j) => {
      if (teamOf(world, j) === teamOf(world, i) || !t.s.alive || t.s.dying) return;
      if (radarSees(o.s, t.s, planes[j])) t.s.rwr = Math.max(t.s.rwr, 1);
    });
  });
  for (const m of world.missiles) {
    if (m.tgt < 0 || m.decoy >= 0) continue;
    const t = world.players[m.tgt].s;
    const def = MISSILES[m.type];
    if (def.kind === 'radar') t.rwr = Math.max(t.rwr, m.active && !def.sarh ? 4 : 3);
    const [dx, dy] = delta(t.x, t.y, m.x, m.y);
    const d = Math.sqrt(dx * dx + dy * dy);
    if (!t.mwarn || d < t.mwarn) {
      t.mwarn = d > 1 ? d : 1;
      t.mwarnA = atan2T(dy, dx);
    }
  }
}
