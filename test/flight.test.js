// flight.test.js – kør med:  node test/flight.test.js
//
// 1) Determinisme: samme input to gange giver samme kontrolsum (krav for rollback-netkode).
// 2) Fysik: hvert fly når sin topfart, drejer bedst ved bedste svingfart og staller.
// 3) Udskriver nøgletal pr. fly, så forskellene kan sammenlignes ved justering.

import { makeWorld as makeWorldBase, stepWorld, checksum, cloneWorld, PHASE, MODE, WIN_SCORE, baseOf, planeOf as planeOfP } from '../js/sim/state.js';
// testene stiller selv flyene i luften: uden flybaser, medmindre testen beder om dem (opts.air = false)
const makeWorld = (ids, seed, mode, opts = {}) => makeWorldBase(ids, seed, mode, { air: true, ...opts });
import { IN, DT, G, preparePlane, maxTurnRate, makePlaneState, stepPlane, thrustAt } from '../js/sim/flight.js';
import { rngNext, DEG, shortest } from '../js/sim/fixedmath.js';
import { PLANES, loadoutsOf, withLoadout, PERIODS } from '../js/data/planes.js';
import { navSelect } from '../js/render/hud.js';
import { ARENAS, arenaIndex } from '../js/data/arenas.js';
import { MISSILES, missileIndex } from '../js/data/missiles.js';
import { UNIT_TYPES } from '../js/data/ground.js';
import { bulletHitsUnit, aaAltFactor } from '../js/sim/ground.js';
import { botInput } from '../js/sim/bot.js';
import { planeOf } from '../js/sim/state.js';
import { Tutorial, TUTORIAL_PLANE } from '../js/tutorial.js';
import { cosT } from '../js/sim/fixedmath.js';

let failed = 0;
function check(ok, msg) {
  console.log(`${ok ? '  ok ' : 'FEJL '} ${msg}`);
  if (!ok) failed++;
}

// ---------- 1. determinisme ----------
function scriptedRun(ids, seed, ticks) {
  const w = makeWorld(ids, 1);
  let r = seed;
  const inputs = [0, 0];
  for (let t = 0; t < ticks; t++) {
    if (t % 20 === 0) {
      for (let i = 0; i < inputs.length; i++) {
        const o = rngNext(r);
        r = o.state;
        inputs[i] = Math.floor(o.value * 2048); // alle 11 knapper: flyvning, skyd, sidetaster, missil, modtræk
      }
    }
    stepWorld(w, inputs);
  }
  return w;
}

console.log('Determinisme');
for (const ids of [['camel', 'f16'], ['spitfire', 'camel'], ['f16', 'spitfire'], ['f16', 'f16']]) {
  const a = scriptedRun(ids, 42, 60 * 120);
  const b = scriptedRun(ids, 42, 60 * 120);
  check(checksum(a) === checksum(b), `${ids.join(' mod ')}: 2 min tilfældigt input, ens kontrolsum ${checksum(a).toString(16)}`);
}
{
  // rollback-test: gem, kør videre, gendan, kør igen -> samme resultat
  const w = scriptedRun(['camel', 'f16'], 7, 600);
  const saved = cloneWorld(w);
  for (let t = 0; t < 300; t++) stepWorld(w, [IN.UP | IN.THR_UP, IN.DOWN]);
  const sumA = checksum(w);
  const w2 = cloneWorld(saved);
  for (let t = 0; t < 300; t++) stepWorld(w2, [IN.UP | IN.THR_UP, IN.DOWN]);
  check(sumA === checksum(w2), 'kopi/gendan og genkørsel giver samme tilstand');
}

// ---------- 2. fysik pr. fly ----------
function fly(pl, setup, input, seconds) {
  const s = makePlaneState(pl, 0, 600, 0);
  Object.assign(s, setup);
  for (let t = 0; t < seconds * 60; t++) {
    stepPlane(s, pl, typeof input === 'function' ? input(s, t) : input, DT);
  }
  return s;
}

// holder vandret: træk/skub efter behov (simpel autopilot)
const levelHold = (targetY) => (s) => {
  const vy = Math.sin(s.a * Math.PI * 2);
  if (s.y < targetY - 2 || vy < -0.02) return IN.UP;
  if (s.y > targetY + 2 || vy > 0.02) return IN.DOWN;
  return 0;
};

console.log('\nFysik');
const rows = [];
for (const raw of PLANES.filter((p) => !p.heli)) { // helikoptrene testes for sig
  const pl = preparePlane(raw);
  const full = pl.abThrust ? 1.25 : 1;

  // topfart i vandret flyvning, lav højde (bruger kort autopilot for at holde højden)
  const top = fly(pl, { thr: full, y: 60, v: pl.corner, fuel: 1e9 }, (s) => (levelHold(60)(s) | IN.THR_UP), 90); // raketfly: uendeligt brændstof i målingen
  check(Math.abs(top.v - pl.vmax) / pl.vmax < 0.08, `${pl.name}: topfart ${top.v.toFixed(0)} (mål ${pl.vmax})`);

  // drejning størst ved bedste svingfart
  const atC = maxTurnRate(pl, pl.corner, 1);
  check(atC > maxTurnRate(pl, pl.corner * 0.7, 1) && atC > maxTurnRate(pl, pl.corner * 1.4, 1), `${pl.name}: skarpest sving ved ${pl.corner} px/s`);

  // stall: langsomt, næsen op, ingen gas -> næsen falder under vandret
  const st = fly(pl, { v: pl.stall * 1.05, a: 0.08, thr: 0, y: 1000 }, 0, 3);
  const noseDown = st.a > 0.5;
  check(noseDown, `${pl.name}: staller og tager næsen ned (vinkel ${(st.a * 360).toFixed(0)}°)`);

  // hårdt sving fra bedste svingfart: tid for 360°, radius, fartab efter 1 omgang
  const s = makePlaneState(pl, 0, 700, 0);
  s.v = pl.corner;
  s.thr = full;
  let turned = 0;
  let t = 0;
  let prevA = s.a;
  while (turned < 1 && t < 30 * 60) {
    stepPlane(s, pl, IN.UP, DT);
    let d = s.a - prevA;
    if (d < -0.5) d += 1;
    if (d > 0.5) d -= 1;
    turned += d;
    prevA = s.a;
    t++;
  }
  const turnTime = t / 60;

  // vedvarende sving: drejning når farten ikke ændrer sig (vandret, fuld gas) – søg fart
  let bestSus = 0;
  let bestSusV = 0;
  for (let v = pl.stall * 1.1; v < pl.vmax; v += 2) {
    const w = maxTurnRate(pl, v, 1);
    const n = (w * v) / G;
    const thrustMod = thrustAt(pl, v, full, 1);
    const acc = thrustMod - pl.cd0 * v * v - pl.indK * (1 + n * n);
    if (acc >= 0 && w > bestSus) { bestSus = w; bestSusV = v; }
  }

  // stigning ved fuld gas fra bedste svingfart: højde vundet på 10 s, ret op
  const climb = fly(pl, { v: pl.corner, thr: full, y: 100, a: 0.125 }, IN.THR_UP, 10);

  rows.push({
    fly: pl.name,
    topfart: pl.vmax,
    'drejning°/s': (atC / DEG).toFixed(0),
    'maks G': ((atC * pl.corner) / G).toFixed(1),
    '360° (s)': turnTime.toFixed(2),
    'radius px': (pl.corner / atC).toFixed(0),
    'fart efter 360°': s.v.toFixed(0),
    'vedvarende°/s': (bestSus / DEG).toFixed(0) + ' @' + bestSusV.toFixed(0),
    'højde 10s 45°': (climb.y - 100).toFixed(0),
  });
}
console.log();
console.table(rows);

