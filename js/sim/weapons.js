// weapons.js – kanoner og projektiler. Deterministisk (spredning fra world.rng).

import { DT, WORLD_W, IN, killPlane } from './flight.js';
import { sinT, cosT, atan2T, rngNext, shortest } from './fixedmath.js';
import { bulletHitsUnit, unitCenter } from './ground.js';
import { UNIT_TYPES } from '../data/ground.js';
import { teamOf } from './missiles.js';

// kanonbæltet: HE og AP skifter. Over et helt bælte giver de næsten samme skade som før mod fly,
// men AP slår igennem panser (kampvogne, pansrede luftværnsvogne), hvor HE gør mindre.
const HE_VS_AIR = 1.15;
const AP_VS_AIR = 0.85;
import { solidHit, arenaOf } from './arena.js';

const BULLET_DROP = 12; // px/s² – projektiler falder en smule

/** Affyr kanonerne for spiller idx, hvis skydeknappen er nede. */
export function fireGuns(world, idx, input, pl) {
  const s = world.players[idx].s;
  const g = pl.gun;
  if (!g) return;

  // køling
  if (g.heat > 0 && s.heat > 0) {
    s.heat -= g.cool * DT;
    if (s.heat < 0) s.heat = 0;
    if (s.jam && s.heat < 0.35) {
      s.jam = 0;
      world.events.push({ t: 'unjam', p: idx });
    }
  }
  s.gunCd -= DT;

  const btn = input & IN.FIRE ? 1 : 0;
  const pressed = btn && !s.fireBtn;
  s.fireBtn = btn;
  const canFire = s.alive && !s.dying && !(s.flat > 0);
  if (pl.gunners) fireGunners(world, idx, pl, btn && canFire);
  if (!btn || !canFire || s.jam || s.ammo <= 0) {
    if (pressed && canFire && (s.jam || s.ammo <= 0)) world.events.push({ t: 'click', p: idx });
    if (s.gunCd < 0) s.gunCd = 0;
    return;
  }

  const ca0 = cosT(s.a);
  const sa0 = sinT(s.a);
  const nose = pl.hitR + 3;
  const aim = g.turret ? turretAim(world, idx, pl, g) : s.a;
  while (s.gunCd <= 0 && s.ammo > 0 && !s.jam) {
    const r = rngNext(world.rng);
    world.rng = r.state;
    const a = aim + (r.value - 0.5) * 2 * g.spread;
    world.bullets.push({
      x: s.x + ca0 * nose,
      y: s.y + sa0 * nose,
      vx: s.vx + g.speed * cosT(a),
      vy: s.vy + g.speed * sinT(a),
      life: g.life,
      owner: idx,
      tm: teamOf(world, idx),
      dmg: g.dmg,
      ap: s.belt | 0, // bæltet skifter: HE, AP, HE, AP … (sporene ser ens ud)
    });
    s.belt = s.belt ? 0 : 1;
    s.ammo--;
    s.firing++;
    s.gunCd += 1 / g.rate;
    if (g.heat > 0) {
      s.heat += g.heat;
      if (s.heat >= 1) {
        s.heat = 1;
        s.jam = 1;
        world.events.push({ t: 'jam', p: idx });
      }
    }
  }
}

/**
 * Skytterne i tårne og bagskytter (bombefly, Me 110, Stuka). Når der skydes, skyder hver skytte:
 * på den fjende, der er nærmest dens retning inden for dens vinkel og rækkevidde, ellers lige ud i sin retning.
 */
function fireGunners(world, idx, pl, firing) {
  const s = world.players[idx].s;
  const team = teamOf(world, idx);
  pl.gunners.forEach((g, k) => {
    const key = k === 0 ? 'gc0' : k === 1 ? 'gc1' : 'gc2';
    s[key] -= DT;
    if (!firing || s.ammo <= 0) {
      if (s[key] < 0) s[key] = 0;
      return;
    }
    const base = s.a + (s.inv ? -g.dir : g.dir);
    const range = g.speed * g.life;
    let aim = base;
    let bestOff = g.arc;
    world.players.forEach((p, j) => {
      if (teamOf(world, j) === team || !p.s.alive || p.s.dying) return;
      const t = p.s;
      let dx = t.x - s.x;
      dx -= Math.round(dx / WORLD_W) * WORLD_W;
      const dy = t.y - s.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d > range || d < 1) return;
      const tgo = d / g.speed;
      const a = atan2T(dy + (t.vy - s.vy) * tgo, dx + (t.vx - s.vx) * tgo);
      const off = Math.abs(shortest(a - base));
      if (off <= bestOff) {
        bestOff = off;
        aim = a;
      }
    });
    const ox = s.x + cosT(base) * pl.hitR * 0.6;
    const oy = s.y + sinT(base) * pl.hitR * 0.6;
    while (s[key] <= 0 && s.ammo > 0) {
      const r = rngNext(world.rng);
      world.rng = r.state;
      const a = aim + (r.value - 0.5) * 2 * g.spread;
      world.bullets.push({ x: ox, y: oy, vx: s.vx + g.speed * cosT(a), vy: s.vy + g.speed * sinT(a), life: g.life, owner: idx, tm: team, dmg: g.dmg, ap: s.belt | 0 });
      s.belt = s.belt ? 0 : 1;
      s.ammo--;
      s.firing++;
      s[key] += 1 / g.rate;
    }
  });
}

