// state.js – hele spillets tilstand, runder og point, kopi/gendan og kontrolsum.
//
// Tilstanden er kun tal og arrays/objekter af tal, så den kan kopieres billigt
// (rollback i fase 4) og sammenlignes mellem to computere med en kontrolsum.
// world.events er hændelser fra det seneste tik (lyd og grafik); de er ikke en del af tilstanden.

import { preparePlane, resetPlane, killPlane, stepPlane, parkPlane, touchDown, EV, DT, SPAWN_Y, WORLD_W, RWY_Y, HELI_GROUND } from './flight.js';
import { fireGuns, stepBullets } from './weapons.js';
import { clearThreats, stepSeeker, stepCountermeasures, stepMissiles, stepDecoys, updateThreats, useArena, teamOf } from './missiles.js';
import { cosT, sinT, atan2T, rngNext } from './fixedmath.js';
import { planeById, withLoadout, withSpecial, randomPool } from '../data/planes.js';
import { MISSILES } from '../data/missiles.js';
import { arenaOf, solidHit, liftAt, inBubble, clearSpot } from './arena.js';
import { initUnits, stepGround, stepShells, unitCrash, damageUnit } from './ground.js';
import { setupMission, stepMission } from './mission.js';

export const MODE = { SOLO: 0, DUEL: 1, MISSION: 2 };
export const PHASE = { COUNTDOWN: 0, FIGHT: 1, ROUND_END: 2, MATCH_END: 3 };
export const WIN_SCORE = 3;          // første til 3 sejre (bedst af 5)
const COUNTDOWN_TIME = 3;
const ROUND_END_TIME = 4.5;
const SOLO_RESPAWN = 2.5;
const SERVICE = 3;                   // s på basen for fuld genladning og reparation

/**
 * Flybasen for et hold i duel (null uden for duel): x = midten af landingsbanen, len = længden,
 * dir = startretningen (mod fronten). Spiller 2's base er spejlet.
 */
export function baseOf(world, team) {
  if (world.mode !== MODE.DUEL || world.air) return null;
  const b = arenaOf(world).base;
  if (!b) return null;
  return team === 0 ? { x: b[0], len: b[1], dir: 1 } : { x: WORLD_W - b[0], len: b[1], dir: -1 };
}

/** Vandret afstand fra basens midte (banen går rundt). */
function baseDx(b, x) {
  let dx = x - b.x;
  dx -= Math.round(dx / WORLD_W) * WORLD_W;
  return dx;
}

/** Automatisk landing på egen base, og genladning/reparation når flyet holder stille. */
function stepBase(world, i, pl, ev) {
  const s = world.players[i].s;
  const b = baseOf(world, teamOf(world, i));
  if (!b || !s.alive || s.dying) return;
  const dx = Math.abs(baseDx(b, s.x));
  let parked;
  if (pl.heli) {
    parked = dx <= b.len / 2 + 30 && s.y <= HELI_GROUND + 0.5 && Math.abs(s.vx) < 15;
  } else {
    // tæt nok og langsomt nok: hjulene sættes ned af sig selv
    if (!s.gnd && s.gHold < 0) s.gHold = Math.min(0, s.gHold + DT);
    if (!s.gnd && s.gHold >= 0 && !(s.flat > 0) && s.vy < 25 && dx <= b.len / 2 + 30 && s.y < 55 && s.v < pl.stall * 2.2 && Math.abs(sinT(s.a)) < 0.5) {
      touchDown(s);
      ev.push({ t: 'land', p: i });
    }
    parked = s.gnd && s.v < 3 && dx <= b.len / 2 + 40;
  }
  if (!parked) {
    if (!s.gnd || s.v >= 3) s.svc = 0;
    return;
  }
  if (s.svc === 0) ev.push({ t: 'service', p: i });
  const before = s.svc;
  s.svc += DT;
  const hp = pl.hp || 100;
  s.hp = Math.min(hp, s.hp + (hp / SERVICE) * DT);
  if (before < SERVICE && s.svc >= SERVICE) {
    s.hp = hp;
    s.ammo = pl.gun ? pl.gun.ammo : 0;
    const ms = pl.missiles || [];
    s.m0 = ms[0] ? ms[0].count : 0;
    s.m1 = ms[1] ? ms[1].count : 0;
    s.m2 = ms[2] ? ms[2].count : 0;
    s.flares = pl.flares || 0;
    s.chaff = pl.chaff || 0;
    s.fuel = pl.fuel || 0;
    s.heat = 0;
    s.jam = 0;
    ev.push({ t: 'serviced', p: i });
  }
}