// ---------- sidetaster ----------
const shortestTurn = (d) => d - Math.round(d);
console.log('\nSidetaster');
{
  const pl = preparePlane(PLANES.find((p) => p.id === 'f16'));
  const tap = (s, bit) => {
    // to korte tryk: 3 tik nede, 3 tik oppe, 3 tik nede
    for (const b of [bit, bit, bit, 0, 0, 0, bit, bit, bit, 0]) stepPlane(s, pl, b, DT);
  };
  const s = makePlaneState(pl, 0, 700, 0); // flyver mod højre
  s.thr = 0.5;
  tap(s, IN.RIGHT);
  for (let t = 0; t < 60; t++) stepPlane(s, pl, 0, DT);
  check(s.thr === 1.25, `dobbeltklik i flyveretningen: fuld gas med efterbrænder (${s.thr})`);
  const y0 = s.y;
  const v0 = s.v;
  tap(s, IN.LEFT);
  for (let t = 0; t < 60 * 4 && (s.flat > 0 || t < 5); t++) stepPlane(s, pl, 0, DT);
  const upright = (s.inv ? -Math.cos(s.a * Math.PI * 2) : Math.cos(s.a * Math.PI * 2)) > 0.9;
  check(s.flat === 0 && Math.abs(s.a - 0.5) < 0.01 && upright, `dobbeltklik mod flyveretningen: fladt sving, flyver nu mod venstre på ret køl`);
  check(Math.abs(s.y - y0) < 25 && s.v < v0, `det flade sving holder højden (${Math.round(y0)} → ${Math.round(s.y)}) og koster fart (${Math.round(v0)} → ${Math.round(s.v)})`);
  const s2 = makePlaneState(pl, 0, 700, 0);
  stepPlane(s2, pl, IN.LEFT, DT); stepPlane(s2, pl, IN.LEFT, DT);
  for (let t = 0; t < 60; t++) stepPlane(s2, pl, 0, DT);
  check(Math.abs(s2.a) < 0.02 || Math.abs(s2.a - 1) < 0.02, 'ét kort klik vender ikke flyet');
}
{
  // holdte sidetaster styrer gassen og drejer aldrig næsen
  const pl = preparePlane(PLANES.find((p) => p.id === 'f16'));
  const s = makePlaneState(pl, 0, 700, 0); // flyver mod højre
  s.thr = 0.8;
  const a0 = s.a;
  for (let t = 0; t < 30; t++) stepPlane(s, pl, IN.LEFT, DT);
  check(s.thr < 0.3, `hold ← (mod flyveretningen): gas ned (0.8 → ${s.thr.toFixed(2)})`);
  check(Math.abs(shortestTurn(s.a - a0)) < 0.01 && s.flat === 0, 'hold ← drejer ikke næsen op eller ned');
  for (let t = 0; t < 30; t++) stepPlane(s, pl, IN.LEFT, DT);
  check(s.thr === 0 && s.brake === 1, 'hold ← videre i tomgang: luftbremse');
  for (let t = 0; t < 60; t++) stepPlane(s, pl, IN.RIGHT, DT);
  check(s.thr > 0.9 && !s.brake, `hold → (i flyveretningen): gas op (${s.thr.toFixed(2)})`);
  // flyver mod venstre: så er ← gas op
  const s3 = makePlaneState(pl, 0, 700, 0.5);
  s3.thr = 0.5;
  for (let t = 0; t < 40; t++) stepPlane(s3, pl, IN.LEFT, DT);
  check(s3.thr > 0.75 && Math.abs(shortestTurn(s3.a - 0.5)) < 0.01, 'flyver mod venstre: hold ← giver gas og drejer ikke');
}

{
  // fladt sving: biplan vender hurtigt og tæt, jetfly langsomt og bredt
  const res = {};
  for (const id of ['camel', 'spitfire', 'f16']) {
    const pl = preparePlane(PLANES.find((p) => p.id === id));
    const s = makePlaneState(pl, 1000, 700, 0);
    s.v = pl.corner;
    stepPlane(s, pl, IN.LEFT, DT); stepPlane(s, pl, 0, DT); stepPlane(s, pl, IN.LEFT, DT);
    let t = 0, maxX = s.x;
    while (s.flat > 0 && t < 600) { stepPlane(s, pl, 0, DT); t++; maxX = Math.max(maxX, s.x); }
    res[id] = { t: t / 60, r: maxX - 1000 };
    console.log(`  ${pl.name.padEnd(22)} fladt sving ${(t / 60).toFixed(2)} s, radius ${Math.round(maxX - 1000)} px`);
  }
  check(res.camel.t < res.spitfire.t && res.spitfire.t < res.f16.t, 'fladt sving: Camel hurtigst, F-16 langsomst');
  check(res.camel.r < res.spitfire.r && res.spitfire.r < res.f16.r, 'fladt sving: Camel mindst radius, F-16 størst');
}

