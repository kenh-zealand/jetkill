// hud.js – instrumenter, advarsler, overlays og menuer.
//
// HUD'en tegnes i et kamera-vindue (cam.w × cam.h), så den virker både på hel skærm
// (flyvetest) og i en halv skærm (duel på delt skærm).

import { drawText, drawTextShadow, textWidth, drawHiImage } from './font.js';
import { SCREEN_W, SCREEN_H } from './scene.js';
import { WORLD_W, CEILING, maxThrottle, preparePlane, thrustAt, GRAV } from '../sim/flight.js';
import { PHASE, WIN_SCORE, baseOf, SERVICE_TIME } from '../sim/state.js';
import { planeSprites } from './sprites.js';
import { PLANES, loadoutsOf, PERIODS, periodOf, randomPool } from '../data/planes.js';
import { ARENAS } from '../data/arenas.js';
import { MISSILES, missileIndex, isGroundWeapon } from '../data/missiles.js';
import { selectedMissile, countOf, bombAim, predictRocket, teamOf } from '../sim/missiles.js';
import { MISSIONS, objectiveOf, FAIL_REASONS, LIVES } from '../sim/mission.js';
import { UNIT_TYPES } from '../data/ground.js';
import { unitCenter } from '../sim/ground.js';

export const C = {
  ink: '#1a1c2c',
  panel: 'rgba(26,28,44,0.72)',
  white: '#f4f4f4',
  grey: '#94b0c2',
  dim: '#566c86',
  green: '#a7f070',
  yellow: '#ffcd75',
  orange: '#ef7d57',
  red: '#b13e53',
  cyan: '#73eff7',
};

export const PLAYER_COLORS = [C.yellow, C.cyan];

function bar(ctx, x, y, w, h, frac, color) {
  ctx.fillStyle = C.ink;
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = '#333c57';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, Math.round(w * Math.max(0, Math.min(1, frac))), h);
}

/** Er flyet visuelt på hovedet (cockpittet peger nedad)? */
export function visuallyInverted(a, inv) {
  const up = Math.cos(a * Math.PI * 2);
  return inv ? up > 0.2 : up < -0.2;
}

/**
 * Tegn HUD for én spiller i ét kamera.
 * o = { idx, duel, color, info (sving-måling), enemy: {s, pl} | null, world, time, flash }
 */
export function drawHud(ctx, cam, pl, s, o) {
  const W = cam.w;
  const H = cam.h;
  const blink = Math.floor(o.time * 4) % 2 === 0;

  // ---- sigte ----
  if (s.alive && !s.dying) drawSights(ctx, cam, pl, s, o);

  // ---- søger: firkant om målet, der strammer sig ind til lås ----
  if (s.alive && !s.dying) drawSeeker(ctx, cam, pl, s, o, blink);

  // ---- fjende uden for skærmen: pil ved kanten ----
  if (o.enemy && o.enemy.s.alive && !o.mission) drawEnemyArrow(ctx, cam, s, o.enemy.s, o.enemyColor || PLAYER_COLORS[1 - o.idx], s.mslBtn && s.seekTgt === 1 - o.idx ? s : null, blink);

  // ---- minikort øverst i midten ----
  const mw = 160;
  const mx = (W - mw) >> 1;
  ctx.fillStyle = C.panel;
  ctx.fillRect(mx - 2, 2, mw + 4, 13);
  ctx.fillStyle = C.dim;
  ctx.fillRect(mx, 13, mw, 1);
  const dot = (ps, col) => {
    if (!ps.alive) return;
    const px = mx + Math.round((ps.x / WORLD_W) * mw);
    const py = 13 - Math.round((Math.min(ps.y, CEILING) / CEILING) * 9);
    ctx.fillStyle = col;
    ctx.fillRect(px - 1, py - 1, 3, 3);
  };
  if (o.enemy && !o.mission) dot(o.enemy.s, o.enemyColor || PLAYER_COLORS[1 - o.idx]);
  for (const m of o.world.missiles) {
    ctx.fillStyle = C.white;
    ctx.fillRect(mx + Math.round((m.x / WORLD_W) * mw), 13 - Math.round((Math.min(m.y, CEILING) / CEILING) * 9), 1, 1);
  }
  dot(s, o.color);

  // ---- navn og point øverst ----
  drawTextShadow(ctx, o.duel ? `SPILLER ${o.idx + 1}` : pl.name, 4, 4, o.color);
  drawTextShadow(ctx, o.duel ? pl.name : pl.era, 4, 11, C.grey);
  if (o.duel) {
    const w = o.world;
    drawTextShadow(ctx, `${w.score[o.idx]} - ${w.score[1 - o.idx]}`, W - 6, 4, C.white, 'right', 2);
    drawTextShadow(ctx, `RUNDE ${w.round}`, W - 6, 17, C.grey, 'right');
    if (o.ping !== undefined) drawTextShadow(ctx, `SVARTID ${Math.round(o.ping)} MS`, W - 6, 24, o.ping > 150 ? C.orange : C.dim, 'right');
  } else {
    drawTextShadow(ctx, 'H = HJÆLP', W - 4, 4, C.grey, 'right');
    if (o.world.players.length > 1 && !o.mission) {
      drawTextShadow(ctx, `NEDSKUDT ${o.world.score[0]} - ${o.world.score[1]}`, W - 4, 11, C.white, 'right');
      drawTextShadow(ctx, o.botAggro ? 'MÅL: ANGRIBER (B)' : 'MÅL: PASSIVT (B)', W - 4, 18, o.botAggro ? C.orange : C.grey, 'right');
    }
  }

  // ---- panel nederst til venstre ----
  const px0 = 2;
  const py0 = H - 34;
  ctx.fillStyle = C.panel;
  ctx.fillRect(px0, py0, 236, 32);

  // fartbånd med zoner: rød = stall, gul = langsom, grøn = bedste svingfart
  const vMaxScale = pl.vmax * 1.15;
  const bx = px0 + 6;
  const by = py0 + 5;
  const bw = 110;
  const toX = (v) => bx + Math.round((Math.min(v, vMaxScale) / vMaxScale) * bw);
  ctx.fillStyle = C.ink;
  ctx.fillRect(bx - 1, by - 1, bw + 2, 6);
  ctx.fillStyle = '#333c57';
  ctx.fillRect(bx, by, bw, 4);
  ctx.fillStyle = C.red;
  ctx.fillRect(bx, by, toX(pl.stall) - bx, 4);
  ctx.fillStyle = '#b8860b';
  ctx.fillRect(toX(pl.stall), by, toX(pl.stall * 1.45) - toX(pl.stall), 4);
  ctx.fillStyle = '#38b764';
  ctx.fillRect(toX(pl.corner * 0.92), by, toX(pl.corner * 1.08) - toX(pl.corner * 0.92), 4);
  const vx = toX(s.v);
  ctx.fillStyle = C.white;
  ctx.fillRect(vx - 1, by - 3, 3, 2);
  ctx.fillRect(vx, by - 1, 1, 6);
  drawText(ctx, `FART ${Math.round(s.v)}`, bx, by + 7, C.white);
  const tMax = maxThrottle(pl);
  if (pl.fuel) {
    const f = s.fuel > 0 ? `RAKET ${Math.ceil(s.fuel)} S` : 'RAKET TOM';
    drawText(ctx, f, bx + 52, by + 21, s.fuel > 15 ? C.green : s.fuel > 0 ? C.yellow : C.red);
  }
  drawText(ctx, s.brake ? 'BREMSE' : s.thr > 1 ? `EB ${Math.round(s.thr * 100)}%` : `GAS ${Math.round(s.thr * 100)}%`, bx + 50, by + 7, s.brake ? C.yellow : s.thr > 1 ? C.orange : C.white);
  bar(ctx, bx + 50, by + 14, 30, 2, s.thr / tMax, s.thr > 1 ? C.orange : C.yellow);
  const gCol = s.n > pl.gLimit ? C.red : s.n > pl.gLimit * 0.7 ? C.yellow : C.white;
  drawText(ctx, `G ${s.n.toFixed(1)}`, bx, by + 14, gCol);
  drawText(ctx, `HØJDE ${Math.round(s.y)}`, bx, by + 21, C.grey);
  if (visuallyInverted(s.a, s.inv) && s.alive && !s.dying) drawText(ctx, 'RYG', bx + 50, by + 21, C.yellow);

  // helbred og våben
  const rx = bx + 122;
  const hpFrac = s.hp / pl.hp;
  drawText(ctx, 'LIV', rx, by, C.grey);
  bar(ctx, rx + 14, by + 1, 88, 3, hpFrac, hpFrac > 0.5 ? C.green : hpFrac > 0.25 ? C.yellow : C.red);
  const g = pl.gun;
  drawText(ctx, pl.gun.none ? 'INGEN KANON' : `AMMO ${s.ammo}`, rx, by + 8, pl.gun.none ? C.dim : s.ammo > 0 ? C.white : C.red);
  if (g.heat > 0) {
    if (s.jam) {
      if (blink) drawText(ctx, 'OVERHEDET', rx + 50, by + 8, C.red);
    } else {
      bar(ctx, rx + 50, by + 9, 52, 3, s.heat, s.heat > 0.7 ? C.orange : C.dim);
    }
  }
  drawText(ctx, g.name, rx, by + 15, C.dim);
  if (o.info && o.info.circle) drawText(ctx, `360° ${o.info.circle.toFixed(1)}S`, rx, by + 21, C.cyan);
  if (o.info && o.info.radius) drawText(ctx, `R ${Math.round(o.info.radius)}`, rx + 56, by + 21, C.grey);

  // ---- våbenpanel nederst til højre: missiler, modtræk ----
  drawWeaponPanel(ctx, W, H, pl, s, blink);

  // ---- trusler: radar og missiler ----
  if (s.alive && !s.dying) drawThreats(ctx, cam, pl, s, blink);

  // ---- advarsler i midten ----
  const cy = H * 0.3;
  if (s.alive && !s.dying) {
    if (s.stall && blink) drawTextShadow(ctx, 'STALL', W / 2, cy, C.red, 'center', 3);
    else if (s.v < pl.stall * 1.25 && !s.gnd && !(pl.heli && s.y < 8) && blink) drawTextShadow(ctx, 'LAV FART', W / 2, cy + 4, C.yellow, 'center', 2);
    if (s.gStress > 0.25) drawTextShadow(ctx, 'G-PRES', W / 2, cy + 20, C.orange, 'center', 2);
  }
  // i duellen fortæller rundebeskeden (drawMatchOverlay) hvad der skete
  if (!o.duel && s.dying) drawTextShadow(ctx, 'SKUDT NED!', W / 2, cy, C.red, 'center', 3);
  else if (!o.duel && !s.alive) drawTextShadow(ctx, 'STYRTET!', W / 2, cy, C.red, 'center', 3);
  if (!o.duel && !s.alive && s.respawn > 0) {
    drawTextShadow(ctx, `NYT FLY OM ${s.respawn.toFixed(1)}`, W / 2, cy + 22, C.white, 'center');
  }

  // ---- røde kanter når man bliver ramt ----
  if (o.flash > 0) {
    ctx.fillStyle = `rgba(177,62,83,${Math.min(0.6, o.flash * 2.4)})`;
    ctx.fillRect(0, 0, W, 3);
    ctx.fillRect(0, H - 3, W, 3);
    ctx.fillRect(0, 0, 3, H);
    ctx.fillRect(W - 3, 0, 3, H);
  }

  // ---- mørke kanter ved G-pres ----
  const black = Math.min(1, s.gStress);
  if (black > 0.02) {
    const gr = ctx.createRadialGradient(W / 2, H / 2, 30, W / 2, H / 2, W * 0.6);
    gr.addColorStop(0, 'rgba(0,0,0,0)');
    gr.addColorStop(Math.max(0.05, 1 - black), `rgba(0,0,0,${0.3 * black})`);
    gr.addColorStop(1, `rgba(0,0,0,${Math.min(0.95, 0.4 + black * 0.6)})`);
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, W, H);
  }
}

