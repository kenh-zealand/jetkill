// flight.js – flymodellen. Ren, deterministisk simulering uden DOM.
//
// Et fly har en vinkel (a, i omgange, mod uret, 0 = mod højre) og en fart (v). Det flyver
// altid i den retning næsen peger. Hvert tik:
//   - drejning: størst ved bedste svingfart, svagere over og under den, svagere højt oppe
//   - fart: motorkraft - luftmodstand - "svingmodstand" (G²) - tyngdekraft langs banen
//   - stall: under stallfart falder næsen mod jorden, og styringen er næsten væk
//   - halvrul: flyet vender rundt på ryggen; "træk" drejer altid mod cockpittet
//   - G-pres: for høj G for længe giver mørke kanter og svagere styring

import { TAU, DEG, wrap01, shortest, sinT, cosT, clamp } from './fixedmath.js';

export const DT = 1 / 60;
export const GRAV = 38;           // tyngdekraft i px/s² (lav nok til at en Camel kan loope)
export const G = 60;              // px/s² pr. "G" når belastningen vises og sammenlignes med gLimit
export const WORLD_W = 2880;      // banen fortsætter rundt i x
export const CEILING = 1500;      // højeste højde
export const THIN_AIR = 0.95;     // over 95 % af loftet staller flyene
export const SPAWN_Y = 500;
export const RWY_Y = 6;           // flyets højde, når det står på landingsbanen (hjulene på jorden)
const LIFTOFF = 1.45;             // letter af sig selv ved denne andel af stallfarten
const CLIMB_OUT = 0.05;           // næsens vinkel lige efter start (18°)
const LAND_HOLD = 0.8;            // s efter landing, hvor "gas" ikke starter flyet igen

const TURN_RESPONSE = 14;         // hvor hurtigt drejningen følger pinden (1/s)
const THROTTLE_RATE = 1.4;        // gas pr. sekund
const BRAKE = 0.4;                // luftbremse: farttab pr. sekund (andel af farten), når gas-ned holdes i tomgang
const AB_RANGE = 0.25;            // gas fra 1.00 til 1.25 er efterbrænder

/** Input-bits for ét tik. Netkoden sender kun dette tal. */
export const IN = { UP: 1, DOWN: 2, THR_UP: 4, THR_DOWN: 8, ROLL: 16, FIRE: 32, LEFT: 64, RIGHT: 128, MSL: 256, CYCLE: 512, CM: 1024 };

// sidetaster: hold i flyveretningen = gas op, hold mod flyveretningen = gas ned (+ luftbremse i tomgang),
// dobbeltklik i flyveretningen = fuld gas, dobbeltklik mod = fladt sving. Sidetasterne drejer aldrig næsen.
const SIDE_HOLD_TICKS = 6;     // så længe skal tasten holdes, før gassen ændres (0,1 s, så et dobbeltklik ikke rører gassen)
const DOUBLE_TAP_TICKS = 15;   // to tryk inden for 0,25 s er et dobbeltklik
const THR_TARGET_RATE = 1.6;   // gas pr. sekund, når gassen kører mod et mål efter dobbeltklik

/** Hændelses-bits, som stepPlane returnerer (til lyd og grafik). */
export const EV = { CRASH: 1, STALL: 4, ROLL_DONE: 8, FLAT: 16 };

/** Luftens tæthed i forhold til jorden (1 ved jorden, 0.15 som minimum). */
export function density(alt) {
  const d = 1 - alt / (CEILING * 1.2);
  return d < 0.15 ? 0.15 : d;
}

export function maxThrottle(pl) {
  return pl.abThrust > 0 ? 1 + AB_RANGE : 1;
}

/** Motorkraft (px/s²). Propeller mister kraft med fart og højde; jets mest med højde. */
export function thrustAt(pl, v, thr, d) {
  const mil = thr > 1 ? 1 : thr;
  if (pl.engine === 'prop') {
    let r = v / pl.vmax;
    if (r > 1.3) r = 1.3;
    return pl.thrust * mil * (1 - 0.45 * r) * d * Math.sqrt(d);
  }
  const dj = Math.sqrt(d);
  let t = pl.thrust * mil * dj;
  if (thr > 1 && pl.abThrust > 0) t += pl.abThrust * ((thr - 1) / AB_RANGE) * dj;
  return t;
}