// ---------- 3. kamp ----------
console.log('\nKamp');
{
  // to fly lige over for hinanden; spiller 0 skyder, spiller 1 flyver ligeud
  const w = makeWorld(['spitfire', 'camel'], 3);
  while (w.phase === PHASE.COUNTDOWN) stepWorld(w, [0, 0]);
  check(w.phase === PHASE.FIGHT, 'nedtælling slutter, kampen starter');
  const a = w.players[0].s;
  const b = w.players[1].s;
  Object.assign(a, { x: 1000, y: 600, a: 0, v: 120, thr: 0.8 });
  Object.assign(b, { x: 1150, y: 600, a: 0, v: 80, thr: 0.8 });
  let hits = 0;
  let kill = null;
  for (let t = 0; t < 240 && !kill; t++) {
    for (const e of stepWorld(w, [IN.FIRE, 0])) {
      if (e.t === 'hit') hits++;
      if (e.t === 'kill') kill = e;
    }
  }
  check(hits > 5 && kill && kill.by === 0, `spiller 0 rammer ${hits} gange og skyder spiller 1 ned`);
  check(w.score[0] === 1 && w.phase === PHASE.ROUND_END, 'point til spiller 0, runden slutter');
  let crashed = false;
  for (let t = 0; t < 60 * 4.4 && !crashed; t++) for (const e of stepWorld(w, [0, 0])) if (e.t === 'crash' && e.p === 1) crashed = true;
  check(crashed, 'det nedskudte fly falder og styrter');
  while (w.phase === PHASE.ROUND_END) stepWorld(w, [0, 0]);
  check(w.phase === PHASE.COUNTDOWN && w.round === 2 && w.players[1].s.hp === 90 - 90 + 60, 'ny runde: nedtælling, fuldt helbred');
}
{
  // overophedning: Camels kanoner går i stå efter lang salve og kommer igen efter køling
  const w = makeWorld(['camel'], 1);
  let jam = false;
  let unjam = false;
  for (let t = 0; t < 60 * 20 && !unjam; t++) {
    for (const e of stepWorld(w, [jam ? 0 : IN.FIRE])) {
      if (e.t === 'jam') jam = true;
      if (e.t === 'unjam') unjam = true;
    }
  }
  check(jam && unjam, 'kanoner overophedes og køler af igen');
}
{
  // kampen slutter ved WIN_SCORE
  const w = makeWorld(['f16', 'camel'], 9);
  let end = null;
  for (let r = 0; r < 10 && !end; r++) {
    while (w.phase === PHASE.COUNTDOWN) stepWorld(w, [0, 0]);
    w.players[1].s.hp = 1;
    Object.assign(w.players[0].s, { x: 1000, y: 600, a: 0, v: 200 });
    Object.assign(w.players[1].s, { x: 1100, y: 600, a: 0, v: 150 });
    for (let t = 0; t < 600 && w.phase !== PHASE.COUNTDOWN && !end; t++) {
      for (const e of stepWorld(w, [IN.FIRE, 0])) if (e.t === 'matchEnd') end = e;
    }
  }
  check(end && end.p === 0 && w.score[0] === WIN_SCORE, `spiller 0 vinder kampen ${w.score[0]}-${w.score[1]}`);
}
{
  // kollision: begge fly går ned, ingen point
  const w = makeWorld(['camel', 'camel'], 5);
  while (w.phase === PHASE.COUNTDOWN) stepWorld(w, [0, 0]);
  Object.assign(w.players[0].s, { x: 1000, y: 600, a: 0, v: 70 });
  Object.assign(w.players[1].s, { x: 1030, y: 600, a: 0.5, v: 70 });
  let col = false;
  for (let t = 0; t < 60 && !col; t++) for (const e of stepWorld(w, [0, 0])) if (e.t === 'collide') col = true;
  check(!col && w.players[0].s.alive && w.players[1].s.alive && !w.players[0].s.dying && !w.players[1].s.dying, 'ingen sammenstød: flyene flyver igennem hinanden');
}

// ---------- 4. missiler ----------
console.log('\nMissiler');
import('../js/sim/bot.js'); // indlæses så syntaksfejl fanges
function missileDuel(shooter, target, setup, targetInput, msel = 0, seconds = 8, seed = 11) {
  const w = makeWorld([shooter, target], seed, MODE.DUEL);
  w.phase = PHASE.FIGHT;
  w.timer = 0;
  const a = w.players[0].s;
  const b = w.players[1].s;
  Object.assign(a, { x: 1000, y: 800, a: 0, v: 250, thr: 1, msel }, setup.a || {});
  Object.assign(b, { x: 1500, y: 800, a: 0, v: 200, thr: 0.8 }, setup.b || {});
  for (const s of [a, b]) { s.inv = Math.cos(s.a * Math.PI * 2) < 0 ? 1 : 0; s.vx = s.v * Math.cos(s.a * Math.PI * 2); s.vy = s.v * Math.sin(s.a * Math.PI * 2); }
  const r = { lockT: -1, launched: false, hit: false, kill: false, decoyed: false, lost: false, fizzle: false, rwrMax: 0, warn: false };
  let holding = true;
  for (let t = 0; t < seconds * 60; t++) {
    if (a.locked && holding) holding = false; // slip = affyr
    if (a.locked && r.lockT < 0) r.lockT = t / 60;
    if (!holding && r.lockT < 0) holding = true;
    const inA = holding && !r.launched ? IN.MSL : 0;
    const inB = typeof targetInput === 'function' ? targetInput(w, t) : targetInput;
    for (const e of stepWorld(w, [inA, inB])) {
      if (e.t === 'mlaunch') r.launched = true;
      if (e.t === 'mhit') r.hit = true;
      if (e.t === 'kill') r.kill = true;
      if (e.t === 'decoyed') r.decoyed = true;
      if (e.t === 'mlost') r.lost = true;
      if (e.t === 'mfizzle' || e.t === 'mpop' || e.t === 'mground') r.fizzle = true;
    }
    r.rwrMax = Math.max(r.rwrMax, b.rwr);
    if (b.mwarn > 0) r.warn = true;
    if (r.launched && !w.missiles.length) break;
  }
  return { ...r, w };
}
{
  const r = missileDuel('f16', 'f16', {}, 0);
  check(r.lockT > 0.5 && r.lockT < 1.2, `IR-lås bagfra på F-16 tager ${r.lockT.toFixed(2)} s`);
  check(r.launched && r.hit, 'slip knappen = affyr; IR-missilet rammer et mål der flyver ligeud');
  check(r.warn, 'målet får missiladvarsel');
  const f = missileDuel('f16', 'f16', { b: { thr: 1.25 } }, 0);
  check(f.lockT < r.lockT, `efterbrænder giver hurtigere IR-lås (${f.lockT.toFixed(2)} s)`);
}
{
  const r = missileDuel('f16', 'camel', { a: { v: 160, thr: 0.7 }, b: { x: 1400, v: 80 } }, 0);
  const c = missileDuel('f16', 'camel', { a: { msel: 1 }, b: { v: 80 } }, 0, 1, 4);
  check(r.lockT > 1.5, `IR-lås på en Camel er langsom (${r.lockT.toFixed(2)} s)`);
  check(!c.launched && c.lockT < 0, 'radar kan ikke låse på en Camel (lærred og træ)');
}
{
  // radar: lås på lang afstand, missilet styres af flyets radar og rammer
  const r = missileDuel('f16', 'f16', { b: { x: 2200 } }, 0, 1, 10);
  check(r.lockT > 1.2 && r.launched && r.hit, `radarlås på 1200 px (${r.lockT.toFixed(2)} s) og træffer`);
  check(r.rwrMax >= 3, `målets RWR viser radarmissil på vej (niveau ${r.rwrMax})`);
}
{
  // flares + gas ned narrer IR-missiler det meste af tiden
  let decoyed = 0;
  let hits = 0;
  const N = 20;
  for (let k = 0; k < N; k++) {
    const r = missileDuel('f16', 'f16', { b: { x: 1600 + k * 7 } }, (w) => (w.players[1].s.mwarn && w.players[1].s.mwarn < 600 ? IN.CM | IN.THR_DOWN : 0), 0, 8, 100 + k);
    if (r.decoyed) decoyed++;
    if (r.hit) hits++;
  }
  check(decoyed >= N * 0.5 && decoyed < N && hits <= N * 0.5, `flares + gas ned: ${decoyed}/${N} missiler narret, ${hits}/${N} træffere`);
}
{
  // radarmissil: beam/notch (flyv vinkelret på missilet) virker, chaff alene sjældent
  const beam = (s) => {
    const o = shortest(s.a - s.mwarnA) > 0 ? 1 : -1;
    const d = shortest(s.mwarnA + 0.25 * o - s.a);
    if (Math.abs(d) < 0.01) return 0;
    return (d > 0) === !s.inv ? IN.UP : IN.DOWN;
  };
  const N = 12;
  const rate = (how, seed) => {
    let hits = 0;
    for (let k = 0; k < N; k++) {
      const r = missileDuel('f16', 'f16', { b: { x: 2100 + k * 11 } }, (w) => {
        const s = w.players[1].s;
        return s.mwarn && s.mwarn < 900 ? how(s) : 0;
      }, 1, 10, seed + k);
      if (r.hit) hits++;
    }
    return hits;
  };
  const none = rate(() => 0, 200);
  const chaff = rate(() => IN.CM, 300);
  const notch = rate(beam, 400);
  check(none >= 10, `AIM-120 uden forsvar: ${none}/${N} træffere`);
  check(chaff >= 6 && chaff < none + 1, `kun chaff: ${chaff}/${N} træffere`);
  check(notch <= 4, `notch (vinkelret på missilet): ${notch}/${N} træffere`);
}
{
  // et hårdt sving på det rigtige tidspunkt får missilet til at skyde forbi (uden modtræk)
  const rate = (breakD) => {
    let hits = 0;
    for (let k = 0; k < 12; k++) {
      const r = missileDuel('f16', 'f16', { a: { v: 250 }, b: { x: 1600 + k * 13, v: 230, thr: 1 } }, (w) => {
        const s = w.players[1].s;
        return s.mwarn && s.mwarn < breakD ? IN.UP : 0;
      });
      if (r.hit) hits++;
    }
    return hits;
  };
  const none = rate(0);
  const early = rate(900);
  const good = rate(300);
  const late = rate(120);
  check(none >= 11 && good <= 3, `hårdt sving i tide (300 px): ${good}/12 træffere, intet sving: ${none}/12`);
  check(early >= 6 && late >= 9, `for tidligt (900 px): ${early}/12, for sent (120 px): ${late}/12 – timingen betyder noget`);
}

