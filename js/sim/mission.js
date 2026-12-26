// mission.js – missioner for én spiller: mål på jorden, fjendtlige fly i bølger, liv, sejr og nederlag.
// Deterministisk (tilfældighed fra world.rng), og al tilstand ligger i world.ms og world.players (kun tal).
//
// Spilleren (spiller 0) er hold 0 og hører til venstre halvdel af banen. Fjenderne er hold 1. Pladserne
// 1..MAX_ENEMIES i world.players er fjendtlige fly; en plads med on = 0 er ledig.

import { DT, WORLD_W, HELI_GROUND, resetPlane, preparePlane } from './flight.js';
import { rngNext } from './fixedmath.js';
import { PLANES, planeById, withLoadout, withSpecial } from '../data/planes.js';
import { MISSILES, missileIndex } from '../data/missiles.js';
import { ARENAS } from '../data/arenas.js';
import { addUnit } from './ground.js';
import { unitIndex, UNIT_TYPES } from '../data/ground.js';

const PAD = unitIndex('pad');
import { clearSpot, solidHit } from './arena.js';

export const MAX_ENEMIES = 5;
export const LIVES = 3;
export const HOME = WORLD_W / 4;          // midten af spillerens land (landingspladsen og basen)
export const ENEMY = (WORLD_W * 3) / 4;   // midten af fjendens land
const FRONT = WORLD_W / 2;
const RESPAWN = 3;
const PICKUP_TIME = 1.5;                  // s stille på jorden ved piloten

/**
 * De seks missioner. waves: fjendtlige fly { f: jagere, s: bombefly, h: jægere (helikopter i de
 * æraer, der har dem), at: efter så mange sekunder | clear: når luften er ryddet | pickup: når piloten
 * er hentet }.
 */
export const MISSIONS = [
  {
    id: 'cap', name: 'LUFTHERREDØMME', short: 'LUFTKAMP',
    brief: ['SKYD 8 FJENDTLIGE FLY NED.', 'DE KOMMER I BØLGER MED OP TIL 3 AD GANGEN.'],
    waves: [{ f: 1, clear: 1 }, { f: 2, clear: 1 }, { f: 2, clear: 1 }, { f: 3, clear: 1 }],
  },
  {
    id: 'strike', name: 'BOMB DEPOTET', short: 'ANGREB',
    brief: ['ØDELÆG DE 4 DEPOTER BAG FRONTEN.', 'LUFTVÆRN FORSVARER DEM, OG JAGERE KOMMER TIL.'],
    waves: [{ f: 2, at: 30 }, { f: 2, at: 95 }],
  },
  {
    id: 'sead', name: 'IRON HAND', short: 'LUFTVÆRNSJAGT',
    brief: ['SLÅ FJENDENS LUFTVÆRN UD: RADAREN OG ALLE STILLINGER.', 'ANTIRADARMISSILER LÅSER KUN PÅ RADARER.'],
    waves: [{ f: 2, at: 45 }],
  },
  {
    id: 'convoy', name: 'KONVOJEN', short: 'KONVOJ',
    brief: ['EN KONVOJ KØRER MOD FRONTEN.', 'ØDELÆG MINDST 6 AF 8 KØRETØJER, FØR DE NÅR FREM.'],
    waves: [{ f: 2, at: 35 }],
  },
  {
    id: 'defend', name: 'FORSVAR BASEN', short: 'FORSVAR',
    brief: ['FJENDTLIGE BOMBEFLY ANGRIBER DIN BASE MED JAGERESKORTE.', 'SKYD DEM NED. MISTER DU 2 AF 3 BYGNINGER, ER DET TABT.'],
    waves: [{ s: 2, at: 5 }, { s: 2, f: 1, clear: 1 }, { s: 3, f: 2, clear: 1 }],
  },
  {
    id: 'csar', name: 'REDNINGEN', short: 'REDNING', heliOnly: true,
    brief: ['EN PILOT ER SKUDT NED BAG FRONTEN. LAND VED HAM,', 'HENT HAM, OG LAND PÅ DIN LANDINGSPLADS (KUN HELIKOPTRE).'],
    waves: [{ h: 1, at: 25 }, { h: 1, f: 1, pickup: 1 }],
  },
];