/** Afledte konstanter: luftmodstand vælges, så flyet når præcis vmax i vandret flyvning. */
export function preparePlane(pl) {
  if (pl.cd0 !== undefined) return pl;
  if (pl.heli) {
    pl.cd0 = 0;
    pl.turn = pl.turnDeg * DEG;
    return pl;
  }
  const tMax = thrustAt(pl, pl.vmax, maxThrottle(pl), 1);
  pl.cd0 = (tMax - pl.indK) / (pl.vmax * pl.vmax);
  pl.turn = pl.turnDeg * DEG; // rad/s
  return pl;
}

/** Største drejning (rad/s) ved fart v og tæthed d. */
export function maxTurnRate(pl, v, d) {
  const w = v <= pl.corner ? (pl.turn * v) / pl.corner : (pl.turn * pl.corner) / v;
  return w * Math.sqrt(d);
}

export function makePlaneState(pl, x, y, a) {
  const s = {};
  resetPlane(s, pl, x, y, a || 0);
  return s;
}

/** Sæt et fly klar til start: fuld fart, fuldt helbred, fuld ammunition. */
export function resetPlane(s, pl, x, y, a) {
  s.x = x;
  s.y = y;
  s.a = a;
  s.v = pl.corner;
  s.omega = 0;       // drejning i rad/s, + = mod cockpittet
  s.thr = 0.8;
  s.inv = cosT(a) < 0 ? 1 : 0; // 1 = på ryggen (et fly mod venstre skal være "på ryggen" for at vende rigtigt)
  s.roll = 0;        // resterende tid af et halvrul
  s.rollBtn = 0;     // knappens tilstand sidste tik (til kant-detektion)
  s.stall = 0;
  s.gStress = 0;     // 0..1.6, over 0 giver mørke kanter
  s.n = 0;           // aktuel G fra sving
  s.alive = 1;       // 0 = styrtet/eksploderet
  s.dying = 0;       // 1 = skudt ned, falder ukontrolleret
  s.vx = s.v * cosT(a); // faktisk fart i x/y (bruges til træfprøver og frit fald)
  s.vy = s.v * sinT(a);
  s.respawn = 0;
  s.hp = pl.hp || 100;
  s.ammo = pl.gun ? pl.gun.ammo : 0;
  s.heat = 0;
  s.jam = 0;         // 1 = kanonerne er overophedede
  s.gunCd = 0;
  s.firing = 0;      // antal skud affyret i dette tik
  s.fireBtn = 0;
  s.side = 0;        // sidetast nede sidste tik: -1 venstre, 1 højre, 0 ingen
  s.sideHold = 0;    // antal tik sidetasten har været holdt
  s.tapDir = 0;      // retning af sidste tryk (til dobbeltklik)
  s.tapAge = 99;     // tik siden sidste tryk
  s.thrTarget = -1;  // gasmål efter dobbeltklik (-1 = intet)
  s.flat = 0;        // resterende tid af et fladt sving (dobbeltklik mod flyveretningen)
  s.flatT = 0;       // svingets samlede varighed (afhænger af fly og fart)
  s.flatNew = 0;     // 1 i det tik, svinget starter
  s.flatA = 0;       // vinkel ved svingets start
  s.flatV = 0;       // fart ved svingets start
  // missiler og modtræk (alle tal, så tilstanden kan kopieres fladt)
  const ms = pl.missiles || [];
  s.m0 = ms[0] ? ms[0].count : 0; // antal missiler af type 0 og 1
  s.m1 = ms[1] ? ms[1].count : 0;
  s.m2 = ms[2] ? ms[2].count : 0; // tredje våbenplads (kun F/A-18)
  s.msel = 0;        // valgt våbenplads (0..2)
  s.belt = 0;        // kanonbæltet: næste projektil er 0 = HE (sprængstof), 1 = AP (panserbrydende)
  s.seek = 0;        // søgerens fremgang 0..1
  s.locked = 0;      // 1 = låst
  s.seekTgt = -1;    // spilleren søgeren ser (-1 = ingen)
  s.seekQ = 0;       // signaturens styrke for søgeren
  s.mslBtn = 0;
  s.cycBtn = 0;
  s.cmBtn = 0;
  s.cmCd = 0;
  s.flares = pl.flares || 0;
  s.chaff = pl.chaff || 0;
  s.chaffT = 0;      // chaff-sky omkring flyet: radarsignaturen er nedsat
  s.rwr = 0;         // fjendens radar mod flyet: 0 intet, 1 ser, 2 låst, 3 radarmissil (midtvejs), 4 missilets egen radar
  s.counted = 0;     // flyvetest: nedskydningen er talt med
  s.bub = 0;         // inde i en sæbeboble (til lyd)
  s.brake = 0;       // luftbremsen er ude
  s.mwarn = 0;       // afstand til nærmeste missil der jagter flyet (0 = intet)
  s.mwarnA = 0;      // retning til det missil (omgange)
  s.trim = 0;        // helikopter: næsen vippet op/ned for at sigte (omgange)
  s.fuel = pl.fuel || 0; // raketbrændstof (s ved fuld gas)
  s.gc0 = 0;          // skytternes nedtælling til næste skud (op til 3 skytter)
  s.gc1 = 0;
  s.gc2 = 0;
  s.dive = 0;        // computerens styrtbombefly: i gang med et dyk
  s.home = 0;        // mission: tid et tomt bombefly har været på vej hjem
  s.seekG = -1;      // jordmål søgeren ser (indeks i world.ground, -1 = intet)
  s.mslCd = 0;       // bomber/raketter: tid til næste
  s.gnd = 0;         // 1 = på landingsbanen (ruller, holder stille eller bliver genladet)
  s.gHold = 0;       // > 0: tid efter landing uden start; < 0: tid efter start uden automatisk landing
  s.svc = 0;         // genladning og reparation på basen: sekunder i gang
}