// ---------- 5. alle fly og baner (fase 5) ----------
console.log('\nAlle fly og baner');
{
  // determinisme for alle 25 fly på alle baner, også når tilstanden kopieres midtvejs (rollback)
  let ok = true;
  for (let i = 0; i < PLANES.length; i++) {
    const ids = [PLANES[i].id, PLANES[(i + 7) % PLANES.length].id];
    const opts = { arena: i % ARENAS.length, loads: [i % 3, (i + 1) % 2] };
    const run = (copyAt) => {
      let w = makeWorld(ids, 5 + i, MODE.DUEL, { ...opts, air: false });
      let r = 99 + i;
      const inputs = [0, 0];
      for (let t = 0; t < 60 * 30; t++) {
        if (t % 15 === 0) for (let k = 0; k < 2; k++) { const o = rngNext(r); r = o.state; inputs[k] = Math.floor(o.value * 2048); }
        if (t === copyAt) w = JSON.parse(JSON.stringify(cloneWorld(w))); // som ved resync over netværket
        stepWorld(w, inputs);
      }
      return checksum(w);
    };
    if (run(-1) !== run(-1) || run(-1) !== run(700)) { ok = false; console.log('   ude af trit:', ids.join('/'), ARENAS[opts.arena].id); }
  }
  check(ok, `${PLANES.length} fly og helikoptre × ${ARENAS.length} baner: 30 s tilfældigt input giver ens kontrolsum, også efter kopi via JSON`);
}
{
  let bad = [];
  for (const pl of PLANES) {
    loadoutsOf(pl).forEach((L, i) => {
      for (const m of L.missiles) if (missileIndex(m.type) < 0 || m.count < 1 || m.count > ({ rocket: 48, bomb: 12 }[(MISSILES[missileIndex(m.type)] || {}).kind] || 8)) bad.push(`${pl.id}:${m.type}`);
      if (L.missiles.length > (['fa18', 'a10', 'f15e'].includes(pl.id) ? 3 : 2)) bad.push(`${pl.id}: mere end 2 missiltyper`);
      const v = withLoadout(pl, i);
      if (v !== withLoadout(pl, i)) bad.push(`${pl.id}: våbenvalg caches ikke`);
    });
  }
  check(bad.length === 0, `alle våbenvalg bruger kendte missiler (${MISSILES.length} typer) ${bad.join(' ')}`);
  const eras = new Set(PLANES.map((p) => p.era));
  check(PLANES.length === 58 && PLANES.filter((p) => p.heli).length === 5 && eras.size >= 7, `58 fly (heraf 5 helikoptre) fordelt på ${eras.size} æraer`);
  {
    // skytter: en B-17 rammer en jager bag sig og over sig, når der skydes; en Spitfire bagved rammes ikke uden skytter
    const hitsFrom = (id, dx, dy) => {
      const w = makeWorld([id, 'bf109'], 4, MODE.SOLO, { arena: 0 });
      const s = w.players[0].s;
      const t = w.players[1].s;
      let n = 0;
      for (let k = 0; k < 120; k++) {
        // næsten stillestående (flyene sættes tilbage hvert tik, mens kuglerne flyver videre)
        Object.assign(s, { x: 1000, y: 800, a: 0, inv: 0, v: 10, vx: 10, vy: 0 });
        Object.assign(t, { x: 1000 + dx, y: 800 + dy, a: 0, inv: 0, v: 10, vx: 10, vy: 0, hp: 999 });
        n += stepWorld(w, [IN.FIRE, 0]).filter((e) => e.t === 'hit' && e.by === 0).length;
      }
      return n;
    };
    const tail = hitsFrom('b17', -160, 0);
    const top = hitsFrom('b17', 20, 150);
    const stuka = hitsFrom('ju87', -150, 10);
    const spit = hitsFrom('spitfire', -160, 0);
    check(tail > 3 && top > 3 && stuka > 2 && spit === 0, `skytter: B-17 rammer bagfra (${tail}) og oppefra (${top}), Stukaens bagskytte (${stuka}), Spitfire bagud (${spit})`);
  }
  {
    // tynd luft: de øverste 5 % under loftet får flyet til at stalle, selv ved fuld fart
    const pl = preparePlane(PLANES.find((p) => p.id === 'f15'));
    const s = makePlaneState(pl, 0, 1480, 0);
    s.v = pl.vmax; s.vx = pl.vmax; s.vy = 0; s.thr = 1;
    stepPlane(s, pl, 0, DT);
    const high = s.stall;
    const s2 = makePlaneState(pl, 0, 1300, 0);
    s2.v = pl.vmax; s2.vx = pl.vmax; s2.vy = 0; s2.thr = 1;
    stepPlane(s2, pl, 0, DT);
    check(high === 1 && s2.stall === 0, `tynd luft: stall i 1480 px (${high}), ikke i 1300 px (${s2.stall})`);
  }
  {
    // flybaser i duel: start fra banen, automatisk landing og genladning på egen base, på alle baner
    const bad = [];
    for (let k = 0; k < ARENAS.length; k++) for (const id of ['f16', 'camel', 'a10', 'b17', 'ah64']) {
      const w = makeWorld([id, 'mig29'], 1, MODE.DUEL, { arena: k, air: false });
      const s = w.players[0].s;
      const pl = planeOfP(w.players[0]);
      const b = baseOf(w, 0);
      while (w.phase === PHASE.COUNTDOWN) stepWorld(w, [0, 0]);
      if (!pl.heli && !(s.gnd === 1 && Math.abs(s.x - b.x) < b.len / 2)) bad.push(`${ARENAS[k].id}/${id}: står ikke på banen`);
      let up = false;
      for (let t = 0; t < 400 && s.alive; t++) { stepWorld(w, [s.y < 40 ? IN.UP : 0, 0]); if (s.y > 30) { up = true; break; } }
      if (!up || !s.alive) bad.push(`${ARENAS[k].id}/${id}: kom ikke i luften`);
      // ind over banen fra fronten, lavt og langsomt, med tom kanon og skader
      const v = pl.heli ? 0 : pl.stall * 1.6;
      Object.assign(s, pl.heli ? { x: b.x, y: 40, a: 0, v: 0, vx: 0, vy: 0 } : { x: b.x + 140, y: 40, a: 0.52, inv: 1, v, vx: -v, vy: -10, thr: 0.3 }, { ammo: 0, hp: 30, gnd: 0, gHold: 0 });
      let done = false;
      for (let t = 0; t < 600 && s.alive && !done; t++) for (const e of stepWorld(w, [pl.heli ? IN.DOWN : 0, 0])) if (e.t === 'serviced' && e.p === 0) done = true;
      if (!done || s.ammo !== pl.gun.ammo || s.hp !== (pl.hp || 100)) bad.push(`${ARENAS[k].id}/${id}: landede/genladede ikke`);
    }
    check(bad.length === 0, `flybaser: alle fly starter fra banen, lander og bliver genladet på alle baner ${bad.join(', ')}`);
  }
  {
    // F/A-18: tre våbenpladser. C skifter 0 → 1 → 2 → 0, og raketterne på plads 3 kan affyres
    const w = makeWorld(['fa18', 'mig29'], 2, MODE.SOLO);
    const s = w.players[0].s;
    Object.assign(s, { x: 1000, y: 800, a: 0, inv: 0, v: 250, vx: 250, vy: 0 });
    const seq = [s.msel];
    for (let k = 0; k < 3; k++) { stepWorld(w, [IN.CYCLE, 0]); stepWorld(w, [0, 0]); seq.push(s.msel); }
    stepWorld(w, [IN.CYCLE, 0]); stepWorld(w, [IN.CYCLE, 0]); stepWorld(w, [0, 0]);
    stepWorld(w, [IN.CYCLE, 0]); stepWorld(w, [0, 0]);
    const before = s.m2;
    for (let t = 0; t < 30; t++) stepWorld(w, [IN.MSL, 0]);
    check(seq.join('') === '0120' && s.msel === 2 && s.m2 < before && s.m0 === 2 && s.m1 === 2, `F/A-18: tre våben skiftes ${seq.join('→')}, raketter ${before} → ${s.m2}`);
  }
  {
    // kanonbæltet skifter HE og AP; AP gør mest skade på en kampvogn, HE mest på et fly
    const w = makeWorld(['f16', 'mig29'], 2, MODE.SOLO);
    const s = w.players[0].s;
    Object.assign(s, { x: 1000, y: 800, a: 0, inv: 0, v: 250, vx: 250, vy: 0 });
    stepWorld(w, [IN.FIRE, 0]);
    for (let t = 0; t < 5; t++) stepWorld(w, [IN.FIRE, 0]);
    const own = w.bullets.filter((b) => b.owner === 0).map((b) => b.ap);
    const alt = own.length > 3 && own.every((v, k) => k === 0 || v !== own[k - 1]);
    const tankDmg = (ap) => {
      const ww = makeWorld(['f16', 'mig29'], 2, MODE.SOLO);
      ww.ground = [{ k: UNIT_TYPES.findIndex((T) => T.id === 'tank'), x: 1000, y: 0, side: 1, alive: 1, hp: 45 }];
      bulletHitsUnit(ww, 980, 5, 1020, 5, 0, 10, 0, ap);
      return 45 - ww.ground[0].hp;
    };
    check(alt && tankDmg(1) > tankDmg(0) * 2, `kanonbælte HE/AP skifter (${own.join('')}); kampvogn: AP ${tankDmg(1)}, HE ${tankDmg(0)}`);
  }
  {
    // tilfældig kamp: nyt fly fra perioden i hver runde, aldrig bombe-/angrebsfly, og ens på to computere
    const run = () => {
      const w = makeWorld(['spitfire', 'f16'], 77, MODE.DUEL, { rnd: [2, 5], air: false });
      const seen = [[w.players[0].planeId, w.players[1].planeId]];
      for (let r = 0; r < 6; r++) {
        // spiller 2 bliver skudt ned, og en ny runde starter
        while (w.phase === PHASE.COUNTDOWN) stepWorld(w, [0, 0]);
        w.players[1].s.hp = 0; w.players[1].s.alive = 0;
        for (let t = 0; t < 400 && w.phase !== PHASE.COUNTDOWN && w.phase !== PHASE.MATCH_END; t++) stepWorld(w, [0, 0]);
        if (w.phase === PHASE.MATCH_END) break;
        seen.push([w.players[0].planeId, w.players[1].planeId]);
      }
      return seen;
    };
    const a = run();
    const b = run();
    const ww2 = PERIODS[1].ids;
    const gen4 = PERIODS[4].ids;
    const ok = a.every(([p, q]) => ww2.includes(p) && gen4.includes(q) && !PLANES.find((x) => x.id === p).striker && !PLANES.find((x) => x.id === q).striker);
    const changes = a.slice(1).every((r, k) => r[0] !== a[k][0]);
    check(ok && changes && JSON.stringify(a) === JSON.stringify(b), `tilfældig kamp: ${a.map((r) => r.join('/')).join(', ')}`);
  }
  {
    // tidsperioderne i flyvalget dækker alle fly, i rækkefølge og uden huller
    let at = 0;
    const okP = PERIODS.every((P) => {
      const ok = P.start === at && P.ids.every((id, k) => PLANES[at + k] && PLANES[at + k].id === id);
      at += P.count;
      return ok;
    }) && at === PLANES.length;
    // navigation: højre fra sidste fly i en periode går til næste periode, ned fra nederste række ligeså
    const ww1 = PERIODS[0];
    const ww2 = PERIODS[1];
    const nav = navSelect(ww1.start + ww1.count - 1, 'r') === ww2.start && navSelect(ww1.start + 1, 'd') === ww2.start + 1 && navSelect(ww2.start + 1, 'u') === ww1.start + 1;
    let seen = new Set(), sel = 0;
    for (let k = 0; k < PLANES.length; k++) { seen.add(sel); sel = navSelect(sel, 'r'); }
    check(okP && nav && seen.size === PLANES.length && sel === 0, `flyvalget er delt i ${PERIODS.length} tidsperioder, og piletasterne når alle fly`);
  }
  {
    // Me 163: raketmotoren brænder ud efter ca. 60 s fuld gas, og så er den et koldt svævefly
    const w = makeWorld(['me163', 'camel'], 3, MODE.SOLO, { arena: 0 });
    const s = w.players[0].s;
    s.thr = 1;
    for (let k = 0; k < 60 * 30; k++) stepWorld(w, [0, 0]);
    const half = s.fuel;
    for (let k = 0; k < 60 * 35; k++) { s.y = 800; stepWorld(w, [0, 0]); }
    check(half > 25 && half < 35 && s.fuel === 0, `Me 163: raketbrændstof ${half.toFixed(0)} s tilbage efter 30 s, tomt efter 65 s`);
  }
  check(['f4', 'a6', 'f117'].every((id) => PLANES.find((p) => p.id === id).gun.none) && !loadoutsOf(PLANES.find((p) => p.id === 'f4')).some((l) => l.name.startsWith('KUN KANON')), 'F-4, A-6 og F-117 har ingen kanon (og intet "kun kanon"-valg)');
  const w = makeWorld(['f16', 'f16'], 1, MODE.DUEL, { loads: [loadoutsOf(PLANES.find((p) => p.id === 'f16')).length - 1, 0] });
  check(w.players[0].s.m0 === 0 && w.players[1].s.m0 === 2, 'våbenvalg: "kun kanon" har ingen missiler, standard har 2× AIM-9M');
  // historisk bevæbning: højst 2 våbentyper pr. fly, og bombefly har bomber (ikke raketter)
  const kinds = (id) => PLANES.find((p) => p.id === id).missiles.map((m) => MISSILES[missileIndex(m.type)].kind);
  check(PLANES.every((p) => p.missiles.length <= (['fa18', 'a10', 'f15e'].includes(p.id) ? 3 : 2)) && ['he111', 'b17', 'ju87', 'a6', 'f111', 'f117', 'a10', 'tornado', 'su25', 'il2'].every((id) => kinds(id).includes('bomb')) && ['he111', 'b17', 'ju87', 'a6', 'f111', 'f117'].every((id) => kinds(id).includes('bomb') && !kinds(id).includes('rocket')), 'højst 2 våbentyper pr. fly (F/A-18, A-10 og F-15E: 3); bombeflyene har bomber og ingen raketter');
}

