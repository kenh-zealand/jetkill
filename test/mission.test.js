// mission.test.js – kør med:  node test/mission.test.js
//
// Helikopterens styring, våben mod jordmål, hver missions sejr/nederlag og determinisme i missionsmode.

import { makeWorld, stepWorld, planeOf, MODE, checksum, cloneWorld } from '../js/sim/state.js';
import { IN, GRAV, HELI_GROUND, HELI_TRIM } from '../js/sim/flight.js';
import { atan2T } from '../js/sim/fixedmath.js';
import { botInput } from '../js/sim/bot.js';
import { predictBomb, bombAim, predictRocket, selectedMissile } from '../js/sim/missiles.js';
import { MISSIONS } from '../js/sim/mission.js';
import { ARENAS } from '../js/data/arenas.js';
import { UNIT_TYPES } from '../js/data/ground.js';
import { Tutorial, HELI_STEPS } from '../js/tutorial.js';

let failed = 0;
function check(ok, msg) {
  console.log(`${ok ? '  ok ' : 'FEJL '} ${msg}`);
  if (!ok) failed++;
}
const ar = (id) => ARENAS.findIndex((a) => a.id === id);
const mi = (id) => MISSIONS.findIndex((m) => m.id === id);
const kind = (u) => UNIT_TYPES[u.k].id;
function step(w, pin, bots = true) {
  const planes = w.players.map(planeOf);
  return stepWorld(w, w.players.map((p, i) => (i === 0 ? pin : bots ? botInput(w, i, planes, true) : 0)));
}

// ---------- 1. helikopterens styring ----------
console.log('\nHelikopter');
{
  const w = makeWorld(['ah64', 'mi24'], 3, MODE.SOLO, { arena: 0 });
  const s = w.players[0].s;
  const y0 = s.y;
  for (let k = 0; k < 120; k++) stepWorld(w, [IN.UP, 0]);
  const y1 = s.y;
  for (let k = 0; k < 120; k++) stepWorld(w, [0, 0]);
  check(y1 > y0 + 40 && Math.abs(s.y - y1) < 15 && Math.abs(s.vy) < 3, `↑ stiger (${(y1 - y0).toFixed(0)} px), slip = svæv (vy ${s.vy.toFixed(1)})`);
  const f0 = s.inv;
  const back = f0 ? IN.RIGHT : IN.LEFT;
  let turned = false;
  for (let k = 0; k < 240; k++) { stepWorld(w, [back, 0]); if (s.inv !== f0) turned = true; }
  check(turned && s.vx * (s.inv ? -1 : 1) > 60, `pil bagud: drejer selv rundt og flyver den vej (vx ${s.vx.toFixed(0)})`);
  for (let k = 0; k < 180; k++) stepWorld(w, [0, 0]);
  const f1 = s.inv;
  const rear = f1 ? IN.RIGHT : IN.LEFT;
  for (let k = 0; k < 180; k++) stepWorld(w, [IN.ROLL | rear, 0]);
  const face = s.inv ? -1 : 1;
  check(s.inv === f1 && s.vx * face < -30, `Q + pil bagud: baglæns uden at vende (vx ${s.vx.toFixed(0)})`);
  for (let k = 0; k < 120; k++) stepWorld(w, [IN.THR_UP, 0]);
  check(Math.abs(s.trim - HELI_TRIM) < 1e-6, `R vipper næsen op til +${HELI_TRIM}`);
  for (let k = 0; k < 240; k++) stepWorld(w, [IN.THR_DOWN, 0]);
  check(Math.abs(s.trim + HELI_TRIM) < 1e-6, `F vipper næsen ned til -${HELI_TRIM}`);
  for (let k = 0; k < 900 && s.y > HELI_GROUND + 1; k++) stepWorld(w, [IN.DOWN, 0]);
  check(s.alive && !s.dying && s.y <= HELI_GROUND + 1, 'hold ↓: lander blødt');
}
{
  // hele helikopter-tutorialen med de taster, teksten nævner
  const w = makeWorld(['ah64', 'mi24'], 3, MODE.SOLO, { arena: 0 });
  const t = new Tutorial(HELI_STEPS);
  t.begin(w);
  const s = w.players[0].s;
  const face = () => (s.inv ? -1 : 1);
  let key = 0;
  const plan = [
    () => IN.UP,
    () => (face() > 0 ? IN.RIGHT : IN.LEFT),
    () => 0,
    (k) => (k === 0 ? (key = face() > 0 ? IN.LEFT : IN.RIGHT) : key),
    (k) => (k % 40 < 3 ? IN.ROLL : 0),
    (k) => IN.ROLL | (k === 0 ? (key = face() > 0 ? IN.LEFT : IN.RIGHT) : key),
    (k) => (k < 60 ? IN.THR_UP : IN.THR_DOWN),
    (k) => (k % 2 ? IN.FIRE : 0) | (s.trim > 0.01 ? IN.THR_DOWN : s.trim < -0.01 ? IN.THR_UP : 0),
    (k) => (k < 2 ? IN.CYCLE : k > 6 ? IN.MSL : 0),
    () => IN.DOWN,
  ];
  let f = 0, last = -1, k = 0;
  while (f < 60 * 120 && t.step < HELI_STEPS.length - 1) {
    if (t.step !== last) { last = t.step; k = 0; }
    const planes = w.players.map(planeOf);
    const ev = stepWorld(w, [t.good > 0 ? 0 : plan[t.step](k++), botInput(w, 1, planes, false)]);
    t.update(w, ev);
    f++;
  }
  check(t.step === HELI_STEPS.length - 1, `helikopter-tutorialens ${HELI_STEPS.length - 1} trin kan klares (${(f / 60).toFixed(0)} s)`);
}