// fjender og luftværn pr. æra
const ERA = {
  ww1: { f: ['dvii', 'dr1'], s: ['camel'], h: ['dr1'], aa: ['mg', 'archie', 'mg'], sead: ['archie', 'archie', 'archie', 'mg'], conv: ['truck', 'truck', 'truck', 'truck', 'truck', 'truck', 'truck', 'truck'], esc: [], pilot: ['mg', 'mg'] },
  ww2: { f: ['bf109', 'fw190', 'me110'], s: ['ju87', 'he111'], h: ['bf109'], aa: ['bofors', 'flak88', 'bofors'], sead: ['radar', 'flak88', 'flak88', 'bofors'], conv: ['truck', 'truck', 'tank', 'truck', 'tank', 'truck', 'tank', 'truck'], esc: ['bofors'], pilot: ['bofors', 'mg'] },
  korea: { f: ['mig15'], s: ['f86'], h: ['mig15'], aa: ['aaa37', 'aaa85', 'aaa37'], sead: ['radar', 'aaa85', 'aaa85', 'aaa37'], conv: ['truck', 'truck', 'tank', 'truck', 'truck', 'tank', 'truck', 'truck'], esc: ['zpu'], pilot: ['zpu', 'aaa37'] },
  vietnam: { f: ['mig21'], s: ['a6', 'f4'], h: ['mi24'], aa: ['zpu', 'aaa37', 'sa7'], sead: ['radar', 'sa2', 'sa2', 'zpu'], conv: ['truck', 'truck', 'tank', 'truck', 'truck', 'tank', 'truck', 'truck'], esc: ['zpu'], pilot: ['zpu', 'sa7'] },
  modern: { f: ['su27', 'mig29'], s: ['f16', 'f117'], h: ['ka52', 'mi24'], aa: ['shilka', 'igla', 'ciws'], sead: ['radar', 'tor', 'tor', 'shilka'], conv: ['truck', 'tank', 'truck', 'tank', 'truck', 'tank', 'truck', 'tank'], esc: ['shilka'], pilot: ['igla', 'shilka'] },
};
const eraOf = (world) => ERA[ARENAS[world.arena | 0].era] || ERA.modern;
const hasRadar = (era) => era.sead.includes('radar');

function rand(world) {
  const r = rngNext(world.rng);
  world.rng = r.state;
  return r.value;
}

function wrapDx(d) {
  return d - Math.round(d / WORLD_W) * WORLD_W;
}

/** Nærmeste sted ved x, hvor der er fri grund (ingen ruin, bakke eller anden enhed inden for gap). */
function freeX(world, x, gap = 30) {
  const ar = ARENAS[world.arena | 0];
  for (let d = 0; d < 1200; d += 6) {
    for (const sg of d ? [1, -1] : [1]) {
      let xx = x + sg * d;
      xx -= Math.floor(xx / WORLD_W) * WORLD_W;
      if (ar.solid.length && solidHit(ar, xx, 8, 18)) continue;
      if (world.ground.some((u) => !UNIT_TYPES[u.k].alt && Math.abs(wrapDx(u.x - xx)) < gap)) continue;
      return xx;
    }
  }
  return x;
}

/** Sæt en enhed på fri grund så tæt på x som muligt. */
function place(world, id, x, side, opts) {
  return addUnit(world, id, freeX(world, x), side, opts);
}

/** Hvilken generation er flyet? 0 = 1. verdenskrig, 1 = 2. verdenskrig, 2 = tidlige jetfly, 3 = 1960'erne, 4 = moderne. */
function generation(pl) {
  const era = pl.era || '';
  if (era.startsWith('1. verdenskrig')) return 0;
  if (era.startsWith('2. verdenskrig') || era.startsWith('1930')) return 1;
  if (era.startsWith('Tidlig jet') || era.startsWith('Koreakrigen')) return 2;
  if (era.startsWith("1960'erne")) return 3;
  return 4;
}

/** Missionsvåbnet for et fly: [missiltype, antal] eller null. */
export function specialFor(mid, pl, era) {
  return specialBase(mid, pl, era);
}

function specialBase(mid, pl, era) {
  if (mid === 'cap' || mid === 'defend' || mid === 'csar') return null;
  // Iron Hand: kun fly, der historisk havde antiradarmissiler (F-4 med Shrike, F-16 med HARM)
  if (mid === 'sead' && pl.arm && era && hasRadar(era)) return pl.arm;
  // flyets eget historiske jordvåben (erstatter våben nr. 2). Bombeflyene har deres bomber i standardbevæbningen
  return pl.ground || null;
}

/** Bomberne, et fjendtligt bombefly har med: dets egne (standard eller missionsvåben). */
function bombsFor(pl) {
  return specialBase('strike', pl, null);
}