function drawWeaponPanel(ctx, W, H, pl, s, blink) {
  const list = pl.missiles || [];
  const w = 132;
  const x = W - w - 2;
  const y = H - 34;
  ctx.fillStyle = C.panel;
  ctx.fillRect(x, y, w, 32);
  if (!list.length) {
    drawText(ctx, 'INGEN MISSILER', x + 6, y + 5, C.dim);
  } else {
    list.forEach((e, k) => {
      const def = MISSILES[missileIndex(e.type)];
      const n = countOf(s, k);
      const sel = k === s.msel;
      // to våben: 62 px hver; tre (F/A-18): 42 px hver
      const cw = list.length > 2 ? 42 : 62;
      const tx = x + 6 + k * cw;
      if (sel) {
        ctx.fillStyle = n > 0 ? '#333c57' : 'rgba(177,62,83,0.4)';
        ctx.fillRect(tx - 2, y + 3, cw - 2, 9);
      }
      // lange navne (fx SNEB 68 MM 36) forkortes, så våbnene kan stå side om side
      const room = cw - 4;
      let label = `${def.name} ${n}`;
      if (textWidth(label) > room) label = `${def.name.split(' ')[0]} ${n}`;
      if (textWidth(label) > room) label = `${def.short} ${n}`;
      drawText(ctx, label, tx, y + 5, n <= 0 ? C.red : sel ? C.white : C.dim);
    });
  }
  // søgerens tilstand
  const def = selectedMissile(pl, s);
  if (def && def.kind === 'bomb') {
    drawText(ctx, 'TRYK VED "SLIP!"', x + 6, y + 14, C.grey);
  } else if (def && def.kind === 'rocket') {
    drawText(ctx, 'HOLD = RAKETSALVE FREMAD', x + 6, y + 14, C.grey);
  } else if (def && (def.kind === 'arm' || def.kind === 'atgm') && s.mslBtn) {
    const what = def.kind === 'arm' ? 'ARM' : 'PV';
    const txt = s.locked ? 'LÅST - SLIP = AFFYR' : s.seekG >= 0 ? `${what} SØGER ${Math.round(s.seek * 100)}%` : def.kind === 'arm' ? 'ARM: INGEN RADAR' : 'PV: INTET MÅL';
    drawText(ctx, txt, x + 6, y + 14, s.locked ? (blink ? C.red : C.white) : s.seekG >= 0 ? C.yellow : C.grey);
  } else if (def && s.mslBtn) {
    const txt = s.locked ? 'LÅST - SLIP = AFFYR' : s.seekTgt >= 0 ? `${def.kind === 'ir' ? 'IR' : 'RADAR'} SØGER ${Math.round(s.seek * 100)}%` : def.kind === 'ir' ? 'IR: INGEN VARME' : 'RADAR: INTET MÅL';
    drawText(ctx, txt, x + 6, y + 14, s.locked ? (blink ? C.red : C.white) : s.seekTgt >= 0 ? C.yellow : C.grey);
  } else if (list.length) {
    drawText(ctx, 'HOLD MISSIL FOR AT LÅSE', x + 6, y + 14, C.dim);
  }
  if (pl.flares || pl.chaff) {
    drawText(ctx, `FLARES ${s.flares}`, x + 6, y + 23, s.flares ? C.yellow : C.red);
    drawText(ctx, `CHAFF ${s.chaff}`, x + 64, y + 23, s.chaff ? C.grey : C.red);
  } else {
    drawText(ctx, 'INGEN MODTRÆK', x + 6, y + 23, C.dim);
  }
}

/** Firkant om målet: gul og stor mens søgeren arbejder, rød og stram ved lås. */
function drawSeeker(ctx, cam, pl, s, o, blink) {
  const def = selectedMissile(pl, s);
  if (!def || !s.mslBtn) return;
  const ca = Math.cos(s.a * Math.PI * 2);
  const sa = Math.sin(s.a * Math.PI * 2);
  // søgekeglen som to prikkede linjer fra næsen
  ctx.fillStyle = 'rgba(244,244,244,0.35)';
  for (const sgn of [-1, 1]) {
    const ang = (s.a + sgn * def.cone) * Math.PI * 2;
    for (let r = 30; r < 140; r += 6) {
      ctx.fillRect(Math.round(cam.sx(s.x + Math.cos(ang) * r)), Math.round(cam.sy(s.y + Math.sin(ang) * r)), 1, 1);
    }
  }
  let t;
  if (s.seekG >= 0 && o.world.ground[s.seekG]) {
    const [gx, gy] = unitCenter(o.world.ground[s.seekG]);
    t = { x: gx, y: gy };
  } else if (s.seekTgt >= 0) t = o.world.players[s.seekTgt].s;
  else return;
  const x = Math.round(cam.sx(t.x));
  const y = Math.round(cam.sy(t.y));
  if (x < -20 || x > cam.w + 20 || y < -20 || y > cam.h + 20) return;
  const r = Math.round(16 - 8 * s.seek);
  const col = s.locked ? C.red : C.yellow;
  {
    ctx.fillStyle = col;
    const L = Math.max(3, r >> 1);
    // hjørner
    for (const [cx, cy, dx, dy] of [[-r, -r, 1, 1], [r, -r, -1, 1], [-r, r, 1, -1], [r, r, -1, -1]]) {
      ctx.fillRect(x + cx + (dx < 0 ? -L + 1 : 0), y + cy, L, 1);
      ctx.fillRect(x + cx, y + cy + (dy < 0 ? -L + 1 : 0), 1, L);
    }
  }
  if (s.locked) {
    ctx.fillRect(x - 1, y - r - 4, 3, 1);
    drawTextShadow(ctx, 'LÅST', x, y - r - 11, blink ? C.red : C.white, 'center');
  }
}

/** RWR og missiladvarsel. */
function drawThreats(ctx, cam, pl, s, blink) {
  const W = cam.w;
  if (pl.rwr && s.rwr > 0 && !s.mwarn) {
    const txt = s.rwr >= 2 ? 'RADARLÅS' : 'RADAR';
    if (s.rwr < 2 || blink) drawTextShadow(ctx, txt, W / 2, 19, s.rwr >= 2 ? C.orange : C.yellow, 'center');
  }
  if (!s.mwarn) return;
  if (blink || s.mwarn < 300) drawTextShadow(ctx, 'MISSIL!', W / 2, 19, C.red, 'center', 2);
  drawTextShadow(ctx, `${Math.round(s.mwarn)}`, W / 2, 32, C.red, 'center');
  // pil fra flyet mod missilet
  const x = cam.sx(s.x);
  const y = cam.sy(s.y);
  const ca = Math.cos(s.mwarnA * Math.PI * 2);
  const sa = -Math.sin(s.mwarnA * Math.PI * 2);
  const R = 22;
  const pt = (f, sd) => [x + ca * f - sa * sd, y + sa * f + ca * sd];
  ctx.fillStyle = C.red;
  ctx.beginPath();
  [pt(R + 6, 0), pt(R, 4), pt(R, -4)].forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.fill();
}

/** Bombesigtets bue vises under denne højde over nedslaget (nederste tredjedel af banen) og toner ind 120 px over. */
export const ARC_ON = 500;
export function bombArcK(h) {
  return Math.max(0, Math.min(1, (ARC_ON + 120 - h) / 120));
}

