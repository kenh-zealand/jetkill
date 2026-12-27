// missiles.js – missiltyper. Afstande i px, fart i px/s, vinkler i omgange (1 = 360°).
//
//   kind       'ir' (varmesøgende) eller 'radar' (aktiv radar med midtvejsstyring fra flyet)
//   sarh       radar: halvaktiv – flyets radar skal se målet hele vejen (låsen skal holdes)
//   cone       søgekegle fra flyets næse ved lås (halv vinkel)
//   gimbal     hvor langt missilets egen søger kan se til siden under flugten
//   range      maks. låseafstand mod et fly med signatur 1; minRange: for tæt på til at låse
//   lockTime   sekunder for at låse på et let mål (signatur ≥ 0,7)
//   minSig     svageste signatur søgeren kan låse på
//   allAspect  IR: kan låse forfra (ellers kun bagfra)
//   burn/accel brændetid og acceleration; vmax topfart; drag luftmodstand
//   gLimit     maks. G (drejning = G·60/fart); turnMax øvre grænse i rad/s
//   life       selvdestruktion; vmin: under denne fart falder missilet ned
//   flareRes / chaffRes   modstand mod modtræk (0 = narres altid, 1 = aldrig)
//   active     radar: afstand hvor missilets egen radar tager over
//   trackRate  søgerens maks. sporingshastighed (rad/s): krydser målet hurtigere, mister missilet det
//   prox       nærhedsbrandrør (px); dmg skade ved fuld træffer

export const MISSILES = [
  {
    id: 'aim9m',
    name: 'AIM-9M',
    short: 'IR',
    kind: 'ir',
    cone: 0.075,
    gimbal: 0.14,
    range: 950,
    minRange: 50,
    lockTime: 0.8,
    minSig: 0.12,
    allAspect: true,
    burn: 2.2,
    accel: 520,
    vmax: 760,
    drag: 0.00022,
    gLimit: 28,
    turnMax: 5,
    trackRate: 1.2,
    life: 7,
    vmin: 170,
    flareRes: 0.7,
    chaffRes: 1,
    prox: 5,
    dmg: 90,
  },
  {
    id: 'aim120',
    name: 'AIM-120',
    short: 'RADAR',
    kind: 'radar',
    cone: 0.1,
    gimbal: 0.12,
    range: 1900,
    minRange: 120,
    lockTime: 1.6,
    minSig: 0.25,
    allAspect: true,
    burn: 4,
    accel: 380,
    vmax: 820,
    drag: 0.00016,
    gLimit: 24,
    turnMax: 4,
    trackRate: 1.0,
    life: 12,
    vmin: 190,
    flareRes: 1,
    chaffRes: 0.75,
    active: 550,
    prox: 7,
    dmg: 100,
  },
];

