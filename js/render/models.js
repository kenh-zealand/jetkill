// models.js – flyenes form i meter (omtrentlige rigtige mål), til 3D-pixelmodellerne i model3d.js.
//
// x måles fra næsen og bagud, y ud langs højre vinge, z op (i forhold til kroppens midte).
// body:   { len, r (halv bredde), h (halv højde), nose, noseL, tailL, tailZ, tailW, nozzle, cowl, noseCol }
// wings:  [{ x (forkantens rod), z (-1 = lavvinge, 1 = højvinge), zAbs, dih (grader), pts: [[s, forkant, korde, dz?], ...] }]
// ht/can: haleplan og canards (som vinger); vt: halefinner { x, y, cant, z, pts: [[højde, forkant, korde], ...] }
// eng:    motorgondoler [x, længde, radius, y, z, 'p' propel / 'j' udstødning / 'i' indtag, propelradius]
// pods:   ekstra kropsdele [x, længde, halv bredde, y, z, halv højde, farve]
// canopy: [x, længde, højde, bredde?, farve?]
// col:    [overside, underside] (bogstaver fra paletten); mark: kendingsmærke

/** Lige eller pilformet vinge: spænd, rodkorde, tipkorde, forkantens forskydning ved tippen. */
const T = (span, cr, ct, sweep, s0 = 0) => [[s0, 0, cr], [span, sweep, ct]];
/** Elliptisk vinge (Spitfire). */
const E = (span, cr) => [0, 0.35, 0.6, 0.8, 0.93, 1].map((f) => {
  const c = Math.max(cr * 0.18, cr * Math.sqrt(1 - f * f));
  return [span * f, (cr - c) * 0.3, c];
});

// fælles for en-motorede propelfly fra 2. verdenskrig
const ww2 = (len, r, h, nose = 'prop') => ({ len, r, h, nose, noseL: 0.2, tailL: 0.42, tailZ: 0.25 });