/**
 * Bombesigte i tre trin:
 *  1. Langt fra: pil mod næste mål (missionsmål først) med afstand, og "SLIP OM x S" øverst, når målet nærmer sig.
 *  2. Signal: nedtællingen bliver orange det sidste sekund; "SLIP!" blinker grønt, når en bombe sluppet nu rammer.
 *  3. Tæt på jorden (under ARC_ON): bombens bane som en stiplet rød bue fra flyet ned til nedslaget (følger fart og højde), med
 *     sprængradius på jorden. Grøn, når den rammer et mål.
 * Målsøgningen (sim/missiles.js bombAim) regner med køretøjer i bevægelse og forhindringer.
 */
function drawBombSight(ctx, cam, pl, s, o, def) {
  const aim = bombAim(o.world, o.idx, pl, def);
  if (!aim) return;
  const p = aim.p;
  const onTarget = aim.onTarget;
  const blink = Math.floor(o.time * 6) % 2 === 0;
  const arc = onTarget ? C.green : aim.blocked ? C.orange : C.red;

  // --- 3. banen: stiplet bue fra flyet til nedslaget, kun tæt på jorden (toner ind fra ARC_ON + 120 til ARC_ON) ---
  const arcK = bombArcK(s.y - p.y);
  if (arcK > 0) {
  ctx.save();
  ctx.globalAlpha = arcK;
  ctx.strokeStyle = arc;
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 3]);
  ctx.lineDashOffset = -((o.time * 12) % 6); // stregerne "falder" mod nedslaget
  ctx.beginPath();
  p.path.forEach(([x, y], k) => {
    const px = cam.sx(x) + 0.5;
    const py = cam.sy(y) + 0.5;
    if (k === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();
  ctx.restore();
  }

  // nedslaget: kryds og sprængradius, eller en pil ved kanten, hvis det er uden for skærmen
  const rawX = Math.round(cam.sx(p.x));
  const rawY = Math.round(cam.sy(p.y));
  const bottom = cam.h - 46;
  const inside = rawX >= 8 && rawX <= cam.w - 8 && rawY <= bottom;
  if (arcK > 0) {
  const ix = Math.max(10, Math.min(cam.w - 10, rawX));
  const iy = Math.min(bottom, rawY);
  ctx.fillStyle = arc;
  if (inside) {
    const r = Math.max(4, Math.round(def.blast));
    ctx.fillRect(ix - r, iy + 2, 1, -5);
    ctx.fillRect(ix - r, iy + 2, 3, 1);
    ctx.fillRect(ix + r, iy + 2, 1, -5);
    ctx.fillRect(ix + r - 2, iy + 2, 3, 1);
    ctx.fillRect(ix - 4, iy, 9, 1);
    ctx.fillRect(ix, iy - 4, 1, 9);
  } else if (rawX > cam.w - 8 || rawX < 8) {
    const d = rawX > ix ? 1 : -1;
    for (let k = 0; k < 4; k++) ctx.fillRect(ix + d * k, iy - 3 + k, 1, 7 - 2 * k);
  } else {
    for (let k = 0; k < 4; k++) ctx.fillRect(ix - 3 + k, iy + k, 7 - 2 * k, 1);
  }
  }

  // --- 1. næste mål: det bombAim har valgt, ellers nærmeste missionsmål, ellers nærmeste fjendtlige jordmål ---
  const world = o.world;
  const myTeam = teamOf(world, o.idx);
  let tj = aim.best;
  if (tj < 0) {
    let bd = 1e9;
    world.ground.forEach((u, j) => {
      const T = UNIT_TYPES[u.k];
      if (!u.alive || u.side === myTeam || T.noHit || T.alt || u.tgt === 2) return;
      const d = Math.abs(wrapDx(u.x - s.x)) * (u.tgt ? 0.5 : 1);
      if (d < bd) {
        bd = d;
        tj = j;
      }
    });
  }
  if (tj >= 0) {
    const u = world.ground[tj];
    const dist = Math.round(Math.abs(wrapDx(u.x - s.x)));
    const tx = Math.round(cam.sx(u.x));
    const ty = Math.round(cam.sy(unitCenter(u)[1]));
    const col = onTarget ? C.green : C.yellow;
    if (tx >= 6 && tx <= cam.w - 6 && ty >= 20 && ty <= bottom) {
      // målet er på skærmen: klammer om det
      const r = UNIT_TYPES[u.k].r + 4;
      ctx.fillStyle = col;
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        ctx.fillRect(tx + sx * r - (sx > 0 ? 3 : 0), ty + sy * r, 4, 1);
        ctx.fillRect(tx + sx * r, ty + sy * r - (sy > 0 ? 3 : 0), 1, 4);
      }
      drawTextShadow(ctx, `${dist}`, tx, ty - r - 9, col, 'center');
    } else if (tx >= 6 && tx <= cam.w - 6 && ty > bottom) {
      // målet er under skærmen (bag panelerne): pil nedad med afstanden
      ctx.fillStyle = C.ink;
      for (let k = 0; k < 6; k++) ctx.fillRect(tx - 6 + k, bottom - 7 + k, 13 - 2 * k, 1);
      ctx.fillStyle = col;
      for (let k = 0; k < 5; k++) ctx.fillRect(tx - 4 + k, bottom - 6 + k, 9 - 2 * k, 1);
      drawTextShadow(ctx, `${dist}`, tx, bottom - 16, col, 'center');
    } else {
      drawEnemyArrow(ctx, cam, s, { x: u.x, y: unitCenter(u)[1] }, col, null, blink);
    }
  }

  // --- 2. nedtælling og signal, øverst midt på skærmen ---
  const cx = cam.w / 2;
  if (onTarget) {
    if (blink) drawTextShadow(ctx, 'SLIP!', cx, 44, C.green, 'center', 2);
  } else if (aim.blocked) {
    if (blink) drawTextShadow(ctx, 'FORHINDRING I VEJEN', cx, 44, C.orange, 'center');
  } else if (aim.best >= 0 && aim.tgo < 6) {
    const t = aim.tgo;
    drawTextShadow(ctx, `SLIP OM ${t.toFixed(1).replace('.', ',')} S`, cx, 44, t < 1 ? C.orange : C.yellow, 'center', t < 1 ? 2 : 1);
    // bjælke der løber ud
    const w = Math.round(60 * Math.min(1, t / 6));
    ctx.fillStyle = 'rgba(26,28,44,0.6)';
    ctx.fillRect(cx - 31, 56, 62, 3);
    ctx.fillStyle = t < 1 ? C.orange : C.yellow;
    ctx.fillRect(cx - 30, 57, w, 1);
  }
}

function wrapDx(dx) {
  return dx - Math.round(dx / WORLD_W) * WORLD_W;
}

/** Fast sigtekors foran næsen; jets med 'lead' viser desuden hvor man skal skyde. */
function drawSights(ctx, cam, pl, s, o) {
  const ca = Math.cos(s.a * Math.PI * 2);
  const sa = Math.sin(s.a * Math.PI * 2);
  const sel = selectedMissile(pl, s);
  if (sel && sel.kind === 'bomb' && countOf(s, s.msel) > 0 && o.world && s.alive && !s.dying) drawBombSight(ctx, cam, pl, s, o, sel);
  if (sel && sel.kind === 'rocket' && countOf(s, s.msel) > 0 && s.alive && !s.dying && sa < -0.05 && o.world) {
    // raketsigte i et dyk: hvor raketterne sprænger (jord, mål eller forhindring). Grønt = rammer et mål
    const r = predictRocket(o.world, o.idx, pl, sel);
    if (r.hit) {
      const ix = Math.round(cam.sx(r.x));
      const iy = Math.round(cam.sy(r.y));
      const on = r.unit >= 0;
      ctx.fillStyle = on ? C.green : C.orange;
      ctx.fillRect(ix - 3, iy - 3, 7, 1);
      ctx.fillRect(ix - 3, iy + 3, 7, 1);
      ctx.fillRect(ix - 3, iy - 3, 1, 7);
      ctx.fillRect(ix + 3, iy - 3, 1, 7);
      if (on && Math.floor(o.time * 6) % 2 === 0) drawText(ctx, 'SKYD!', ix, iy - 13, C.green, 'center');
    }
  }
  const d = 90;
  const x = Math.round(cam.sx(s.x + ca * d));
  const y = Math.round(cam.sy(s.y + sa * d));
  ctx.fillStyle = 'rgba(244,244,244,0.55)';
  ctx.fillRect(x - 3, y, 2, 1);
  ctx.fillRect(x + 2, y, 2, 1);
  ctx.fillRect(x, y - 3, 1, 2);
  ctx.fillRect(x, y + 2, 1, 2);

  if (pl.gun.sight === 'lead' && o.enemy && o.enemy.s.alive && !o.enemy.s.dying) {
    const e = o.enemy.s;
    let dx = e.x - s.x;
    dx -= Math.round(dx / WORLD_W) * WORLD_W;
    const dy = e.y - s.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 700) {
      const t = dist / (pl.gun.speed + s.v);
      const ex = e.x + e.v * Math.cos(e.a * Math.PI * 2) * t - s.v * ca * t;
      const ey = e.y + e.v * Math.sin(e.a * Math.PI * 2) * t - s.v * sa * t;
      const px = Math.round(cam.sx(ex));
      const py = Math.round(cam.sy(ey));
      ctx.fillStyle = o.color;
      ctx.fillRect(px - 1, py - 4, 3, 1);
      ctx.fillRect(px - 1, py + 4, 3, 1);
      ctx.fillRect(px - 4, py - 1, 1, 3);
      ctx.fillRect(px + 4, py - 1, 1, 3);
      ctx.fillRect(px, py, 1, 1);
    }
  }
}