/** Stil flyet på landingsbanen, holdende stille med næsen i retning dir (+1 højre, -1 venstre). */
export function parkPlane(s, x, dir) {
  s.x = x;
  s.y = RWY_Y;
  s.a = dir > 0 ? 0 : 0.5;
  s.inv = dir > 0 ? 0 : 1;
  s.v = 0;
  s.vx = 0;
  s.vy = 0;
  s.thr = 0;
  s.thrTarget = -1;
  s.gnd = 1;
  s.gHold = 0;
  s.svc = 0;
}

/** Automatisk landing: hjulene sættes på banen, og motoren går i tomgang. */
export function touchDown(s) {
  const dir = cosT(s.a) >= 0 ? 1 : -1;
  const v = Math.abs(s.vx);
  parkPlane(s, s.x, dir);
  s.v = v;
  s.vx = v * dir;
  s.gHold = LAND_HOLD;
  s.flat = 0;
  s.roll = 0;
  s.stall = 0;
  s.omega = 0;
}

/**
 * På landingsbanen: ruller lige ud. Træk op, gas eller sidetasten fremad = fuld gas, og flyet
 * letter af sig selv ved 1,45 × stallfart. Uden gas bremser hjulene. Sidetasten bagud, når flyet
 * holder stille, vender det rundt.
 */
function stepRunway(s, pl, input, dt) {
  const dir = cosT(s.a) >= 0 ? 1 : -1;
  const l = input & IN.LEFT ? -1 : 0;
  const r = input & IN.RIGHT ? 1 : 0;
  const side = l + r;
  const back = side !== 0 && side !== dir && s.side !== side; // nyt tryk bagud
  s.side = side;
  if (s.gHold > 0) s.gHold -= dt;
  const go = s.gHold <= 0 && (input & (IN.UP | IN.THR_UP) || side === dir);
  if (go) {
    if (s.thr < 1) s.thr = 1;
    if (input & IN.THR_UP) s.thr = Math.min(maxThrottle(pl), s.thr + THROTTLE_RATE * dt);
    s.svc = 0;
  } else if (input & IN.THR_DOWN || side === -dir) s.thr = 0;
  if (back && s.v < 3) {
    // vend flyet på stedet
    s.a = dir > 0 ? 0.5 : 0;
    s.inv = dir > 0 ? 1 : 0;
  }
  const d2 = cosT(s.a) >= 0 ? 1 : -1;
  const acc = s.thr >= 0.5 ? Math.max(thrustAt(pl, s.v, s.thr, 1), 40) * 1.4 : 0;
  const dec = s.thr >= 0.5 ? 6 : 160; // hjulbremser
  s.v = Math.max(0, s.v + (acc - dec) * dt);
  s.vx = s.v * d2;
  s.vy = 0;
  s.x += s.vx * dt;
  s.x -= Math.floor(s.x / WORLD_W) * WORLD_W;
  s.y = RWY_Y;
  s.omega = 0;
  s.n = 0;
  s.stall = 0;
  s.flat = 0;
  s.roll = 0;
  s.brake = 0;
  s.gStress = Math.max(0, s.gStress - 0.5 * dt);
  if (s.v >= pl.stall * LIFTOFF && s.thr >= 0.5 && s.gHold <= 0) {
    // i luften: næsen op i en stigning
    s.gnd = 0;
    s.svc = 0;
    s.gHold = -1.5; // lander ikke af sig selv de første 1,5 s efter start
    s.a = d2 > 0 ? CLIMB_OUT : 0.5 - CLIMB_OUT;
    s.vx = s.v * cosT(s.a);
    s.vy = s.v * sinT(s.a);
    s.y = RWY_Y + 1;
  }
  return 0;
}

