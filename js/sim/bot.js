// bot.js – et simpelt målfly til flyvetest. Laver input-bits ud fra tilstanden (deterministisk).
//
// Passiv: patruljerer frem og tilbage, skifter højde og forsvarer sig mod missiler (flares, chaff,
// hårdt sving, gas ned). Angriber: jager spilleren, låser og skyder missiler og kanoner.

import { IN, WORLD_W, GRAV } from './flight.js';
import { cosT, sinT, atan2T, shortest, clamp } from './fixedmath.js';
import { countOf, teamOf, selectedMissile, bombAim } from './missiles.js';
import { MISSILES, missileIndex, isGroundWeapon } from '../data/missiles.js';
import { arenaOf, solidHit } from './arena.js';
import { unitCrash } from './ground.js';
import { UNIT_TYPES } from '../data/ground.js';

/** Træk eller skub, så næsen drejer mod vinklen want (omgange). */
function steer(s, want, dead = 0.006) {
  const d = shortest(want - s.a);
  if (d > -dead && d < dead) return 0;
  const ccw = d > 0;
  // træk drejer mod uret på ret køl og med uret på ryggen
  return ccw === !s.inv ? IN.UP : IN.DOWN;
}

function wrapDx(d) {
  return d - Math.round(d / WORLD_W) * WORLD_W;
}

/** Den nærmeste fjende (andet hold), der er i luften. */
export function nearestFoe(world, idx) {
  const me = world.players[idx].s;
  const team = teamOf(world, idx);
  let best = null;
  let bd = 1e9;
  world.players.forEach((p, j) => {
    if (teamOf(world, j) === team || p.on === 0 || !p.s.alive || p.s.dying) return;
    const dx = wrapDx(p.s.x - me.x);
    const d = dx * dx + (p.s.y - me.y) ** 2;
    if (d < bd) {
      bd = d;
      best = p.s;
    }
  });
  return best;
}

/** Bombeflyets mål: den nærmeste fjendtlige bygning, der er missionsmål. */
function strikeTarget(world, idx) {
  const me = world.players[idx].s;
  const team = teamOf(world, idx);
  let best = null;
  let bd = 1e9;
  for (const u of world.ground || []) {
    if (!u.alive || !u.tgt || u.side === team) continue;
    const d = Math.abs(wrapDx(u.x - me.x));
    if (d < bd) {
      bd = d;
      best = u;
    }
  }
  return best;
}

/** Flyv vandret i retning want (±1) i højden alt: vend om med træk op og over, og rul på ret køl. */
function cruise(s, want, alt, tick) {
  const dir = cosT(s.a) >= 0 ? 1 : -1;
  let b = 0;
  if (want !== dir) return steer(s, want > 0 ? 0 : 0.5, 0.01) || IN.UP;
  if (s.inv && s.roll <= 0 && Math.abs(shortest(s.a - (dir > 0 ? 0 : 0.5))) < 0.08 && !(tick & 1)) b |= IN.ROLL;
  const climb = clamp((alt - s.y) * 0.002, -0.06, 0.06);
  return b | steer(s, dir > 0 ? climb : 0.5 - climb, 0.01);
}

export function botInput(world, idx, planes, aggressive) {
  let b = botCore(world, idx, planes, aggressive);
  // fly med skytter: skytterne skyder, når en fjende er tæt på (i alle retninger)
  const pl = planes[idx];
  if (pl && pl.gunners && aggressive && world.players[idx].on !== 0) {
    const s = world.players[idx].s;
    const e = nearestFoe(world, idx);
    if (e && s.alive) {
      let dx = e.x - s.x;
      dx -= Math.round(dx / WORLD_W) * WORLD_W;
      if (dx * dx + (e.y - s.y) ** 2 < 330 * 330) b |= IN.FIRE;
    }
  }
  return b;
}

