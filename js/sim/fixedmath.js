// fixedmath.js – deterministisk matematik til simuleringen.
//
// Simuleringen skal give præcis samme resultat på to forskellige computere (rollback-netkode
// i fase 4). Plus, minus, gange, dividere, Math.sqrt og Math.floor er ens overalt (IEEE 754),
// men Math.sin/cos/atan2/pow må variere mellem browsere. Derfor:
//   - vinkler regnes i "omgange" (0..1, mod uret, 0 = mod højre)
//   - sin/cos slås op i en tabel, der er bygget med en Taylor-række (kun + - * /)
//   - tilfældige tal kommer fra en seedet generator (mulberry32)

export const TAU = 6.283185307179586;
export const DEG = TAU / 360;

const N = 4096;
const SIN = new Float64Array(N + 1);

function taylorSin(x) {
  // x i [-pi, pi]; 13 led giver fuld double-præcision
  const x2 = x * x;
  let term = x;
  let sum = x;
  for (let k = 1; k <= 13; k++) {
    term *= -x2 / ((2 * k) * (2 * k + 1));
    sum += term;
  }
  return sum;
}

for (let i = 0; i <= N; i++) {
  let x = (i / N) * TAU;
  if (x > 3.141592653589793) x -= TAU;
  SIN[i] = taylorSin(x);
}

/** Vinkel ind i [0, 1). */
export function wrap01(a) {
  return a - Math.floor(a);
}

/** Korteste vej fra 0 til d (i omgange), resultat i [-0.5, 0.5). */
export function shortest(d) {
  return d - Math.floor(d + 0.5);
}

/** sin af en vinkel i omgange. */
export function sinT(a) {
  const f = wrap01(a) * N;
  const i = f | 0;
  const t = f - i;
  return SIN[i] + (SIN[i + 1] - SIN[i]) * t;
}

/** cos af en vinkel i omgange. */
export function cosT(a) {
  return sinT(a + 0.25);
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Seedet tilfældighedsgenerator. Tilstanden er ét heltal, så den kan gemmes i spiltilstanden. */
export function rngNext(state) {
  let t = (state + 0x6d2b79f5) | 0;
  let r = Math.imul(t ^ (t >>> 15), 1 | t);
  r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
  return { state: t, value: ((r ^ (r >>> 14)) >>> 0) / 4294967296 };
}

/**
 * atan2 i omgange [0, 1) – deterministisk (kun + - * /).
 * Minimax-polynomium for atan på [0, 1], fejl under 1e-5 rad (langt under en pixel).
 */
export function atan2T(y, x) {
  const ax = x < 0 ? -x : x;
  const ay = y < 0 ? -y : y;
  if (ax === 0 && ay === 0) return 0;
  const swap = ay > ax;
  const z = swap ? ax / ay : ay / ax; // 0..1
  const z2 = z * z;
  let r = z * (0.99997726 + z2 * (-0.33262347 + z2 * (0.19354346 + z2 * (-0.11643287 + z2 * (0.05265332 + z2 * -0.0117212)))));
  if (swap) r = 1.5707963267948966 - r;
  if (x < 0) r = 3.141592653589793 - r;
  if (y < 0) r = -r;
  return wrap01(r / TAU);
}