export const SERVICE_TIME = SERVICE;

function spawnPoint(world, i) {
  const ar = arenaOf(world);
  let sp;
  if (world.mode === MODE.SOLO) sp = i === 0 ? { x: 300, y: SPAWN_Y, a: 0 } : { x: 300 + WORLD_W / 2, y: 750, a: 0.5 };
  // hver runde: modsatte sider, flyver mod hinanden i forskellig højde
  else sp = i === 0 ? { x: WORLD_W / 2 - 450, y: 450, a: 0 } : { x: WORLD_W / 2 + 450, y: 750, a: 0.5 };
  sp.y = clearSpot(ar, sp.x, sp.y);
  return sp;
}

/** Tilfældig kamp: spillere med rnd > 0 får et nyt fly fra periode rnd - 1 i hver runde. */
function drawRandomPlanes(world) {
  for (const p of world.players) {
    if (!(p.rnd > 0)) continue;
    const pool = randomPool(p.rnd - 1);
    if (!pool.length) continue;
    const r = rngNext(world.rng);
    world.rng = r.state;
    let k = Math.min(pool.length - 1, Math.floor(r.value * pool.length));
    // ikke det samme fly som i sidste runde (hvis der er andre at vælge imellem)
    if (pool.length > 1 && pool[k] === p.planeId) k = (k + 1) % pool.length;
    p.planeId = pool[k];
    p.load = 0;
  }
}

function spawnAll(world) {
  drawRandomPlanes(world);
  world.players.forEach((p, i) => {
    const sp = spawnPoint(world, i);
    const pl = planeOf(p);
    resetPlane(p.s, pl, sp.x, sp.y, sp.a);
    // duel: begge starter på deres egen flybase i hver sin ende af banen
    const b = baseOf(world, p.team);
    if (b) {
      const x = b.x - b.dir * (b.len / 2 - 18);
      if (pl.heli) {
        Object.assign(p.s, { x, y: HELI_GROUND, v: 0, vx: 0, vy: 0, thr: 0 });
      } else parkPlane(p.s, x, b.dir);
      p.s.svc = 99; // allerede fuldt lastet
    }
  });
  world.bullets = [];
  world.missiles = [];
  world.decoys = [];
  world.shells = [];
  world.ground = initUnits(arenaOf(world)); // jordforsvaret er helt igen ved hver ny runde
  // banens varmekilder (brande) er faste "flares", som IR-missiler kan gå efter
  for (const [x, y, str] of arenaOf(world).heat || []) {
    world.decoys.push({ id: world.nextId++, kind: 2, owner: -1, x, y, vx: 0, vy: 0, life: 1, str });
  }
  if (world.mode === MODE.MISSION) setupMission(world);
}

/** Flyets data med det valgte våbenvalg (loadout). */
export function planeOf(p) {
  const base = withLoadout(planeById(p.planeId), p.load | 0);
  return preparePlane(p.sw >= 0 ? withSpecial(base, MISSILES[p.sw].id, p.swn) : base);
}

/**
 * Ny verden. planeIds: flyenes id. opts: { arena (indeks i ARENAS), loads ([våbenvalg pr. spiller]) }.
 */
export function makeWorld(planeIds, seed, mode, opts = {}) {
  const world = {
    tick: 0,
    rng: seed | 0,
    mode: mode !== undefined ? mode : planeIds.length > 1 ? MODE.DUEL : MODE.SOLO,
    phase: PHASE.FIGHT,
    timer: 0,
    round: 1,
    score: planeIds.map(() => 0),
    winner: -1,
    arena: opts.arena | 0,
    air: opts.air ? 1 : 0, // 1 = ingen flybaser: flyene starter i luften (bruges af testene)
    // team: hold (0/1). on: med i spillet (missionernes fjender kommer og går). role: computerens opgave.
    // sw/swn: missionsvåben (indeks i MISSILES, -1 = intet) og antal
    players: planeIds.map((id, i) => ({ planeId: id, rnd: (opts.rnd && opts.rnd[i]) | 0, load: (opts.loads && opts.loads[i]) | 0, team: opts.teams ? opts.teams[i] : i, on: 1, role: 0, sw: -1, swn: 0, s: {} })),
    bullets: [],
    missiles: [],
    decoys: [],
    shells: [],
    ground: [],
    nextId: 1,
    events: [],
  };
  if (world.mode === MODE.MISSION) world.ms = { id: opts.mission | 0 };
  spawnAll(world);
  if (world.mode === MODE.DUEL) {
    world.phase = PHASE.COUNTDOWN;
    world.timer = COUNTDOWN_TIME;
  }
  return world;
}

