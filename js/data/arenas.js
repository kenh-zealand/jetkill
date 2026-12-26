// arenas.js – banerne: åben himmel og fem verdener fra hver sin æra med tidstypisk jordforsvar.
//
// Koordinater som i simuleringen: x 0..WORLD_W (2880, går rundt), y er højde over jorden (0).
// Banen er delt i to: venstre halvdel (x < 1440) er spiller 1's land, højre halvdel spiller 2's.
// Fronten ligger ved x = 1440 og ved x = 0 (banen går rundt). Alt herunder beskrives for
// venstre halvdel og spejles automatisk til højre halvdel, så banen er lige fair for begge.
//
//   solid   forhindringer: { r: [x, y, w, h] } rektangel med bunden i y, { c: [x, y, r] } cirkel.
//           k = hvad det er (bruges kun til tegningen). Flyver man ind i dem, styrter man.
//           Skud og missiler stoppes, og de skjuler et fly for søgere og radar.
//   units   jordforsvar: [type, x] eller [type, x, højde] for balloner (typer i data/ground.js)
//   fog     røg: [x, y, w, h]. Fly inde i den er svære at låse på og svære at se
//   heat    varmekilder: [[x, y, styrke]]. IR-missiler kan gå efter dem (brande)
//   center  zoner midt på fronten, som ikke spejles: { fog: [...] }
//   base    flybasen i duel: [x for midten af landingsbanen, banens længde] (spejles til spiller 2)
//   era     tegnestil (render/eras.js); bot: målflyet i flyvetest

import { WORLD_W } from '../sim/flight.js';

const W = WORLD_W;

function mirrorSolid(o) {
  return o.r ? { ...o, r: [W - o.r[0] - o.r[2], o.r[1], o.r[2], o.r[3]] } : { ...o, c: [W - o.c[0], o.c[1], o.c[2]] };
}

/** Byg en bane: spejl venstre halvdel til højre. */
function world(def) {
  const solid = def.solid || [];
  const units = def.units || [];
  const fog = def.fog || [];
  const heat = def.heat || [];
  return {
    ...def,
    solid: [...solid, ...solid.map(mirrorSolid)],
    units: [...units, ...units.map(([k, x, y]) => [k, W - x, y])],
    fog: [...fog, ...fog.map(([x, y, w, h]) => [W - x - w, y, w, h]), ...((def.center && def.center.fog) || [])],
    heat: [...heat, ...heat.map(([x, y, s]) => [W - x, y, s])],
  };
}

export const ARENAS = [
  {
    id: 'sky',
    name: 'ÅBEN HIMMEL',
    sub: 'Ingen forhindringer og intet luftværn. Ren luftkamp.',
    era: 'sky',
    bot: 'f16',
    base: [900, 220],
    solid: [],
    units: [],
  },
  world({
    id: 'ww1',
    name: 'VESTFRONTEN 1917',
    sub: 'Skyttegrave med maskingeværer, luftværn og observationsballoner.',
    era: 'ww1',
    bot: 'dvii',
    base: [940, 180],
    solid: [
      { r: [690, 0, 30, 95], k: 'ruin' },        // sønderskudt kirketårn (ca. 30 m)
    ],
    units: [
      ['mg', 1350], ['mg', 1300], ['mg', 95],
      ['archie', 1040], ['archie', 380],
      ['balloon', 620, 470], ['balloon', 240, 520],
    ],
    center: { fog: [[1350, 0, 180, 150], [2790, 0, 180, 150]] }, // krudtrøg over ingenmandsland
  }),
  world({
    id: 'ww2',
    name: 'NORMANDIET 1944',
    sub: '88 mm flak, let flak og spærreballoner over fabrikken. Byen brænder.',
    era: 'ww2',
    bot: 'bf109',
    base: [900, 200],
    solid: [
      { r: [600, 0, 30, 115], k: 'church' },     // landsbykirke (spiret ca. 35 m)
      { r: [690, 0, 16, 160], k: 'chimney' },    // fabriksskorstene (ca. 50 m)
      { r: [746, 0, 16, 140], k: 'chimney' },
    ],
    units: [
      ['flak88', 1060], ['flak88', 300],
      ['bofors', 1250], ['bofors', 1120], ['bofors', 160],
      ['barrage', 720, 560], ['barrage', 450, 620],
    ],
    fog: [[540, 60, 150, 420]],                  // røg fra den brændende by
    heat: [[600, 40, 1.1]],
  }),
  world({
    id: 'korea',
    name: 'MIG ALLEY 1951',
    sub: 'Sneklædte bjerge. Radarstyret 85 mm luftværn og 37 mm i dalene.',
    era: 'korea',
    bot: 'mig15',
    base: [910, 160],
    solid: [
      { c: [420, -330, 520], k: 'mountain' },    // bjerg (toppen er i højde 190)
      { c: [1250, -160, 230], k: 'mountain' },   // lav ås (toppen er i højde 70)
    ],
    units: [
      ['aaa85', 1030], ['aaa37', 1065], ['aaa37', 1400], ['aaa37', 60],
    ],
  }),
  world({
    id: 'vietnam',
    name: 'VIETNAM 1967',
    sub: 'Jungle og kalkstenstårne. SA-2-raketter, ZPU, 37 mm og skulderraketter.',
    era: 'vietnam',
    bot: 'mig21',
    base: [900, 200],
    solid: [
      { r: [470, 0, 80, 210], k: 'karst' },      // kalkstenstårne
      { r: [1280, 0, 50, 120], k: 'karst' },
    ],
    units: [
      ['sa2', 720], ['zpu', 1360], ['zpu', 110], ['aaa37', 1030], ['aaa37', 330], ['sa7', 1390], ['sa7', 200],
    ],
    fog: [[650, 0, 130, 300]],                   // røg fra napalm
    heat: [[715, 30, 1.4]],
  }),
  world({
    id: 'modern',
    name: 'ØRKENBYEN I DAG',
    sub: 'Højhuse og brændende oliebrønde. TOR-raketter, IGLA og radarkanoner.',
    era: 'modern',
    bot: 'su27',
    base: [900, 220],
    solid: [
      { r: [300, 0, 80, 100], k: 'building' },   // kontorbygning (ca. 30 m)
      { r: [392, 0, 56, 150], k: 'tower' },      // højhus (ca. 50 m)
      { r: [650, 0, 8, 190], k: 'mast' },       // radiomast (ca. 60 m)
    ],
    units: [
      ['tor', 760], ['igla', 1360], ['igla', 180], ['ciws', 1150], ['ciws', 560],
    ],
    fog: [[1230, 120, 180, 520]],                // røg fra oliebrønden
    heat: [[1270, 20, 1.8]],
  }),
];

export function arenaIndex(id) {
  const i = ARENAS.findIndex((a) => a.id === id);
  return i < 0 ? 0 : i;
}