function soloIn(arenaId, setup) {
  const w = makeWorld(['f16'], 3, MODE.SOLO, { arena: arenaIndex(arenaId) });
  const s = w.players[0].s;
  Object.assign(s, setup);
  s.inv = Math.cos(s.a * Math.PI * 2) < 0 ? 1 : 0;
  s.vx = s.v * Math.cos(s.a * Math.PI * 2);
  s.vy = s.v * Math.sin(s.a * Math.PI * 2);
  return { w, s };
}
{
  // Vestfronten: kirketårnsruinen er en forhindring
  const { w } = soloIn('ww1', { x: 600, y: 100, a: 0, v: 160, thr: 0.8 });
  let crash = false;
  for (let t = 0; t < 120 && !crash; t++) for (const e of stepWorld(w, [0, 0])) if (e.t === 'crash' && e.p === 0) crash = true;
  check(crash, 'vestfronten: flyver man ind i kirketårnsruinen, styrter man');
}
{
  // fjendens ballon og spærreballonens wire: både fly og ballon går til (ens egne kender man og flyver udenom)
  const hitWith = (arenaId, y, own) => {
    const kind = arenaId === 'ww1' ? 'balloon' : 'barrage';
    const { w: w0 } = soloIn(arenaId, { x: 100, y: 900, a: 0, v: 160, thr: 0.8 });
    const u = w0.ground.find((v) => UNIT_TYPES[v.k].id === kind && v.side === (own ? 0 : 1));
    const { w } = soloIn(arenaId, { x: u.x - 120, y: y === undefined ? u.y : y, a: 0, v: 160, thr: 0.8 });
    let crash = false;
    let pop = false;
    for (let t = 0; t < 90; t++) for (const e of stepWorld(w, [0, 0])) {
      if (e.t === 'crash' && e.p === 0) crash = true;
      if (e.t === 'gkill' && e.air) pop = true;
    }
    return crash && pop;
  };
  check(hitWith('ww1'), 'vestfronten: flyver man ind i fjendens observationsballon, eksploderer både fly og ballon');
  check(hitWith('ww2', 300), 'normandiet: fjendens spærreballonwire skærer flyet ned (i 300 px højde under ballonen)');
  check(!hitWith('ww2', 300, true), 'normandiet: ens egne spærreballoner er ufarlige');
  // spærreballoner kan skydes ned med kanonen (både fjendens og ens egne)
  const shootDown = (own) => {
    const { w: w0 } = soloIn('ww2', { x: 100, y: 900, a: 0, v: 160, thr: 0.8 });
    const u = w0.ground.find((v) => UNIT_TYPES[v.k].id === 'barrage' && v.side === (own ? 0 : 1));
    const { w, s } = soloIn('ww2', { x: u.x - 330, y: u.y, a: 0, v: 160, thr: 0.8 });
    for (let t = 0; t < 120; t++) {
      for (const e of stepWorld(w, [IN.FIRE, 0])) if (e.t === 'gkill' && e.air) return true;
      if (s.x > u.x - 120) Object.assign(s, { x: u.x - 330, y: u.y });
    }
    return false;
  };
  check(shootDown(false) && shootDown(true), 'normandiet: spærreballoner kan skydes ned med kanonen');
}
{
  // jordforsvaret skyder kun på modstanderen: over eget land sker der intet, over fjendens land bliver man ramt
  const fly = (arenaId, x, y, seconds) => {
    const { w, s } = soloIn(arenaId, { x, y, a: 0, v: 200, thr: 0.8 });
    let hits = 0;
    for (let t = 0; t < seconds * 60 && s.alive && !s.dying; t++) {
      for (const e of stepWorld(w, [0, 0])) if ((e.t === 'hit' || e.t === 'mhit') && e.p === 0) hits++;
      Object.assign(s, { y, vy: 0, a: 0, vx: Math.abs(s.vx), hp: 999 }); // hold kurs og højde
      // eget land: hold afstand til fronten (x 1440), så fjendens skulderraketter lige bag den ikke når op
      if (x < 1440 ? s.x > 740 : s.x > 2800) s.x = x;
    }
    return hits;
  };
  const res = {};
  for (const id of ['ww1', 'ww2', 'korea', 'vietnam', 'modern']) {
    // lavt (maskingeværer og let flak) og højt (tung flak og SAM). Normandiet: over spærreballonernes wirer
    // (luftværnet er svagere over den nederste tredjedel af himlen, så højt oppe flyves der længere)
    const lo = id === 'ww2' ? 700 : 260;
    const sec = id === 'ww2' ? 20 : 8;
    res[id] = [fly(id, 450, lo, sec) + fly(id, 450, 650, sec), fly(id, 1460, lo, sec) + fly(id, 1460, 650, sec)];
  }
  const own = Object.values(res).every((r) => r[0] === 0);
  const enemy = Object.values(res).every((r) => r[1] > 0);
  check(own && enemy, `jordforsvaret skyder ikke på eget fly, men rammer over fjendens land (${Object.entries(res).map(([k, r]) => `${k} ${r[0]}/${r[1]}`).join(', ')})`);
  // maskingeværer og maskinkanoner når ikke op i stor højde (kun flak og SAM gør)
  {
    const { w, s: ps } = soloIn('ww1', { x: 1460, y: 700, a: 0, v: 200, thr: 0.8 });
    let gunShots = 0;
    for (let t = 0; t < 8 * 60; t++) {
      for (const e of stepWorld(w, [0, 0])) if (e.t === 'gfire' && UNIT_TYPES[e.k].wpn === 'gun') gunShots++;
      Object.assign(ps, { y: 700, vy: 0, a: 0, vx: Math.abs(ps.vx), hp: 999 });
      if (ps.x > 2800) ps.x = 1460;
    }
    check(gunShots === 0, `maskingeværer skyder ikke på fly i 700 px højde (${gunShots} skud)`);
  }
}
{
  // kanonild ødelægger en jordenhed
  const ar = ARENAS[arenaIndex('ww1')];
  const mg = ar.units.find((u) => u[0] === 'mg' && u[1] > 1440);
  const { w, s } = soloIn('ww1', { x: mg[1] - 150, y: 45, a: 0.97, v: 120, thr: 0.5 });
  let killed = false;
  for (let t = 0; t < 70 && !killed; t++) {
    for (const e of stepWorld(w, [IN.FIRE, 0])) if (e.t === 'gkill') killed = true;
    s.hp = 999;
  }
  check(killed, 'kanonild skyder et fjendtligt maskingeværrede i stykker');
}
{
  // SA-2: låser med radar (radaradvarsel), skyder ikke på fly under minimumshøjden
  const sam = (y) => {
    const { w, s } = soloIn('vietnam', { x: 1700, y, a: 0, v: 200, thr: 0.8 });
    let launched = false;
    let rwr = 0;
    for (let t = 0; t < 60 * 6; t++) {
      for (const e of stepWorld(w, [0, 0])) if (e.t === 'glaunch' && e.kind === 'radar') launched = true;
      rwr = Math.max(rwr, s.rwr);
      Object.assign(s, { x: 1500, y, a: 0, vx: 200, vy: 0, hp: 999 }); // på vej mod stationen (ikke i notch)
    }
    return { launched, rwr };
  };
  const high = sam(700);
  const low = sam(120);
  check(high.launched && high.rwr >= 2 && !low.launched, `SA-2 låser (radaradvarsel ${high.rwr}) og skyder højt oppe, men ikke på fly under 180 px`);
}
{
  // helikopter: svæver, vender på stedet, lander blødt, og tårnkanonen rammer et mål skråt over næsen
  const pl = preparePlane(PLANES.find((p) => p.id === 'ah64'));
  const s = makePlaneState(pl, 500, 300, 0);
  for (let t = 0; t < 120; t++) stepPlane(s, pl, IN.RIGHT, DT);
  const fast = s.vx;
  for (let t = 0; t < 180; t++) stepPlane(s, pl, 0, DT);
  check(fast > 100 && Math.abs(s.vx) < 15 && Math.abs(s.y - 300) < 5, `helikopter: flyver fremad (${fast.toFixed(0)} px/s) og svæver, når tasten slippes`);
  for (let t = 0; t < 60; t++) stepPlane(s, pl, IN.LEFT, DT);
  check(s.inv === 1 && Math.abs(shortest(s.a - 0.5)) < 0.05, 'helikopter: sidetasten mod næsen vender den om på stedet (pedalsving)');
  for (let t = 0; t < 60 * 12; t++) stepPlane(s, pl, IN.DOWN, DT);
  check(s.alive && s.y <= 5, 'helikopter: skub hele vejen ned giver en blød landing');
  const gunHits = (id) => {
    const w = makeWorld([id, 'spitfire'], 3, MODE.DUEL);
    w.phase = PHASE.FIGHT;
    const H = w.players[0].s;
    const T = w.players[1].s;
    let hits = 0;
    for (let t = 0; t < 90; t++) {
      Object.assign(H, { x: 600, y: 300, a: 0, inv: 0, vx: 0, vy: 0, v: 0, hp: 999 });
      Object.assign(T, { x: 800, y: 380, a: 0.5, inv: 1, vx: 0, vy: 0, v: 120, hp: 999 }); // 22° over næsen
      for (const e of stepWorld(w, [IN.FIRE, 0])) if (e.t === 'hit' && e.p === 1) hits++;
    }
    return hits;
  };
  const turret = gunHits('ah64');
  const fixed = gunHits('ka52');
  check(turret >= 4 && fixed === 0, `helikopter: Apache'ns tårnkanon sigter selv og rammer et mål 22° over næsen (${turret} træffere), Ka-52's faste kanon gør ikke (${fixed})`);
}