function drawEnemyArrow(ctx, cam, s, e, color, seek, blink) {
  const ex = cam.sx(e.x);
  const ey = cam.sy(e.y);
  if (ex >= 0 && ex <= cam.w && ey >= 0 && ey <= cam.h) return;
  const cx = cam.w / 2;
  const cy = cam.h / 2;
  const dx = ex - cx;
  const dy = ey - cy;
  // pilen holdes fri af HUD-teksten øverst og panelet nederst
  const top = 26;
  const bottom = cam.h - 42;
  const k = Math.min((cam.w / 2 - 12) / Math.max(1e-6, Math.abs(dx)), (dy < 0 ? cy - top : bottom - cy) / Math.max(1e-6, Math.abs(dy)));
  const ax = Math.round(cx + dx * k);
  const ay = Math.round(cy + dy * k);
  const ang = Math.atan2(dy, dx);
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const pt = (f, sd) => [ax + ca * f - sa * sd, ay + sa * f + ca * sd];
  ctx.fillStyle = C.ink;
  ctx.beginPath();
  [pt(8, 0), pt(-5, 7), pt(-5, -7)].forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  [pt(6, 0), pt(-4, 5), pt(-4, -5)].forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.fill();
  let ddx = e.x - s.x;
  ddx -= Math.round(ddx / WORLD_W) * WORLD_W;
  const dist = Math.round(Math.hypot(ddx, e.y - s.y));
  const tx = Math.max(14, Math.min(cam.w - 14, ax - ca * 16));
  const ty = Math.max(top, Math.min(bottom, ay - sa * 12 - 2));
  drawTextShadow(ctx, `${dist}`, tx, ty, color, 'center');
  // søgerens tilstand ved pilen, når målet er uden for skærmen
  if (seek) {
    const txt = seek.locked ? 'LÅST' : `${Math.round(seek.seek * 100)}%`;
    const col = seek.locked ? (blink ? C.red : C.white) : C.yellow;
    drawTextShadow(ctx, txt, tx, ty + (ty > cam.h / 2 ? -8 : 8), col, 'center');
    ctx.strokeStyle = col;
    ctx.lineWidth = 1;
    ctx.strokeRect(ax - 9.5, ay - 9.5, 19, 19);
  }
}

/** Nedtælling, rundevinder og kampens afslutning – tegnes i hvert spillers vindue. */
export function drawMatchOverlay(ctx, cam, world, ui, idx, time) {
  const W = cam.w;
  const H = cam.h;
  if (world.phase === PHASE.COUNTDOWN) {
    const n = Math.ceil(world.timer);
    drawTextShadow(ctx, `${n}`, W / 2, H / 2 - 22, C.white, 'center', 6);
    drawTextShadow(ctx, `RUNDE ${world.round}`, W / 2, H / 2 + 14, C.grey, 'center', 2);
  } else if (world.phase === PHASE.FIGHT && ui.goFlash > 0) {
    drawTextShadow(ctx, 'KÆMP!', W / 2, H / 2 - 16, C.yellow, 'center', 4);
  } else if (world.phase === PHASE.ROUND_END && ui.lastRound) {
    const r = ui.lastRound;
    const text = r.draw ? 'UAFGJORT' : r.p === idx ? 'DU VANDT RUNDEN' : 'DU TABTE RUNDEN';
    const col = r.draw ? C.grey : r.p === idx ? C.green : C.red;
    drawTextShadow(ctx, text, W / 2, H / 2 - 30, col, 'center', 2);
  } else if (world.phase === PHASE.MATCH_END) {
    const won = world.winner === idx;
    ctx.fillStyle = 'rgba(26,28,44,0.6)';
    ctx.fillRect(0, H / 2 - 36, W, 64);
    drawTextShadow(ctx, won ? 'DU VANDT!' : 'DU TABTE', W / 2, H / 2 - 30, won ? C.yellow : C.red, 'center', 4);
    drawTextShadow(ctx, `${world.score[idx]} - ${world.score[1 - idx]}`, W / 2, H / 2 - 2, C.white, 'center', 2);
    if (Math.floor(time * 2) % 2 === 0) drawTextShadow(ctx, 'ENTER = OMKAMP    BACKSPACE = MENU', W / 2, H / 2 + 16, C.white, 'center');
  }
}

// ---------- hjælp ----------
const HELP_SOLO = [
  ['W / ↑', 'TRÆK (NÆSEN MOD COCKPITTET)'],
  ['S / ↓', 'SKUB'],
  ['A D / ← →', 'GAS: HOLD MED FLYVERETNING = OP, MOD = NED/BREMSE'],
  ['2 KLIK', 'MED FLYVERETNING: FULD GAS, MOD: FLADT SVING'],
  ['R F / PGUP PGDN / + ´', 'GAS OP / NED. HOLD GAS NED I TOMGANG = LUFTBREMSE'],
  ['Q / H.SHIFT', 'HALVRUL (VEND OM PÅ RYGGEN)'],
  ['MELLEMRUM / ENTER', 'SKYD'],
  ['X / .', 'MISSIL: HOLD = LÅS, SLIP = AFFYR'],
  ['C / ,', 'SKIFT MISSILTYPE (IR / RADAR)'],
  ['V / L', 'FLARES + CHAFF (HOLD = FLERE)'],
  ['B', 'MÅLFLY: PASSIVT / ANGRIBER'],
  ['M', 'LYD TIL/FRA'],
  ['BACKSPACE', 'MENU'],
];

export const CONTROLS_DUEL = [
  ['', 'SPILLER 1', 'SPILLER 2'],
  ['TRÆK', 'W', '↑'],
  ['SKUB', 'S', '↓'],
  ['GAS (MED / MOD)', 'A D', '← →'],
  ['GAS OP / NED', 'R F', 'PGUP PGDN / + ´'],
  ['HALVRUL', 'Q', 'H.SHIFT / NUM 0'],
  ['SKYD', 'MELLEMRUM', 'ENTER / H.CTRL'],
  ['MISSIL (HOLD/SLIP)', 'X', '. / NUM 1'],
  ['SKIFT MISSIL', 'C', ', / NUM 2'],
  ['FLARES + CHAFF', 'V', 'L / NUM 3'],
];

export function drawHelp(ctx, heli = false) {
  const w = 380;
  const h = 232;
  const x = (SCREEN_W - w) >> 1;
  const y = 40;
  ctx.fillStyle = 'rgba(26,28,44,0.92)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = C.dim;
  ctx.fillRect(x, y, w, 1);
  ctx.fillRect(x, y + h - 1, w, 1);
  drawText(ctx, 'STYRING', SCREEN_W / 2, y + 8, C.yellow, 'center', 2);
  HELP_SOLO.forEach(([k, t], i) => {
    drawText(ctx, k, x + 16, y + 28 + i * 9, C.cyan);
    drawText(ctx, t, x + 96, y + 28 + i * 9, C.white);
  });
  if (heli) {
    drawText(ctx, 'HELIKOPTER: ← → = FLYV DEN VEJ (DREJER SELV RUNDT). ↑ ↓ = STIG/SYNK, SLIP = SVÆV.', SCREEN_W / 2, y + 172, C.green, 'center');
    drawText(ctx, 'R/F = VIP NÆSEN OP/NED (SIGTE). Q TRYK = VEND PÅ STEDET. Q HOLD + PIL BAGUD = BAGLÆNS.', SCREEN_W / 2, y + 182, C.grey, 'center');
    drawText(ctx, 'KANONEN SIDDER I ET TÅRN OG SIGTER SELV EFTER FJENDER FORAN DIG.', SCREEN_W / 2, y + 192, C.grey, 'center');
  } else {
    drawText(ctx, 'HOLD FARTEN I DET GRØNNE FELT FOR SKARPESTE SVING.', SCREEN_W / 2, y + 172, C.green, 'center');
    drawText(ctx, 'TRÆK FOR LÆNGE, OG FARTEN FORSVINDER. STIG = FART BLIVER HØJDE.', SCREEN_W / 2, y + 182, C.grey, 'center');
    drawText(ctx, 'PÅ RYGGEN VIRKER TRÆK OMVENDT. BRUG HALVRUL FOR AT KOMME PÅ RET KØL.', SCREEN_W / 2, y + 192, C.grey, 'center');
  }
  drawText(ctx, 'LANGE SALVER OVEROPHEDER ÆLDRE KANONER.', SCREEN_W / 2, y + 202, C.grey, 'center');
  drawText(ctx, 'MISSIL PÅ VEJ: FLARES + GAS NED (IR), CHAFF + FLYV VINKELRET (RADAR),', SCREEN_W / 2, y + 212, C.yellow, 'center');
  drawText(ctx, 'ELLER VEND HÅRDT, NÅR DET ER CA. 300 PX VÆK.', SCREEN_W / 2, y + 220, C.yellow, 'center');
}

// ---------- menuer ----------
function frame(ctx, x, y, w, h, col) {
  ctx.fillStyle = col;
  ctx.fillRect(x, y, w, 1);
  ctx.fillRect(x, y + h - 1, w, 1);
  ctx.fillRect(x, y, 1, h);
  ctx.fillRect(x + w - 1, y, 1, h);
}

export const MODES = [
  { id: 'tutorial', label: 'LÆR AT FLYVE', sub: 'TUTORIAL: MANØVRER OG VÅBEN TRIN FOR TRIN' },
  { id: 'tutorialHeli', label: 'LÆR AT FLYVE HELIKOPTER', sub: 'TUTORIAL: HELIKOPTERENS EGEN STYRING' },
  { id: 'mission', label: 'MISSIONER', sub: 'LUFTKAMP, BOMBNING, IRON HAND, KONVOJ, FORSVAR OG REDNING' },
  { id: 'solo', label: 'FLYVETEST', sub: 'EN SPILLER - LÆR FLYENE AT KENDE' },
  { id: 'duel', label: 'DUEL PÅ DELT SKÆRM', sub: 'TO SPILLERE PÅ SAMME TASTATUR ELLER MED GAMEPADS' },
  { id: 'net', label: 'DUEL OVER NETVÆRK', sub: 'TO COMPUTERE - OPRET KAMP ELLER DELTAG MED KODE' },
];