/** Flyets data (som state.planeOf, men uden at importere state.js). */
function planeData(p) {
  const base = withLoadout(planeById(p.planeId), p.load | 0);
  return preparePlane(p.sw >= 0 ? withSpecial(base, MISSILES[p.sw].id, p.swn) : base);
}

function setSpecial(p, sp) {
  p.sw = sp ? missileIndex(sp[0]) : -1;
  p.swn = sp ? sp[1] : 0;
}

/** Spilleren starter (igen) over sit eget land; helikoptre på landingspladsen i redningen. */
function spawnPlayer(world) {
  const p = world.players[0];
  const pl = planeData(p);
  const ar = ARENAS[world.arena | 0];
  const home = world.ms.home;
  if (pl.heli) {
    const onPad = MISSIONS[world.ms.id].id === 'csar';
    resetPlane(p.s, pl, home, onPad ? HELI_GROUND : clearSpot(ar, home, 180), 0);
    p.s.v = 0;
    p.s.vx = 0;
    p.s.vy = 0;
  } else {
    resetPlane(p.s, pl, home - 200, clearSpot(ar, home - 200, 500), 0);
  }
}

/** Kaldes af spawnAll, når en mission starter: missionens enheder, spilleren og de ledige fjendepladser. */
export function setupMission(world) {
  const M = MISSIONS[world.ms.id | 0];
  const era = eraOf(world);
  const ms = world.ms;
  ms.home = freeX(world, HOME, 0); // landingspladsen/basen: fri grund midt i eget land
  Object.assign(ms, { state: 0, t: 0, endT: 0, lives: LIVES, kills: 0, done: 0, need: 0, total: 0, wave: 0, clearT: 0, esc: 0, carry: 0, pick: 0, rsp: 0, reason: 0, lost: 0 });

  // spilleren
  while (world.players.length < MAX_ENEMIES + 1) world.players.push({ planeId: 'f16', load: 0, team: 1, on: 0, role: 0, sw: -1, swn: 0, s: {} });
  const me = world.players[0];
  me.team = 0;
  me.on = 1;
  setSpecial(me, specialFor(M.id, planeById(me.planeId), era));
  spawnPlayer(world);
  // ledige fjendepladser
  for (let i = 1; i < world.players.length; i++) {
    const p = world.players[i];
    p.team = 1;
    p.on = 0;
    p.role = 0;
    setSpecial(p, null);
    resetPlane(p.s, planeData(p), ENEMY, 800, 0.5);
    p.s.alive = 0;
    p.s.counted = 1;
  }

  // missionens enheder
  const tgt = { tgt: 1 };
  if (M.id === 'cap') ms.need = 8;
  if (M.id === 'strike') {
    ['depot', 'ammo', 'depot', 'ammo'].forEach((id, k) => place(world, id, ENEMY - 110 + k * 70, 1, tgt));
    era.aa.forEach((id, k) => place(world, id, ENEMY - 170 + k * 160, 1));
    ms.need = 4;
  }
  if (M.id === 'sead') {
    era.sead.forEach((id, k) => place(world, id, ENEMY - 210 + k * 130, 1, tgt));
    ms.need = era.sead.length;
  }
  if (M.id === 'convoy') {
    // konvojen starter på fri grund dybt inde i fjendens land (de bageste kan komme ud af en tunnel)
    let x0 = ENEMY + 330;
    const ar = ARENAS[world.arena | 0];
    while (x0 > FRONT + 450 && ar.solid.length && solidHit(ar, x0, 8, 18)) x0 -= 6;
    const vx = -(x0 - (FRONT + 60)) / 70; // den forreste når frem efter 70 s
    era.conv.forEach((id, k) => addUnit(world, id, x0 + k * 42, 1, { tgt: 1, vx }));
    era.esc.forEach((id, k) => addUnit(world, id, x0 + 3.5 * 42 + k * 60, 1, { vx }));
    era.esc.forEach((id, k) => addUnit(world, id, x0 - 30 - k * 60, 1, { vx }));
    ms.need = 6;
    ms.total = era.conv.length;
  }
  if (M.id === 'defend') {
    ['depot', 'hq', 'ammo'].forEach((id, k) => place(world, id, ms.home - 110 + k * 110, 0, tgt));
    ms.need = M.waves.reduce((n, w) => n + (w.f || 0) + (w.s || 0) + (w.h || 0), 0);
  }
  if (M.id === 'csar') {
    addUnit(world, 'pad', ms.home, 0);
    place(world, 'pilot', ENEMY + 40, 0, tgt);
    era.pilot.forEach((id, k) => place(world, id, ENEMY - 160 + k * 360, 1));
    ms.need = 1;
  }
}