function lockIn(arenaId, a, b, seconds = 1.2) {
  const w = makeWorld(['f16', 'f16'], 7, MODE.DUEL, { arena: arenaIndex(arenaId) });
  w.phase = PHASE.FIGHT;
  const A = w.players[0].s;
  const B = w.players[1].s;
  Object.assign(A, { a: 0, v: 250, thr: 1, msel: 0 }, a);
  Object.assign(B, { a: 0, v: 200, thr: 0.8 }, b);
  for (const s of [A, B]) { s.inv = 0; s.vx = s.v; s.vy = 0; }
  for (let t = 0; t < seconds * 60; t++) {
    stepWorld(w, [IN.MSL, 0]);
    if (A.locked) return true;
  }
  return false;
}
{
  const a = { x: 300, y: 150 };
  const b = { x: 800, y: 150 };
  check(lockIn('sky', a, b) && !lockIn('vietnam', a, b), 'vietnam: man kan gemme sig bag et kalkstenstårn (ingen lås gennem det)');
  const c = { x: 1050, y: 60 };
  const d = { x: 1750, y: 60 };
  check(lockIn('sky', c, d) && !lockIn('modern', c, d), 'ørkenbyen: den brændende oliebrønd i søgekeglen forstyrrer IR-låsen');
}
{
  // halvaktiv radar (AIM-7): flyets radar skal se målet hele vejen
  const sarh = (turnAway) => {
    const w = makeWorld(['f4', 'f16'], 9, MODE.DUEL);
    w.phase = PHASE.FIGHT;
    const A = w.players[0].s;
    const B = w.players[1].s;
    Object.assign(A, { x: 600, y: 800, a: 0, v: 250, thr: 1, msel: 1 });
    Object.assign(B, { x: 1700, y: 800, a: 0, v: 200, thr: 0.8 });
    for (const s of [A, B]) { s.inv = 0; s.vx = s.v; s.vy = 0; }
    let hold = true;
    let launched = -1;
    const r = { hit: false, lost: false };
    for (let t = 0; t < 60 * 9; t++) {
      if (A.locked && hold) hold = false;
      let inA = hold ? IN.MSL : 0;
      if (launched >= 0 && turnAway && t - launched > 20 && t - launched < 100) inA |= IN.UP;
      for (const e of stepWorld(w, [inA, 0])) {
        if (e.t === 'mlaunch') launched = t;
        if (e.t === 'mhit') r.hit = true;
        if (e.t === 'mlost') r.lost = true;
      }
    }
    return r;
  };
  const keep = sarh(false);
  const away = sarh(true);
  check(keep.hit && !away.hit && away.lost, 'AIM-7 rammer, når låsen holdes, og mister målet, når skytten drejer væk');
}
{
  // målflyet undgår forhindringerne på alle baner
  const crashes = [];
  for (let k = 1; k < ARENAS.length; k++) {
    const w = makeWorld(['spitfire', 'f16'], 4, MODE.SOLO, { arena: k });
    let n = 0;
    for (let t = 0; t < 60 * 90; t++) {
      const planes = w.players.map(planeOf);
      const ev = stepWorld(w, [IN.UP * ((t >> 6) % 2), botInput(w, 1, planes, false)]);
      for (const e of ev) if (e.t === 'crash' && e.p === 1 && !e.shot) n++;
    }
    crashes.push(`${ARENAS[k].id} ${n}`);
  }
  const worst = Math.max(...crashes.map((c) => +c.split(' ')[1]));
  check(worst <= 2, `målflyet flyver højst to gange ind i noget på 90 s på hver bane (${crashes.join(', ')})`);
}