/** Skudt ned: flyet går over i frit fald og spinner. */
export function killPlane(s) {
  if (s.dying || !s.alive) return;
  s.dying = 1;
  s.gnd = 0;
  s.svc = 0;
  s.flat = 0;
  s.stall = 0;
  s.roll = 0;
}

/**
 * Sidetaster: registrér tryk, dobbeltklik og hvor længe tasten holdes.
 * Returnerer den holdte retning (-1 venstre, 1 højre, 0 ingen).
 */
function sideInput(s, pl, input, tMax) {
  const l = input & IN.LEFT ? 1 : 0;
  const r = input & IN.RIGHT ? 1 : 0;
  const dir = l && !r ? -1 : r && !l ? 1 : 0;
  if (s.tapAge < 99) s.tapAge++;
  if (dir !== 0 && dir !== s.side) {
    // nyt tryk
    if (s.tapDir === dir && s.tapAge <= DOUBLE_TAP_TICKS) {
      const flying = cosT(s.a) >= 0 ? 1 : -1;
      if (dir === flying) s.thrTarget = tMax;               // samme vej: fuld gas
      else if (s.flat <= 0 && !s.stall) {                    // modsat: fladt sving
        // højere fart = større radius = længere tid (tid ∝ fart ved samme G)
        const k = Math.min(1.6, Math.max(0.75, s.v / pl.corner));
        s.flatT = pl.flatTime * k;
        s.flat = s.flatT;
        s.flatNew = 1;
        s.flatA = s.a;
        s.flatV = s.v;
        s.roll = 0;
      }
      s.tapDir = 0;
      s.tapAge = 99;
    } else {
      s.tapDir = dir;
      s.tapAge = 0;
    }
    s.sideHold = 0;
  }
  s.sideHold = dir !== 0 ? s.sideHold + 1 : 0;
  s.side = dir;
  return dir;
}

/**
 * Fladt sving (set fra siden): den vandrette fart går fra +v til -v, mens højden holdes.
 * Flyet taber fart (pl.flatKeep) og kan ikke styre eller skyde imens.
 */
function stepFlat(s, pl, dt) {
  s.flat -= dt;
  const p = 1 - Math.max(0, s.flat) / s.flatT;     // 0 → 1
  const hx = cosT(p * 0.5);                              // +1 → -1
  const v = s.flatV * (1 - (1 - pl.flatKeep) * p);
  s.vx = v * cosT(s.flatA) * hx;
  s.vy = v * sinT(s.flatA);
  s.v = v;
  s.omega = 0;
  s.n = 0;
  s.gStress = Math.max(0, s.gStress - 0.5 * dt);
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  s.x -= Math.floor(s.x / WORLD_W) * WORLD_W;
  if (s.y > CEILING) s.y = CEILING;
  if (s.flat <= 0) {
    s.flat = 0;
    s.a = wrap01(0.5 - s.flatA); // spejlet: samme stigning, modsat retning
    s.inv = 1 - s.inv;           // cockpittet forbliver opad
  }
  if (s.y < 3) {
    s.y = 3;
    s.alive = 0;
    return EV.CRASH;
  }
  return 0;
}