// ---------- 2. våben mod jordmål ----------
console.log('\nJordmål');
{
  // bombe fra lav højde over et depot (1. verdenskrig: ingen forhindringer på vejen)
  const w = makeWorld(['p51'], 7, MODE.MISSION, { arena: ar('ww1'), mission: mi('strike') });
  const s = w.players[0].s;
  const pl = planeOf(w.players[0]);
  s.msel = pl.missiles.findIndex((e) => e.type === pl.special);
  const t = w.ground.find((u) => u.tgt && u.alive);
  const hp0 = t.hp;
  const y = 140, v = 160, tf = Math.sqrt((2 * y) / GRAV);
  Object.assign(s, { x: t.x - v * tf, y, a: 0, inv: 0, v, vx: v, vy: 0, thr: 0.7 });
  step(w, IN.MSL, false);
  let blast = null;
  for (let k = 0; k < 400 && !blast; k++) {
    for (const e of step(w, 0, false)) if (e.t === 'blast') blast = e;
  }
  check(!!blast && Math.abs(blast.x - t.x) < 40 && (t.hp < hp0 || !t.alive), `bombe rammer depotet (${blast ? (blast.x - t.x).toFixed(0) : '-'} px fra)`);
}
{
  // bombesigtet: den forudsagte bane lander samme sted som bomben, der slippes (også i en stigning og over byen)
  for (const [arena, vy, y] of [['ww2', 40, 420], ['modern', -60, 600], ['ww1', 0, 300]]) {
    const w = makeWorld(['b17'], 9, MODE.MISSION, { arena: ar(arena), mission: mi('strike') });
    const s = w.players[0].s;
    const pl = planeOf(w.players[0]);
    s.msel = pl.missiles.findIndex((e) => e.type === 'gp500'); // B-17 har sine egne 500 lb bomber (intet ekstra missionsvåben)
    Object.assign(s, { x: 1300, y, a: atan2T(vy, 150), inv: 0, v: Math.hypot(150, vy), vx: 150, vy, thr: 0.7, hp: 999 });
    step(w, 0, false); // flyet flyver et tik, så fart og retning hænger sammen
    const pred = predictBomb(w, 0, pl);
    step(w, IN.MSL, false);
    let blast = null;
    for (let k = 0; k < 1500 && !blast; k++) {
      s.hp = 999;
      for (const e of step(w, 0, false)) if (e.t === 'blast') blast = e;
    }
    const dx = blast && pred ? Math.abs(blast.x - pred.x) : 999;
    check(dx < 4, `bombesigtet passer (${arena}): forudsagt ${pred ? pred.x.toFixed(0) : '-'}, nedslag ${blast ? blast.x.toFixed(0) : '-'}`);
  }
}
{
  // ustyrede raketter rammer fly: Me 262 med R4M mod en B-17 lige foran
  const w = makeWorld(['me262', 'b17'], 4, MODE.SOLO, { arena: 0, loads: [0, 0] });
  const s = w.players[0].s;
  const t = w.players[1].s;
  const pl = planeOf(w.players[0]);
  s.msel = pl.missiles.findIndex((e) => e.type === 'r4m');
  let hits = 0;
  for (let k = 0; k < 90; k++) {
    Object.assign(s, { x: 1000, y: 800, a: 0, inv: 0, v: 200, vx: 200, vy: 0 });
    Object.assign(t, { x: 1250, y: 800, a: 0, inv: 0, v: 140, vx: 140, vy: 0, hp: 9999 });
    for (const e of step(w, k < 20 ? IN.MSL : 0, false)) if (e.t === 'mhit' && e.p === 1) hits++;
  }
  check(pl.missiles.some((e) => e.type === 'r4m') && hits >= 3, `R4M-raketter rammer en bombeflyver (${hits} træf)`);
}
{
  // antiradarmissil låser kun på radaren og ødelægger den
  const w = makeWorld(['f16'], 7, MODE.MISSION, { arena: ar('vietnam'), mission: mi('sead') });
  const s = w.players[0].s;
  const pl = planeOf(w.players[0]);
  s.msel = pl.missiles.findIndex((e) => e.type === pl.special);
  const r = w.ground.find((u) => kind(u) === 'radar');
  const pos = () => Object.assign(s, { x: r.x - 1000, y: 600, a: atan2T(15 - 600, 1000), inv: 0, v: 200, vx: 200, vy: 0, hp: 999 });
  let locked = 0;
  for (let k = 0; k < 90; k++) { pos(); step(w, IN.MSL, false); locked |= s.locked; }
  const g = s.seekG >= 0 ? w.ground[s.seekG] : null;
  step(w, 0, false);
  for (let k = 0; k < 600; k++) { s.hp = 999; step(w, 0, false); }
  check(locked && g && UNIT_TYPES[g.k].radar && !g.alive && w.ms.done >= 1, `${pl.special.toUpperCase()} låser på en radar (${g ? kind(g) : '-'}) og ødelægger den`);
}
{
  // helikopterens raketter med næsen vippet ned
  const w = makeWorld(['uh1'], 7, MODE.MISSION, { arena: ar('modern'), mission: mi('convoy') });
  const s = w.players[0].s;
  const tr = w.ground.find((u) => u.tgt);
  for (let k = 0; k < 200; k++) { Object.assign(s, { x: tr.x + 260, y: 60, vx: 0, vy: 0, inv: 1, hp: 999 }); s.trim = -0.06; step(w, IN.MSL | IN.THR_DOWN, false); }
  for (let k = 0; k < 200; k++) step(w, 0, false);
  check(w.ms.done >= 1, `UH-1-raketter ødelægger konvojkøretøjer (${w.ms.done})`);
}

