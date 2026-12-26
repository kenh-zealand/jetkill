// ground.js – jordforsvaret i simuleringen: sigte, skud, flakgranater, SAM-missiler og skade.
// Deterministisk (tilfældighed fra world.rng), og tilstanden er kun tal, så den kan kopieres (rollback).
//
// world.ground: [{ k, x, y, side, hp, cd, lock, bt, aim, alive, rt }]
//   k type (indeks i UNIT_TYPES), side 0/1 (ejer), cd nedtælling til næste skud, lock låsefremgang (SAM),
//   bt tid i salven, aim kanonens retning (til tegningen), rt nedtælling til genopbygning (flyvetest)
// world.shells: flakgranater [{ x, y, vx, vy, fuse, owner, k }]

import { DT, WORLD_W, CEILING, killPlane } from './flight.js';
import { sinT, cosT, atan2T, rngNext, clamp } from './fixedmath.js';
import { UNIT_TYPES, unitIndex } from '../data/ground.js';
import { MISSILES, missileIndex } from '../data/missiles.js';
import { losClear, solidHit, sigFactor } from './arena.js';
import { irSignature, radarSignature, teamOf } from './missiles.js';

const SHELL_DROP = 20;       // px/s² – granaterne falder lidt
const REBUILD = 40;          // flyvetest: en ødelagt enhed er tilbage efter så mange sekunder

function rand(world) {
  const r = rngNext(world.rng);
  world.rng = r.state;
  return r.value;
}

function wrapDx(d) {
  return d - Math.round(d / WORLD_W) * WORLD_W;
}

/** Enhedens type. */
export function unitType(u) {
  return UNIT_TYPES[u.k];
}

/** Midten af enhedens træfzone (balloner hænger oppe i luften). */
export function unitCenter(u) {
  const T = UNIT_TYPES[u.k];
  return T.alt ? [u.x, u.y] : [u.x, u.y + T.r * 0.7];
}

/** Banens enheder i starten af en runde. */
export function initUnits(ar) {
  return (ar.units || []).map(([id, x, y]) => {
    const k = unitIndex(id);
    const T = UNIT_TYPES[k];
    return newUnit(k, x, T.alt ? y || 500 : 0, x < WORLD_W / 2 ? 0 : 1);
  });
}

function newUnit(k, x, y, side) {
  const T = UNIT_TYPES[k];
  // vx: fart (konvoj), tgt: missionsmål, tg: spilleren enheden sigter på
  return { k, x, y, side, hp: T.hp, cd: 1 + (x % 7) * 0.2, lock: 0, bt: 0, aim: 0.25, alive: 1, rt: 0, vx: 0, tgt: 0, tg: -1 };
}

/** Tilføj en enhed (missioner). Returnerer dens indeks. */
export function addUnit(world, id, x, side, opts = {}) {
  const k = unitIndex(id);
  const T = UNIT_TYPES[k];
  const u = newUnit(k, x - Math.floor(x / WORLD_W) * WORLD_W, T.alt ? opts.y || 500 : 0, side);
  if (opts.vx) u.vx = opts.vx;
  if (opts.tgt) u.tgt = 1;
  world.ground.push(u);
  return world.ground.length - 1;
}

/**
 * Sprængning (bombe, raket, missil mod jordmål): skader fjendtlige enheder (hold team ≠ enhedens side)
 * inden for radius r fra (x, y). by: spilleren, der står bag.
 */
export function blastAt(world, x, y, r, dmg, team, by) {
  world.events.push({ t: 'blast', x, y, r });
  for (let i = 0; i < world.ground.length; i++) {
    const u = world.ground[i];
    if (!u.alive || u.side === team) continue;
    const T = UNIT_TYPES[u.k];
    if (T.noHit) continue;
    const [cx, cy] = unitCenter(u);
    const d = Math.sqrt(wrapDx(cx - x) ** 2 + (cy - y) ** 2) - T.r;
    if (d >= r) continue;
    damageUnit(world, i, dmg * (d <= 0 ? 1 : 1 - (0.6 * d) / r), by);
  }
}

/**
 * Projektilets sigtepunkt: hvor målet er, når et projektil med farten speed når derhen.
 * Returnerer [vinkel (omgange), tid].
 */
function intercept(ox, oy, t, speed) {
  let dx = wrapDx(t.x - ox);
  let dy = t.y - oy;
  let tgo = Math.sqrt(dx * dx + dy * dy) / speed;
  for (let k = 0; k < 2; k++) {
    const px = dx + t.vx * tgo;
    const py = dy + t.vy * tgo;
    tgo = Math.sqrt(px * px + py * py) / speed;
  }
  return [atan2T(dy + t.vy * tgo, dx + t.vx * tgo), tgo];
}