export function drawTitle(ctx, sel, time) {
  drawTextShadow(ctx, 'JETKILL', SCREEN_W / 2, 30, C.yellow, 'center', 7);
  drawTextShadow(ctx, 'LUFTKAMP FOR TO', SCREEN_W / 2, 78, C.white, 'center', 2);
  MODES.forEach((m, i) => {
    const y = 96 + i * 37;
    const w = 400;
    const x = (SCREEN_W - w) >> 1;
    const on = i === sel;
    ctx.fillStyle = on ? 'rgba(41,54,111,0.92)' : 'rgba(26,28,44,0.8)';
    ctx.fillRect(x, y, w, 34);
    frame(ctx, x, y, w, 34, on ? C.yellow : C.dim);
    const col = m.disabled ? C.dim : on ? C.yellow : C.white;
    drawText(ctx, `${i + 1}`, x + 10, y + 8, col, 'left', 2);
    drawText(ctx, m.label, x + 34, y + 8, col, 'left', 2);
    drawText(ctx, m.sub, x + 34, y + 24, m.disabled ? C.dim : C.grey);
  });
  if (Math.floor(time * 2) % 2 === 0) {
    drawTextShadow(ctx, '↑ ↓ VÆLG    ENTER / MELLEMRUM = START', SCREEN_W / 2, SCREEN_H - 24, C.white, 'center');
  }
  drawTextShadow(ctx, 'F11 ELLER DOBBELTKLIK = FULDSKÆRM    M = LYD    F10 = INDSTILLINGER', SCREEN_W / 2, SCREEN_H - 14, C.grey, 'center');
}

/** Netværksmenu: opret kamp, deltag med kode, vent på modstander, fejl. */
export function drawNet(ctx, n, time) {
  drawTextShadow(ctx, 'DUEL OVER NETVÆRK', SCREEN_W / 2, 24, C.yellow, 'center', 3);
  const w = 440;
  const x = (SCREEN_W - w) >> 1;
  const blink = Math.floor(time * 2) % 2 === 0;
  ctx.fillStyle = 'rgba(26,28,44,0.88)';
  ctx.fillRect(x, 70, w, 220);
  frame(ctx, x, 70, w, 220, C.dim);
  const mid = SCREEN_W / 2;
  if (!n.info && n.view !== 'checking') {
    drawText(ctx, 'NETVÆRK VIRKER KUN, NÅR SPILLET KØRER PÅ JETKILL-SERVEREN.', mid, 100, C.orange, 'center');
    drawText(ctx, 'START SPILLET MED ./start.sh (ELLER: node server.js)', mid, 116, C.white, 'center');
    drawText(ctx, 'OG ÅBN DEN ADRESSE, SERVEREN SKRIVER.', mid, 126, C.white, 'center');
    drawText(ctx, 'BACKSPACE = TILBAGE', mid, 270, C.grey, 'center');
    return;
  }
  // adressen, den anden spiller åbner: Jetkill-serverens netværksadresse eller sidens egen (fx keha.dk/jetkill/)
  const addr = n.info && n.info.addrs && n.info.addrs[0] ? `http://${n.info.addrs[0]}:${n.info.port}` : (n.info && n.info.web) || '';
  const lan = !!(n.info && n.info.addrs && n.info.addrs[0]);
  switch (n.view) {
    case 'checking':
    case 'connecting':
      drawText(ctx, 'FORBINDER...', mid, 170, C.white, 'center', 2);
      break;
    case 'menu':
      ['OPRET KAMP', 'DELTAG I KAMP'].forEach((label, i) => {
        const y = 96 + i * 44;
        const on = i === n.sel;
        ctx.fillStyle = on ? 'rgba(41,54,111,0.95)' : 'rgba(26,28,44,0.9)';
        ctx.fillRect(x + 40, y, w - 80, 34);
        frame(ctx, x + 40, y, w - 80, 34, on ? C.yellow : C.dim);
        drawText(ctx, `${i + 1}  ${label}`, x + 56, y + 8, on ? C.yellow : C.white, 'left', 2);
        drawText(ctx, i === 0 ? 'DU FÅR EN KODE, SOM DU GIVER TIL MODSTANDEREN' : 'SKRIV KODEN, SOM MODSTANDEREN HAR FÅET', x + 56, y + 24, C.grey);
      });
      drawText(ctx, 'DEN ANDEN COMPUTER ÅBNER I SIN BROWSER:', mid, 196, C.grey, 'center');
      drawText(ctx, addr || '(INGEN NETVÆRKSADRESSE FUNDET)', mid, 208, C.cyan, 'center', 2);
      drawText(ctx, lan ? 'ELLER KEHA.DK/JETKILL. VIRKER OGSÅ OVER INTERNETTET.' : 'VIRKER OVER INTERNETTET, OGSÅ PÅ HVER SIT NETVÆRK.', mid, 228, C.grey, 'center');
      drawText(ctx, '↑ ↓ VÆLG    ENTER = OK    BACKSPACE = TILBAGE', mid, 270, C.white, 'center');
      break;
    case 'wait':
      drawText(ctx, 'DIN KODE', mid, 92, C.grey, 'center');
      drawTextShadow(ctx, n.code || (n.link && n.link.code) || '....', mid, 104, C.yellow, 'center', 6);
      drawText(ctx, 'DEN ANDEN SPILLER ÅBNER', mid, 160, C.grey, 'center');
      drawText(ctx, addr, mid, 172, C.cyan, 'center', 2);
      drawText(ctx, 'VÆLGER "DUEL OVER NETVÆRK", "DELTAG I KAMP" OG SKRIVER KODEN.', mid, 192, C.grey, 'center');
      if (blink) drawText(ctx, 'VENTER PÅ MODSTANDER...', mid, 222, C.white, 'center', 2);
      drawText(ctx, 'BACKSPACE = AFBRYD', mid, 270, C.grey, 'center');
      break;
    case 'code': {
      drawText(ctx, 'SKRIV KODEN (4 BOGSTAVER)', mid, 100, C.white, 'center', 2);
      for (let i = 0; i < 4; i++) {
        const bx = mid - 92 + i * 48;
        ctx.fillStyle = '#333c57';
        ctx.fillRect(bx, 130, 40, 50);
        frame(ctx, bx, 130, 40, 50, i === n.code.length ? C.yellow : C.dim);
        const ch = n.code[i];
        if (ch) drawText(ctx, ch, bx + 20, 140, C.yellow, 'center', 6);
        else if (i === n.code.length && blink) ctx.fillRect(bx + 12, 170, 16, 2);
      }
      if (n.msg) drawText(ctx, n.msg, mid, 200, C.red, 'center', 2);
      drawText(ctx, 'ENTER = DELTAG    BACKSPACE = SLET / TILBAGE', mid, 270, C.white, 'center');
      break;
    }
    case 'error':
      drawText(ctx, n.msg || 'FORBINDELSEN BLEV AFBRUDT', mid, 150, C.red, 'center', 2);
      drawText(ctx, 'ENTER / BACKSPACE = TILBAGE', mid, 270, C.white, 'center');
      break;
  }
}

function planeStats(pl) {
  preparePlane(pl);
  if (pl.heli) {
    // helikopter: fart, hvor hurtigt den vender (pedalsving), stigning, tårnets drejevinkel
    return [
      ['FART', pl.vmax / 360],
      ['VENDING', 0.3 / pl.flatTime],
      ['STIGNING', pl.climb / 90],
      ['SVÆVER', 1],
      ['TÅRN', (pl.gun.turret || 0) / 0.2],
      ['KANONER', (pl.gun.rate * pl.gun.dmg + (pl.gunners || []).reduce((n, g) => n + g.rate * g.dmg * 0.5, 0)) / 160],
      ['PANSER', pl.hp / 140],
    ];
  }
  const full = maxThrottle(pl);
  const excess = thrustAt(pl, pl.corner, full, 1) - pl.cd0 * pl.corner * pl.corner - pl.indK;
  return [
    ['FART', pl.vmax / 360],
    ['SVING', pl.turnDeg / 160],
    ['RADIUS', 1 - pl.corner / (pl.turnDeg * (Math.PI / 180)) / 110],
    ['STIGNING', excess / (GRAV * 2.2)],
    ['RUL', 0.15 / pl.rollTime],
    ['KANONER', (pl.gun.rate * pl.gun.dmg + (pl.gunners || []).reduce((n, g) => n + g.rate * g.dmg * 0.5, 0)) / 160],
    ['PANSER', pl.hp / 120],
  ];
}

function wrapText(str, maxChars) {
  const words = str.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > maxChars) {
      lines.push(cur);
      cur = w;
    } else cur = (cur + ' ' + w).trim();
  }
  if (cur) lines.push(cur);
  return lines;
}

/**
 * Flyvalg. cursors = [{ sel, ready, color, label }] – én (flyvetest) eller to (duel).
 */
export const GRID_COLS = 4; // fly pr. række inden for en periode

/**
 * Flyt markøren i flyvalget: dir 'l', 'r', 'u' eller 'd'. Inden for en periode går den i gitteret;
 * ved kanten fortsætter den ind i forrige/næste periode (op/ned bevarer kolonnen).
 */
export function navSelect(sel, dir) {
  const pi = periodOf(sel);
  const P = PERIODS[pi];
  const i = sel - P.start;
  const col = i % GRID_COLS;
  const row = Math.floor(i / GRID_COLS);
  const rows = Math.ceil(P.count / GRID_COLS);
  const n = PERIODS.length;
  const prev = PERIODS[(pi + n - 1) % n];
  const next = PERIODS[(pi + 1) % n];
  if (dir === 'l') return i > 0 ? sel - 1 : prev.start + prev.count - 1;
  if (dir === 'r') return i < P.count - 1 ? sel + 1 : next.start;
  if (dir === 'u') {
    if (row > 0) return sel - GRID_COLS;
    const lastRow = Math.floor((prev.count - 1) / GRID_COLS);
    return prev.start + Math.min(lastRow * GRID_COLS + col, prev.count - 1);
  }
  if (dir === 'd') {
    if (row < rows - 1) return P.start + Math.min(i + GRID_COLS, P.count - 1);
    return next.start + Math.min(col, next.count - 1);
  }
  return sel;
}

