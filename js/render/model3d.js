// model3d.js – små 3D-modeller af flyene, tegnet som skarp pixelgrafik.
//
// Hvert fly beskrives i meter (krop, cockpit, vinger, haler, motorer, mærker) i models.js.
// Her bygges en trekantsmodel, som tegnes med z-buffer, tre lystoner og sort kontur,
// så den ligner håndtegnet 8-bit-grafik, men kan ses fra alle vinkler: på siden, rullet
// (vingerne ud mod skærmen), krænget i et sving og drejet i et pedalsving.
//
// Modellens akser: x = fremad (næsen), y = højre vinge, z = op. Enheden er spilpixel (1×).

import { PAL } from './palette.js';

const OUTLINE = [26, 28, 44];
const ZX = 1.12; // kroppen gøres lidt højere end virkelig, så flyene er lette at aflæse

function rgb(c) {
  const hex = PAL[c] || c;
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const mix = (a, b, t) => [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * t));

/** Tre toner (lys, normal, mørk) pr. farve. */
function tones(c) {
  const base = rgb(c);
  return [mix(base, [255, 255, 255], 0.3), base, mix(base, OUTLINE, 0.38)];
}

// ---------------------------------------------------------------- opbygning

class MeshBuilder {
  constructor() {
    this.tris = []; // { p: [[x,y,z]×3], top, bot, kind }
  }

  /** Trekant med farve for opad- og nedadvendt flade (vælges ud fra normalen). */
  tri(a, b, c, top, bot = top, kind = 0) {
    this.tris.push({ p: [a, b, c], top, bot, kind });
  }

  quad(a, b, c, d, top, bot, kind) {
    this.tri(a, b, c, top, bot, kind);
    this.tri(a, c, d, top, bot, kind);
  }
}

/**
 * Krop (loft): stationer { x, w (halv bredde), zc (midte), h (halv højde), col? } fra næse til hale.
 * Ringene er ellipser med n punkter; enderne lukkes.
 */
function loft(m, st, top, bot, n = 12, capF, capB, sq = 0) {
  // sq > 0 gør tværsnittet mere firkantet (superellipse), som på F-4 og MiG-25
  const e = 2 / (2 + sq * 3);
  const sp = (v) => Math.sign(v) * Math.abs(v) ** e;
  const ring = (s) => {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2;
      pts.push([s.x, s.y0 + sp(Math.cos(t)) * s.w, s.zc + sp(Math.sin(t)) * s.h]);
    }
    return pts;
  };
  const rings = st.map((s) => ring({ y0: 0, ...s }));
  for (let k = 0; k < st.length - 1; k++) {
    const A = rings[k];
    const B = rings[k + 1];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      // over- eller underside efter hvor på ringen fladen sidder (ikke efter trekantens omløbsretning)
      // sort ('k') på første station er kun indtagets åbning (endefladen), ikke selve kroppen
      const sc = k === 0 && st[0].col === 'k' ? null : st[k].col;
      const c = sc || (Math.sin(((i + 0.5) / n) * Math.PI * 2) > -0.3 ? top : bot);
      m.quad(A[i], A[j], B[j], B[i], c, c);
    }
  }
  const cap = (R, col, s) => {
    const c = [s.x, s.y0 || 0, s.zc];
    for (let i = 0; i < n; i++) m.tri(c, R[i], R[(i + 1) % n], col, col);
  };
  cap(rings[0], capF || st[0].col || top, st[0]);
  cap(rings[rings.length - 1], capB || top, st[st.length - 1]);
}

/**
 * Flad plade (vinge/hale) ud fra et omrids i planet: punkter [s, le, c] langs spændet.
 * map(s, x, side) giver 3D-punktet for spændvidde s og længdeposition x (fra næsen).
 */
function plate(m, pts, x0, mapPt, top, bot, thick) {
  for (let k = 0; k < pts.length - 1; k++) {
    const [s1, l1, c1] = pts[k];
    const [s2, l2, c2] = pts[k + 1];
    const q = [
      [s1, x0 + l1],
      [s2, x0 + l2],
      [s2, x0 + l2 + c2],
      [s1, x0 + l1 + c1],
    ];
    const up = q.map(([s, x]) => mapPt(s, x, thick / 2));
    const dn = q.map(([s, x]) => mapPt(s, x, -thick / 2));
    m.quad(up[0], up[1], up[2], up[3], top, top);
    m.quad(dn[0], dn[3], dn[2], dn[1], bot, bot);
    // forkant, bagkant og spids
    m.quad(up[0], dn[0], dn[1], up[1], top, bot);
    m.quad(up[3], up[2], dn[2], dn[3], top, bot);
    if (k === pts.length - 2) m.quad(up[1], dn[1], dn[2], up[2], top, bot);
  }
}