/** Kør ét tik. inputs[i] er input-bits for spiller i. Returnerer world.events. */
export function stepWorld(world, inputs) {
  world.events = [];
  world.tick++;
  const ev = world.events;
  const planes = world.players.map(planeOf);

  // nedtælling: flyene står stille
  if (world.phase === PHASE.COUNTDOWN) {
    const before = Math.ceil(world.timer);
    world.timer -= DT;
    if (world.timer <= 0) {
      world.phase = PHASE.FIGHT;
      world.timer = 0;
      ev.push({ t: 'go' });
    } else if (Math.ceil(world.timer) < before) {
      ev.push({ t: 'count', n: Math.ceil(world.timer) });
    }
    return ev;
  }

  const gunsHot = world.phase === PHASE.FIGHT;
  const ar = arenaOf(world);
  useArena(ar);
  clearThreats(world);
  for (let i = 0; i < world.players.length; i++) {
    const p = world.players[i];
    if (!p.on) continue;
    const s = p.s;
    const input = inputs[i] | 0;
    const wasDying = s.dying;
    // opvind (damp fra elkedlen) og sæbebobler, der bremser
    if (s.alive && !s.dying) {
      const lift = liftAt(ar, s.x, s.y);
      if (lift > 0 && !(s.flat > 0)) {
        // opvinden løfter flyet: farten får et skub opad, og næsen følger med
        s.vy += lift * DT;
        s.v = Math.sqrt(s.vx * s.vx + s.vy * s.vy);
        s.a = atan2T(s.vy, s.vx);
      }
      if (inBubble(ar, world.tick, s.x, s.y, planes[i].hitR * 0.5)) {
        s.v *= 1 - 1.6 * DT;
        if (!s.bub) ev.push({ t: 'bubble', p: i, x: s.x, y: s.y });
        s.bub = 1;
      } else s.bub = 0;
    }
    let e = stepPlane(s, planes[i], input, DT);
    // forhindringer: flyver man ind i en kop, er det slut
    // på landingsbanen: en forhindring stopper flyet (det ruller ikke ind i den)
    if (s.gnd && ar.solid.length && solidHit(ar, s.x, s.y, planes[i].hitR * 0.55)) {
      s.x -= s.vx * DT;
      s.x -= Math.floor(s.x / WORLD_W) * WORLD_W;
      s.v = 0;
      s.vx = 0;
    }
    if (s.alive && ar.solid.length && solidHit(ar, s.x, s.y, planes[i].hitR * 0.55)) {
      s.alive = 0;
      s.dying = 0;
      e |= EV.CRASH;
    }
    // balloner og spærreballoners wirer: både flyet og ballonen går til
    if (s.alive && world.ground.length) {
      const hit = unitCrash(world, s.x, s.y, planes[i].hitR * 0.55, teamOf(world, i));
      if (hit >= 0) {
        damageUnit(world, hit, 1e9, i);
        s.alive = 0;
        s.dying = 0;
        e |= EV.CRASH;
      }
    }
    if (world.mode === MODE.DUEL) stepBase(world, i, planes[i], ev);
    if (e & EV.CRASH) ev.push({ t: 'crash', p: i, x: s.x, y: s.y, shot: wasDying });
    if (e & EV.STALL) ev.push({ t: 'stall', p: i });
    if (e & EV.FLAT) ev.push({ t: 'flat', p: i });
    if (gunsHot) fireGuns(world, i, input, planes[i]);
    else s.fireBtn = input & 32 ? 1 : 0;
    stepCountermeasures(world, i, input, planes);
    stepSeeker(world, i, input, planes, gunsHot);
  }
  if (world.ground.length) stepGround(world, ar, planes, gunsHot);
  stepBullets(world, planes);
  stepShells(world, ar, planes);
  stepMissiles(world, planes);
  stepDecoys(world);
  updateThreats(world, planes);

  // ingen kollision mellem flyene: de flyver igennem hinanden (sammenstød gjorde spillet for svært)

  if (world.mode === MODE.MISSION) {
    stepMission(world, planes);
    return ev;
  }

  if (world.mode === MODE.SOLO) {
    world.players.forEach((p, i) => {
      const s = p.s;
      // point i flyvetest: hvem har skudt hvem ned
      if ((s.dying || !s.alive) && !s.counted) {
        s.counted = 1;
        if (world.players.length > 1) world.score[1 - i]++;
      }
      if (!s.alive) {
        if (s.respawn <= 0) s.respawn = SOLO_RESPAWN;
        s.respawn -= DT;
        if (s.respawn <= 0) {
          if (i === 0) {
            const left = cosT(s.a) < 0;
            resetPlane(s, planes[0], s.x, clearSpot(ar, s.x, SPAWN_Y), left ? 0.5 : 0);
          } else {
            // målet kommer igen på den anden side af banen
            const o = world.players[0].s;
            const x = o.x + WORLD_W / 2;
            resetPlane(s, planes[i], x - Math.floor(x / WORLD_W) * WORLD_W, clearSpot(ar, x, 750), cosT(o.a) < 0 ? 0 : 0.5);
          }
          s.counted = 0;
          ev.push({ t: 'respawn', p: i });
        }
      }
    });
    return ev;
  }

  // --- runder og point ---
  if (world.phase === PHASE.FIGHT) {
    const down = world.players.map((p) => !p.s.alive || p.s.dying);
    if (down[0] || down[1]) {
      if (down[0] && down[1]) {
        ev.push({ t: 'roundDraw' });
      } else {
        const w = down[0] ? 1 : 0;
        world.score[w]++;
        ev.push({ t: 'roundWin', p: w });
      }
      world.phase = PHASE.ROUND_END;
      world.timer = ROUND_END_TIME;
    }
  } else if (world.phase === PHASE.ROUND_END) {
    world.timer -= DT;
    if (world.timer <= 0) {
      const best = world.score[0] >= world.score[1] ? 0 : 1;
      if (world.score[best] >= WIN_SCORE) {
        world.phase = PHASE.MATCH_END;
        world.winner = best;
        ev.push({ t: 'matchEnd', p: best });
      } else {
        world.round++;
        spawnAll(world);
        world.phase = PHASE.COUNTDOWN;
        world.timer = COUNTDOWN_TIME;
        ev.push({ t: 'round', n: world.round });
      }
    }
  }
  return ev;
}