/**
 * Flyvalg: faner med tidsperioderne øverst, under dem gitteret med flyene i den periode, markøren står i
 * (i duel også modstanderens, hvis den er en anden), og et panel med detaljer for hver spiller.
 */
export function drawSelect(ctx, cursors, time, duel, net, arenaName, mission) {
  drawTextShadow(ctx, duel || net ? 'VÆLG FLY' : mission ? 'MISSION: VÆLG FLY' : 'FLYVETEST: VÆLG FLY', SCREEN_W / 2, 6, C.yellow, 'center', 2);
  const tw = 78;
  const gap = 3;
  // to perioder på én gang (duel): felterne gøres lavere, så begge gitre er over tastaturhjælpen forneden
  const shownP = [...new Set(cursors.map((c) => periodOf(c.sel)))];
  const allRows = shownP.reduce((n, pi) => n + Math.ceil(PERIODS[pi].count / GRID_COLS), 0);
  const th = Math.max(28, Math.min(38, Math.floor((262 - shownP.length * 14) / allRows) - gap));
  const zone = th - 13; // højde til flyets billede
  const gridW = tw * GRID_COLS + gap * (GRID_COLS - 1);
  const gx = (SCREEN_W - gridW) >> 1;

  // faner
  const tabW = Math.floor((gridW + 2) / PERIODS.length) - 2;
  const curP = cursors.map((c) => periodOf(c.sel));
  PERIODS.forEach((P, pi) => {
    const x = gx + pi * (tabW + 2);
    const y = 24;
    const on = curP.includes(pi);
    ctx.fillStyle = on ? 'rgba(41,54,111,0.95)' : 'rgba(26,28,44,0.82)';
    ctx.fillRect(x, y, tabW, 13);
    frame(ctx, x, y, tabW, 13, on ? C.yellow : C.dim);
    drawText(ctx, P.short, x + tabW / 2, y + 4, on ? C.yellow : C.grey, 'center');
    cursors.forEach((c, k) => {
      if (curP[k] !== pi) return;
      ctx.fillStyle = c.color;
      ctx.fillRect(x + 2 + k * (tabW - 6), y + 10, 2, 2);
    });
  });

  // gitter for perioden (eller to, hvis spillerne står i hver sin)
  const shown = [...new Set(curP)].sort((a, b) => a - b);
  let gy = 42;
  for (const pi of shown) {
    const P = PERIODS[pi];
    drawTextShadow(ctx, P.name, gx, gy, C.cyan);
    gy += 10;
    for (let i = 0; i < P.count; i++) {
      const idx = P.start + i;
      const pl = PLANES[idx];
      const x = gx + (i % GRID_COLS) * (tw + gap);
      const y = gy + Math.floor(i / GRID_COLS) * (th + gap);
      const here = cursors.filter((c) => c.sel === idx);
      ctx.fillStyle = here.length ? 'rgba(41,54,111,0.95)' : 'rgba(26,28,44,0.82)';
      ctx.fillRect(x, y, tw, th);
      frame(ctx, x, y, tw, th, C.dim);
      here.forEach((c) => {
        const k = cursors.indexOf(c);
        frame(ctx, x + k * 2, y + k * 2, tw - k * 4, th - k * 4, c.color);
      });
      const set = planeSprites(pl.id);
      const spr = set.base;
      const bob = here.length ? Math.round(Math.sin(time * 4) * 1) : 0;
      // 3D-fly tegnes 1,6 gange større i skarp opløsning, så formen kan ses
      const z = set.model ? Math.min(1.6, (tw - 8) / spr.width, (zone - 1) / spr.height) : 1;
      const iw = spr.width * z;
      const ih = spr.height * z;
      const sx = x + (tw - iw) / 2;
      const sy = y + 3 + (zone - ih) / 2 + bob;
      if (!(set.model && drawHiImage(ctx, set.hd4, sx, sy, iw, ih))) ctx.drawImage(spr, x + ((tw - spr.width) >> 1), y + 5 + bob);
      drawText(ctx, shortName(pl), x + tw / 2, y + th - 10, here.length ? C.white : C.grey, 'center');
    }
    gy += Math.ceil(P.count / GRID_COLS) * (th + gap) + 4;
  }

  const panelW = 150;
  cursors.forEach((c, k) => {
    const x = k === 0 ? 4 : SCREEN_W - panelW - 4;
    drawPlanePanel(ctx, c, x, 24, panelW, 286, time);
  });

  if (arenaName) drawText(ctx, `BANE: ${arenaName}`, SCREEN_W / 2, Math.min(gy, SCREEN_H - 56), C.cyan, 'center');
  if (net) {
    ctx.fillStyle = 'rgba(26,28,44,0.85)';
    ctx.fillRect(0, SCREEN_H - 46, SCREEN_W, 46);
    drawText(ctx, `NETVÆRKSKAMP ${net.code}`, SCREEN_W / 2, SCREEN_H - 40, C.grey, 'center');
    drawText(ctx, 'PILE / WASD VÆLG FLY    C = VÅBEN    Q = TILFÆLDIGT    ENTER / MELLEMRUM = KLAR    BACKSPACE = FORLAD', SCREEN_W / 2, SCREEN_H - 28, C.white, 'center');
    const other = cursors.find((c) => !c.me);
    drawText(ctx, other && other.ready ? 'MODSTANDEREN ER KLAR' : 'MODSTANDEREN VÆLGER FLY...', SCREEN_W / 2, SCREEN_H - 16, other && other.ready ? C.green : C.grey, 'center');
  } else if (duel) {
    ctx.fillStyle = 'rgba(26,28,44,0.85)';
    ctx.fillRect(0, SCREEN_H - 46, SCREEN_W, 46);
    drawText(ctx, 'SPILLER 1: WASD, C = VÅBEN, Q = TILFÆLDIGT, MELLEMRUM = KLAR', 6, SCREEN_H - 42, PLAYER_COLORS[0]);
    drawText(ctx, 'SPILLER 2: PILE, KOMMA = VÅBEN, PUNKTUM = TILFÆLDIGT, ENTER = KLAR', SCREEN_W - 6, SCREEN_H - 42, PLAYER_COLORS[1], 'right');
    drawControlsTable(ctx, SCREEN_H - 32);
  } else if (Math.floor(time * 2) % 2 === 0) {
    drawTextShadow(ctx, '← → ↑ ↓ VÆLG FLY (VIDERE TIL NÆSTE PERIODE)    C = VÅBEN    ENTER / MELLEMRUM = FLYV    BACKSPACE = TILBAGE', SCREEN_W / 2, SCREEN_H - 30, C.white, 'center');
  }
}

function shortName(pl) {
  const n = pl.name.toUpperCase().replace('SUPERMARINE ', '').replace('MESSERSCHMITT ', '').replace('FOCKE-WULF ', '').replace('NORTH AMERICAN ', '').replace('MITSUBISHI ', '').replace('YAKOVLEV ', '').replace('POLIKARPOV ', '').replace('DASSAULT ', '').replace('GLOSTER ', '').replace('SOPWITH ', '').replace('JUNKERS ', '').replace('HEINKEL ', '').replace('BOEING ', '').replace('GENERAL DYNAMICS ', '').replace('GRUMMAN ', '').replace('FAIRCHILD ', '').replace('ILJUSJIN ', '').replace('MCDONNELL DOUGLAS ', '').replace('PANAVIA ', '').replace('BAE ', '').replace('SUKHOJ ', '').replace('EUROFIGHTER TYPHOON', 'TYPHOON').replace('DOUGLAS ', '').replace('BLACKBURN ', '').replace('SEPECAT ', '').replace('SAAB 37 VIGGEN', 'VIGGEN').replace('SAAB JAS 39 GRIPEN', 'GRIPEN');
  const w = n.split(' ');
  let out = w[0];
  for (let i = 1; i < w.length && (out + ' ' + w[i]).length <= 12; i++) out += ' ' + w[i];
  return out;
}

/** Tilfældig kamp: perioden og de fly, der kan trækkes. */
function drawRandomPanel(ctx, c, x, y, w, h, time) {
  ctx.fillStyle = 'rgba(26,28,44,0.9)';
  ctx.fillRect(x, y, w, h);
  frame(ctx, x, y, w, h, c.color);
  let yy = y + 5;
  drawText(ctx, c.ready ? `${c.label} - KLAR` : c.label, x + 5, yy, c.ready ? C.green : c.color);
  yy += 12;
  drawTextShadow(ctx, 'TILFÆLDIGT FLY', x + w / 2, yy, C.yellow, 'center', 2);
  yy += 20;
  const P = PERIODS[periodOf(c.sel)];
  for (const line of wrapText(P.name, 33)) { drawText(ctx, line, x + w / 2, yy, C.cyan, 'center'); yy += 8; }
  yy += 4;
  const bob = Math.round(Math.sin(time * 5) * 2);
  drawTextShadow(ctx, '?', x + w / 2, yy + bob, C.white, 'center', 4);
  yy += 34;
  for (const line of ['NYT FLY HVER RUNDE.', 'IKKE BOMBE- ELLER', 'ANGREBSFLY.']) { drawText(ctx, line, x + 5, yy, C.grey); yy += 8; }
  yy += 4;
  drawText(ctx, 'KAN TRÆKKES:', x + 5, yy, C.yellow);
  yy += 9;
  const names = randomPool(periodOf(c.sel)).map((id) => shortName(PLANES.find((p) => p.id === id)));
  for (let i = 0; i < names.length; i += 2) {
    drawText(ctx, names[i], x + 7, yy, C.white);
    if (names[i + 1]) drawText(ctx, names[i + 1], x + w / 2 + 2, yy, C.white);
    yy += 8;
  }
  drawText(ctx, c.label === 'SPILLER 2' ? 'PUNKTUM = EGET VALG' : 'Q = EGET VALG', x + 5, y + h - 12, C.dim);
}