// ---------- stealth ----------
console.log('\nStealth');
{
  // F-15 med AIM-120 på F-117: ingen lås på lang afstand, lås helt tæt på
  const lockAt = (dist) => {
    const w = makeWorld(['f15', 'f117'], 5, MODE.SOLO, { arena: 0 });
    const s = w.players[0].s;
    const t = w.players[1].s;
    s.msel = 1;
    let locked = 0;
    for (let k = 0; k < 400; k++) {
      Object.assign(s, { x: 1000, y: 800, a: 0, inv: 0, v: 250, vx: 250, vy: 0 });
      Object.assign(t, { x: 1000 + dist, y: 800, a: 0.5, inv: 1, v: 200, vx: -200, vy: 0 });
      stepWorld(w, [IN.MSL, 0]);
      locked |= s.locked;
    }
    return locked;
  };
  check(!lockAt(700) && lockAt(200), 'radarmissil kan ikke låse på F-117 på 700 px, men på 200 px');
  // SAM-stationer med radar skyder ikke på en F-117 langt væk
  const w = makeWorld(['f117'], 7, MODE.MISSION, { arena: ar('modern'), mission: mi('sead') });
  const s = w.players[0].s;
  const sam = w.ground.find((u) => UNIT_TYPES[u.k].wpn === 'sam' && UNIT_TYPES[u.k].radar && MISSIONS && u.side === 1);
  let fired = 0;
  for (let k = 0; k < 600; k++) {
    Object.assign(s, { x: sam.x - 600, y: 500, a: 0, inv: 0, v: 200, vx: 200, vy: 0, hp: 999 });
    for (const e of step(w, 0, false)) if (e.t === 'glaunch') fired++;
  }
  check(fired === 0, `radar-SAM (${kind(sam)}) skyder ikke på F-117 600 px væk`);
}