function botCore(world, idx, planes, aggressive) {
  const p = world.players[idx];
  const s = p.s;
  const pl = planes[idx];
  if (!s.alive || s.dying || p.on === 0) return 0;
  const e = nearestFoe(world, idx);
  const tick = world.tick;
  let b = 0;
  if (pl.heli) return heliBot(world, idx, s, pl, e, aggressive);
  const dir = cosT(s.a) >= 0 ? 1 : -1;

  // --- missil på vej: forsvar ---
  if (s.mwarn && s.mwarn < 900) {
    b |= IN.CM;
    if (s.y < 260) return b | steer(s, dir > 0 ? 0.03 : 0.47, 0.01) | IN.THR_UP; // for lavt til at kaste sig rundt: let opad
    if (s.mwarn < 420) {
      // sving vinkelret på missilet (notch) og så hårdt som muligt
      const away = s.mwarnA + 0.25 * (shortest(s.a - s.mwarnA) > 0 ? 1 : -1);
      b |= steer(s, away, 0.02) || IN.UP;
    }
    if (s.thr > 0.5) b |= IN.THR_DOWN; // mindre varme
    return b;
  }

  // --- forhindringer forude (kopper, tårne, lampen): forudsig banen for "træk op", "ligeud" og "dyk"
  // og vælg den første, der går fri ---
  const ar = arenaOf(world);
  const balloons = (world.ground || []).some((u) => u.alive && u.y > 0);
  if (ar.solid.length || balloons) {
    const hits = (turn) => {
      let a = s.a;
      let x = s.x;
      let y = s.y;
      const dt = 0.1;
      for (let k = 0; k < 18; k++) {
        a += (turn * dt) / (2 * Math.PI);
        x += cosT(a) * s.v * dt;
        y += sinT(a) * s.v * dt;
        if (y < 25 || solidHit(ar, x, y, pl.hitR + 10) || (balloons && unitCrash(world, x, y, (pl.hitR + 10) * 2.5, teamOf(world, idx)) >= 0)) return true;
      }
      return false;
    };
    if (hits(0)) {
      const w = Math.min(pl.turn * 0.85, (pl.gLimit * 60) / Math.max(s.v, 1));
      const up = dir > 0 ? 1 : -1; // drejning der løfter næsen
      const choice = !hits(up * w) ? up : !hits(-up * w) ? -up : up;
      b |= steer(s, s.a + choice * 0.1, 0);
      if (s.thr < 1) b |= IN.THR_UP;
      return b;
    }
  }

  // --- sikkerhed: for lavt eller for højt → ret op mod vandret ---
  // (et styrtbombefly i angreb må dykke dybere, før det trækker op)
  const diving = pl.dive && p.role === 1 && s.dive;
  if (s.y < 220 || (s.y < (diving ? 250 : 380) && sinT(s.a) < -0.3)) {
    s.dive = 0;
    return b | steer(s, dir > 0 ? 0.04 : 0.46, 0.01) | (s.thr < 1 ? IN.THR_UP : 0);
  }

  // --- bombefly: flyv mod målet og slip bomberne, så de lander på det ---
  if (p.role === 1) {
    const bk = (pl.missiles || []).findIndex((m) => MISSILES[missileIndex(m.type)].kind === 'bomb');
    const tgt = strikeTarget(world, idx);
    if (bk >= 0 && countOf(s, bk) > 0 && tgt) {
      if (s.msel !== bk && !s.cycBtn && tick % 10 === 0) b |= IN.CYCLE;
      const dx = wrapDx(tgt.x - s.x);
      const want = dx >= 0 ? 1 : -1;
      // marchhøjde: over fjendens spærreballoner, hvis der er nogen (wirerne går helt ned til jorden)
      let alt = pl.dive ? 620 : 320;
      for (const u of world.ground) if (u.alive && u.side !== teamOf(world, idx) && UNIT_TYPES[u.k].alt) alt = Math.max(alt, u.y + 80);
      b |= cruise(s, Math.abs(dx) < 120 && want !== dir ? dir : want, alt, tick);
      // angrebsfart: hurtige jetfly sætter farten ned, så bomberne ikke skal slippes alt for tidligt
      const vWant = Math.min(pl.vmax * 0.8, Math.max(200, pl.stall * 1.9));
      if (s.v < vWant - 10 && s.thr < 1) b |= IN.THR_UP;
      else if (s.v > vWant + 10 && s.thr > 0.25) b |= IN.THR_DOWN;
      // faldtid fra flyets højde, og hvor langt bomben driver med flyets fart
      const tf = (s.vy + Math.sqrt(s.vy * s.vy + 2 * GRAV * Math.max(1, s.y))) / GRAV;
      const lead = s.vx * tf;
      if (pl.dive) {
        // styrtbombning: højt ind, vip over og dyk stejlt mod målet, slip lavt, træk op
        if (!s.dive && Math.abs(dx) < s.y * 0.55 && s.y > 450 && s.vx * want > 0) s.dive = 1;
        if (s.dive) {
          const aim = atan2T(-(s.y - 10), dx - s.vx * 0.4);
          b &= ~(IN.UP | IN.DOWN | IN.THR_UP);
          b |= steer(s, aim, 0.004);
          if (s.thr > 0.3) b |= IN.THR_DOWN; // dykbremser: farten holdes nede
          if (s.msel === bk && s.y < 430 && bombOn(world, idx, pl, bk)) b |= IN.MSL;
          if (s.y < 300 || Math.abs(dx) > 400) s.dive = 0;
          return b;
        }
      }
      const level = Math.abs(s.vy) < 150 && s.vx * want > 0; // kastebanen regner med lodret fart, men ikke i et loop
      // bombebøsse: hold knappen gennem et vindue om målet, så en række bomber falder hen over det
      if (s.msel === bk && level && Math.abs(dx - lead) < 160 && bombOn(world, idx, pl, bk)) b |= IN.MSL;
      return b;
    }
  }

  if (!aggressive || !e || !e.alive || e.dying) {
    // patrulje: skift retning hvert 14. sekund, bølg op og ned
    const want = Math.floor(tick / 840) % 2 === 0 ? 1 : -1;
    // mellem banens høje forhindringer (tårne, solsikker) og det der hænger fra loftet (overskab, uro)
    if (ar.top === undefined) {
      ar.top = 0;
      ar.hang = 1450;
      for (const o of ar.solid) {
        const lo = o.r ? o.r[1] : o.c[1] - o.c[2];
        const hi = o.r ? o.r[1] + o.r[3] : o.c[1] + o.c[2];
        if (lo < 60 || hi < 1100) ar.top = Math.max(ar.top, hi);
        else ar.hang = Math.min(ar.hang, lo);
      }
    }
    const base = Math.min((ar.top + ar.hang) / 2, Math.max(650, ar.top + 260));
    const amp = Math.max(40, Math.min(280, (ar.hang - ar.top) / 2 - 90));
    const alt = base + amp * sinT(tick / 1500);
    if (want !== dir) return b | (steer(s, want > 0 ? 0 : 0.5, 0.01) || IN.UP); // vend om: træk op og over
    // efter vendingen: på ryggen og på kurs → rul på ret køl
    if (s.inv && s.roll <= 0 && Math.abs(shortest(s.a - (dir > 0 ? 0 : 0.5))) < 0.08 && !(tick & 1)) b |= IN.ROLL;
    const climb = clamp((alt - s.y) * 0.002, -0.06, 0.06);
    b |= steer(s, dir > 0 ? climb : 0.5 - climb, 0.01);
    if (s.thr < 0.8) b |= IN.THR_UP;
    if (s.thr > 0.9) b |= IN.THR_DOWN;
    return b;
  }

  // --- angreb ---
  let dx = e.x - s.x;
  dx -= Math.round(dx / WORLD_W) * WORLD_W;
  const dy = e.y - s.y;
  const d = Math.sqrt(dx * dx + dy * dy) || 1;
  const lead = clamp(d / 600, 0, 1);
  let want = atan2T(dy + e.vy * lead, dx + e.vx * lead);
  if (s.y < 320 && sinT(want) < 0) want = cosT(want) >= 0 ? 0.02 : 0.48;
  b |= steer(s, want);
  if (s.thr < 1.2) b |= IN.THR_UP;

  const off = Math.abs(shortest(atan2T(dy, dx) - s.a));
  // missiler: IR tæt på, radar langt væk; skyd ikke, hvis et af ens egne allerede er i luften
  const list = pl.missiles || [];
  if (list.length) {
    const kindOf = (k) => (list[k] ? MISSILES[missileIndex(list[k].type)].kind : null);
    const wantKind = d > 800 ? 'radar' : 'ir';
    let k = kindOf(0) === wantKind ? 0 : 1;
    // aldrig bomber eller raketter mod et fly
    const ag = (j) => list[j] && isGroundWeapon(MISSILES[missileIndex(list[j].type)]);
    if (ag(k)) k = 1 - k;
    if (k !== s.msel && list[k] && countOf(s, k) > 0 && !s.cycBtn && tick % 20 === 0) b |= IN.CYCLE;
    const mine = world.missiles.some((m) => m.owner === idx);
    const ready = !mine && !ag(s.msel) && countOf(s, s.msel) > 0 && tick % 600 > 120; // lidt luft mellem angrebene
    if (ready && off < 0.12) {
      if (!s.locked) b |= IN.MSL; // hold til lås – slip = affyr
    }
  }
  // kanoner
  if (off < 0.02 && d < 380) b |= IN.FIRE;
  return b;
}