function drawPlanePanel(ctx, c, x, y, w, h, time) {
  if (c.rnd) return drawRandomPanel(ctx, c, x, y, w, h, time);
  const pl = PLANES[c.sel];
  const loads = loadoutsOf(pl);
  ctx.fillStyle = 'rgba(26,28,44,0.9)';
  ctx.fillRect(x, y, w, h);
  frame(ctx, x, y, w, h, c.color);
  let yy = y + 5;
  drawText(ctx, c.ready ? `${c.label} - KLAR` : c.label, x + 5, yy, c.ready ? C.green : c.color);
  yy += 10;
  for (const line of wrapText(pl.name.toUpperCase(), 33)) { drawText(ctx, line, x + 5, yy, C.white); yy += 8; }
  drawText(ctx, pl.era.toUpperCase(), x + 5, yy, C.grey);
  yy += 10;
  const set = planeSprites(pl.id);
  const spr = set.base;
  const px = x + ((w - spr.width * 2) >> 1);
  const py = yy + Math.round(Math.sin(time * 3) * 1);
  if (!(set.model && drawHiImage(ctx, set.hd4, px, py, set.hd4.width / 2, set.hd4.height / 2))) ctx.drawImage(spr, px, py, spr.width * 2, spr.height * 2);
  yy += 32;
  planeStats(pl).forEach(([label, v]) => {
    drawText(ctx, label, x + 5, yy, C.grey);
    bar(ctx, x + 46, yy + 1, w - 52, 3, Math.min(1, Math.max(0.03, v)), C.green);
    yy += 8;
  });
  yy += 2;
  drawText(ctx, pl.gun.name, x + 5, yy, C.cyan);
  yy += 9;
  if (pl.gunners) {
    // skytterne: TOPTÅRN, BOLDTÅRN ... (skyder med, når man skyder)
    drawText(ctx, `+ ${pl.gunners.map((g) => g.name).join(', ')}`, x + 5, yy, C.cyan);
    yy += 9;
  }
  const L = loads[c.load | 0] || loads[0];
  drawText(ctx, loads.length > 1 ? `VÅBEN ${(c.load | 0) + 1}/${loads.length}:` : 'VÅBEN:', x + 5, yy, C.yellow);
  yy += 8;
  for (const line of wrapText(L.name, 33)) { drawText(ctx, line, x + 9, yy, C.white); yy += 7; }
  const fl = L.flares !== undefined ? L.flares : pl.flares;
  const ch = L.chaff !== undefined ? L.chaff : pl.chaff;
  if (fl || ch) { drawText(ctx, `FLARES ${fl}  CHAFF ${ch}`, x + 9, yy, C.grey); yy += 7; }
  yy += 3;
  drawText(ctx, '+', x + 5, yy, C.green);
  for (const line of wrapText(pl.pros, 32)) { drawText(ctx, line, x + 11, yy, C.green); yy += 7; }
  yy += 2;
  drawText(ctx, '-', x + 5, yy, C.orange);
  for (const line of wrapText(pl.cons, 32)) { drawText(ctx, line, x + 11, yy, C.orange); yy += 7; }
}

/** Valg af bane: liste i midten, selve banen ses i baggrunden. */
export function drawArenaSelect(ctx, sel, time, who) {
  drawTextShadow(ctx, 'VÆLG BANE', SCREEN_W / 2, 10, C.yellow, 'center', 3);
  if (who) drawText(ctx, who, SCREEN_W / 2, 36, C.grey, 'center');
  const w = 330;
  const x = (SCREEN_W - w) >> 1;
  ARENAS.forEach((a, i) => {
    const y = 48 + i * 40;
    const on = i === sel;
    ctx.fillStyle = on ? 'rgba(41,54,111,0.92)' : 'rgba(26,28,44,0.78)';
    ctx.fillRect(x, y, w, 34);
    frame(ctx, x, y, w, 34, on ? C.yellow : C.dim);
    drawText(ctx, `${i + 1}  ${a.name}`, x + 10, y + 6, on ? C.yellow : C.white, 'left', 2);
    drawText(ctx, a.sub.toUpperCase(), x + 10, y + 23, C.grey);
  });
  if (Math.floor(time * 2) % 2 === 0) drawTextShadow(ctx, '↑ ↓ VÆLG    ENTER / MELLEMRUM = OK    BACKSPACE = TILBAGE', SCREEN_W / 2, SCREEN_H - 20, C.white, 'center');
}

function drawControlsTable(ctx, y) {
  // kompakt oversigt over begge spilleres taster
  const cols = CONTROLS_DUEL.slice(1);
  const colW = Math.floor((SCREEN_W - 20) / cols.length);
  cols.forEach(([what, p1, p2], i) => {
    const x = 10 + i * colW + colW / 2;
    drawText(ctx, what, x, y, C.grey, 'center');
    drawText(ctx, p1, x, y + 8, PLAYER_COLORS[0], 'center');
    drawText(ctx, p2, x, y + 16, PLAYER_COLORS[1], 'center');
  });
}

export { textWidth };

/** Tutorialens forklaring øverst på skærmen. */
export function drawTutorial(ctx, tut, time) {
  const st = tut.current;
  if (!st) return;
  const w = 470;
  const x = (SCREEN_W - w) >> 1;
  const y = 24;
  const h = 26 + st.lines.length * 9 + 12;
  ctx.fillStyle = 'rgba(26,28,44,0.86)';
  ctx.fillRect(x, y, w, h);
  frame(ctx, x, y, w, h, tut.good > 0 ? C.green : C.yellow);
  drawText(ctx, `TRIN ${tut.step + 1}/${tut.total}`, x + 6, y + 5, C.grey);
  drawText(ctx, 'N = SPRING OVER', x + w - 6, y + 5, C.dim, 'right');
  drawText(ctx, st.title, SCREEN_W / 2, y + 5, C.yellow, 'center');
  st.lines.forEach((l, i) => drawText(ctx, l, SCREEN_W / 2, y + 17 + i * 9, C.white, 'center'));
  const ky = y + 17 + st.lines.length * 9 + 2;
  drawText(ctx, st.keys, SCREEN_W / 2, ky, Math.floor(time * 3) % 2 ? C.cyan : C.white, 'center');
  if (tut.good > 0) drawTextShadow(ctx, 'GODT!', SCREEN_W / 2, y + h + 8, C.green, 'center', 3);
  else if (tut.T && tut.T.again) drawText(ctx, 'RAMT! NYT MISSIL PÅ VEJ - PRØV IGEN', SCREEN_W / 2, y + h + 6, C.orange, 'center');
}

// ---------- missioner ----------
export function drawMissionSelect(ctx, sel, time) {
  drawTextShadow(ctx, 'VÆLG MISSION', SCREEN_W / 2, 10, C.yellow, 'center', 3);
  const w = 440;
  const x = (SCREEN_W - w) >> 1;
  MISSIONS.forEach((m, i) => {
    const y = 38 + i * 46;
    const on = i === sel;
    ctx.fillStyle = on ? 'rgba(41,54,111,0.92)' : 'rgba(26,28,44,0.8)';
    ctx.fillRect(x, y, w, 42);
    frame(ctx, x, y, w, 42, on ? C.yellow : C.dim);
    drawText(ctx, `${i + 1}  ${m.name}`, x + 10, y + 5, on ? C.yellow : C.white, 'left', 2);
    if (m.heliOnly) drawText(ctx, 'KUN HELIKOPTRE', x + w - 8, y + 6, C.cyan, 'right');
    drawText(ctx, m.brief[0], x + 10, y + 21, C.grey);
    drawText(ctx, m.brief[1], x + 10, y + 30, C.grey);
  });
  if (Math.floor(time * 2) % 2 === 0) drawTextShadow(ctx, '↑ ↓ VÆLG    ENTER = VÆLG BANE OG FLY    BACKSPACE = TILBAGE', SCREEN_W / 2, SCREEN_H - 20, C.white, 'center');
}

/** Lille markering over et mål på skærmen. */
function marker(ctx, cam, wx, wy, label, col, blink) {
  const x = Math.round(cam.sx(wx));
  const y = Math.round(cam.sy(wy));
  if (x < -10 || x > cam.w + 10 || y < -10 || y > cam.h + 10) return false;
  const r = 9;
  ctx.fillStyle = col;
  for (const [cx, cy, dx, dy] of [[-r, -r, 1, 1], [r, -r, -1, 1], [-r, r, 1, -1], [r, r, -1, -1]]) {
    ctx.fillRect(x + cx + (dx < 0 ? -2 : 0), y + cy, 3, 1);
    ctx.fillRect(x + cx, y + cy + (dy < 0 ? -2 : 0), 1, 3);
  }
  if (label && blink) drawTextShadow(ctx, label, x, y - r - 9, col, 'center');
  return true;
}

/**
 * Missionens HUD: pile til alle fjendtlige fly og til målet, markeringer af målene, fremskridt, liv,
 * orientering i starten og resultatet til sidst. ui.banner: { text, t, col } kort besked midt på skærmen.
 */