// ---------- flere typer (fase 5) ----------
// Bygget ud fra de to grundtyper ovenfor. Ældre IR-missiler: smal kegle, kun bagfra, svinger dårligt
// og narres let af flares. Moderne IR: bred kegle (hjelmsigte), svinger skarpt og er svære at narre.
const IR = MISSILES[0];
const AR = MISSILES[1];
const SARH = { ...AR, kind: 'radar', sarh: true, active: 0, cone: 0.1, gimbal: 0.12, range: 1700, minRange: 150, lockTime: 1.4, burn: 3.5, accel: 360, vmax: 780, drag: 0.00018, gLimit: 20, turnMax: 3.2, trackRate: 0.9, life: 11, chaffRes: 0.55, prox: 8 };
MISSILES.push(
  { ...IR, id: 'aim9b', name: 'AIM-9B', cone: 0.05, gimbal: 0.09, range: 650, minRange: 80, lockTime: 1.3, minSig: 0.2, allAspect: false, burn: 2, accel: 420, vmax: 640, drag: 0.00026, gLimit: 12, turnMax: 2.5, trackRate: 0.6, life: 6, flareRes: 0.25, dmg: 80 },
  { ...IR, id: 'r3s', name: 'R-3S', cone: 0.05, gimbal: 0.09, range: 620, minRange: 80, lockTime: 1.3, minSig: 0.2, allAspect: false, burn: 2, accel: 420, vmax: 640, drag: 0.00026, gLimit: 12, turnMax: 2.5, trackRate: 0.6, life: 6, flareRes: 0.22, dmg: 80 },
  { ...IR, id: 'magic', name: 'R.550 MAGIC', cone: 0.06, gimbal: 0.12, range: 750, minRange: 60, lockTime: 1.1, minSig: 0.16, allAspect: false, gLimit: 20, turnMax: 3.5, trackRate: 0.9, life: 6, flareRes: 0.4, dmg: 80 },
  { ...IR, id: 'aim9d', name: 'AIM-9D', cone: 0.06, gimbal: 0.11, range: 800, minRange: 70, lockTime: 1.1, minSig: 0.17, allAspect: false, gLimit: 18, turnMax: 3.4, trackRate: 0.85, life: 6, flareRes: 0.35, dmg: 80 },
  { ...IR, id: 'aim9l', name: 'AIM-9L', cone: 0.065, gimbal: 0.13, range: 900, lockTime: 0.9, minSig: 0.14, gLimit: 24, turnMax: 4.2, trackRate: 1.0, flareRes: 0.55, dmg: 85 },
  { ...IR, id: 'r60', name: 'R-60', cone: 0.07, gimbal: 0.14, range: 700, minRange: 40, lockTime: 0.7, minSig: 0.14, gLimit: 30, turnMax: 5, trackRate: 1.2, life: 5, flareRes: 0.45, dmg: 60 },
  { ...IR, id: 'r73', name: 'R-73', cone: 0.2, gimbal: 0.25, range: 950, lockTime: 0.8, gLimit: 32, turnMax: 5.5, trackRate: 1.4, flareRes: 0.7, dmg: 90 },
  { ...IR, id: 'aim9x', name: 'AIM-9X', cone: 0.22, gimbal: 0.28, range: 1000, lockTime: 0.7, gLimit: 40, turnMax: 6.5, trackRate: 1.8, flareRes: 0.88, dmg: 90 },
  { ...SARH, id: 'aim7', name: 'AIM-7', short: 'RADAR' },
  // MiG-23 og MiG-25: sovjetiske radar- og IR-missiler fra 1970'erne
  { ...SARH, id: 'r23', name: 'R-23R', short: 'RADAR', range: 1500, lockTime: 1.5, chaffRes: 0.45, dmg: 95 },
  { ...SARH, id: 'r40r', name: 'R-40R', short: 'RADAR', range: 2300, minRange: 250, lockTime: 1.8, burn: 5, vmax: 850, gLimit: 12, turnMax: 2.2, life: 15, chaffRes: 0.5, prox: 11, dmg: 120 },
  { ...IR, id: 'r40t', name: 'R-40T', cone: 0.06, gimbal: 0.1, range: 1150, minRange: 150, lockTime: 1.2, gLimit: 12, turnMax: 2.4, trackRate: 0.8, flareRes: 0.4, prox: 10, dmg: 110 },
  { ...SARH, id: 'r27', name: 'R-27R', short: 'RADAR', range: 1650, gLimit: 22 },
  { ...SARH, id: 'r530', name: 'R.530', short: 'RADAR', range: 1400, lockTime: 1.7, gLimit: 14, turnMax: 2.6, trackRate: 0.7, chaffRes: 0.4, dmg: 90 },
  { ...AR, id: 'r77', name: 'R-77', gimbal: 0.14, range: 1800, chaffRes: 0.7 },
  // AIM-54 Phoenix (F-14): meget lang rækkevidde og stort sprænghoved, men tung og svinger dårligt mod en jager, der drejer
  { ...AR, id: 'aim54', name: 'AIM-54 PHOENIX', cone: 0.09, gimbal: 0.11, range: 3200, minRange: 300, lockTime: 2.4, burn: 6, accel: 330, vmax: 940, drag: 0.00011, gLimit: 16, turnMax: 2.6, trackRate: 0.8, life: 22, vmin: 200, chaffRes: 0.6, active: 800, prox: 10, dmg: 130 },
  { ...IR, id: 'irist', name: 'IRIS-T', cone: 0.22, gimbal: 0.3, range: 1000, lockTime: 0.7, gLimit: 40, turnMax: 6.5, trackRate: 1.8, flareRes: 0.88, dmg: 90 },
  { ...IR, id: 'r74', name: 'R-74M', cone: 0.22, gimbal: 0.28, range: 1050, lockTime: 0.7, gLimit: 38, turnMax: 6.2, trackRate: 1.7, flareRes: 0.85, dmg: 90 },
  { ...IR, id: 'micair', name: 'MICA IR', cone: 0.2, gimbal: 0.26, range: 1000, lockTime: 0.75, gLimit: 38, turnMax: 6, trackRate: 1.7, flareRes: 0.85, dmg: 90 },
  { ...AR, id: 'micaem', name: 'MICA EM', gimbal: 0.16, range: 1500, chaffRes: 0.72, gLimit: 34, turnMax: 5 },
  // helikoptrenes små luft-til-luft-missiler (skulderraketter på pylon): kort rækkevidde, alle vinkler
  { ...IR, id: 'stinger', name: 'STINGER', cone: 0.1, gimbal: 0.16, range: 620, minRange: 40, lockTime: 0.9, minSig: 0.14, burn: 1.6, accel: 480, vmax: 640, drag: 0.0003, gLimit: 22, turnMax: 4.5, trackRate: 1.2, life: 5, flareRes: 0.5, prox: 4, dmg: 60 },
  { ...IR, id: 'iglav', name: 'IGLA-V', cone: 0.1, gimbal: 0.16, range: 600, minRange: 40, lockTime: 0.9, minSig: 0.14, burn: 1.6, accel: 470, vmax: 630, drag: 0.0003, gLimit: 22, turnMax: 4.5, trackRate: 1.2, life: 5, flareRes: 0.5, prox: 4, dmg: 60 },
  { ...IR, id: 'aim9h', name: 'AIM-9 (HELI)', cone: 0.065, gimbal: 0.13, range: 800, lockTime: 1.0, minSig: 0.14, gLimit: 22, turnMax: 4, trackRate: 1.0, flareRes: 0.5, dmg: 80 },
);