/** Rammer en bombe, der slippes nu, et fjendtligt jordmål? (samme målsøgning som spillerens bombesigte) */
function bombOn(world, idx, pl, bk) {
  const def = MISSILES[missileIndex(pl.missiles[bk].type)];
  const aim = bombAim(world, idx, pl, def);
  return !!(aim && aim.onTarget);
}

/** Helikopter: patruljér lavt, eller gå mod modstanderen og lad tårnkanonen sigte. */
function heliBot(world, idx, s, pl, e, aggressive) {
  const ar = arenaOf(world);
  const face = s.inv ? -1 : 1;
  let b = 0;
  let wantDir = Math.floor(world.tick / 900) % 2 === 0 ? 1 : -1;
  let alt = 260 + 120 * sinT(world.tick / 1800);
  let near = false;
  if (aggressive && e && e.alive && !e.dying) {
    let dx = e.x - s.x;
    dx -= Math.round(dx / WORLD_W) * WORLD_W;
    wantDir = dx >= 0 ? 1 : -1;
    alt = clamp(e.y, 80, 700);
    near = Math.abs(dx) < 300;
    if (Math.abs(dx) < 500 && Math.abs(e.y - s.y) < 250) b |= IN.FIRE;
    const sel = selectedMissile(pl, s);
    if (sel && !isGroundWeapon(sel) && countOf(s, s.msel) > 0 && Math.abs(dx) < 600 && !world.missiles.some((m) => m.owner === idx)) {
      if (!s.locked) b |= IN.MSL;
    }
  }
  if (s.mwarn && s.mwarn < 700) b |= IN.CM;
  // forhindring forude: stig
  let blocked = false;
  for (let k = 1; k <= 6; k++) {
    const x = s.x + face * k * 25;
    if (solidHit(ar, x, s.y, pl.hitR + 8) || solidHit(ar, x, s.y - 30, pl.hitR + 8) || unitCrash(world, x, s.y, pl.hitR + 8, teamOf(world, idx)) >= 0) blocked = true;
  }
  if (blocked) alt = s.y + 120;
  if (wantDir !== face && !(s.flat > 0)) b |= wantDir > 0 ? IN.RIGHT : IN.LEFT; // pedalsving
  else if (!near && !blocked) b |= face > 0 ? IN.RIGHT : IN.LEFT; // fremad
  if (s.y < alt - 15) b |= IN.UP;
  else if (s.y > alt + 15) b |= IN.DOWN;
  return b;
}