/** Skive (propel, hjul, mærke): centrum c, akser u og v (vektorer), radius r. */
function disc(m, c, u, v, r, col, kind = 0, n = 12) {
  for (let i = 0; i < n; i++) {
    const t1 = (i / n) * Math.PI * 2;
    const t2 = ((i + 1) / n) * Math.PI * 2;
    const P = (t) => [0, 1, 2].map((d) => c[d] + (u[d] * Math.cos(t) + v[d] * Math.sin(t)) * r);
    m.tri(c, P(t1), P(t2), col, col, kind);
  }
}

/** Kasse (stræber, hjulben). */
function box(m, a, b, r, col) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const len = Math.hypot(...d) || 1;
  const e = d.map((v) => v / len);
  let u = Math.abs(e[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
  const s = cross(e, u);
  const sl = Math.hypot(...s);
  const s1 = s.map((v) => (v / sl) * r);
  const s2 = cross(e, s1);
  const corners = (p) => [
    [p[0] + s1[0] + s2[0], p[1] + s1[1] + s2[1], p[2] + s1[2] + s2[2]],
    [p[0] - s1[0] + s2[0], p[1] - s1[1] + s2[1], p[2] - s1[2] + s2[2]],
    [p[0] - s1[0] - s2[0], p[1] - s1[1] - s2[1], p[2] - s1[2] - s2[2]],
    [p[0] + s1[0] - s2[0], p[1] + s1[1] - s2[1], p[2] + s1[2] - s2[2]],
  ];
  const A = corners(a);
  const B = corners(b);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    m.quad(A[i], A[j], B[j], B[i], col, col);
  }
}

// ------------------------------------------------------------ krop ud fra få tal

/**
 * Kropsprofil som stationer { x, zc, h, w, col } fra næse til hale.
 * B.prof: eksplicit sideprofil [[x, top, bund, halv bredde, farve?], ...] i meter (aflæst fra
 * treplanstegninger). Ellers bygges profilen ud fra få tal: { len, r, h, nose, noseL, tailL, tailW,
 * nozzle, cowl, noseCol }. Rigtige fly har en næsten lige ryglinje, mens bundlinjen stiger op mod
 * halen, så halekeglen sidder højt – det giver den genkendelige facon.
 * nose: 'cone' (radar), 'sharp', 'intake' (indtag i næsen), 'prop' (rækkemotor), 'radial'
 * (stjernemotor), 'glass' (glasnæse), 'blunt'.
 */
function bodyStations(B) {
  let pts;
  if (B.prof) {
    pts = B.prof;
  } else {
    const { len, r } = B;
    const h = B.h || r;
    const nL = (B.noseL || 0.22) * len;
    const tL = (B.tailL || 0.38) * len;
    const jet = !!B.nozzle;
    const tw = B.tailW != null ? B.tailW : jet ? 0.55 : 0.16;
    pts = [];
    const add = (x, top, bot, w, col) => pts.push([x, top * h, bot * h, w * r, col]);
    switch (B.nose) {
      case 'cone':
        add(0, -0.12, -0.22, 0.04, B.noseCol);
        add(nL * 0.3, 0.3, -0.55, 0.42, B.noseCol);
        add(nL * 0.7, 0.72, -0.82, 0.78);
        break;
      case 'sharp':
        add(0, -0.05, -0.12, 0.03, B.noseCol);
        add(nL * 0.5, 0.4, -0.55, 0.5);
        add(nL * 0.85, 0.8, -0.85, 0.85);
        break;
      case 'intake':
        add(0, 0.72, -0.78, 0.78, 'k');
        add(nL * 0.3, 0.86, -0.9, 0.88);
        break;
      case 'radial':
        add(0, 0.78, -0.8, 0.8, 'H');
        add(nL * 0.25, 0.96, -0.97, 0.98, B.cowl);
        add(nL * 0.8, 1, -1, 1);
        break;
      case 'prop':
        add(0, 0.22, -0.42, 0.42, B.cowl);
        add(nL * 0.45, 0.7, -0.8, 0.72, B.cowl);
        add(nL, 0.9, -0.96, 0.9);
        break;
      case 'glass':
        add(0, 0.1, -0.5, 0.25, 'c');
        add(nL * 0.35, 0.62, -0.85, 0.7, 'c');
        add(nL * 0.75, 0.92, -0.97, 0.95);
        break;
      default:
        add(0, 0.4, -0.55, 0.6, B.noseCol);
        add(nL * 0.4, 0.85, -0.9, 0.9);
    }
    add(nL + (len - nL - tL) * 0.45, 1, -1, 1);
    add(len - tL, 0.97, -0.9, 0.96);
    if (jet) {
      add(len - tL * 0.45, 0.88, -0.7, 0.82);
      add(len, 0.05 + tw, 0.05 - tw, tw, 'H');
    } else {
      add(len - tL * 0.5, 0.86, -0.3, 0.55);
      add(len, 0.55 + tw, 0.55 - tw, tw);
    }
  }
  return pts.map(([x, top, bot, w, col]) => ({ x, zc: (top + bot) / 2, h: Math.max(0.03, (top - bot) / 2), w: Math.max(0.03, w), col }));
}