export function cloneWorld(world) {
  return {
    tick: world.tick,
    rng: world.rng,
    mode: world.mode,
    phase: world.phase,
    timer: world.timer,
    round: world.round,
    score: world.score.slice(),
    winner: world.winner,
    arena: world.arena,
    air: world.air,
    players: world.players.map((p) => ({ planeId: p.planeId, rnd: p.rnd, load: p.load, team: p.team, on: p.on, role: p.role, sw: p.sw, swn: p.swn, s: { ...p.s } })),
    bullets: world.bullets.map((b) => ({ ...b })),
    missiles: world.missiles.map((m) => ({ ...m })),
    decoys: world.decoys.map((d) => ({ ...d })),
    shells: world.shells.map((o) => ({ ...o })),
    ground: world.ground.map((o) => ({ ...o })),
    nextId: world.nextId,
    ms: world.ms ? { ...world.ms } : undefined,
    events: [],
  };
}

const f64 = new Float64Array(1);
const u32 = new Uint32Array(f64.buffer);

/** FNV-1a over alle tal i tilstanden (bit for bit). */
export function checksum(world) {
  let h = 0x811c9dc5;
  const mix = (x) => {
    f64[0] = x + 0; // -0 og 0 regnes ens (JSON gør -0 til 0)
    h = Math.imul(h ^ u32[0], 16777619);
    h = Math.imul(h ^ u32[1], 16777619);
  };
  for (const k of ['tick', 'rng', 'mode', 'phase', 'timer', 'round', 'winner', 'nextId', 'arena']) mix(world[k]);
  world.score.forEach(mix);
  for (const p of world.players) {
    mix(p.load | 0);
    mix(p.team | 0); mix(p.on | 0); mix(p.role | 0); mix(p.sw | 0); mix(p.swn | 0);
    mix(PLANE_HASH(p.planeId));
    for (const k of Object.keys(p.s).sort()) mix(p.s[k]);
  }
  mix(world.bullets.length);
  for (const b of world.bullets) {
    mix(b.x); mix(b.y); mix(b.vx); mix(b.vy); mix(b.life); mix(b.owner);
  }
  for (const list of [world.missiles, world.decoys, world.shells, world.ground]) {
    mix(list.length);
    for (const o of list) for (const k of Object.keys(o).sort()) mix(o[k]);
  }
  if (world.ms) for (const k of Object.keys(world.ms).sort()) mix(world.ms[k]);
  return h >>> 0;
}

function PLANE_HASH(id) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return h;
}