// ---------- 6. tutorial ----------
console.log('\nTutorial');
{
  // en "elev" der trykker de taster, hvert trin beder om – alle trin skal kunne klares
  const w = makeWorld([TUTORIAL_PLANE, 'f16'], 21, MODE.SOLO);
  const tut = new Tutorial();
  tut.begin(w);
  const times = [];
  let stepT = 0;
  let k = 0;
  const side = (same) => ((cosT(w.players[0].s.a) >= 0) === same ? IN.RIGHT : IN.LEFT);
  const aim = () => {
    const a = w.players[0].s;
    const t = w.players[1].s;
    let dx = t.x - a.x;
    dx -= Math.round(dx / 2880) * 2880;
    const want = Math.atan2(t.y - a.y, dx) / (2 * Math.PI);
    const d = shortest(want - a.a);
    if (Math.abs(d) < 0.004) return 0;
    return (d > 0) === !a.inv ? IN.UP : IN.DOWN;
  };
  const tap = (key) => (k % 40 < 3 || (k % 40 >= 7 && k % 40 < 10) ? key : 0);
  const policy = [
    () => IN.UP,
    () => IN.DOWN,
    () => (tut.T.dir === (cosT(w.players[0].s.a) >= 0 ? 1 : -1) ? IN.UP : w.players[0].s.inv && k % 40 < 3 ? IN.ROLL : 0),
    () => side(true),
    () => side(false),
    () => (w.players[0].s.stall || tut.T.stalled ? IN.DOWN * (w.players[0].s.a > 0.6 && w.players[0].s.a < 0.9 ? 0 : 1) | IN.THR_UP : IN.UP | IN.THR_DOWN),
    () => tap(side(false)),
    () => (k % 60 < 3 ? IN.ROLL : 0),
    () => IN.FIRE | aim(),
    () => aim() | (w.players[0].s.locked ? 0 : IN.MSL),
    () => (k % 30 < 3 ? IN.CYCLE : 0),
    () => aim() | (w.players[0].s.locked ? 0 : IN.MSL),
    () => IN.CM | IN.THR_DOWN,
    () => aim() | IN.FIRE | (w.players[0].s.locked ? 0 : IN.MSL),
  ];
  let last = 0;
  for (let t = 0; t < 60 * 400 && tut.step < tut.total - 1; t++) {
    if (tut.step !== last) { times.push(`${last + 1}:${(stepT / 60).toFixed(1)}s`); last = tut.step; stepT = 0; k = 0; }
    // hold flyet væk fra jorden mellem trinene
    const s = w.players[0].s;
    let b = tut.good > 0 ? 0 : policy[tut.step] ? policy[tut.step]() : 0;
    if (s.y < 200 && tut.step !== 1 && tut.step !== 5) b = IN.UP | IN.THR_UP;
    const planes = w.players.map(planeOf);
    const ev = stepWorld(w, [b, botInput(w, 1, planes, false)]);
    tut.update(w, ev);
    stepT++;
    k++;
    if (stepT > 60 * 60) { console.log(`   trin ${tut.step + 1} (${tut.current.title}) blev ikke klaret`); break; }
  }
  check(tut.step === tut.total - 1, `alle ${tut.total - 1} trin kan klares med de taster, forklaringen nævner (${times.join(' ')})`);
}

{
  // luftværn: fuld virkning i den nederste tredjedel, aftagende derover
  const f = [200, 500, 800, 1100, 1500].map(aaAltFactor);
  check(f[0] === 1 && f[1] === 1 && f[2] < 0.7 && f[3] < f[2] && f[4] <= 0.2, `luftværn aftager med højden (${f.map((v) => v.toFixed(2)).join(' ')})`);
}
if (failed) {
  console.log(`\n${failed} test(s) fejlede`);
  process.exit(1);
}
console.log('\nAlle tests bestået');