/** Krops halve højde og midte ved x (til at sætte vinger og cockpit på). */
function bodyAt(st, x) {
  for (let k = 0; k < st.length - 1; k++) {
    const a = st[k];
    const b = st[k + 1];
    if (x >= a.x && x <= b.x) {
      const t = (x - a.x) / (b.x - a.x || 1);
      return { w: a.w + (b.w - a.w) * t, h: a.h + (b.h - a.h) * t, zc: a.zc + (b.zc - a.zc) * t };
    }
  }
  const s = x < st[0].x ? st[0] : st[st.length - 1];
  return { w: s.w, h: s.h, zc: s.zc };
}

// ------------------------------------------------------------- hele flyet

/**
 * Byg trekanter for et fly. spec er i meter; L er flyets længde i spilpixel.
 * Resultatet er i spilpixel med origo midt på flyet.
 */
export function buildMesh(spec, L) {
  const k = L / spec.body.len;
  const m = new MeshBuilder();
  const C = spec.col;
  const top = C[0];
  const bot = C[1] || top;
  const B = spec.body;
  const half = B.len / 2;
  // meter → model: x fra næsen, y højre, z op
  const P = (x, y, z) => [(half - x) * k, y * k, z * k];

  const stM = bodyStations(B).map((s) => ({ ...s, h: s.h * ZX, zc: s.zc * ZX }));
  const st = stM.map((s) => ({ x: (half - s.x) * k, w: s.w * k, h: s.h * k, zc: s.zc * k, col: s.col }));
  loft(m, st, top, bot, 16, undefined, B.nozzle ? 'H' : undefined, B.sq || 0);

  // ekstra kropsdele: [x0, len, r, y, z, h?, col?] (rygpukler, motorkasser, pontoner)
  for (const e of spec.pods || []) {
    const [x0, len, r, y, z, hh = r, col] = e;
    const mk = (yy) => {
      const ps = [
        { x: x0, w: r * 0.7, h: hh * 0.7, zc: z },
        { x: x0 + len * 0.15, w: r, h: hh, zc: z },
        { x: x0 + len * 0.85, w: r, h: hh, zc: z },
        { x: x0 + len, w: r * 0.6, h: hh * 0.6, zc: z },
      ].map((s) => ({ x: (half - s.x) * k, w: s.w * k, h: s.h * k * ZX, zc: s.zc * k * ZX, y0: yy * k, col }));
      loft(m, ps, col || top, col || bot, 10);
    };
    mk(y);
    if (y) mk(-y);
  }

  // cockpit: [x0, længde, højde, bredde?, farve?, form?] – form 'b' = boble, ellers glider den bagud
  // over i ryggen (som Bf 109 og Spitfire). Forruden rejser sig skråt fortil.
  for (const cp of spec.canopy || []) {
    const [x0, len, hc, wc, col0 = 'c', form = ''] = cp;
    const col = col0 === 'c' ? 'C' : col0; // glasset tegnes mørkere blåt; lyset giver det et lyst skær foroven
    const bubble = form.includes('b');
    const ps = [];
    const N = 8;
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const x = x0 + len * t;
      const b = bodyAt(stM, x);
      const top = b.zc + b.h;
      // højdeprofil: skrå forrude, fladt tag, bagud enten afrundet (boble) eller langsomt faldende
      const front = Math.min(1, t / 0.32) ** 0.75;
      const back = bubble ? Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.55) / 0.45) ** 2)) : 1 - Math.max(0, (t - 0.45) / 0.55) * 0.85;
      const H = Math.max(0.02, hc * 0.85 * front * back) * ZX; // lidt større end virkeligt, så det ses
      const w = Math.max(wc || 0, b.w * 0.5) * Math.max(0.2, Math.min(1, front * 1.2) * (bubble ? Math.max(0.25, back) : 1 - t * 0.35));
      ps.push({ x: (half - x) * k, w: w * k, h: H * 1.3 * k, zc: (top - H * 0.3) * k, col });
    }
    loft(m, ps, col, col, 10);
  }

  const zOn = (x, zf) => {
    const b = bodyAt(stM, x);
    return b.zc + zf * b.h;
  };

  // vinger og haler: { x, z, dih, pts: [[s, le, c], ...], col?, under?, y? }
  const wingLike = (W, minThick) => {
    if (!W) return;
    const z0 = W.zAbs != null ? W.zAbs : zOn(W.x + W.pts[0][2] * 0.4, W.z || 0);
    const dih = Math.tan(((W.dih || 0) * Math.PI) / 180);
    const yOff = W.y || 0;
    const thick = Math.max(W.t || 0.25, minThick / k);
    const colT = W.col || top;
    const colB = W.under || bot;
    // knækkede vinger (fx Stukaens måge-vinge): punkternes 4. tal er højden ved det punkt
    const bent = W.pts.some((p) => p.length > 3);
    const zAt = (s) => {
      if (!bent) return s * dih;
      for (let i = 0; i < W.pts.length - 1; i++) {
        const [s1, , , d1 = 0] = W.pts[i];
        const [s2, , , d2 = 0] = W.pts[i + 1];
        if (s <= s2 + 1e-6) return d1 + ((d2 - d1) * (s - s1)) / (s2 - s1 || 1);
      }
      return W.pts[W.pts.length - 1][3] || 0;
    };
    for (const side of [1, -1]) {
      const map = (s, x, dz) => P(x, side * (yOff + s), z0 + zAt(s) + dz);
      plate(m, W.pts, W.x, map, colT, colB, thick);
    }
  };
  for (const w of spec.wings || []) wingLike(w, 0.7);
  wingLike(spec.ht, 0.55);
  wingLike(spec.can, 0.5);

  // halefinner: { x, pts: [[højde, le, c], ...], y?, cant? (grader udad), z? }
  for (const V of spec.vt || []) {
    const yOff = V.y || 0;
    const cant = ((V.cant || 0) * Math.PI) / 180;
    const z0 = V.z != null ? V.z : zOn(V.x + V.pts[0][2] * 0.5, 0.55);
    const thick = Math.max(V.t || 0.2, 0.6 / k);
    const sides = yOff ? [1, -1] : [1];
    for (const side of sides) {
      const map = (s, x, d) => {
        const hz = s * Math.cos(cant) * (V.down ? -1 : 1);
        const hy = s * Math.sin(cant) * side;
        return P(x, side * yOff + hy + d * side, z0 + hz);
      };
      plate(m, V.pts, V.x, map, V.col || top, V.col || top, thick);
    }
  }

  // motorgondoler: [x0, len, r, y, z, flags] – flags: p = propel foran, j = jetudstødning, i = indtag
  for (const e of spec.eng || []) {
    const [x0, len, r, y, zf, flags = ''] = e;
    for (const side of y ? [1, -1] : [1]) {
      const zc = zf;
      const ps = [
        { x: x0, w: r * (flags.includes('i') ? 0.95 : 0.7), h: r * (flags.includes('i') ? 0.95 : 0.7) },
        { x: x0 + len * 0.18, w: r, h: r },
        { x: x0 + len * 0.7, w: r, h: r },
        { x: x0 + len, w: r * (flags.includes('j') ? 0.75 : 0.35), h: r * (flags.includes('j') ? 0.75 : 0.35), col: flags.includes('j') ? 'H' : undefined },
      ].map((s) => ({ x: (half - s.x) * k, w: s.w * k, h: s.h * k, zc: zc * k, y0: side * y * k, col: s.col }));
      loft(m, ps, spec.engCol || top, spec.engCol || bot, 10, flags.includes('i') ? 'k' : undefined, flags.includes('j') ? 'H' : undefined);
      if (flags.includes('p')) {
        const c = P(x0 - 0.15, side * y, zc);
        disc(m, P(x0 - 0.05, side * y, zc), [0, 1, 0], [0, 0, 1], r * 0.45 * k, spec.spinner || 'H', 0, 8);
        disc(m, c, [0, 1, 0], [0, 0, 1], (e[6] || 1.6) * k, 'u', 1, 16);
      }
    }
  }

  // propel i næsen
  if (spec.prop) {
    const b = bodyAt(stM, 0);
    const c = [(half + 0.25) * k, 0, b.zc * k];
    disc(m, [(half + 0.1) * k, 0, b.zc * k], [0, 1, 0], [0, 0, 1], b.w * 0.45 * k, spec.spinner || 'H', 0, 8);
    disc(m, c, [0, 1, 0], [0, 0, 1], spec.prop * k, 'u', 1, 18);
  }

  // stræbere mellem vinger: [x, y, z1, z2]
  for (const s of spec.struts || []) {
    const [x, y, z1, z2] = s;
    for (const side of y ? [1, -1] : [1]) box(m, P(x, side * y, z1), P(x, side * y, z2), 0.06 * k + 0.25, 'k');
  }

  // landingsstel (fast): [x, y, zTop, r] – ben og hjul
  for (const g of spec.gear || []) {
    const [x, y, zt, r, spat] = g;
    for (const side of y ? [1, -1] : [1]) {
      const zw = zOn(x, -1) - r * 2.4;
      if (spat) {
        const ps = [
          { x: x - r * 1.6, w: r * 0.25, h: r * 0.4, zc: zw + r * 0.2 },
          { x: x - r * 0.6, w: r * 0.55, h: r * 1.1, zc: zw + r * 0.4 },
          { x: x + r * 0.9, w: r * 0.45, h: r * 0.9, zc: zw + r * 0.5 },
          { x: x + r * 1.8, w: r * 0.15, h: r * 0.3, zc: zw + r * 0.6 },
        ].map((s) => ({ x: (half - s.x) * k, w: s.w * k, h: s.h * k, zc: s.zc * k, y0: side * y * k }));
        loft(m, ps, spat, spat, 8);
        box(m, P(x, side * y, zt != null ? zt : zOn(x, -0.6)), P(x, side * y, zw + r), 0.12 * k + 0.2, spat);
      } else {
        box(m, P(x, side * y * 0.3, zt != null ? zt : zOn(x, -0.6)), P(x, side * y, zw), 0.05 * k + 0.25, 'k');
        disc(m, P(x, side * (y + 0.05), zw), [1, 0, 0], [0, 0, 1], r * k, 'k', 0, 10);
      }
    }
  }

  // kendingsmærker: på vingernes overside og på kroppens side
  if (spec.mark && spec.wings && spec.wings.length) {
    const W = spec.wings[0];
    const last = W.pts[W.pts.length - 1];
    const s = last[0] * 0.68;
    const seg = W.pts.findIndex((p) => p[0] >= s);
    const p0 = W.pts[Math.max(0, seg - 1)];
    const p1 = W.pts[Math.max(1, seg)];
    const t = (s - p0[0]) / (p1[0] - p0[0] || 1);
    const le = p0[1] + (p1[1] - p0[1]) * t;
    const ch = p0[2] + (p1[2] - p0[2]) * t;
    const z0 = W.zAbs != null ? W.zAbs : zOn(W.x + W.pts[0][2] * 0.4, W.z || 0);
    const dih = Math.tan(((W.dih || 0) * Math.PI) / 180);
    const r = Math.min(ch * 0.36, 1.1);
    const thick = Math.max(W.t || 0.25, 0.7 / k);
    for (const side of [1, -1]) {
      const yy = side * ((W.y || 0) + s);
      const zz = z0 + (W.pts.some((p) => p.length > 3) ? 0 : s * dih) + thick / 2 + 0.05;
      mark(m, spec.mark, P(W.x + le + ch * 0.5, yy, zz), [k, 0, 0], [0, k, 0], r);
    }
    const mx = spec.markX != null ? spec.markX : B.len * 0.62;
    const b = bodyAt(stM, mx);
    for (const side of [1, -1]) {
      mark(m, spec.mark, P(mx, side * (b.w + 0.04), b.zc), [k, 0, 0], [0, 0, k * ZX * 0.85], Math.min(b.h * 0.6, 0.9));
    }
  }
  return m.tris;
}