// ---------- jordforsvarets missiler (fase 6: æraverdenerne) ----------
// gnd: affyres fra jorden. Radar-SAM styres af stationens radar (halvaktiv: stationen skal se målet,
// og bliver stationen skudt i stykker, mister missilet målet).
MISSILES.push(
  { ...SARH, id: 'sa2', name: 'SA-2 GUIDELINE', short: 'SAM', gnd: true, burn: 5, accel: 260, vmax: 720, drag: 0.00012, gLimit: 9, turnMax: 1.8, trackRate: 0.6, life: 14, vmin: 150, gimbal: 0.2, chaffRes: 0.35, prox: 22, dmg: 60 },
  { ...SARH, id: 'tor', name: 'SA-15 TOR', short: 'SAM', gnd: true, burn: 3, accel: 420, vmax: 760, drag: 0.00018, gLimit: 26, turnMax: 4.5, trackRate: 1.2, life: 9, vmin: 160, gimbal: 0.22, chaffRes: 0.55, prox: 10, dmg: 47.5 },
  { ...IR, id: 'strela', name: 'SA-7 STRELA', short: 'IR', gnd: true, cone: 0.1, gimbal: 0.1, allAspect: false, minSig: 0.18, burn: 1.8, accel: 380, vmax: 560, drag: 0.0003, gLimit: 12, turnMax: 2.6, trackRate: 0.7, life: 6, vmin: 140, flareRes: 0.2, prox: 4, dmg: 27.5 },
  { ...IR, id: 'igla', name: 'SA-18 IGLA', short: 'IR', gnd: true, cone: 0.12, gimbal: 0.15, minSig: 0.14, burn: 1.8, accel: 460, vmax: 640, drag: 0.0003, gLimit: 22, turnMax: 4.2, trackRate: 1.1, life: 6, vmin: 150, flareRes: 0.55, prox: 4, dmg: 32.5 },
);