/**
 * Luftværnets virkning i højden y (1 = fuld). Fuld virkning i den nederste tredjedel af himlen,
 * derefter falder den hurtigt: ca. 0,36 halvvejs op mod loftet og 0,15 helt oppe.
 * Kun + - * /, så begge computere regner præcis det samme.
 */
export function aaAltFactor(y) {
  const low = CEILING / 3;
  if (y <= low) return 1;
  const t = clamp((y - low) / (CEILING - low), 0, 1);
  return 1 - 0.85 * t * (2 - t);
}

/** Ét tik for jordforsvaret. ar: banen, planes: flyenes data. hot: der må skydes. */
export function stepGround(world, ar, planes, hot) {
  const ev = world.events;
  const solo = world.mode === 0;
  for (let ui = 0; ui < world.ground.length; ui++) {
    const u = world.ground[ui];
    const T = UNIT_TYPES[u.k];
    if (!u.alive) {
      if (solo) {
        u.rt -= DT;
        if (u.rt <= 0) {
          u.alive = 1;
          u.hp = T.hp;
          u.cd = 2;
          u.lock = 0;
        }
      }
      continue;
    }
    if (u.vx) {
      u.x += u.vx * DT;
      u.x -= Math.floor(u.x / WORLD_W) * WORLD_W;
    }
    if (!T.wpn) continue;
    if (u.cd > 0) u.cd -= DT;
    if (!hot) continue;
    // mål: den nærmeste fjende, enheden kan se (en SAM holder fast i det mål, den er ved at låse på)
    let ti = -1;
    let bd = 1e9;
    for (let j = 0; j < world.players.length; j++) {
      if (teamOf(world, j) === u.side) continue;
      const c = world.players[j].s;
      if (!c.alive || c.dying) continue;
      const cdx = wrapDx(c.x - u.x);
      const cdy = c.y - (u.y + T.h);
      let cd = Math.sqrt(cdx * cdx + cdy * cdy);
      if (cd > T.range || cdy <= 0 || c.y < (T.minAlt || 0) || c.y > (T.maxAlt || 1e9)) continue;
      // radarstyrede enheder ser først et stealthfly helt tæt på (IR-missiler og kanoner med øjne ser det)
      if (T.radar && planes[j].stealthR && cd > planes[j].stealthR && !(T.wpn === 'sam' && MISSILES[missileIndex(T.missile)].kind === 'ir')) continue;
      if (j === u.tg) cd *= 0.6;
      if (cd < bd && losClear(ar, u.x, u.y + T.h, cdx, cdy)) {
        bd = cd;
        ti = j;
      }
    }
    if (ti !== u.tg) {
      u.lock = 0;
      u.bt = 0;
      u.tg = ti;
    }
    if (ti < 0) continue;
    const t = world.players[ti].s;
    const tpl = planes[ti];
    if (T.wpn === 'radar') {
      t.rwr = Math.max(t.rwr, 1); // tidlig varsling: målet hører radaren
      continue;
    }
    const ox = u.x;
    const oy = u.y + T.h;
    const dx = wrapDx(t.x - ox);
    const dy = t.y - oy;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    // kan enheden se målet? (rækkevidde, højde, bakker/bygninger, og røg skjuler for kanoner uden radar)
    let sees = d <= T.range && t.y >= (T.minAlt || 0) && t.y <= (T.maxAlt || 1e9) && dy > 0 && losClear(ar, ox, oy, dx, dy);
    if (sees && !T.radar && sigFactor(ar, t.x, t.y, 'radar') < 0.5) sees = false;
    if (!sees) {
      if (u.lock > 0) u.lock = Math.max(0, u.lock - 2 * DT);
      u.bt = 0;
      continue;
    }
    if (T.radar) t.rwr = Math.max(t.rwr, 1);

    if (T.wpn === 'gun') {
      const [a] = intercept(ox, oy, t, T.speed);
      u.aim = a;
      if (T.radar) t.rwr = Math.max(t.rwr, 2);
      u.bt += DT;
      const period = T.burst ? T.burst[0] + T.burst[1] : 1;
      const firing = !T.burst || u.bt % period < T.burst[0];
      if (!firing) {
        if (u.cd < 0) u.cd = 0;
        continue;
      }
      // sigtefejl + spredning pr. skud
      while (u.cd <= 0) {
        u.cd += 1 / T.rate;
        // højt oppe sigter kanonerne dårligere og projektilerne har mistet kraft
        const f = aaAltFactor(t.y);
        const err = ((rand(world) - 0.5) * 2 * T.aimErr + (rand(world) - 0.5) * 2 * T.spread) * (1 + 2 * (1 - f));
        const aa = a + err;
        world.bullets.push({
          x: ox + cosT(aa) * 6,
          y: oy + sinT(aa) * 6,
          vx: T.speed * cosT(aa),
          vy: T.speed * sinT(aa),
          life: T.range / T.speed,
          owner: -1,
          tm: u.side,
          dmg: T.dmg * f,
          g: 1,
        });
        ev.push({ t: 'gfire', k: u.k, x: ox, y: oy });
      }
    } else if (T.wpn === 'flak') {
      const [a, tgo] = intercept(ox, oy, t, T.speed);
      u.aim = a;
      if (T.radar) t.rwr = Math.max(t.rwr, 2);
      if (u.cd <= 0) {
        // højt oppe: længere mellem skuddene, mere spredning og upræcist tidsrør
        const f = aaAltFactor(t.y);
        u.cd = T.reload * (0.85 + 0.3 * rand(world)) * (1 + 0.4 * (1 - f));
        const aa = a + (rand(world) - 0.5) * 0.02 * (1 + 2 * (1 - f));
        const fuse = tgo * (1 + (rand(world) - 0.5) * 2 * T.err * (1 + 1.2 * (1 - f)));
        world.shells.push({ x: ox + cosT(aa) * 8, y: oy + sinT(aa) * 8, vx: T.speed * cosT(aa), vy: T.speed * sinT(aa), fuse, owner: -1, tm: u.side, k: u.k });
        ev.push({ t: 'gfire', k: u.k, x: ox, y: oy });
      }
    } else if (T.wpn === 'sam') {
      const def = MISSILES[missileIndex(T.missile)];
      const ux = dx / d;
      const uy = dy / d;
      const q = def.kind === 'ir' ? irSignature(tpl, t, ux, uy, def) : radarSignature(tpl, t, ux, uy, d);
      const ok = def.kind === 'ir' ? q >= def.minSig : q >= def.minSig * 0.5;
      u.aim = atan2T(dy, dx);
      if (ok) u.lock += DT * (0.3 + 0.7 * aaAltFactor(t.y)); // højt oppe tager låsningen længere tid
      else u.lock = Math.max(0, u.lock - 2 * DT);
      if (T.radar && u.lock > 0) t.rwr = Math.max(t.rwr, 2);
      // ét missil ad gangen fra hver station
      const busy = world.missiles.some((m) => m.site === ui);
      if (u.lock >= T.lockTime && u.cd <= 0 && !busy) {
        u.cd = T.reload;
        u.lock = 0;
        const a = u.aim;
        world.missiles.push({
          id: world.nextId++, type: MISSILES.indexOf(def), owner: -1, tm: u.side, tgt: ti, gt: -1, decoy: -1,
          x: ox, y: oy + 4, a, v: 90, t: 0,
          lx: t.x, ly: t.y, lvx: t.vx, lvy: t.vy,
          active: 1, lit: 0, notchT: 0, w: 0, los: a, near: 0,
          gnd: 1, site: ui,
        });
        ev.push({ t: 'glaunch', p: u.side, tgt: ti, kind: def.kind, x: ox, y: oy });
      }
    }
  }
}