// ---------- 3. missionerne ----------
console.log('\nMissioner');
for (const m of MISSIONS) {
  for (const a of ARENAS) {
    if (a.id === 'sky') continue;
    const w = makeWorld([m.heliOnly ? 'uh1' : 'f16'], 11, MODE.MISSION, { arena: ARENAS.indexOf(a), mission: MISSIONS.indexOf(m) });
    for (let k = 0; k < 60 * 20; k++) step(w, k % 7 ? 0 : IN.FIRE);
    if (w.players.some((p) => !Number.isFinite(p.s.x) || !Number.isFinite(p.s.y))) check(false, `${m.id}/${a.id}: ugyldig position`);
  }
}
check(true, 'alle 6 missioner × 5 æraer kører 20 s uden fejl');
{
  // luftherredømme: bølger med flere fjender ad gangen, sejr ved 8 nedskudte
  const w = makeWorld(['f16'], 7, MODE.MISSION, { arena: ar('korea'), mission: mi('cap') });
  let maxOn = 0;
  for (let t = 0; t < 400 * 60 && !w.ms.state; t++) {
    const s = w.players[0].s;
    Object.assign(s, { hp: 999, x: 300, y: 1000 });
    step(w, 0);
    maxOn = Math.max(maxOn, w.players.filter((p, i) => i > 0 && p.on).length);
    if (t % 120 === 0) for (const p of w.players.slice(1)) if (p.on && p.s.alive && !p.s.dying) { p.s.hp = -1; p.s.lastHit = 0; p.s.dying = 1; break; }
  }
  check(maxOn >= 3, `op til ${maxOn} fjender i luften på én gang`);
}
{
  // konvojen: ingen indgriben = nederlag
  const w = makeWorld(['f16'], 7, MODE.MISSION, { arena: ar('korea'), mission: mi('convoy') });
  let t = 0;
  for (; t < 150 * 60 && !w.ms.state; t++) { Object.assign(w.players[0].s, { hp: 999, x: 300, y: 1100 }); step(w, 0); }
  check(w.ms.state === 2 && w.ms.reason === 3, `konvojen når frem uden indgriben (nederlag efter ${(t / 60).toFixed(0)} s)`);
}
{
  // forsvar basen: ingen indgriben = basen bombes. Udfaldet afhænger af tilfældigheder (basens eget luftværn kan
  // skyde et bombefly ned), og den udødelige testspiller holder eskorten beskæftiget, så næste bølge ikke kommer.
  // Derfor prøves 8 frø: hver gang rammes basen, og mindst halvdelen af gangene går den tabt.
  const res = [7, 3, 5, 9, 11, 13, 17, 19].map((seed) => {
    const w = makeWorld(['f16'], seed, MODE.MISSION, { arena: ar('ww2'), mission: mi('defend') });
    for (let t = 0; t < 150 * 60 && !w.ms.state; t++) { Object.assign(w.players[0].s, { hp: 999, x: 2100, y: 1300 }); step(w, 0); }
    return w.ms.state === 2 ? 2 : w.ms.lost;
  });
  check(res.every((n) => n >= 1) && res.filter((n) => n >= 2).length >= 4, `bombeflyene rammer basen uden forsvar (tabte bygninger pr. frø: ${res.join(' ')})`);
}
{
  // redningen: land ved piloten, flyv hjem, land
  const w = makeWorld(['uh1'], 7, MODE.MISSION, { arena: ar('vietnam'), mission: mi('csar') });
  const s = w.players[0].s;
  const pilot = w.ground.find((u) => u.tgt);
  for (let k = 0; k < 120; k++) { Object.assign(s, { x: pilot.x + 10, y: HELI_GROUND, vx: 0, vy: 0, hp: 999 }); step(w, 0, false); }
  const carry = w.ms.carry;
  for (let k = 0; k < 30; k++) { Object.assign(s, { x: w.ms.home + 5, y: HELI_GROUND, vx: 0, vy: 0, hp: 999 }); step(w, 0, false); }
  check(carry === 1 && w.ms.state === 1, 'redning: piloten hentes og mission fuldført ved landingspladsen');
}