// ---------- helikopter ----------
export const HELI_GROUND = 4;     // helikopteren står på medarne i denne højde
const HELI_CRASH_VY = 95;         // lander den hurtigere end dette (px/s), styrter den

/** Løfteevne (0..1): tynd luft højt oppe giver mindre løft, så helikopteren har et loft. */
export function heliLift(y) {
  return clamp((density(y) - 0.4) / 0.6, 0, 1);
}

/**
 * Helikopter: sidetasten i næsens retning = fremad, ingen sidetast = brems op og svæv,
 * sidetasten mod næsen eller halvrul = pedalsving (vender om på stedet). Træk = stig, skub = dyk.
 * Næsen hælder nedad, når den flyver hurtigt fremad (tegningen og kanonens grundretning).
 */
/**
 * Helikopterens egen styring (piletasterne virker på skærmen, ikke i forhold til næsen):
 *   ←/→       flyv den vej. Peger næsen den anden vej, bremser den op og drejer selv rundt.
 *   ↑/↓       stig/synk. Slip = hold højden (svæv).
 *   R/F       vip næsen op/ned for at sigte med missiler, raketter og kanon.
 *   Q/E tryk  drej rundt på stedet.  Q/E hold + pil bagud = flyv baglæns og bliv ved at sigte.
 */
export const HELI_TRIM = 0.07;     // næsen kan vippes ±25°
const HELI_TRIM_RATE = 0.12;       // omgange pr. sekund
const HELI_BACK = 0.45;            // baglæns: andel af topfarten
const HELI_AUTOTURN = 0.3;         // drejer selv rundt, når farten er under denne andel af topfarten

function stepHeli(s, pl, input, dt) {
  let ev = 0;
  const l = input & IN.LEFT ? 1 : 0;
  const r = input & IN.RIGHT ? 1 : 0;
  const dir = l && !r ? -1 : r && !l ? 1 : 0;
  const face = s.inv ? -1 : 1;
  const rollBtn = input & IN.ROLL ? 1 : 0;
  const rollPress = rollBtn && !s.rollBtn;
  s.rollBtn = rollBtn;
  s.stall = 0;
  s.brake = 0;
  s.n = 0;
  s.omega = 0;
  s.gStress = 0;

  // --- sigte: vip næsen op/ned ---
  const tu = input & IN.THR_UP ? 1 : 0;
  const td = input & IN.THR_DOWN ? 1 : 0;
  if (tu && !td) s.trim = Math.min(HELI_TRIM, (s.trim || 0) + HELI_TRIM_RATE * dt);
  else if (td && !tu) s.trim = Math.max(-HELI_TRIM, (s.trim || 0) - HELI_TRIM_RATE * dt);

  // --- vending på stedet (pedalsving) ---
  if (s.flat > 0) {
    s.flat -= dt;
    if (s.flat <= 0) {
      s.flat = 0;
      s.a = wrap01(0.5 - s.flatA);
      s.inv = 1 - s.inv;
    }
  } else if ((rollPress && dir === 0) || (dir === -face && !rollBtn && Math.abs(s.vx) < pl.vmax * HELI_AUTOTURN)) {
    s.flatT = pl.flatTime;
    s.flat = s.flatT;
    s.flatA = s.a;
    s.flatV = s.v;
    ev |= EV.FLAT;
  }
  const f = s.flat > 0 ? 0 : s.inv ? -1 : 1;

  // --- vandret: fremad, eller brems op og svæv ---
  const lift = heliLift(s.y);
  // fremad i næsens retning; med Q/E holdt og pil bagud: baglæns; ellers brems og svæv
  const want = f === 0 || dir === 0 ? 0 : dir === f ? f * pl.vmax : rollBtn ? dir * pl.vmax * HELI_BACK : 0;
  const acc = (want !== 0 ? pl.accel : pl.accel * 0.8) * dt * (0.5 + 0.5 * lift);
  s.vx += clamp(want - s.vx, -acc, acc);
  if (s.flat > 0) s.vx *= 1 - 2.5 * dt;

  // --- lodret: stig, dyk eller svæv (højt oppe kan den ikke holde sig) ---
  const up = input & IN.UP ? 1 : 0;
  const down = input & IN.DOWN ? 1 : 0;
  let wantVy = up && !down ? pl.climb * lift : down && !up ? -pl.climb * 1.4 : 0;
  if (lift < 0.25 && !(down && !up)) wantVy = Math.min(wantVy, -40 * (1 - lift / 0.25));
  if (s.y < 90) wantVy = Math.max(wantVy, -45); // tæt på jorden: blød landing
  const accY = pl.accel * 1.2 * dt;
  s.vy += clamp(wantVy - s.vy, -accY, accY);

  // --- næsens hældning: ned ved fart fremad (følger blødt) ---
  const fwd = s.flat > 0 ? 0 : (s.vx * (s.inv ? -1 : 1)) / pl.vmax;
  const tilt = -0.035 * fwd + 0.008 * (s.vy / pl.climb) + (s.trim || 0);
  const target = s.inv ? 0.5 - tilt : tilt;
  if (s.flat <= 0) s.a = wrap01(s.a + clamp(shortest(target - s.a), -0.15 * dt, 0.15 * dt));
  s.thr = 0.6 + 0.3 * Math.abs(fwd) + 0.2 * up; // varme fra motoren (IR)

  s.x += s.vx * dt;
  s.y += s.vy * dt;
  s.x -= Math.floor(s.x / WORLD_W) * WORLD_W;
  if (s.y > CEILING) {
    s.y = CEILING;
    if (s.vy > 0) s.vy = 0;
  }
  if (s.y < HELI_GROUND) {
    if (s.vy < -HELI_CRASH_VY) {
      s.y = 3;
      s.alive = 0;
      return ev | EV.CRASH;
    }
    // landet: står på medarne og glider til stop
    s.y = HELI_GROUND;
    if (s.vy < 0) s.vy = 0;
    s.vx *= 1 - 3 * dt;
  }
  s.v = Math.sqrt(s.vx * s.vx + s.vy * s.vy);
  return ev;
}