/**
 * Tårnkanon (helikoptre): sigt automatisk på det mål, der er nærmest næsens retning inden for
 * tårnets drejevinkel og kanonens rækkevidde: modstanderen eller en fjendtlig jordenhed.
 * Grundretningen er vandret i næsens retning (ikke næsens hældning).
 */
function turretAim(world, idx, pl, g) {
  const s = world.players[idx].s;
  const trim = s.trim || 0; // næsen vippet op/ned: tårnets midte følger med
  const base = s.inv ? 0.5 - trim : trim;
  const team = teamOf(world, idx);
  const range = g.speed * g.life;
  let best = base;
  let bestOff = g.turret;
  const consider = (tx, ty, tvx, tvy) => {
    let dx = tx - s.x;
    dx -= Math.round(dx / WORLD_W) * WORLD_W;
    const dy = ty - s.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d > range || d < 1) return;
    const tgo = d / g.speed;
    const a = atan2T(dy + (tvy - s.vy) * tgo, dx + (tvx - s.vx) * tgo);
    const off = Math.abs(shortest(a - base));
    if (off <= bestOff) {
      bestOff = off;
      best = a;
    }
  };
  world.players.forEach((p, j) => {
    if (teamOf(world, j) !== team && p.s.alive && !p.s.dying) consider(p.s.x, p.s.y, p.s.vx, p.s.vy);
  });
  for (const u of world.ground || []) {
    if (!u.alive || u.side === team || UNIT_TYPES[u.k].noHit) continue;
    const [cx, cy] = unitCenter(u);
    consider(cx, cy, 0, 0);
  }
  return best;
}

/**
 * Flyt projektiler og find træffere. Træfprøven sker i flyets egen bevægelse
 * (projektilets vej i forhold til flyet i dette tik), så hurtige skud ikke springer over flyet.
 */
export function stepBullets(world, planes) {
  const keep = [];
  for (const b of world.bullets) {
    const x0 = b.x;
    const y0 = b.y;
    b.vy -= BULLET_DROP * DT;
    const x1 = x0 + b.vx * DT;
    const y1 = y0 + b.vy * DT;
    b.life -= DT;

    let hit = false;
    const bt = b.tm !== undefined ? b.tm : teamOf(world, b.owner);
    for (let i = 0; i < world.players.length && !hit; i++) {
      if (teamOf(world, i) === bt) continue;
      const s = world.players[i].s;
      if (!s.alive || s.dying) continue;
      const pl = planes[i];
      // flyets position i starten og slutningen af tikket
      const pvx = s.vx;
      const pvy = s.vy;
      let rx0 = x0 - (s.x - pvx * DT);
      rx0 -= Math.round(rx0 / WORLD_W) * WORLD_W;
      const ry0 = y0 - (s.y - pvy * DT);
      const rx1 = rx0 + (b.vx - pvx) * DT;
      const ry1 = ry0 + (b.vy - pvy) * DT;
      const sx = rx1 - rx0;
      const sy = ry1 - ry0;
      const len2 = sx * sx + sy * sy;
      let t = len2 > 0 ? -(rx0 * sx + ry0 * sy) / len2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const cx = rx0 + sx * t;
      const cy = ry0 + sy * t;
      if (cx * cx + cy * cy <= pl.hitR * pl.hitR) {
        hit = true;
        // HE (sprængstof) river mere op i et fly end AP (panserbrydende), der går lige igennem
        s.hp -= b.dmg * (b.ap === 1 ? AP_VS_AIR : b.ap === 0 ? HE_VS_AIR : 1);
        world.events.push({ t: 'hit', p: i, by: b.owner, x: s.x + cx, y: s.y + cy });
        if (s.hp <= 0) {
          s.hp = 0;
          killPlane(s);
          world.events.push({ t: 'kill', p: i, by: b.owner, x: s.x, y: s.y });
        }
      }
    }
    if (hit) continue;
    // jordforsvarets egne skud rammer ikke jordenheder; flyenes skud kan skyde dem i stykker
    if (!b.g && world.ground && world.ground.length && bulletHitsUnit(world, x0, y0, x1, y1, bt, b.dmg, b.owner, b.ap)) continue;
    const ar = arenaOf(world);
    if (ar.solid.length && solidHit(ar, x1, y1, 0)) {
      world.events.push({ t: 'dust', x: x1, y: y1, solid: 1 });
      continue;
    }

    if (y1 < 0) {
      world.events.push({ t: 'dust', x: x1, y: 0 });
      continue;
    }
    if (b.life <= 0) continue;
    b.x = x1 - Math.floor(x1 / WORLD_W) * WORLD_W;
    b.y = y1;
    keep.push(b);
  }
  world.bullets = keep;
}
