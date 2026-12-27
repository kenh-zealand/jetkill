// ground.js – jordforsvar: maskingeværer, luftværn (flak), SAM-stationer og balloner.
//
// Hver enhed tilhører den side af banen, den står på: x < WORLD_W/2 er spiller 1's side (side 0),
// resten er spiller 2's (side 1). En enhed skyder kun på modstanderen og kan selv skydes i stykker.
//
//   wpn      'gun' (sporlys), 'flak' (granat med tidsrør, der springer ved målet), 'sam' (missil) eller null
//   range    rækkevidde (px); minAlt: målet skal være mindst så højt oppe; maxAlt: kanonerne når ikke højere op
//   rate     skud pr. s (gun); burst: [tid med ild, pause] i sekunder
//   speed    projektilets fart; dmg skade; spread/aimErr: spredning og sigtefejl (omgange)
//   reload   s mellem granater/missiler; burstR: flakgranatens sprængradius; err: fejl i tidsrøret (andel)
//   missile  missiltype (data/missiles.js); lockTime: s for at låse
//   radar    radarstyret: målet hører det på sin radaradvarsel og kan bryde låsen med chaff/notch
//   hp       hvor meget skade den tåler; r: træfzone; h: højde (her sidder kanonen)
//   alt      ballon: hænger i højden y (fra banens data). cable: spærreballon med wire ned til jorden

export const UNIT_TYPES = [
  // 1. verdenskrig
  { id: 'mg', name: 'MASKINGEVÆR', wpn: 'gun', range: 400, maxAlt: 280, rate: 5, speed: 330, dmg: 0.75, spread: 0.016, aimErr: 0.025, burst: [1.0, 1.8], hp: 20, r: 8, h: 6 },
  { id: 'archie', name: 'LUFTVÆRNSKANON', wpn: 'flak', range: 950, minAlt: 120, reload: 2.4, speed: 320, burstR: 34, dmg: 9, err: 0.14, hp: 35, r: 10, h: 8 },
  { id: 'balloon', name: 'OBSERVATIONSBALLON', wpn: null, hp: 22, r: 15, h: 0, alt: true },
  // 2. verdenskrig
  { id: 'flak88', name: '88 MM FLAK', wpn: 'flak', range: 1350, minAlt: 200, reload: 2.0, speed: 470, burstR: 44, dmg: 11.25, err: 0.1, hp: 55, r: 11, h: 9 },
  { id: 'bofors', name: '40 MM LET FLAK', wpn: 'gun', range: 680, maxAlt: 520, rate: 1.6, speed: 420, dmg: 2.75, spread: 0.008, aimErr: 0.012, hp: 35, r: 9, h: 7 },
  { id: 'barrage', name: 'SPÆRREBALLON', wpn: null, hp: 18, r: 13, h: 0, alt: true, cable: true },
  // Korea og Vietnam
  { id: 'aaa37', name: '37 MM LUFTVÆRN', wpn: 'gun', range: 720, maxAlt: 560, rate: 1.7, speed: 440, dmg: 2.75, spread: 0.008, aimErr: 0.012, hp: 35, r: 9, h: 7 },
  { id: 'aaa85', name: '85 MM RADARSTYRET', wpn: 'flak', radar: true, range: 1500, minAlt: 220, reload: 2.2, speed: 520, burstR: 42, dmg: 11.25, err: 0.07, hp: 55, r: 11, h: 9 },
  { id: 'zpu', name: 'ZPU-4 14,5 MM', wpn: 'gun', range: 520, maxAlt: 400, rate: 7, speed: 380, dmg: 1, spread: 0.018, aimErr: 0.024, burst: [0.9, 1.6], hp: 25, r: 9, h: 6 },
  { id: 'sa2', name: 'SA-2 SAM-STATION', wpn: 'sam', missile: 'sa2', radar: true, range: 1300, minAlt: 180, reload: 9, lockTime: 2.2, hp: 50, r: 14, h: 10 },
  { id: 'sa7', name: 'SA-7 STRELA', wpn: 'sam', missile: 'strela', range: 650, reload: 8, lockTime: 1.5, hp: 12, r: 6, h: 6 },
  // moderne
  { id: 'shilka', armor: true, name: 'ZSU-23-4 SHILKA', wpn: 'gun', radar: true, range: 650, maxAlt: 480, rate: 8, speed: 470, dmg: 1, spread: 0.008, aimErr: 0.007, burst: [0.8, 1.8], hp: 45, r: 11, h: 8 },
  { id: 'tor', armor: true, name: 'SA-15 TOR', wpn: 'sam', missile: 'tor', radar: true, range: 1400, minAlt: 30, reload: 6, lockTime: 1.4, hp: 50, r: 12, h: 9 },
  { id: 'igla', name: 'SA-18 IGLA', wpn: 'sam', missile: 'igla', range: 720, reload: 7, lockTime: 1.2, hp: 12, r: 6, h: 6 },
  { id: 'ciws', armor: true, name: '30 MM KANONVOGN', wpn: 'gun', radar: true, range: 720, maxAlt: 520, rate: 9, speed: 520, dmg: 1.25, spread: 0.007, aimErr: 0.007, burst: [0.7, 1.9], hp: 45, r: 11, h: 8 },
  // missionernes mål (skyder ikke). tgt: tegnes med markering, når det er et missionsmål
  { id: 'radar', name: 'RADAR', wpn: 'radar', radar: true, range: 2200, hp: 35, r: 10, h: 12 },
  { id: 'depot', name: 'BRÆNDSTOFDEPOT', wpn: null, hp: 60, r: 14, h: 0 },
  { id: 'ammo', name: 'AMMUNITIONSLAGER', wpn: null, hp: 50, r: 13, h: 0 },
  { id: 'hq', armor: true, name: 'BASE', wpn: null, hp: 140, r: 16, h: 0 },
  { id: 'truck', name: 'LASTBIL', wpn: null, hp: 22, r: 8, h: 0 },
  { id: 'tank', armor: true, name: 'KAMPVOGN', wpn: null, hp: 45, r: 9, h: 0 },
  { id: 'pilot', name: 'NEDSKUDT PILOT', wpn: null, hp: 1, r: 5, h: 0, noHit: true },
  { id: 'pad', name: 'LANDINGSPLADS', wpn: null, hp: 1, r: 18, h: 0, noHit: true },
];

export const unitIndex = (id) => UNIT_TYPES.findIndex((u) => u.id === id);