function activeEnemies(world) {
  let n = 0;
  for (let i = 1; i < world.players.length; i++) if (world.players[i].on) n++;
  return n;
}

/** Send et fjendtligt fly ind. kind: 'f' jager, 's' bombefly, 'h' jæger (helst helikopter). */
function spawnEnemy(world, kind) {
  const slot = world.players.findIndex((p, i) => i > 0 && !p.on);
  if (slot < 0) return false;
  const era = eraOf(world);
  const list = era[kind] || era.f;
  const p = world.players[slot];
  p.planeId = list[Math.floor(rand(world) * list.length)];
  p.load = 0;
  p.team = 1;
  p.on = 1;
  p.role = kind === 's' ? 1 : 0;
  setSpecial(p, kind === 's' ? bombsFor(planeById(p.planeId)) : null);
  const pl = planeData(p);
  const me = world.players[0].s;
  let x = ENEMY + (rand(world) - 0.5) * 700;
  // jagere dukker ikke op lige oven i spilleren (bombefly kommer altid fra fjendens side)
  if (kind !== 's' && Math.abs(wrapDx(x - me.x)) < 650) x += wrapDx(x - me.x) >= 0 ? 700 : -700;
  x -= Math.floor(x / WORLD_W) * WORLD_W;
  const y = pl.heli ? 260 + rand(world) * 120 : kind === 's' ? 430 + rand(world) * 120 : 650 + rand(world) * 250;
  // mod spilleren (bombefly: mod basen ad den korteste vej)
  const goal = kind === 's' ? world.ms.home : me.x;
  const a = wrapDx(goal - x) >= 0 ? 0 : 0.5;
  resetPlane(p.s, pl, x, clearSpot(ARENAS[world.arena | 0], x, y), a);
  if (pl.heli) {
    p.s.vx = 0;
    p.s.v = 0;
  }
  return true;
}

function finish(world, won, reason) {
  const ms = world.ms;
  if (ms.state) return;
  ms.state = won ? 1 : 2;
  ms.reason = reason || 0;
  ms.endT = 0;
  world.events.push({ t: won ? 'mwin' : 'mfail', reason: ms.reason });
}

/** Grunde til et nederlag (vises af HUD'en). */
export const FAIL_REASONS = ['', 'DU HAR IKKE FLERE FLY', 'BASEN ER ØDELAGT', 'KONVOJEN NÅEDE FREM', 'PILOTEN OMKOM'];