export function drawMissionHud(ctx, cam, world, pl, ui, time) {
  const ms = world.ms;
  const M = MISSIONS[ms.id | 0];
  const me = world.players[0].s;
  const W = cam.w;
  const blink = Math.floor(time * 4) % 2 === 0;
  const slow = Math.floor(time * 2) % 2 === 0;

  // mål på jorden
  for (const u of world.ground) {
    if (u.tgt !== 1 || !u.alive) continue;
    const T = UNIT_TYPES[u.k];
    const [cx, cy] = unitCenter(u);
    const col = u.side === 0 ? C.green : C.yellow;
    marker(ctx, cam, cx, cy + T.r * 0.4, T.id === 'pilot' ? 'PILOT' : u.side === 0 ? 'FORSVAR' : 'MÅL', col, slow);
  }
  if (M.id === 'csar' && ms.carry) {
    const pad = world.ground.find((u) => UNIT_TYPES[u.k].id === 'pad');
    if (pad) marker(ctx, cam, pad.x, 8, 'LAND HER', C.green, slow);
  }
  // pil til målet uden for skærmen
  const obj = objectiveOf(world);
  if (obj && me.alive) drawEnemyArrow(ctx, cam, me, { x: obj[0], y: obj[1] + 10 }, M.id === 'csar' && ms.carry ? C.green : C.yellow, null, blink);
  // pile til fjendtlige fly
  world.players.forEach((p, i) => {
    if (i === 0 || !p.on || !p.s.alive || p.s.dying || !me.alive) return;
    drawEnemyArrow(ctx, cam, me, p.s, p.role === 1 ? C.red : C.orange, me.mslBtn && me.seekTgt === i ? me : null, blink);
  });

  // minikort: fjender og mål
  const mw = 160;
  const mx = (W - mw) >> 1;
  const mapX = (x) => mx + Math.round((x / WORLD_W) * mw);
  const mapY = (y) => 13 - Math.round((Math.min(y, CEILING) / CEILING) * 9);
  for (const u of world.ground) {
    if (u.tgt !== 1 || !u.alive) continue;
    ctx.fillStyle = u.side === 0 ? C.green : C.yellow;
    ctx.fillRect(mapX(u.x) - 1, 12, 2, 2);
  }
  world.players.forEach((p, i) => {
    if (i === 0 || !p.on || !p.s.alive) return;
    ctx.fillStyle = p.role === 1 ? C.red : C.orange;
    ctx.fillRect(mapX(p.s.x) - 1, mapY(p.s.y) - 1, 3, 3);
  });

  // fremskridt og liv (øverst til højre)
  const prog =
    M.id === 'cap' ? `NEDSKUDT ${ms.kills}/${ms.need}` :
    M.id === 'convoy' ? `ØDELAGT ${ms.done}/${ms.need}  NÅET FREM ${ms.esc}` :
    M.id === 'defend' ? `NEDSKUDT ${ms.kills}/${ms.need}  BASE ${3 - ms.lost}/3` :
    M.id === 'csar' ? (ms.carry ? 'PILOTEN ER OM BORD: FLYV HJEM' : 'HENT PILOTEN') :
    `ØDELAGT ${ms.done}/${ms.need}`;
  drawTextShadow(ctx, M.name, W - 4, 11, C.yellow, 'right');
  drawTextShadow(ctx, prog, W - 4, 18, C.white, 'right');
  drawTextShadow(ctx, 'FLY', W - 4 - LIVES * 7 - 2, 25, C.grey, 'right');
  for (let k = 0; k < LIVES; k++) {
    ctx.fillStyle = k < ms.lives ? C.yellow : C.dim;
    ctx.fillRect(W - 4 - (LIVES - k) * 7, 26, 5, 4);
  }

  // redning: tid stille på jorden ved piloten
  if (M.id === 'csar' && ms.pick > 0 && !ms.carry) {
    const bw = 80;
    drawTextShadow(ctx, 'PILOTEN STIGER OM BORD', W / 2, cam.h / 2 + 28, C.green, 'center');
    bar(ctx, (W - bw) >> 1, cam.h / 2 + 38, bw, 3, ms.pick / 1.5, C.green);
  }

  // orientering de første sekunder
  if (ms.t < 7 && !ms.state) {
    const bw = 360;
    const bx = (W - bw) >> 1;
    const by = 46;
    ctx.fillStyle = 'rgba(26,28,44,0.85)';
    ctx.fillRect(bx, by, bw, pl.heli ? 66 : 50);
    frame(ctx, bx, by, bw, pl.heli ? 66 : 50, C.yellow);
    drawText(ctx, `MISSION: ${M.name}`, W / 2, by + 6, C.yellow, 'center', 2);
    drawText(ctx, M.brief[0], W / 2, by + 24, C.white, 'center');
    drawText(ctx, M.brief[1], W / 2, by + 33, C.white, 'center');
    const sp = (pl.missiles || [])[1] || (pl.missiles || [])[0];
    if (pl.special) drawText(ctx, `MISSIONSVÅBEN: ${MISSILES[missileIndex(pl.special)].name}  (C = SKIFT VÅBEN)`, W / 2, by + 42, C.cyan, 'center');
    else if (sp && sp.type !== (pl.missiles[0] || {}).type) drawText(ctx, 'C = SKIFT VÅBEN', W / 2, by + 42, C.grey, 'center');
    else if (['strike', 'convoy', 'sead'].includes(M.id) && !(pl.missiles || []).some((m) => isGroundWeapon(MISSILES[missileIndex(m.type)]))) {
      drawText(ctx, 'FLYET HAVDE INGEN BOMBER: BRUG KANONERNE', W / 2, by + 42, C.orange, 'center');
    }
    if (pl.heli) {
      drawText(ctx, '← → FLYV   ↑ ↓ STIG/SYNK   R/F VIP NÆSEN   Q TRYK = VEND', W / 2, by + 51, C.green, 'center');
      drawText(ctx, 'Q HOLD + PIL BAGUD = BAGLÆNS   LAND = SLIP ↓ TÆT VED JORDEN', W / 2, by + 59, C.green, 'center');
    }
  }

  // kort besked (ny bølge, pilot hentet ...)
  if (ui.banner && ui.banner.t > 0 && !ms.state) {
    const briefing = ms.t < 7;
    drawTextShadow(ctx, ui.banner.text, W / 2, briefing ? (pl.heli ? 120 : 104) : 34, ui.banner.col || C.orange, 'center', 2);
  }

  // resultat
  if (ms.state) {
    const won = ms.state === 1;
    ctx.fillStyle = 'rgba(26,28,44,0.85)';
    ctx.fillRect(0, cam.h / 2 - 34, W, 62);
    drawTextShadow(ctx, won ? 'MISSION FULDFØRT' : 'MISSION MISLYKKEDES', W / 2, cam.h / 2 - 28, won ? C.green : C.red, 'center', 3);
    drawText(ctx, won ? `${M.name}  -  ${ms.lives} AF ${LIVES} FLY TILBAGE` : FAIL_REASONS[ms.reason] || '', W / 2, cam.h / 2 - 4, C.white, 'center');
    if (ms.endT > 1.2 && slow) drawText(ctx, 'ENTER = PRØV IGEN    BACKSPACE = MENU', W / 2, cam.h / 2 + 12, C.grey, 'center');
  }
}

/**
 * Duel: status for flybasen. På banen: genladning med bjælke og "klar til start". I luften:
 * pil til egen base ved kanten, og landingshjælp tæt på den.
 */
export function drawBaseHud(ctx, cam, world, idx, pl, s, time) {
  const b = baseOf(world, teamOf(world, idx));
  if (!b || !s.alive || s.dying) return;
  const W = cam.w;
  const blink = Math.floor(time * 3) % 2 === 0;
  const dx = wrapDx(b.x - s.x);
  const near = Math.abs(dx) < b.len / 2 + 60;
  const onBase = near && (s.gnd || (pl.heli && s.y < 8));
  const y = 46;
  if (onBase && s.svc > 0 && s.svc < SERVICE_TIME) {
    drawTextShadow(ctx, 'PÅ BASEN: GENLADER OG REPARERER', W / 2, y, C.yellow, 'center');
    bar(ctx, W / 2 - 60, y + 11, 120, 4, s.svc / SERVICE_TIME, C.green);
    return;
  }
  if (s.gnd) {
    if (s.v < 3) {
      if (blink) drawTextShadow(ctx, s.svc >= SERVICE_TIME ? 'KLAR: TRÆK OP ELLER GIV GAS FOR AT STARTE' : 'TRÆK OP ELLER GIV GAS FOR AT STARTE', W / 2, y, C.white, 'center');
      drawText(ctx, 'SIDETAST BAGUD = VEND FLYET', W / 2, y + 11, C.grey, 'center');
    }
    return;
  }
  if (pl.heli) {
    if (near && s.y < 120 && blink) drawTextShadow(ctx, 'SÆT DIG PÅ BANEN FOR AT GENLADE', W / 2, y, C.cyan, 'center');
  } else if (near && s.y < 160) {
    const ok = s.v < pl.stall * 2.2;
    if (blink) drawTextShadow(ctx, !ok ? 'LANDING: SÆNK FARTEN' : s.y < 55 ? 'LANDER...' : 'LANDING: GÅ LAVT IND OVER BANEN', W / 2, y, ok ? C.green : C.yellow, 'center');
  }
  // markering af egen base, og en pil ved kanten, når den er uden for skærmen
  if (!marker(ctx, cam, b.x, 10, 'BASE', C.cyan, blink)) {
    const left = dx < 0;
    const ax = left ? 6 : W - 6;
    const ay = cam.h - 70;
    ctx.fillStyle = C.cyan;
    for (let k = 0; k < 4; k++) ctx.fillRect(ax + (left ? k : -k - 1), ay - k, 1, k * 2 + 1);
    drawText(ctx, `BASE ${Math.round(Math.abs(dx))}`, left ? 12 : W - 12, ay - 3, C.cyan, left ? 'left' : 'right');
  }
}