/** Ét tik for ét fly. Returnerer hændelses-bits (EV). */
export function stepPlane(s, pl, input, dt) {
  let ev = 0;
  s.firing = 0;
  if (!s.alive) return ev;

  if (s.dying) {
    // frit fald med luftmodstand; flyet spinner om sig selv
    s.vy -= GRAV * 2.6 * dt;
    s.vx *= 1 - 0.25 * dt;
    s.vy *= 1 - 0.1 * dt;
    s.a = wrap01(s.a + (s.vx >= 0 ? -0.9 : 0.9) * dt);
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.x -= Math.floor(s.x / WORLD_W) * WORLD_W;
    s.v = Math.sqrt(s.vx * s.vx + s.vy * s.vy);
    s.gStress = 0;
    if (s.y < 3) {
      s.y = 3;
      s.alive = 0;
      ev |= EV.CRASH;
    }
    return ev;
  }

  if (pl.heli) return ev | stepHeli(s, pl, input, dt);
  if (s.gnd) return ev | stepRunway(s, pl, input, dt);

  // --- gas ---
  const tMax = maxThrottle(pl);
  const side = sideInput(s, pl, input, tMax);
  if (s.flatNew) {
    s.flatNew = 0;
    ev |= EV.FLAT;
  }
  // holdt sidetast = gas op (i flyveretningen) eller gas ned (mod flyveretningen)
  let thrIn = input & (IN.THR_UP | IN.THR_DOWN);
  if (side !== 0 && s.sideHold >= SIDE_HOLD_TICKS) {
    const flying = cosT(s.a) >= 0 ? 1 : -1;
    thrIn |= side === flying ? IN.THR_UP : IN.THR_DOWN;
  }
  if (thrIn) s.thrTarget = -1;
  if (thrIn & IN.THR_UP) s.thr = Math.min(tMax, s.thr + THROTTLE_RATE * dt);
  if (thrIn & IN.THR_DOWN) s.thr = Math.max(0, s.thr - THROTTLE_RATE * dt);
  // luftbremse: gas ned holdt nede, når gassen allerede er i tomgang
  s.brake = thrIn & IN.THR_DOWN && s.thr <= 0 ? 1 : 0;
  if (s.thrTarget >= 0) {
    const step = THR_TARGET_RATE * dt;
    if (Math.abs(s.thrTarget - s.thr) <= step) {
      s.thr = s.thrTarget;
      s.thrTarget = -1;
    } else s.thr += s.thrTarget > s.thr ? step : -step;
  }

  // fladt sving: flyet drejer ind i skærmen og ud igen mod den anden side
  if (s.flat > 0) return ev | stepFlat(s, pl, dt);

  // --- halvrul: starter på knaptryk, flyet vender om midtvejs ---
  const rollBtn = input & IN.ROLL ? 1 : 0;
  if (rollBtn && !s.rollBtn && s.roll <= 0) s.roll = pl.rollTime;
  s.rollBtn = rollBtn;
  if (s.roll > 0) {
    const half = pl.rollTime / 2;
    const before = s.roll;
    s.roll -= dt;
    if (before > half && s.roll <= half) s.inv = 1 - s.inv;
    if (s.roll <= 0) {
      s.roll = 0;
      ev |= EV.ROLL_DONE;
    }
  }

  const d = density(s.y);
  const v = s.v;

  // --- stall ---
  // de øverste 5 % under loftet: luften er for tynd til vingerne, og flyet staller uanset fart
  const thin = s.y > CEILING * THIN_AIR;
  if (!s.stall && (v < pl.stall || thin)) {
    s.stall = 1;
    ev |= EV.STALL;
  } else if (s.stall && v > pl.stall * 1.15 && s.y < CEILING * (THIN_AIR - 0.03)) {
    s.stall = 0;
  }

  // --- drejning ---
  let wMax = maxTurnRate(pl, v, d);
  const black = s.gStress > 1 ? 1 : s.gStress;
  wMax *= 1 - 0.55 * black;
  if (s.roll > 0) wMax *= 0.35;
  if (s.stall) wMax *= 0.25;

  const pitch = (input & IN.UP ? 1 : 0) - (input & IN.DOWN ? 1 : 0);
  const cmd = pitch > 0 ? wMax * pitch : pitch < 0 ? wMax * pl.push * pitch : 0;
  s.omega += (cmd - s.omega) * Math.min(1, TURN_RESPONSE * dt);

  // "træk" drejer mod cockpittet: mod uret når flyet er på ret køl, med uret på ryggen
  let r = s.inv ? -s.omega : s.omega;
  if (pl.torque) r *= r < 0 ? 1 + pl.torque : 1 - pl.torque * 0.5;
  s.a = wrap01(s.a + (r * dt) / TAU);

  // tyngdekraften tager næsen ved lav fart
  if (s.stall) {
    const dl = shortest(0.75 - s.a);
    const m = 0.32 * dt;
    s.a = wrap01(s.a + clamp(dl, -m, m));
  } else if (v < pl.stall * 1.45) {
    const k = 1 - (v - pl.stall) / (pl.stall * 0.45);
    s.a = wrap01(s.a - cosT(s.a) * k * 0.1 * dt);
  }

  // --- G og pilotpres ---
  const n = (Math.abs(s.omega) * v) / G;
  s.n = n;
  if (n > pl.gLimit) s.gStress += (n - pl.gLimit) * 0.35 * dt;
  else s.gStress -= 0.5 * dt;
  s.gStress = clamp(s.gStress, 0, 1.6);

  // --- fart ---
  const sa = sinT(s.a);
  const ca = cosT(s.a);
  const damaged = pl.hp && s.hp < pl.hp * 0.35 ? 0.7 : 1; // motorskade
  let thrust = thrustAt(pl, v, s.thr, d) * damaged;
  // raketmotor: bruger brændstof efter gassen, og når det er brugt, er flyet et svævefly
  if (pl.fuel) {
    if (s.fuel > 0) s.fuel = Math.max(0, s.fuel - Math.min(1, s.thr) * dt);
    else thrust = 0;
  }
  const drag = pl.cd0 * v * v * (0.5 + 0.5 * d);
  const induced = pl.indK * (1 + n * n);
  const brake = s.brake ? BRAKE * v * (0.5 + 0.5 * d) : 0;
  const acc = thrust - drag - induced - brake - GRAV * sa;
  s.v = v + acc * dt;
  if (s.v < 8) s.v = 8;

  // --- position ---
  s.vx = s.v * ca;
  s.vy = s.v * sa;
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  s.x -= Math.floor(s.x / WORLD_W) * WORLD_W;
  if (s.y > CEILING) s.y = CEILING;

  if (s.y < 3) {
    s.y = 3;
    s.alive = 0;
    ev |= EV.CRASH;
  }
  return ev;
}