export const MODELS = {
  // ---------------------------------------------------------------- 1. verdenskrig
  camel: {
    body: { len: 5.7, r: 0.48, h: 0.55, nose: 'radial', cowl: 'u', noseL: 0.15, tailL: 0.5, tailZ: 0.3 },
    wings: [
      { x: 1.0, zAbs: 1.15, pts: T(4.25, 1.45, 1.45, 0.05) },
      { x: 1.15, zAbs: -0.6, dih: 5, pts: T(4.25, 1.45, 1.45, 0.05) },
    ],
    struts: [[1.7, 1.2, -0.55, 1.15], [1.7, 3.6, -0.3, 1.15]],
    ht: { x: 4.85, z: 0.2, pts: T(1.5, 0.85, 0.65, 0.12) },
    vt: [{ x: 4.95, pts: [[0, 0, 0.75], [0.85, 0.25, 0.45]] }],
    gear: [[1.3, 0.75, null, 0.32]],
    canopy: [[1.9, 0.5, 0.2, 0.3, 'H']],
    prop: 1.3, col: ['v', 's'], mark: 'gb1', markX: 3.6,
  },
  dr1: {
    body: { len: 5.8, r: 0.48, h: 0.55, nose: 'radial', cowl: 'R', noseL: 0.15, tailL: 0.5, tailZ: 0.3 },
    wings: [
      { x: 1.1, zAbs: 1.35, pts: T(3.6, 1.0, 1.0, 0) },
      { x: 1.1, zAbs: 0.45, pts: T(3.4, 1.0, 1.0, 0) },
      { x: 1.15, zAbs: -0.6, pts: T(3.2, 1.0, 1.0, 0) },
    ],
    struts: [[1.6, 2.6, -0.6, 1.35]],
    ht: { x: 5.1, z: 0.2, pts: T(1.4, 0.8, 0.5, 0.15) },
    vt: [{ x: 5.0, pts: [[0, 0, 0.8], [0.9, 0.2, 0.55]] }],
    gear: [[1.2, 0.75, null, 0.3]],
    canopy: [[2.0, 0.5, 0.2, 0.3, 'H']],
    prop: 1.3, col: ['R', 'R'], mark: 'de', markX: 4.0,
  },
  spad: {
    body: { len: 6.25, r: 0.5, h: 0.6, nose: 'radial', cowl: 's', noseL: 0.18, tailL: 0.48, tailZ: 0.3 },
    wings: [
      { x: 1.2, zAbs: 1.2, pts: T(4.05, 1.5, 1.5, 0) },
      { x: 1.3, zAbs: -0.6, dih: 3, pts: T(3.9, 1.4, 1.4, 0) },
    ],
    struts: [[1.9, 1.9, -0.5, 1.2], [1.9, 3.4, -0.35, 1.2]],
    ht: { x: 5.3, z: 0.2, pts: T(1.5, 0.9, 0.6, 0.15) },
    vt: [{ x: 5.3, pts: [[0, 0, 0.9], [0.9, 0.3, 0.5]] }],
    gear: [[1.4, 0.75, null, 0.33]],
    canopy: [[2.2, 0.5, 0.2, 0.3, 'H']],
    prop: 1.3, col: ['s', 's'], mark: 'fr', markX: 4.0,
  },
  dvii: {
    body: { len: 7.0, r: 0.5, h: 0.65, nose: 'blunt', noseCol: 'H', noseL: 0.2, tailL: 0.48, tailZ: 0.3, tailW: 0.18 },
    wings: [
      { x: 1.4, zAbs: 1.3, pts: T(4.45, 1.7, 1.6, 0.1) },
      { x: 1.6, zAbs: -0.65, dih: 3, pts: T(4.0, 1.4, 1.3, 0.1) },
    ],
    struts: [[2.2, 1.8, -0.5, 1.3], [2.2, 3.6, -0.3, 1.3]],
    ht: { x: 6.0, z: 0.2, pts: T(1.6, 0.9, 0.6, 0.2) },
    vt: [{ x: 6.0, pts: [[0, 0, 0.9], [0.9, 0.3, 0.6]] }],
    gear: [[1.5, 0.8, null, 0.35]],
    canopy: [[2.6, 0.5, 0.2, 0.3, 'H']],
    prop: 1.4, col: ['v', 'q'], mark: 'de', markX: 4.6,
  },

  // ---------------------------------------------------------------- 1930'erne og 2. verdenskrig
  i16: {
    body: { len: 6.1, r: 0.68, h: 0.72, nose: 'radial', cowl: 'q', noseL: 0.18, tailL: 0.5, tailZ: 0.2 },
    wings: [{ x: 1.6, z: -0.7, dih: 5, pts: T(4.5, 2.2, 1.1, 0.45) }],
    ht: { x: 5.3, z: 0.1, pts: T(1.7, 1.0, 0.6, 0.2) },
    vt: [{ x: 5.1, pts: [[0, 0, 1.0], [1.0, 0.3, 0.6]] }],
    canopy: [[2.6, 0.9, 0.38]],
    prop: 1.4, col: ['q', 'C'], mark: 'su',
  },
  spitfire: {
    // sideprofil aflæst fra treplanstegning: lang, slank næse, lige ryg, bunden stiger mod halen
    body: { len: 9.12, prof: [
      [0, 0.02, -0.1, 0.06, 'H'], [0.45, 0.32, -0.38, 0.33, 'H'], [0.6, 0.36, -0.45, 0.36], [1.6, 0.48, -0.58, 0.42],
      [2.6, 0.56, -0.68, 0.44], [3.4, 0.6, -0.72, 0.45], [4.6, 0.58, -0.66, 0.42], [5.8, 0.52, -0.42, 0.34],
      [7.2, 0.46, -0.12, 0.22], [8.4, 0.42, 0.12, 0.12], [9.12, 0.38, 0.26, 0.05]] },
    wings: [{ x: 2.45, z: -0.8, dih: 6, pts: E(5.6, 2.55) }],
    ht: { x: 8.15, z: 0.25, pts: E(1.65, 1.05) },
    vt: [{ x: 7.85, z: 0.42, pts: [[0, 0, 1.25], [0.7, 0.2, 1.0], [1.15, 0.55, 0.6], [1.35, 0.85, 0.25]] }],
    pods: [[3.6, 1.6, 0.18, 1.2, -0.85, 0.18, 'G']],
    canopy: [[3.55, 1.7, 0.42]],
    prop: 1.5, col: ['N', 'g'], mark: 'gb',
  },

  bf109: {
    // kantet, lav overdækning i flugt med ryggen; højt anbragt haleplan med stræbere
    body: { len: 8.95, prof: [
      [0, 0, -0.1, 0.06, 'w'], [0.4, 0.3, -0.36, 0.3, 'w'], [0.55, 0.34, -0.42, 0.34], [1.5, 0.44, -0.6, 0.4],
      [2.5, 0.5, -0.68, 0.42], [3.3, 0.52, -0.66, 0.42], [4.4, 0.5, -0.55, 0.38], [5.8, 0.45, -0.32, 0.28],
      [7.4, 0.4, -0.02, 0.16], [8.5, 0.38, 0.16, 0.08], [8.95, 0.36, 0.24, 0.04]] },
    wings: [{ x: 2.6, z: -0.85, dih: 6, pts: T(4.95, 2.0, 1.05, 0.45) }],
    ht: { x: 7.95, zAbs: 0.75, pts: T(1.5, 0.9, 0.5, 0.25) },
    vt: [{ x: 7.75, z: 0.38, pts: [[0, 0, 1.15], [0.85, 0.25, 0.8], [1.1, 0.45, 0.45]] }],
    canopy: [[3.0, 1.55, 0.34]],
    prop: 1.5, spinner: 'w', col: ['G', 'g'], mark: 'de',
  },

  fw190: {
    // stor rund stjernemotor, kroppen holder højden langt tilbage
    body: { len: 9.0, prof: [
      [0, 0.05, -0.15, 0.08, 'y'], [0.35, 0.36, -0.4, 0.36, 'y'], [0.45, 0.6, -0.62, 0.62, 'H'], [1.2, 0.64, -0.66, 0.64, 'G'],
      [2.4, 0.64, -0.7, 0.58], [3.6, 0.62, -0.64, 0.52], [4.6, 0.6, -0.52, 0.45], [6.0, 0.54, -0.3, 0.32],
      [7.6, 0.48, 0, 0.18], [8.6, 0.45, 0.18, 0.08], [9.0, 0.42, 0.28, 0.04]] },
    wings: [{ x: 2.4, z: -0.85, dih: 6, pts: T(5.25, 2.2, 1.15, 0.3) }],
    ht: { x: 8.1, z: 0.3, pts: T(1.7, 1.0, 0.6, 0.25) },
    vt: [{ x: 7.55, z: 0.47, pts: [[0, 0, 1.3], [1.1, 0.55, 0.8], [1.3, 0.8, 0.4]] }],
    canopy: [[3.7, 1.6, 0.44]],
    prop: 1.6, spinner: 'y', col: ['G', 'g'], mark: 'de',
  },

  p51: {
    // boblecockpit, dyb krop med køler-indtag under bugen, høj finne med lille rygfinne
    body: { len: 9.83, prof: [
      [0, 0, -0.12, 0.06, 'r'], [0.45, 0.3, -0.38, 0.32, 'r'], [0.55, 0.36, -0.44, 0.36], [1.6, 0.52, -0.6, 0.42],
      [2.8, 0.6, -0.74, 0.44], [3.8, 0.62, -0.86, 0.44], [4.8, 0.6, -0.95, 0.42], [5.9, 0.54, -0.92, 0.36],
      [6.5, 0.5, -0.55, 0.28], [7.8, 0.44, -0.1, 0.18], [9.0, 0.42, 0.2, 0.08], [9.83, 0.4, 0.3, 0.04]] },
    // kølerindtaget under bugen er bygget ind i profilen (bugen holder dybden bag vingen og går så stejlt op)
    wings: [{ x: 2.8, z: -0.85, dih: 5, pts: T(5.65, 2.6, 1.25, 0.25) }],
    ht: { x: 8.6, z: 0.1, pts: T(2.0, 1.1, 0.6, 0.3) },
    vt: [{ x: 8.0, z: 0.44, pts: [[0, 0, 1.8], [0.35, 0.15, 1.65], [1.5, 0.6, 0.9]] }],
    canopy: [[3.55, 1.9, 0.5, 0, 'c', 'b']],
    prop: 1.7, spinner: 'r', col: ['u', 'u'], mark: 'usold',
  },

  p47: {
    // tyk og dyb krop med stor stjernemotor og høj ryg bag cockpittet (razorback)
    body: { len: 11.0, prof: [
      [0, 0.1, -0.2, 0.1, 'H'], [0.4, 0.7, -0.72, 0.72, 'H'], [0.6, 0.74, -0.78, 0.76, 'v'], [1.6, 0.8, -0.86, 0.76],
      [3.2, 0.86, -0.96, 0.7], [4.6, 0.9, -0.9, 0.62], [6.2, 0.82, -0.6, 0.48], [8.0, 0.7, -0.2, 0.3],
      [9.6, 0.62, 0.1, 0.14], [11.0, 0.56, 0.3, 0.05]] },
    wings: [{ x: 3.0, z: -0.8, dih: 5, pts: E(6.2, 2.9) }],
    ht: { x: 9.6, z: 0.2, pts: T(2.1, 1.3, 0.7, 0.3) },
    vt: [{ x: 9.2, z: 0.6, pts: [[0, 0, 1.75], [1.55, 0.7, 0.75]] }],
    canopy: [[3.8, 1.7, 0.42]],
    prop: 1.85, spinner: 'w', col: ['v', 'g'], mark: 'usold',
  },

  zero: {
    body: { ...ww2(9.1, 0.55, 0.65, 'radial'), cowl: 'H' },
    wings: [{ x: 2.5, z: -0.7, dih: 6, pts: [[0, 0, 2.4], [5.2, 0.45, 1.35], [6.0, 0.8, 0.7]] }],
    ht: { x: 8.0, z: 0.1, pts: T(1.9, 1.0, 0.55, 0.3) },
    vt: [{ x: 7.9, pts: [[0, 0, 1.15], [1.2, 0.55, 0.6]] }],
    canopy: [[3.3, 2.4, 0.46]],
    prop: 1.45, col: ['p', 'p'], mark: 'jp',
  },
  yak3: {
    body: ww2(8.5, 0.5, 0.68),
    wings: [{ x: 2.4, z: -0.75, dih: 6, pts: T(4.6, 2.1, 1.1, 0.3) }],
    ht: { x: 7.5, z: 0.15, pts: T(1.6, 1.0, 0.55, 0.25) },
    vt: [{ x: 7.4, pts: [[0, 0, 1.1], [1.2, 0.45, 0.6]] }],
    canopy: [[3.4, 1.5, 0.42, 0, 'c', 'b']],
    prop: 1.5, col: ['g', 'u'], mark: 'su',
  },
  il2: {
    body: { ...ww2(11.6, 0.62, 0.8), noseL: 0.24 },
    wings: [{ x: 3.4, z: -0.8, dih: 5, pts: [[0, 0, 2.9], [2.0, 0.15, 2.7], [7.3, 1.1, 1.3]] }],
    ht: { x: 10.2, z: 0.15, pts: T(2.1, 1.3, 0.7, 0.35) },
    vt: [{ x: 10.0, pts: [[0, 0, 1.35], [1.45, 0.6, 0.65]] }],
    canopy: [[3.4, 2.4, 0.52]],
    prop: 1.8, col: ['v', 'C'], mark: 'su',
  },
  hs129: {
    body: { len: 9.75, r: 0.55, h: 0.7, nose: 'blunt', noseL: 0.18, tailL: 0.4, tailZ: 0.2, tailW: 0.18 },
    wings: [{ x: 3.2, z: -0.25, dih: 4, pts: T(7.1, 2.4, 1.1, 0.4) }],
    eng: [[2.4, 3.4, 0.55, 2.0, -0.1, 'p', 1.25]],
    pods: [[-1.2, 5.6, 0.1, 0, -0.95, 0.1, 'H'], [3.2, 2.6, 0.3, 0, -0.85, 0.3, 'G']],
    ht: { x: 8.7, z: 0.2, pts: T(2.4, 1.2, 0.7, 0.25) },
    vt: [{ x: 8.5, pts: [[0, 0, 1.25], [1.35, 0.5, 0.65]] }],
    canopy: [[1.2, 1.5, 0.38]],
    spinner: 'y', col: ['G', 'g'], mark: 'de',
  },
  me110: {
    body: { len: 12.3, r: 0.55, h: 0.7, nose: 'blunt', noseL: 0.15, tailL: 0.42, tailZ: 0.15, tailW: 0.2 },
    wings: [{ x: 3.8, z: -0.5, dih: 5, pts: T(8.15, 2.8, 1.2, 0.5) }],
    eng: [[3.0, 3.6, 0.55, 2.1, -0.15, 'p', 1.5]],
    ht: { x: 11.0, z: 0.3, pts: T(2.6, 1.3, 1.1, 0.1) },
    vt: [{ x: 11.0, y: 2.55, z: -0.85, pts: [[0, 0.15, 1.0], [0.9, 0, 1.25], [2.0, 0.2, 0.9]] }],
    canopy: [[2.5, 4.6, 0.5]],
    spinner: 'w', col: ['G', 'g'], mark: 'de',
  },
  ju87: {
    // dyb krop, køler under næsen, lang glasoverdækning, kantet hale og måge-vinge med hjulskærme
    body: { len: 11.1, prof: [
      [0, 0, -0.15, 0.08, 'H'], [0.4, 0.32, -0.42, 0.35, 'H'], [0.55, 0.4, -0.5, 0.42], [1.8, 0.52, -0.85, 0.5],
      [3.4, 0.62, -0.9, 0.55], [5.0, 0.62, -0.75, 0.5], [6.6, 0.55, -0.45, 0.38], [8.4, 0.5, -0.05, 0.22],
      [10.0, 0.5, 0.2, 0.1], [11.1, 0.5, 0.32, 0.05]] },
    pods: [[0.9, 1.3, 0.3, 0, -0.95, 0.3, 'H']],
    wings: [{ x: 3.3, z: -0.8, pts: [[0, 0, 2.5, 0], [2.2, 0.15, 2.3, -0.7], [6.9, 0.95, 1.35, 0.15]] }],
    gear: [[3.1, 1.95, -0.95, 0.38, 'G']],
    ht: { x: 9.7, z: 0.25, pts: T(2.5, 1.3, 0.8, 0.2) },
    vt: [{ x: 9.35, z: 0.5, pts: [[0, 0, 1.55], [1.25, 0.45, 1.05], [1.55, 0.7, 0.65]] }],
    canopy: [[3.2, 3.6, 0.52]],
    prop: 1.7, col: ['q', 'C'], mark: 'de',
  },

  he111: {
    body: { len: 16.4, r: 0.85, h: 0.95, nose: 'glass', noseL: 0.17, tailL: 0.42, tailZ: 0.15, tailW: 0.18 },
    wings: [{ x: 4.6, z: -0.5, dih: 4, pts: [[0, 0, 4.6], [4.0, 0.5, 4.2], [11.3, 1.9, 1.6]] }],
    eng: [[3.9, 4.0, 0.65, 2.8, -0.2, 'p', 1.75]],
    ht: { x: 14.4, z: 0.15, pts: E(3.6, 1.9) },
    vt: [{ x: 14.2, pts: [[0, 0, 2.0], [2.1, 0.9, 0.95]] }],
    canopy: [[7.6, 1.3, 0.38]],
    col: ['q', 'C'], mark: 'de',
  },
  b17: {
    body: { len: 22.7, r: 1.15, h: 1.25, nose: 'glass', noseL: 0.12, tailL: 0.42, tailZ: 0.25, tailW: 0.16 },
    wings: [{ x: 6.2, z: -0.45, dih: 4, pts: T(15.8, 6.0, 2.3, 1.9) }],
    eng: [[5.5, 3.2, 0.65, 3.6, -0.3, 'p', 1.75], [5.8, 3.0, 0.62, 7.3, -0.15, 'p', 1.75]],
    pods: [[10.4, 1.1, 0.6, 0, -1.25, 0.6, 'H']],
    ht: { x: 19.6, z: 0.1, pts: T(6.7, 3.4, 1.6, 1.0) },
    vt: [{ x: 14.6, pts: [[0, 0, 7.6], [0.9, 3.0, 4.6], [2.2, 4.2, 3.2], [4.0, 5.6, 2.0]] }],
    canopy: [[3.5, 2.0, 0.5], [6.1, 1.2, 0.7]],
    col: ['u', 'u'], mark: 'usold',
  },
  me163: {
    body: { len: 5.7, r: 0.55, h: 0.7, nose: 'blunt', noseL: 0.25, tailL: 0.45, tailZ: 0.15, tailW: 0.3 },
    wings: [{ x: 1.8, z: -0.4, dih: 0, pts: T(4.65, 2.5, 1.0, 2.25) }],
    vt: [{ x: 3.9, pts: [[0, 0, 1.6], [1.5, 0.7, 0.85]] }],
    canopy: [[1.4, 1.4, 0.44, 0, 'c', 'b']],
    prop: 0.35, col: ['v', 'u'], mark: 'de', markX: 4.0,
  },
  me262: {
    body: { len: 10.6, r: 0.62, h: 0.62, nose: 'sharp', noseL: 0.22, tailL: 0.42, tailZ: 0.2, tailW: 0.2 },
    wings: [{ x: 3.6, z: -0.6, dih: 5, pts: T(6.25, 2.7, 1.2, 1.25) }],
    eng: [[3.2, 3.8, 0.45, 2.0, -0.95, 'ij']],
    ht: { x: 9.3, z: 0.4, pts: T(2.2, 1.2, 0.6, 0.55) },
    vt: [{ x: 8.9, pts: [[0, 0, 1.45], [1.45, 0.8, 0.7]] }],
    canopy: [[3.8, 1.7, 0.44]],
    col: ['v', 'u'], mark: 'de',
  },

  // ---------------------------------------------------------------- Korea
  meteor: {
    body: { len: 13.6, r: 0.62, h: 0.68, nose: 'blunt', noseL: 0.18, tailL: 0.45, tailZ: 0.2, tailW: 0.18 },
    wings: [{ x: 4.4, z: -0.15, dih: 4, pts: T(5.65, 3.0, 1.4, 0.55) }],
    eng: [[3.9, 4.6, 0.55, 1.65, -0.1, 'ij']],
    ht: { x: 12.2, zAbs: 1.45, pts: T(2.4, 1.2, 0.6, 0.55) },
    vt: [{ x: 11.4, pts: [[0, 0, 1.9], [2.0, 1.0, 0.8]] }],
    canopy: [[3.2, 1.6, 0.46, 0, 'c', 'b']],
    col: ['u', 'u'], mark: 'gb',
  },
  f86: {
    body: { len: 11.4, r: 0.68, h: 0.75, nose: 'intake', noseL: 0.15, tailL: 0.35, tailZ: 0.1, tailW: 0.55, nozzle: true },
    wings: [{ x: 4.0, z: -0.5, dih: 3, pts: T(5.65, 3.0, 1.2, 2.4) }],
    ht: { x: 9.5, z: 0.25, pts: T(2.2, 1.4, 0.6, 1.1) },
    vt: [{ x: 8.3, pts: [[0, 0, 2.6], [1.9, 1.75, 0.95]] }],
    canopy: [[2.5, 1.9, 0.5, 0, 'c', 'b']],
    col: ['u', 'u'], mark: 'us',
  },
  mig15: {
    // rundt næseindtag, boblecockpit fremme, stor pilformet finne med haleplanet højt oppe
    body: { len: 10.1, prof: [
      [0, 0.62, -0.7, 0.66, 'k'], [0.3, 0.68, -0.76, 0.72], [1.5, 0.78, -0.82, 0.78], [3.0, 0.82, -0.82, 0.8],
      [4.5, 0.8, -0.78, 0.78], [6.0, 0.74, -0.62, 0.66], [7.6, 0.62, -0.4, 0.5], [9.2, 0.48, -0.2, 0.36],
      [10.1, 0.42, -0.12, 0.3, 'H']] },
    wings: [{ x: 3.4, z: 0.3, dih: -2, pts: T(5.05, 2.9, 1.4, 2.25) }],
    ht: { x: 8.7, zAbs: 2.2, pts: T(1.9, 1.2, 0.7, 0.95) },
    vt: [{ x: 6.6, z: 0.62, pts: [[0, 0, 2.9], [2.6, 2.2, 1.3], [2.75, 2.55, 0.9]] }],
    canopy: [[2.0, 2.0, 0.5, 0, 'c', 'b']],
    col: ['u', 'u'], mark: 'su',
  },


  // ---------------------------------------------------------------- 1960'erne og 70'erne
  draken: {
    body: { len: 15.4, r: 0.68, h: 0.72, nose: 'sharp', noseL: 0.22, tailL: 0.25, tailW: 0.6, nozzle: true },
    wings: [{ x: 3.4, z: -0.1, pts: [[0, 0, 10.5], [1.9, 5.3, 5.3], [4.7, 8.3, 1.6]] }],
    vt: [{ x: 10.6, pts: [[0, 0, 3.4], [2.3, 2.4, 1.5]] }],
    canopy: [[2.9, 1.9, 0.48]],
    col: ['v', 'u'], mark: 'se',
  },
  mig21: {
    body: { len: 14.1, r: 0.62, h: 0.66, nose: 'intake', noseL: 0.12, tailL: 0.3, tailW: 0.6, nozzle: true },
    pods: [[3.6, 6.2, 0.3, 0, 0.62, 0.3], [-0.5, 1.0, 0.28, 0, 0, 0.28, 'G']],
    wings: [{ x: 5.6, z: -0.1, pts: T(3.58, 5.3, 0.6, 4.7) }],
    ht: { x: 11.4, z: -0.1, pts: T(2.6, 1.5, 0.5, 1.4) },
    vt: [{ x: 9.4, pts: [[0, 0, 2.6], [2.4, 2.7, 1.0]] }],
    canopy: [[2.8, 1.7, 0.44]],
    col: ['u', 'u'], mark: 'su',
  },
  mirage: {
    body: { len: 15.0, r: 0.66, h: 0.72, nose: 'sharp', noseL: 0.25, tailL: 0.22, tailW: 0.6, nozzle: true },
    pods: [[4.6, 4.2, 0.35, 0.72, 0, 0.42]],
    wings: [{ x: 6.0, z: -0.3, pts: T(4.1, 7.6, 0.6, 6.7) }],
    vt: [{ x: 10.7, pts: [[0, 0, 2.8], [2.4, 2.9, 1.1]] }],
    canopy: [[3.2, 1.8, 0.46]],
    col: ['g', 'G'], mark: 'fr',
  },
  f4: {
    // lang næse, tandemcockpit, store indtag, nedadbøjet haleplan og kantet krop
    body: { len: 19.2, sq: 0.6, prof: [
      [0, -0.1, -0.2, 0.05], [1.5, 0.25, -0.55, 0.45], [3.0, 0.5, -0.7, 0.6], [4.8, 0.72, -0.8, 0.65],
      [7.0, 0.74, -0.8, 0.7], [10.0, 0.72, -0.78, 0.75], [13.0, 0.66, -0.7, 0.7], [15.5, 0.6, -0.45, 0.55],
      [17.5, 0.55, -0.1, 0.35], [19.2, 0.5, 0.2, 0.15]] },
    eng: [[5.2, 9.2, 0.62, 0.95, -0.15, 'i'], [12.6, 3.6, 0.48, 0.6, -0.5, 'j']],
    wings: [{ x: 8.2, z: -0.6, pts: [[0, 0, 6.0, 0], [3.8, 2.9, 3.0, 0], [5.85, 4.4, 1.7, 0.45]] }],
    ht: { x: 16.6, z: 0.2, dih: -23, pts: T(2.7, 2.4, 1.0, 1.4) },
    vt: [{ x: 14.2, z: 0.62, pts: [[0, 0, 3.3], [2.5, 2.9, 1.2]] }],
    canopy: [[3.2, 4.4, 0.55]],
    col: ['v', 'g'], mark: 'us',
  },

  a4: {
    // lille deltavinge, pukkel på ryggen, indtag ved cockpittet og haleplan højt på finnen
    body: { len: 12.2, r: 0.62, h: 0.7, nose: 'cone', noseL: 0.2, tailL: 0.3, tailW: 0.4, nozzle: true },
    pods: [[3.8, 4.2, 0.25, 0, 0.62, 0.3]],
    eng: [[3.0, 3.8, 0.42, 0.72, -0.05, 'i']],
    wings: [{ x: 4.6, z: -0.55, pts: T(4.2, 4.6, 1.2, 3.0) }],
    ht: { x: 10.5, zAbs: 1.3, pts: T(1.7, 1.4, 0.6, 0.9) },
    vt: [{ x: 8.9, pts: [[0, 0, 2.6], [2.1, 2.0, 1.2]] }],
    canopy: [[2.4, 1.7, 0.5]],
    col: ['g', 'w'], mark: 'us',
  },
  a6: {
    body: { len: 16.7, r: 0.95, h: 0.9, nose: 'blunt', noseL: 0.25, tailL: 0.45, tailZ: 0.3, tailW: 0.2 },
    eng: [[4.8, 5.4, 0.5, 1.05, -0.4, 'ij']],
    wings: [{ x: 6.2, z: -0.1, dih: 1, pts: T(8.1, 4.0, 1.4, 3.1) }],
    ht: { x: 14.0, z: 0.2, pts: T(3.0, 2.0, 0.9, 1.4) },
    vt: [{ x: 12.0, pts: [[0, 0, 3.0], [2.4, 2.3, 1.2]] }],
    canopy: [[2.4, 2.7, 0.58, 0.85]],
    col: ['g', 'w'], mark: 'us',
  },
  buccaneer: {
    // tyk krop med talje, motorer i vingeroden, T-hale og lang tandemkabine
    body: { len: 19.3, r: 0.78, h: 0.85, nose: 'cone', noseL: 0.18, tailL: 0.3, tailZ: 0.2, tailW: 0.3 },
    eng: [[5.6, 7.4, 0.62, 1.3, -0.2, 'ij']],
    wings: [{ x: 7.8, z: 0, pts: T(6.7, 4.4, 2.0, 3.0) }],
    ht: { x: 17.4, zAbs: 3.4, pts: T(2.2, 1.6, 0.9, 0.9) },
    vt: [{ x: 15.4, pts: [[0, 0, 3.6], [3.0, 2.4, 1.7]] }],
    canopy: [[2.8, 3.4, 0.55]],
    col: ['z', 'g'], mark: 'gb',
  },
  f111: {
    body: { len: 22.4, r: 0.95, h: 0.75, nose: 'cone', noseL: 0.17, tailL: 0.25, tailZ: 0.1, tailW: 0.55, nozzle: true },
    eng: [[8.6, 5.5, 0.6, 1.15, -0.35, 'i']],
    wings: [{ x: 8.4, z: 0.35, pts: T(8.0, 5.0, 1.4, 5.2) }],
    ht: { x: 18.6, z: -0.1, pts: T(4.4, 3.0, 1.0, 2.5) },
    vt: [{ x: 15.4, pts: [[0, 0, 3.6], [3.0, 3.5, 1.4]] }],
    canopy: [[4.2, 2.6, 0.5, 0.75]],
    col: ['g', 'G'], mark: 'us',
  },
  mig23: {
    body: { len: 16.7, r: 0.66, h: 0.7, nose: 'cone', noseL: 0.18, tailL: 0.28, tailW: 0.6, nozzle: true },
    eng: [[4.9, 5.6, 0.52, 0.95, 0, 'i']],
    wings: [{ x: 7.6, z: 0.45, dih: -2, pts: T(6.5, 4.2, 1.3, 4.1) }],
    ht: { x: 14.0, z: 0, pts: T(3.0, 2.2, 0.8, 1.7) },
    vt: [{ x: 11.5, pts: [[0, 0, 3.2], [2.6, 3.1, 1.3]] }],
    canopy: [[3.1, 1.9, 0.44]],
    col: ['g', 'u'], mark: 'su',
  },
  viggen: {
    // store canards med klapper, dobbelt deltavinge og høj finne
    body: { len: 16.4, r: 0.66, h: 0.72, nose: 'sharp', noseL: 0.2, tailL: 0.2, tailW: 0.55, nozzle: true },
    eng: [[3.6, 7.0, 0.55, 0.95, 0, 'i']],
    can: { x: 4.8, z: 0.45, pts: T(2.7, 2.4, 1.1, 1.5) },
    wings: [{ x: 8.2, z: -0.2, pts: [[0, 0, 7.2], [1.7, 2.6, 4.6], [4.6, 5.0, 1.8]] }],
    vt: [{ x: 11.0, pts: [[0, 0, 4.2], [3.0, 3.7, 1.5]] }],
    canopy: [[2.8, 2.1, 0.5]],
    col: ['v', 'g'], mark: 'se',
  },
  jaguar: {
    // skuldervinge med negativ V-form, indtag bag cockpittet og haleplan med anhedral
    body: { len: 16.8, r: 0.62, h: 0.7, nose: 'sharp', noseL: 0.2, tailL: 0.25, tailW: 0.5, nozzle: true },
    eng: [[4.8, 6.4, 0.5, 0.95, -0.1, 'i']],
    wings: [{ x: 7.4, z: 0.7, dih: -3, pts: T(4.35, 4.0, 1.2, 3.2) }],
    ht: { x: 13.6, z: -0.2, dih: -10, pts: T(2.4, 2.0, 0.8, 1.3) },
    vt: [{ x: 11.8, pts: [[0, 0, 3.2], [2.5, 2.6, 1.2]] }],
    canopy: [[2.8, 2.0, 0.48]],
    col: ['q', 'g'], mark: 'gb',
  },
  mig25: {
    body: { len: 19.75, r: 0.7, h: 0.72, nose: 'sharp', noseL: 0.17, tailL: 0.25, tailW: 0.55, nozzle: true },
    eng: [[5.2, 14.0, 0.92, 1.55, -0.05, 'ij']],
    wings: [{ x: 10.0, z: 0.6, dih: -5, pts: T(7.0, 5.8, 1.7, 3.7) }],
    ht: { x: 16.6, z: 0, pts: T(4.3, 2.8, 1.1, 2.0) },
    vt: [{ x: 14.0, y: 1.6, cant: 8, pts: [[0, 0, 3.4], [2.4, 2.6, 1.4]] }],
    canopy: [[3.5, 1.9, 0.4]],
    col: ['u', 'u'], mark: 'su',
  },

  // ---------------------------------------------------------------- 4. og 4,5. generation
  f14: {
    body: { len: 19.1, r: 0.72, h: 0.75, nose: 'cone', noseL: 0.2, tailL: 0.2, tailW: 0.4 },
    pods: [[6.4, 11.5, 1.75, 0, 0.05, 0.32]],
    eng: [[6.0, 13.3, 0.7, 1.35, -0.25, 'ij']],
    wings: [{ x: 8.6, z: 0.2, pts: T(9.7, 4.0, 1.4, 4.6) }],
    ht: { x: 16.0, z: 0, pts: T(4.1, 3.0, 1.0, 2.4) },
    vt: [{ x: 14.2, y: 1.4, cant: 5, pts: [[0, 0, 3.0], [2.4, 2.7, 1.2]] }],
    canopy: [[3.5, 2.8, 0.55, 0, 'c', 'b']],
    col: ['g', 'u'], mark: 'us',
  },
  a10: {
    body: { len: 16.3, r: 0.85, h: 0.85, nose: 'blunt', noseL: 0.16, tailL: 0.45, tailZ: 0.25, tailW: 0.2 },
    pods: [[-0.7, 0.9, 0.12, 0, -0.3, 0.12, 'H']],
    wings: [{ x: 6.4, z: -0.8, dih: 6, pts: T(8.75, 3.0, 1.8, 0.35) }],
    eng: [[9.5, 3.6, 0.66, 1.3, 1.05, 'ij']],
    ht: { x: 14.6, z: 0.5, pts: T(2.8, 2.2, 1.6, 0.1) },
    vt: [{ x: 14.4, y: 2.8, z: -0.6, pts: [[0, 0.2, 1.5], [1.2, 0, 1.7], [3.4, 0.5, 1.3]] }],
    canopy: [[2.1, 2.1, 0.62, 0, 'c', 'b']],
    col: ['g', 'g'], mark: 'us',
  },
  harrier: {
    body: { len: 14.1, r: 0.72, h: 0.78, nose: 'sharp', noseL: 0.22, tailL: 0.35, tailZ: 0.15, tailW: 0.25 },
    eng: [[4.0, 6.8, 0.72, 1.0, 0, 'i']],
    wings: [{ x: 6.0, z: 1.0, dih: -12, pts: T(4.6, 3.6, 1.2, 2.6) }],
    ht: { x: 12.3, z: 0.4, dih: -15, pts: T(2.1, 1.7, 0.7, 1.1) },
    vt: [{ x: 10.8, pts: [[0, 0, 2.4], [2.1, 2.0, 1.0]] }],
    canopy: [[2.9, 1.9, 0.52, 0, 'c', 'b']],
    col: ['z', 'g'], mark: 'gb',
  },
  tornado: {
    body: { len: 16.7, r: 0.75, h: 0.78, nose: 'cone', noseL: 0.17, tailL: 0.25, tailW: 0.6, nozzle: true },
    eng: [[6.0, 8.6, 0.6, 1.0, 0, 'i']],
    wings: [{ x: 7.6, z: 0.5, pts: T(6.9, 4.0, 1.2, 3.3) }],
    ht: { x: 14.2, z: 0, dih: -5, pts: T(3.6, 2.6, 1.0, 1.6) },
    vt: [{ x: 11.6, pts: [[0, 0, 3.9], [3.7, 3.5, 1.4]] }],
    canopy: [[3.0, 2.9, 0.5]],
    col: ['z', 'g'], mark: 'gb',
  },
  su25: {
    body: { len: 15.5, r: 0.7, h: 0.8, nose: 'sharp', noseL: 0.18, tailL: 0.4, tailZ: 0.25, tailW: 0.22 },
    eng: [[5.5, 6.8, 0.62, 1.15, -0.25, 'ij']],
    wings: [{ x: 6.8, z: 0.5, dih: -2, pts: T(7.2, 3.8, 1.4, 2.3) }],
    ht: { x: 13.5, z: 0.6, pts: T(2.5, 2.0, 0.8, 1.0) },
    vt: [{ x: 12.0, pts: [[0, 0, 2.8], [2.5, 2.3, 1.2]] }],
    canopy: [[3.2, 1.6, 0.48]],
    col: ['v', 'g'], mark: 'ru',
  },
  f16: {
    // spids radarnæse, boblecockpit langt fremme, rygrør og indtag under bugen
    body: { len: 15.0, prof: [
      [0, -0.1, -0.18, 0.04], [1.0, 0.22, -0.42, 0.35], [2.0, 0.45, -0.52, 0.5], [3.2, 0.55, -0.56, 0.58],
      [4.8, 0.64, -0.58, 0.62], [7.0, 0.62, -0.55, 0.7], [9.5, 0.56, -0.5, 0.7], [11.5, 0.5, -0.45, 0.62],
      [13.4, 0.45, -0.4, 0.5], [14.4, 0.4, -0.38, 0.42, 'H'], [15.0, 0.38, -0.36, 0.38, 'H']] },
    eng: [[4.6, 6.2, 0.5, 0, -0.88, 'i']],
    wings: [{ x: 6.4, z: -0.15, pts: [[0, -2.6, 7.3], [0.95, 0, 4.6], [4.98, 3.3, 1.1]] }],
    ht: { x: 12.7, z: -0.1, dih: -5, pts: T(2.75, 2.2, 0.8, 1.65) },
    vt: [{ x: 10.4, z: 0.5, pts: [[0, 0, 3.4], [2.6, 3.2, 1.25]] }],
    canopy: [[2.3, 3.0, 0.62, 0, 'c', 'b']],
    col: ['g', 'g'], mark: 'us',
  },

  fa18: {
    body: { len: 17.1, r: 0.66, h: 0.7, nose: 'cone', noseL: 0.2, tailL: 0.22, tailW: 0.45, nozzle: true },
    eng: [[6.0, 9.0, 0.55, 1.05, -0.3, 'i']],
    wings: [{ x: 7.0, z: 0, pts: [[0, -3.9, 7.6], [1.4, -0.4, 4.4], [6.15, 2.6, 1.6]] }],
    ht: { x: 14.4, z: 0, pts: T(3.3, 2.5, 0.9, 1.6) },
    vt: [{ x: 11.8, y: 1.2, cant: 20, pts: [[0, 0, 2.9], [2.4, 2.1, 1.1]] }],
    canopy: [[3.0, 2.5, 0.55, 0, 'c', 'b']],
    col: ['g', 'g'], mark: 'us',
  },
  mig29: {
    body: { len: 17.3, r: 0.6, h: 0.62, nose: 'cone', noseL: 0.2, tailL: 0.2, tailW: 0.4 },
    eng: [[6.0, 10.8, 0.66, 1.25, -0.45, 'ij']],
    wings: [{ x: 7.2, z: -0.1, pts: [[0, -4.3, 8.0], [1.5, -0.5, 4.6], [5.7, 2.8, 1.4]] }],
    ht: { x: 15.0, z: -0.2, pts: T(3.8, 2.7, 0.9, 1.9) },
    vt: [{ x: 13.0, y: 1.6, cant: 6, pts: [[0, 0, 3.0], [2.4, 2.4, 1.1]] }],
    canopy: [[3.1, 2.1, 0.52, 0, 'c', 'b']],
    col: ['g', 'u'], mark: 'ru',
  },
  f15: {
    body: { len: 19.4, r: 0.68, h: 0.72, nose: 'cone', noseL: 0.18, tailL: 0.2, tailW: 0.4 },
    eng: [[5.8, 12.8, 0.85, 1.4, -0.1, 'ij']],
    wings: [{ x: 8.4, z: 0.4, pts: T(6.5, 6.2, 1.6, 4.3) }],
    ht: { x: 16.6, z: 0, pts: T(4.3, 2.9, 1.0, 2.2) },
    vt: [{ x: 15.0, y: 1.5, pts: [[0, 0, 3.1], [2.8, 2.8, 1.4]] }],
    canopy: [[2.9, 2.8, 0.58, 0, 'c', 'b']],
    col: ['g', 'g'], mark: 'us',
  },
  su27: {
    body: { len: 21.9, r: 0.68, h: 0.7, nose: 'cone', noseL: 0.18, tailL: 0.2, tailW: 0.35 },
    eng: [[7.4, 12.6, 0.75, 1.4, -0.5, 'ij']],
    wings: [{ x: 8.2, z: -0.1, pts: [[0, -5.0, 10.2], [1.8, -0.6, 5.4], [7.35, 3.8, 1.6]] }],
    ht: { x: 18.0, z: -0.2, pts: T(5.0, 3.3, 1.0, 2.4) },
    vt: [{ x: 16.2, y: 2.0, pts: [[0, 0, 3.4], [2.7, 2.6, 1.4]] }],
    canopy: [[3.7, 2.3, 0.58, 0, 'c', 'b']],
    col: ['C', 'u'], mark: 'ru',
  },
  rafale: {
    body: { len: 15.3, r: 0.6, h: 0.66, nose: 'cone', noseL: 0.2, tailL: 0.22, tailW: 0.45, nozzle: true },
    eng: [[6.0, 8.0, 0.5, 0.9, -0.5, 'i']],
    can: { x: 4.6, z: 0.5, pts: T(2.5, 1.5, 0.7, 0.9) },
    wings: [{ x: 7.4, z: -0.2, pts: T(5.45, 6.6, 1.0, 5.4) }],
    vt: [{ x: 10.8, pts: [[0, 0, 3.0], [2.5, 2.6, 1.2]] }],
    canopy: [[2.9, 2.5, 0.54, 0, 'c', 'b']],
    col: ['z', 'g'], mark: 'fr',
  },
  f117: {
    body: { len: 20.1, r: 1.05, h: 0.6, nose: 'sharp', noseL: 0.35, tailL: 0.3, tailW: 0.35 },
    wings: [{ x: 4.4, z: -0.2, pts: [[0, 0, 14.5], [6.6, 9.6, 2.2]] }],
    vt: [{ x: 15.4, y: 1.0, cant: 40, pts: [[0, 0, 2.1], [2.7, 2.1, 1.4]] }],
    canopy: [[3.2, 2.2, 0.36, 0.6, 'Y']],
    col: ['Z', 'Z'],
  },
  gripen: {
    // lille deltavinge med canards ved indtagene og én motor
    body: { len: 14.1, r: 0.56, h: 0.62, nose: 'sharp', noseL: 0.2, tailL: 0.22, tailW: 0.45, nozzle: true },
    eng: [[3.8, 6.4, 0.46, 0.75, -0.05, 'i']],
    can: { x: 4.4, z: 0.45, pts: T(1.9, 1.5, 0.6, 1.0) },
    wings: [{ x: 7.0, z: -0.15, pts: T(4.2, 5.4, 1.0, 4.2) }],
    vt: [{ x: 10.0, pts: [[0, 0, 2.6], [2.2, 2.4, 1.1]] }],
    canopy: [[2.6, 2.1, 0.5, 0, 'c', 'b']],
    col: ['z', 'g'], mark: 'se',
  },
  typhoon: {
    body: { len: 15.96, r: 0.6, h: 0.66, nose: 'sharp', noseL: 0.2, tailL: 0.22, tailW: 0.45, nozzle: true },
    eng: [[5.0, 8.0, 0.58, 0, -0.85, 'i']],
    can: { x: 3.4, z: 0.3, pts: T(2.2, 1.4, 0.6, 0.8) },
    wings: [{ x: 7.6, z: -0.35, pts: T(5.47, 6.6, 1.2, 5.6) }],
    vt: [{ x: 11.0, pts: [[0, 0, 3.0], [2.4, 2.8, 1.2]] }],
    canopy: [[2.9, 2.4, 0.54, 0, 'c', 'b']],
    col: ['g', 'g'], mark: 'gb',
  },

  // ---------------------------------------------------------------- 5. generation
  f35: {
    body: { len: 15.7, r: 0.85, h: 0.72, nose: 'cone', noseL: 0.2, tailL: 0.2, tailW: 0.45, nozzle: true },
    eng: [[5.0, 8.0, 0.6, 1.15, 0.1, 'i']],
    wings: [{ x: 7.2, z: 0, pts: T(5.35, 6.0, 1.4, 4.0) }],
    ht: { x: 13.4, z: 0, pts: T(3.4, 2.4, 1.0, 1.8) },
    vt: [{ x: 11.8, y: 1.4, cant: 25, pts: [[0, 0, 2.4], [2.0, 2.0, 1.1]] }],
    canopy: [[2.9, 2.6, 0.55, 0, 'Y', 'b']],
    col: ['Z', 'z'], mark: 'us',
  },
  f22: {
    body: { len: 18.9, r: 0.85, h: 0.7, nose: 'cone', noseL: 0.2, tailL: 0.18, tailW: 0.4 },
    eng: [[5.2, 10.5, 0.7, 1.25, -0.05, 'i']],
    wings: [{ x: 8.0, z: 0, pts: T(6.8, 7.0, 1.4, 5.3) }],
    ht: { x: 15.4, z: 0, pts: T(4.3, 3.0, 1.0, 2.4) },
    vt: [{ x: 13.0, y: 1.6, cant: 28, pts: [[0, 0, 2.7], [2.2, 2.4, 1.3]] }],
    canopy: [[3.1, 3.1, 0.58, 0, 'Y', 'b']],
    col: ['Z', 'z'], mark: 'us',
  },
  su57: {
    body: { len: 20.1, r: 0.8, h: 0.62, nose: 'cone', noseL: 0.2, tailL: 0.18, tailW: 0.35 },
    eng: [[7.0, 12.8, 0.7, 1.5, -0.5, 'ij']],
    wings: [{ x: 7.8, z: 0, pts: [[0, -3.6, 10.5], [1.8, 0, 6.5], [7.05, 4.9, 1.6]] }],
    ht: { x: 16.2, z: -0.1, pts: T(4.6, 3.2, 1.0, 2.6) },
    vt: [{ x: 14.5, y: 1.7, cant: 30, pts: [[0, 0, 2.5], [2.0, 2.4, 1.2]] }],
    canopy: [[3.5, 2.6, 0.55]],
    col: ['z', 'g'], mark: 'ru',
  },
};
// F-15E Strike Eagle: samme skrog som F-15C, men mørk grå og med konforme brændstoftanke langs kroppen
MODELS.f15e = { ...MODELS.f15, body: { ...MODELS.f15.body, r: 0.74 }, canopy: [[2.9, 3.4, 0.6, 0, 'c', 'b']], col: ['G', 'G'] };