/** Kan SAM-stationen (missilets affyringssted) stadig se målet? Bruges af halvaktive jordmissiler. */
export function siteSees(world, ar, m, t, tpl) {
  const u = world.ground[m.site];
  if (!u || !u.alive) return false;
  const T = UNIT_TYPES[u.k];
  const oy = u.y + T.h;
  const dx = wrapDx(t.x - u.x);
  const dy = t.y - oy;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 1 || d > T.range * 1.25) return false;
  if (radarSignature(tpl, t, dx / d, dy / d, d) < 0.2) return false;
  return losClear(ar, u.x, oy, dx, dy);
}

/** Flakgranater: flyv, spring ved tidsrøret, og skad fly inden for sprængradius. */
export function stepShells(world, ar, planes) {
  const ev = world.events;
  const keep = [];
  for (const sh of world.shells) {
    sh.vy -= SHELL_DROP * DT;
    sh.x += sh.vx * DT;
    sh.y += sh.vy * DT;
    sh.x -= Math.floor(sh.x / WORLD_W) * WORLD_W;
    sh.fuse -= DT;
    if (sh.y < 0 || (ar.solid.length && solidHit(ar, sh.x, sh.y, 1))) continue;
    if (sh.fuse > 0) {
      keep.push(sh);
      continue;
    }
    const T = UNIT_TYPES[sh.k];
    ev.push({ t: 'flak', x: sh.x, y: sh.y, k: sh.k });
    for (let j = 0; j < world.players.length; j++) {
      if (teamOf(world, j) === sh.tm) continue;
      const s = world.players[j].s;
      if (!s.alive || s.dying) continue;
      const dx = wrapDx(s.x - sh.x);
      const dy = s.y - sh.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      const hr = planes[j].hitR;
      if (d > T.burstR + hr) continue;
      const dmg = T.dmg * (1 - 0.6 * clamp((d - hr) / T.burstR, 0, 1)) * aaAltFactor(s.y);
      s.hp -= dmg;
      ev.push({ t: 'hit', p: j, by: -1, x: s.x, y: s.y, flak: 1 });
      if (s.hp <= 0) {
        s.hp = 0;
        killPlane(s);
        ev.push({ t: 'kill', p: j, by: -1, x: s.x, y: s.y });
      }
    }
  }
  world.shells = keep;
}