/** Ét tik af missionen (efter simuleringen af fly, skud og jordforsvar). */
export function stepMission(world, planes) {
  const ms = world.ms;
  const M = MISSIONS[ms.id | 0];
  const ev = world.events;
  ms.t += DT;
  if (ms.state) {
    ms.endT += DT;
    return;
  }

  // --- nedskudte fjender ---
  for (let i = 1; i < world.players.length; i++) {
    const p = world.players[i];
    if (!p.on) continue;
    const s = p.s;
    if ((s.dying || !s.alive) && !s.counted) {
      s.counted = 1;
      ms.kills++;
      ev.push({ t: 'mkill', p: i });
    }
    if (!s.alive) p.on = 0; // pladsen er ledig igen
    // et bombefly uden bomber vender hjem og forsvinder efter et stykke tid
    if (p.on && p.role === 1 && s.alive && !s.dying) {
      const pl = planes[i];
      const k = (pl.missiles || []).findIndex((e) => MISSILES[missileIndex(e.type)].kind === 'bomb');
      const left = k < 0 ? 0 : k === 0 ? s.m0 : k === 1 ? s.m1 : s.m2 | 0;
      if (left <= 0) {
        s.home = (s.home || 0) + DT;
        if (s.home > 8) {
          p.on = 0;
          s.alive = 0;
          ev.push({ t: 'bomberHome', p: i });
        }
      }
    }
  }

  // --- spilleren ---
  const me = world.players[0];
  const s = me.s;
  if ((s.dying || !s.alive) && !s.counted) {
    s.counted = 1;
    ms.lives--;
    ms.rsp = RESPAWN;
    if (ms.carry) return finish(world, false, 4);
    if (ms.lives <= 0) return finish(world, false, 1);
  }
  if (!s.alive && ms.lives > 0) {
    ms.rsp -= DT;
    if (ms.rsp <= 0) {
      spawnPlayer(world);
      ev.push({ t: 'respawn', p: 0 });
    }
  }

  // --- fjendtlige bølger ---
  const active = activeEnemies(world);
  if (active === 0 && ms.clearT <= 0) ms.clearT = 4;
  if (active > 0) ms.clearT = 0;
  if (ms.clearT > 0) ms.clearT -= DT;
  const w = M.waves[ms.wave];
  if (w) {
    const go = w.at !== undefined ? ms.t >= w.at : w.clear ? active === 0 && ms.clearT <= 0.001 : w.pickup ? ms.carry : false;
    if (go) {
      let n = 0;
      for (const k of ['s', 'f', 'h']) for (let j = 0; j < (w[k] || 0); j++) if (spawnEnemy(world, k)) n++;
      ms.wave++;
      ms.clearT = 0;
      // ny bølge: spilleren får fyldt kanon, missiler/bomber og modtræk op (ikke liv og brændstof)
      const me = world.players[0].s;
      let re = 0;
      if (n > 0 && ms.wave > 1 && me.alive && !me.dying) {
        const pl = planes[0];
        const list = pl.missiles || [];
        me.ammo = pl.gun ? pl.gun.ammo : 0;
        me.m0 = list[0] ? list[0].count : 0;
        me.m1 = list[1] ? list[1].count : 0;
        me.m2 = list[2] ? list[2].count : 0;
        me.flares = pl.flares || 0;
        me.chaff = pl.chaff || 0;
        me.heat = 0;
        me.jam = 0;
        re = 1;
      }
      ev.push({ t: 'wave', n, s: w.s || 0, re });
    }
  }

  // --- målet ---
  const tg = world.ground.filter((u) => u.tgt);
  if (M.id === 'cap') {
    ms.done = ms.kills;
    if (ms.done >= ms.need) finish(world, true);
  } else if (M.id === 'strike' || M.id === 'sead') {
    ms.done = tg.filter((u) => !u.alive).length;
    if (ms.done >= ms.need) finish(world, true);
  } else if (M.id === 'convoy') {
    for (const u of world.ground) {
      if (!u.alive || !u.vx) continue;
      const past = wrapDx(u.x - (FRONT + 60)) < 0 && wrapDx(u.x - FRONT) > -200;
      if (!past) continue;
      if (u.tgt) {
        u.alive = 0;
        u.tgt = 2; // nået frem
        ms.esc++;
        ev.push({ t: 'escaped', x: u.x });
      } else u.vx = 0; // eskorten bliver stående ved fronten
    }
    ms.done = tg.filter((u) => !u.alive && u.tgt === 1).length;
    if (ms.done >= ms.need) finish(world, true);
    else if (ms.total - ms.esc < ms.need) finish(world, false, 3);
  } else if (M.id === 'defend') {
    ms.lost = tg.filter((u) => !u.alive).length;
    ms.done = ms.kills;
    if (ms.lost >= 2) finish(world, false, 2);
    else if (ms.wave >= M.waves.length && activeEnemies(world) === 0) finish(world, true);
  } else if (M.id === 'csar') {
    const pilot = world.ground.find((u) => u.tgt);
    const pad = world.ground.find((u) => u.k === PAD);
    const landed = s.alive && !s.dying && s.y <= HELI_GROUND + 1 && Math.abs(s.vx) < 25;
    if (!ms.carry && pilot) {
      if (landed && Math.abs(wrapDx(s.x - pilot.x)) < 32) {
        ms.pick += DT;
        if (ms.pick >= PICKUP_TIME) {
          ms.carry = 1;
          pilot.alive = 0;
          pilot.tgt = 2;
          ev.push({ t: 'pickup', x: pilot.x });
        }
      } else ms.pick = 0;
    }
    if (ms.carry && landed && pad && Math.abs(wrapDx(s.x - pad.x)) < 40) {
      ms.done = 1;
      finish(world, true);
    }
  }
}

/** Hvor er missionens næste mål? [x, y] eller null (til pilen i HUD'en). */
export function objectiveOf(world) {
  const ms = world.ms;
  if (!ms || ms.state) return null;
  const M = MISSIONS[ms.id | 0];
  const me = world.players[0].s;
  if (M.id === 'csar') {
    if (ms.carry) return [ms.home, 0];
    const pilot = world.ground.find((u) => u.tgt === 1);
    return pilot ? [pilot.x, 0] : null;
  }
  if (M.id === 'cap' || M.id === 'defend') return null; // fjendens fly har deres egne pile
  let best = null;
  let bd = 1e9;
  for (const u of world.ground) {
    if (u.tgt !== 1 || !u.alive) continue;
    const d = Math.abs(wrapDx(u.x - me.x));
    if (d < bd) {
      bd = d;
      best = [u.x, 0];
    }
  }
  return best;
}