// ---------- våben mod jordmål (missionerne) ----------
// kind 'bomb'   frit fald: slip ved tryk (hold = en ny hvert 0,3 s). blast: sprængradius, dmg: skade i midten
// kind 'rocket' ustyrede raketter: hold = salve (en hvert 0,12 s), flyver lige ud fra næsen
// kind 'arm'    antiradarmissil (Iron Hand): låser kun på radarer (SAM-stationer, radarstyret luftværn)
// kind 'atgm'   panserværnsmissil fra helikopter: låser på alle køretøjer og stillinger
// Alle sprænger mod jordmål med blast-radius. De kan ikke ramme fly.
const AG = { flareRes: 1, chaffRes: 1, allAspect: true, minSig: 0, minRange: 60, trackRate: 3, gimbal: 0.2, drag: 0.0002, vmin: 60, prox: 6 };
MISSILES.push(
  { ...AG, id: 'bomb_s', name: 'COOPER 20 LB', short: 'BOMBE', kind: 'bomb', blast: 22, dmg: 50, life: 25, burn: 0, accel: 0, vmax: 900 },
  { ...AG, id: 'bomb', name: 'SC 250', short: 'BOMBE', kind: 'bomb', blast: 34, dmg: 90, life: 25, burn: 0, accel: 0, vmax: 900 },
  { ...AG, id: 'fab100', name: 'FAB-100 BOMBE', short: 'BOMBE', kind: 'bomb', blast: 26, dmg: 70, life: 25, burn: 0, accel: 0, vmax: 900 },
  { ...AG, id: 'gp500', name: '500 LB BOMBE', short: 'BOMBE', kind: 'bomb', blast: 36, dmg: 95, life: 25, burn: 0, accel: 0, vmax: 900 },
  { ...AG, id: 'jp60', name: '60 KG BOMBE', short: 'BOMBE', kind: 'bomb', blast: 24, dmg: 55, life: 25, burn: 0, accel: 0, vmax: 900 },
  { ...AG, id: 'b250', name: '250 KG BOMBE', short: 'BOMBE', kind: 'bomb', blast: 34, dmg: 90, life: 25, burn: 0, accel: 0, vmax: 900 },
  { ...AG, id: 'gbu12', name: 'GBU-12 LASERBOMBE', short: 'BOMBE', kind: 'bomb', blast: 34, dmg: 110, life: 25, burn: 0, accel: 0, vmax: 900 },
  { ...AG, id: 'gbu27', name: 'GBU-27 LASERBOMBE', short: 'BOMBE', kind: 'bomb', blast: 42, dmg: 140, life: 25, burn: 0, accel: 0, vmax: 900 },
  { ...AG, id: 'jdam', name: 'GBU-32 JDAM', short: 'BOMBE', kind: 'bomb', blast: 40, dmg: 120, life: 25, burn: 0, accel: 0, vmax: 900 },
  { ...AG, id: 'mk82', name: 'MK 82 BOMBE', short: 'BOMBE', kind: 'bomb', blast: 38, dmg: 100, life: 25, burn: 0, accel: 0, vmax: 900 },
  { ...AG, id: 'rkt', name: '70 MM RAKETTER', short: 'RAKET', kind: 'rocket', air: 5, blast: 16, dmg: 32, life: 3.5, burn: 0.7, accel: 650, vmax: 720, gLimit: 0, turnMax: 0 },
  // ustyrede raketter til flyene (vælges som våben i flyvalget). air: træfafstand mod fly (direkte træf / tidsrør),
  // rate: sekunder mellem raketterne i en salve. De rammer både fly og jordmål.
  { ...AG, id: 'rs82', name: 'RS-82', short: 'RAKET', kind: 'rocket', air: 6, rate: 0.25, blast: 12, dmg: 35, life: 3, burn: 0.8, accel: 520, vmax: 600, gLimit: 0, turnMax: 0 },
  { ...AG, id: 'wgr21', name: 'WFR.GR. 21', short: 'RAKET', kind: 'rocket', air: 18, rate: 0.45, blast: 26, dmg: 85, life: 4, burn: 1.0, accel: 300, vmax: 380, gLimit: 0, turnMax: 0 },
  { ...AG, id: 'r4m', name: 'R4M ORKAN', short: 'RAKET', kind: 'rocket', air: 7, rate: 0.05, blast: 10, dmg: 40, life: 3, burn: 0.8, accel: 600, vmax: 640, gLimit: 0, turnMax: 0 },
  { ...AG, id: 'hvar', name: 'HVAR 127 MM', short: 'RAKET', kind: 'rocket', air: 5, rate: 0.25, blast: 20, dmg: 60, life: 3.5, burn: 0.9, accel: 620, vmax: 700, gLimit: 0, turnMax: 0 },
  { ...AG, id: 'rp3', name: 'RP-3 60 LB', short: 'RAKET', kind: 'rocket', air: 5, rate: 0.25, blast: 22, dmg: 70, life: 3.5, burn: 0.9, accel: 460, vmax: 520, gLimit: 0, turnMax: 0 },
  { ...AG, id: 's5', name: 'S-5 57 MM', short: 'RAKET', kind: 'rocket', air: 5, rate: 0.06, blast: 12, dmg: 30, life: 3, burn: 0.7, accel: 650, vmax: 700, gLimit: 0, turnMax: 0 },
  { ...AG, id: 'sneb', name: 'SNEB 68 MM', short: 'RAKET', kind: 'rocket', air: 5, rate: 0.06, blast: 12, dmg: 32, life: 3, burn: 0.7, accel: 680, vmax: 720, gLimit: 0, turnMax: 0 },
  { ...AG, id: 'zuni', name: 'ZUNI 127 MM', short: 'RAKET', kind: 'rocket', air: 5, rate: 0.2, blast: 22, dmg: 65, life: 3.5, burn: 0.9, accel: 700, vmax: 760, gLimit: 0, turnMax: 0 },
  { ...AG, id: 's8', name: 'S-8 80 MM', short: 'RAKET', kind: 'rocket', air: 6, rate: 0.07, blast: 16, dmg: 42, life: 3.5, burn: 0.8, accel: 700, vmax: 760, gLimit: 0, turnMax: 0 },
  { ...AG, id: 'shrike', name: 'SHRIKE', short: 'ARM', kind: 'arm', cone: 0.09, range: 1500, lockTime: 1.6, burn: 3, accel: 330, vmax: 720, gLimit: 12, turnMax: 2.6, life: 12, prox: 12, blast: 24, dmg: 90 },
  { ...AG, id: 'alarm', name: 'ALARM', short: 'ARM', kind: 'arm', cone: 0.16, range: 1900, lockTime: 1.0, burn: 4, accel: 400, vmax: 820, gLimit: 18, turnMax: 3.5, life: 13, prox: 12, blast: 26, dmg: 100 },
  { ...AG, id: 'harm', name: 'HARM', short: 'ARM', kind: 'arm', cone: 0.16, range: 2100, lockTime: 1.0, burn: 4, accel: 420, vmax: 860, gLimit: 18, turnMax: 3.5, life: 13, prox: 12, blast: 26, dmg: 100 },
  { ...AG, id: 'tow', name: 'TOW', short: 'PV', kind: 'atgm', cone: 0.07, range: 850, lockTime: 1.2, burn: 1.5, accel: 320, vmax: 380, gLimit: 10, turnMax: 2.6, life: 7, blast: 14, dmg: 75 },
  { ...AG, id: 'shturm', name: 'SHTURM', short: 'PV', kind: 'atgm', cone: 0.07, range: 950, lockTime: 1.1, burn: 1.8, accel: 360, vmax: 430, gLimit: 10, turnMax: 2.6, life: 7, blast: 14, dmg: 75 },
  // AGM-65 Maverick: tv-/IR-styret missil mod kampvogne og stillinger (A-10's hovedvåben mod panser)
  { ...AG, id: 'agm65', name: 'AGM-65 MAVERICK', short: 'AGM', kind: 'atgm', cone: 0.12, range: 1400, lockTime: 1.0, burn: 2.5, accel: 420, vmax: 520, gLimit: 12, turnMax: 2.8, life: 10, blast: 22, dmg: 110 },
  { ...AG, id: 'hellfire', name: 'HELLFIRE', short: 'PV', kind: 'atgm', cone: 0.1, range: 1100, lockTime: 0.8, burn: 2, accel: 420, vmax: 480, gLimit: 14, turnMax: 3.2, life: 8, blast: 16, dmg: 85 },
  { ...AG, id: 'vikhr', name: 'VIKHR', short: 'PV', kind: 'atgm', cone: 0.09, range: 1150, lockTime: 0.9, burn: 2, accel: 450, vmax: 520, gLimit: 14, turnMax: 3.2, life: 8, blast: 16, dmg: 85 },
);

/** Våben mod jordmål (bomber, raketter, antiradar- og panserværnsmissiler). */
export const isGroundWeapon = (def) => def.kind === 'bomb' || def.kind === 'rocket' || def.kind === 'arm' || def.kind === 'atgm';

export const missileIndex = (id) => MISSILES.findIndex((m) => m.id === id);