/**
 * Rammer et projektil fra (x0, y0) til (x1, y1) en fjendtlig enhed? Projektilet tilhører spiller owner.
 * Skader enheden og returnerer true ved træffer.
 */
export function bulletHitsUnit(world, x0, y0, x1, y1, team, dmg, by, ap) {
  for (let i = 0; i < world.ground.length; i++) {
    const u = world.ground[i];
    if (!u.alive) continue;
    const T = UNIT_TYPES[u.k];
    if (T.noHit) continue;
    // balloner kan skydes ned af alle (også ens egne); jordenheder kun af fjenden
    if (u.side === team && !T.alt) continue;
    const [cx, cy] = unitCenter(u);
    // en ballon er aflang: træfprøven sker i en ellipse (1,5 r bred, 0,8 r høj), regnet om til en cirkel
    const ex = T.alt ? 1 / (T.cable ? 1.5 : 1.25) : 1;
    const ey = T.alt ? 1 / 0.8 : 1;
    const rx0 = wrapDx(x0 - cx) * ex;
    const ry0 = (y0 - cy) * ey;
    const sx = (x1 - x0) * ex;
    const sy = (y1 - y0) * ey;
    const len2 = sx * sx + sy * sy;
    let t = len2 > 0 ? -(rx0 * sx + ry0 * sy) / len2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const px = rx0 + sx * t;
    const py = ry0 + sy * t;
    if (px * px + py * py > T.r * T.r) continue;
    // panser: AP (ap = 1) slår igennem, HE (ap = 0) preller mest af. Bløde mål: HE er bedst
    const k = ap === 1 ? (T.armor ? 1.6 : 0.85) : ap === 0 ? (T.armor ? 0.5 : 1.15) : 1;
    damageUnit(world, i, dmg * k, by);
    return true;
  }
  return false;
}

/** Skad enhed nr. i. */
export function damageUnit(world, i, dmg, by) {
  const u = world.ground[i];
  if (!u.alive) return;
  const T = UNIT_TYPES[u.k];
  const [cx, cy] = unitCenter(u);
  u.hp -= dmg;
  world.events.push({ t: 'ghit', x: cx, y: cy, k: u.k });
  if (u.hp <= 0) {
    u.hp = 0;
    u.alive = 0;
    u.rt = REBUILD;
    u.lock = 0;
    world.events.push({ t: 'gkill', x: cx, y: cy, k: u.k, by, air: T.alt ? 1 : 0, i });
  }
}

/**
 * Flyver et fly ind i en ballon eller en spærreballons wire? Returnerer enhedens indeks eller -1.
 */
export function unitCrash(world, x, y, rad, team) {
  for (let i = 0; i < world.ground.length; i++) {
    const u = world.ground[i];
    if (!u.alive) continue;
    if (team !== undefined && u.side === team) continue; // egne balloner og wirer kender man
    const T = UNIT_TYPES[u.k];
    if (!T.alt) continue;
    const dx = wrapDx(x - u.x);
    const dy = y - u.y;
    if (dx * dx + dy * dy <= (T.r + rad) * (T.r + rad)) return i;
    if (T.cable && Math.abs(dx) <= rad * 0.6 + 1 && y > 0 && y < u.y) return i;
  }
  return -1;
}