// ---------- 4. determinisme ----------
console.log('\nDeterminisme');
for (const id of ['strike', 'defend']) {
  const run = () => {
    const w = makeWorld(['f16'], 99, MODE.MISSION, { arena: ar('vietnam'), mission: mi(id) });
    for (let k = 0; k < 60 * 30; k++) step(w, k % 90 < 40 ? IN.UP | IN.FIRE : k % 90 < 50 ? IN.MSL : 0);
    return w;
  };
  const a = run();
  const b = run();
  const c = cloneWorld(a);
  for (let k = 0; k < 600; k++) { step(a, IN.FIRE); step(c, IN.FIRE); }
  check(checksum(a) !== checksum(run()) && checksum(run()) === checksum(b) && checksum(a) === checksum(c), `${id}: samme input = samme tilstand, også efter kloning`);
}

// ---------- bombesigte, raketsigte og nye våben ved ny bølge ----------
console.log('\nSigter og genopfyldning');
{
  // vandret overflyvning af mål (også konvojer i bevægelse): "SLIP!" skal altid give en træffer
  let slips = 0;
  let miss = 0;
  for (const [mid, era, plane] of [['strike', 'ww2', 'ju87'], ['convoy', 'ww2', 'ju87'], ['convoy', 'korea', 'f86'], ['convoy', 'vietnam', 'a6'], ['convoy', 'modern', 'a10'], ['sead', 'vietnam', 'a6']]) {
    for (const alt of [250, 450]) {
      const w = makeWorld([plane], 11, MODE.MISSION, { arena: ar(era), mission: mi(mid) });
      w.players.forEach((p, k) => { if (k > 0) p.on = 0; });
      const pl = planeOf(w.players[0]);
      const s = w.players[0].s;
      let def = null;
      for (let k = 0; k < 3 && !def; k++) { s.msel = k; const d = selectedMissile(pl, s); if (d && d.kind === 'bomb') def = d; }
      const tj = w.ground.findIndex((u) => u.side === 1 && u.tgt);
      const v = pl.vmax * 0.8;
      Object.assign(s, { x: w.ground[tj].x - 700, y: alt, a: 0, inv: 0, v, vx: v, vy: 0, thr: 0.8, hp: 9999 });
      const hp0 = w.ground.map((u) => u.hp);
      let dropped = -1;
      for (let t = 0; t < 20 * 60 && (dropped < 0 || t < dropped + 12 * 60); t++) {
        let inp = 0;
        if (dropped < 0) {
          const a = bombAim(w, 0, pl, def);
          if (a && a.onTarget) { inp = IN.MSL; dropped = t; }
        }
        stepWorld(w, [inp]);
        Object.assign(s, { y: alt, vy: 0, a: 0, vx: v, v, hp: 9999 });
        for (const u of w.ground) u.cd = 9; // luftværnet holder ild
        if (dropped >= 0 && !w.missiles.length && t > dropped + 30) break;
      }
      if (dropped < 0) continue;
      slips++;
      if (!w.ground.some((u, j) => hp0[j] > u.hp || !u.alive)) miss++;
    }
  }
  check(slips >= 10 && miss === 0, `bombesigtet: "SLIP!" rammer hver gang (${slips - miss} af ${slips}), også konvojer i bevægelse`);
}
{
  // raketsigtet: i et dyk mod et mål viser det træf (F/A-18 med 14 raketter i flyvetest over ørkenbyen)
  const w = makeWorld(['fa18', 'mig29'], 3, MODE.SOLO, { arena: ar('modern') });
  const pl = planeOf(w.players[0]);
  const s = w.players[0].s;
  let def = null;
  for (let k = 0; k < 3 && !def; k++) { s.msel = k; const d = selectedMissile(pl, s); if (d && d.kind === 'rocket') def = d; }
  const u = w.ground.find((g) => g.side === 1 && !UNIT_TYPES[g.k].alt && !UNIT_TYPES[g.k].noHit);
  const ang = Math.atan2(u.y + UNIT_TYPES[u.k].r * 0.7 - 300, 260) / (Math.PI * 2);
  Object.assign(s, { x: u.x - 260, y: 300, a: (ang + 1) % 1, inv: 0, v: 220, hp: 9999 });
  s.vx = s.v * Math.cos(s.a * Math.PI * 2);
  s.vy = s.v * Math.sin(s.a * Math.PI * 2);
  const r = predictRocket(w, 0, pl, def);
  check(!!def && r.hit && r.unit >= 0, `raketsigtet viser træf på målet i et dyk (${def ? def.id : 'ingen raketter'})`);
}
{
  // luftkamp mod flere bølger: når en ny bølge kommer, er kanon, missiler og modtræk fyldt op igen
  const w = makeWorld(['f16'], 7, MODE.MISSION, { arena: ar('korea'), mission: mi('cap') });
  const pl = planeOf(w.players[0]);
  let refilled = false;
  let waves = 0;
  for (let t = 0; t < 300 * 60 && !w.ms.state && !refilled; t++) {
    const s = w.players[0].s;
    Object.assign(s, { hp: 999, x: 300, y: 1000, m0: 0, m1: 0, ammo: 0, flares: 0 });
    for (const e of step(w, 0)) if (e.t === 'wave') { waves++; if (e.re) refilled = s.m0 === pl.missiles[0].count && s.ammo === pl.gun.ammo && s.flares === pl.flares; }
    if (t % 120 === 0) for (const p of w.players.slice(1)) if (p.on && p.s.alive && !p.s.dying) { p.s.hp = -1; p.s.lastHit = 0; p.s.dying = 1; break; }
  }
  check(refilled, `ny bølge i luftkampen: våbnene er fyldt op igen (efter ${waves} bølger)`);
}

if (failed) {
  console.log(`\n${failed} test(s) fejlede`);
  process.exit(1);
}
console.log('\nAlle missionstests bestået');