/** Nationalitetsmærke som koncentriske skiver eller kors. */
function mark(m, type, c, u, v, r) {
  const rings = {
    gb: ['b', 'w', 'r'], gb1: ['b', 'w', 'R'], fr: ['b', 'w', 'r'], us: ['b', 'w', 'b'], usold: ['b', 'w', 'r'],
    su: ['R', 'R', 'R'], ru: ['w', 'R', 'R'], jp: ['w', 'R', 'R'], se: ['b', 'y', 'b'], ch: ['R', 'R', 'R'],
  }[type];
  const n = [0, 1, 2].map((d) => (u[(d + 1) % 3] * v[(d + 2) % 3] - u[(d + 2) % 3] * v[(d + 1) % 3]));
  const nl = Math.hypot(...n) || 1;
  const lift = (d) => [0, 1, 2].map((i) => c[i] + (n[i] / nl) * d);
  const ul = Math.hypot(...u);
  const vl = Math.hypot(...v);
  const U = u.map((x) => x / ul);
  const V = v.map((x) => x / vl);
  const sc = ul; // spilpixel pr. meter
  if (rings) {
    disc(m, lift(0.02), U, V, r * sc, rings[0], 2, 12);
    disc(m, lift(0.04), U, V, r * 0.66 * sc, rings[1], 2, 12);
    disc(m, lift(0.06), U, V, r * 0.3 * sc, rings[2], 2, 10);
    return;
  }
  // tysk kors (sort med hvid kant)
  const rect = (a, b, col, d) => {
    const p = (x, y) => lift(d).map((q, i) => q + (U[i] * x + V[i] * y) * sc);
    m.quad(p(-a, -b), p(a, -b), p(a, b), p(-a, b), col, col, 2);
  };
  rect(r, r * 0.42, 'w', 0.02);
  rect(r * 0.42, r, 'w', 0.02);
  rect(r * 0.82, r * 0.22, 'k', 0.05);
  rect(r * 0.22, r * 0.82, 'k', 0.05);
}

