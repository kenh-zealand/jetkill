// arena.js – banens forhindringer og zoner i simuleringen (deterministisk, ingen DOM).
//
// Banens data ligger i data/arenas.js. Her er kun geometri: ramler et fly ind i noget,
// kan en søger se målet, er flyet i damp eller vandstråle, og hvor er sæbeboblerne.

import { ARENAS } from '../data/arenas.js';
import { WORLD_W, DT } from './flight.js';
import { sinT } from './fixedmath.js';

export function arenaOf(world) {
  return ARENAS[world.arena | 0] || ARENAS[0];
}

/** x-afstand fra a til b, korteste vej rundt om banen. */
function wrapDx(d) {
  return d - Math.round(d / WORLD_W) * WORLD_W;
}

/** Rammer en cirkel (x, y, rad) en forhindring? */
export function solidHit(ar, x, y, rad = 0) {
  const list = ar.solid;
  for (let i = 0; i < list.length; i++) {
    const o = list[i];
    if (o.r) {
      const [rx, ry, rw, rh] = o.r;
      const dx = wrapDx(x - (rx + rw / 2));
      const px = Math.abs(dx) - rw / 2;
      const py = Math.abs(y - (ry + rh / 2)) - rh / 2;
      if (px <= rad && py <= rad) {
        if (px <= 0 || py <= 0) return true;
        if (px * px + py * py <= rad * rad) return true;
      }
    } else {
      const [cx, cy, cr] = o.c;
      const dx = wrapDx(x - cx);
      const dy = y - cy;
      const rr = cr + rad;
      if (dx * dx + dy * dy <= rr * rr) return true;
    }
  }
  return false;
}

/** Er der frit udsyn fra (x, y) til (x + dx, y + dy)? (dx er allerede den korteste vej.) */
export function losClear(ar, x, y, dx, dy) {
  const list = ar.solid;
  if (!list.length) return true;
  for (let i = 0; i < list.length; i++) {
    const o = list[i];
    if (o.r) {
      const [rx, ry, rw, rh] = o.r;
      const ox = x + wrapDx(rx + rw / 2 - x) - rw / 2; // rektanglets venstre kant nær x
      // slab-test
      let t0 = 0;
      let t1 = 1;
      let hit = true;
      for (const [p, d, lo, hi] of [[x, dx, ox, ox + rw], [y, dy, ry, ry + rh]]) {
        if (Math.abs(d) < 1e-9) {
          if (p < lo || p > hi) { hit = false; break; }
        } else {
          let a = (lo - p) / d;
          let b = (hi - p) / d;
          if (a > b) { const t = a; a = b; b = t; }
          if (a > t0) t0 = a;
          if (b < t1) t1 = b;
          if (t0 > t1) { hit = false; break; }
        }
      }
      if (hit) return false;
    } else {
      const [cx, cy, cr] = o.c;
      const ox = x + wrapDx(cx - x);
      const fx = x - ox;
      const fy = y - cy;
      const a = dx * dx + dy * dy;
      if (a < 1e-9) continue;
      let t = -(fx * dx + fy * dy) / a;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = fx + dx * t;
      const qy = fy + dy * t;
      if (qx * qx + qy * qy < cr * cr) return false;
    }
  }
  return true;
}

function inZone(z, x, y) {
  const [zx, zy, zw, zh] = z;
  return Math.abs(wrapDx(x - (zx + zw / 2))) <= zw / 2 && y >= zy && y <= zy + zh;
}

/** Signaturens faktor på et sted: vandstråle køler (IR), damp skjuler (IR og radar). */
export function sigFactor(ar, x, y, kind) {
  let f = 1;
  if (kind === 'ir' && ar.spray) for (const z of ar.spray) if (inZone(z, x, y)) f *= 0.15;
  if (ar.fog) for (const z of ar.fog) if (inZone(z, x, y)) f *= 0.35;
  return f;
}

export function inFog(ar, x, y) {
  return !!ar.fog && ar.fog.some((z) => inZone(z, x, y));
}

export function inSpray(ar, x, y) {
  return !!ar.spray && ar.spray.some((z) => inZone(z, x, y));
}

/** Opvind (px/s² opad) på et sted. */
export function liftAt(ar, x, y) {
  if (!ar.lift) return 0;
  let a = 0;
  for (const z of ar.lift) {
    if (!inZone(z, x, y)) continue;
    // stærkest midt i strålen og lavt nede
    const mid = 1 - Math.abs(wrapDx(x - (z[0] + z[2] / 2))) / (z[2] / 2);
    a += z[4] * (0.4 + 0.6 * mid) * (1 - (0.6 * (y - z[1])) / z[3]);
  }
  return a;
}

/** Sæbeboblernes position i tik nr. tick: [{x, y, r}]. Beregnes ud fra tikket, så de ikke er en del af tilstanden. */
export function bubbles(ar, tick) {
  const b = ar.bubbles;
  if (!b) return [];
  const out = [];
  const span = b.y1 - b.y0;
  for (let k = 0; k < b.n; k++) {
    const f = (k * 0.6180339887) % 1;
    const speed = b.speed * (0.8 + 0.4 * ((k * 0.37) % 1));
    const y = b.y0 + ((k * span) / b.n + tick * DT * speed) % span;
    const x = b.x0 + (b.x1 - b.x0) * f + sinT(tick * DT * 0.25 + f) * 30;
    const r = b.r0 + (b.r1 - b.r0) * ((k * 0.7548776662) % 1);
    out.push({ x, y, r });
  }
  return out;
}

/** Er (x, y) inde i en boble? */
export function inBubble(ar, tick, x, y, rad = 0) {
  if (!ar.bubbles) return false;
  for (const b of bubbles(ar, tick)) {
    const dx = wrapDx(x - b.x);
    const dy = y - b.y;
    if (dx * dx + dy * dy < (b.r + rad) * (b.r + rad)) return true;
  }
  return false;
}

/** Find et frit sted ved (x, y): flyt op, til der er god plads. */
export function clearSpot(ar, x, y) {
  let yy = y;
  while (yy < 1400 && solidHit(ar, x, yy, 45)) yy += 20;
  return yy;
}