// ---------------------------------------------------------------- tegning

const LIGHT = (() => {
  const v = [-0.35, -0.55, 0.76];
  const l = Math.hypot(...v);
  return v.map((x) => x / l);
})();

/**
 * Tegn modellen: rul phi og kurs psi (radianer), skala S (1 = spilpixel, 2 = dobbelt opløsning).
 * Orientering: R = Rz(psi) · Rx(phi). Beskueren ser langs +y; skærmens x = x, skærmens op = z.
 * Resultatet er et lærred med flyets midtpunkt præcis i midten.
 */
export function rasterModel(tris, phi, psi, S) {
  const cr = Math.cos(phi);
  const sr = Math.sin(phi);
  const cy = Math.cos(psi);
  const sy = Math.sin(psi);
  const tf = ([x, y, z]) => {
    const y1 = y * cr - z * sr;
    const z1 = y * sr + z * cr;
    return [(x * cy - y1 * sy) * S, (x * sy + y1 * cy) * S, z1 * S];
  };
  // størrelse: symmetrisk om midten
  let R = 1;
  const T = tris.map((t) => {
    const p = t.p.map(tf);
    for (const q of p) R = Math.max(R, Math.abs(q[0]), Math.abs(q[2]));
    return { p, t };
  });
  const half = Math.ceil(R) + 2;
  const size = half * 2;
  const zb = new Float32Array(size * size).fill(Infinity);
  const col = new Int32Array(size * size).fill(-1);
  const palette = [];
  const palIdx = new Map();
  const colorId = (c) => {
    const key = c.join(',');
    if (!palIdx.has(key)) {
      palIdx.set(key, palette.length);
      palette.push(c);
    }
    return palIdx.get(key);
  };
  const toneCache = new Map();
  const toneOf = (c) => {
    if (!toneCache.has(c)) toneCache.set(c, tones(c));
    return toneCache.get(c);
  };

  for (const { p, t } of T) {
    const [a, b, c] = p;
    // normal i skærmrum
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const nl = Math.hypot(nx, ny, nz);
    if (nl < 1e-9) continue;
    nx /= nl; ny /= nl; nz /= nl;
    // normal i modelrum (før rotation) afgør over- eller underside
    const [A, Bm, Cm] = t.p;
    const mz = (Bm[0] - A[0]) * (Cm[1] - A[1]) - (Bm[1] - A[1]) * (Cm[0] - A[0]);
    const mlen = Math.hypot(
      (Bm[1] - A[1]) * (Cm[2] - A[2]) - (Bm[2] - A[2]) * (Cm[1] - A[1]),
      (Bm[2] - A[2]) * (Cm[0] - A[0]) - (Bm[0] - A[0]) * (Cm[2] - A[2]),
      mz,
    ) || 1;
    const useTop = mz / mlen > -0.25;
    // tosidet: vend normalen mod beskueren
    if (ny > 0) { nx = -nx; ny = -ny; nz = -nz; }
    const d = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2];
    const tn = toneOf(useTop ? t.top : t.bot);
    const shade = t.kind === 2 ? 1 : d > 0.62 ? 0 : d > 0.12 ? 1 : 2;
    const cid = colorId(tn[shade]);
    // rasterisering (pixelcentre)
    const X = (q) => q[0] + half;
    const Y = (q) => half - q[2];
    const x0 = Math.max(0, Math.floor(Math.min(X(a), X(b), X(c))));
    const x1 = Math.min(size - 1, Math.ceil(Math.max(X(a), X(b), X(c))));
    const y0 = Math.max(0, Math.floor(Math.min(Y(a), Y(b), Y(c))));
    const y1 = Math.min(size - 1, Math.ceil(Math.max(Y(a), Y(b), Y(c))));
    const ax = X(a), ay = Y(a), bx = X(b), by = Y(b), cx = X(c), cyy = Y(c);
    const area = (bx - ax) * (cyy - ay) - (by - ay) * (cx - ax);
    if (Math.abs(area) < 1e-6) continue;
    const bias = t.kind === 2 ? -0.6 * S : 0; // mærker ligger altid oven på fladen
    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        const sx = px + 0.5;
        const sy2 = py + 0.5;
        let w0 = ((bx - sx) * (cyy - sy2) - (by - sy2) * (cx - sx)) / area;
        let w1 = ((cx - sx) * (ay - sy2) - (cyy - sy2) * (ax - sx)) / area;
        let w2 = 1 - w0 - w1;
        const eps = -0.02;
        if (w0 < eps || w1 < eps || w2 < eps) continue;
        if (t.kind === 1 && (px + py) & 1) continue; // propellen: halvgennemsigtig (hver anden pixel)
        const z = w0 * a[1] + w1 * b[1] + w2 * c[1] + bias;
        const i = py * size + px;
        if (z < zb[i]) {
          zb[i] = z;
          col[i] = cid;
        }
      }
    }
  }

  // kontur: sort kant uden om flyet og ved store dybdespring (fx en vinge foran kroppen)
  const out = new Int32Array(col);
  const OUT = colorId(OUTLINE);
  const jump = 1.6 * S;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const i = py * size + px;
      const nb = [px > 0 ? i - 1 : -1, px < size - 1 ? i + 1 : -1, py > 0 ? i - size : -1, py < size - 1 ? i + size : -1];
      if (col[i] < 0) {
        if (nb.some((j) => j >= 0 && col[j] >= 0)) out[i] = OUT;
      } else if ([nb[0], nb[2]].some((j) => j >= 0 && col[j] >= 0 && zb[j] < zb[i] - jump)) {
        // indre streg kun på den ene side af et dybdespring (som en skygge), så tynde dele ikke bliver sorte
        out[i] = OUT;
      }
    }
  }

  const data = new Uint8ClampedArray(size * size * 4);
  for (let i = 0; i < out.length; i++) {
    if (out[i] < 0) continue;
    const c = palette[out[i]];
    data[i * 4] = c[0];
    data[i * 4 + 1] = c[1];
    data[i * 4 + 2] = c[2];
    data[i * 4 + 3] = 255;
  }
  return { size, data };
}

/** Som rasterModel, men som lærred (i browseren). */
export function renderModel(tris, phi, psi, S) {
  const { size, data } = rasterModel(tris, phi, psi, S);
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(size, size);
  img.data.set(data);
  ctx.putImageData(img, 0, 0);
  return cv;
}
