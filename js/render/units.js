/**
 * Jordmål tegnet skarpt i 640×360-koordinater på det store lærred.
 * Samme stil som flyene: mørk kontur, tre toner (lys top, grundfarve, mørk bund), lille skygge på jorden.
 * Ødelagte enheder tegnes som udbrændte vrag af samme form (sværtede farver, kanonen hænger).
 */
import { UNIT_TYPES } from '../data/ground.js';

const TAU = Math.PI * 2;
const OUT = '#1a1c2c';
const LW = 0.7; // konturens bredde

// ---------- farver ----------
const rgbCache = new Map();
function rgb(hex) {
  let v = rgbCache.get(hex);
  if (!v) {
    const n = parseInt(hex.slice(1), 16);
    v = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    rgbCache.set(hex, v);
  }
  return v;
}
const toHex = (r, g, b) => '#' + ((1 << 24) | (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b)).toString(16).slice(1);
/** Lysere (f > 0) eller mørkere (f < 0) udgave af en farve. */
function shade(hex, f) {
  const [r, g, b] = rgb(hex);
  return f >= 0 ? toHex(r + (255 - r) * f, g + (255 - g) * f, b + (255 - b) * f) : toHex(r * (1 + f), g * (1 + f), b * (1 + f));
}
const BURNT = rgb('#2a2420');
/** Farvefunktionen for et udbrændt vrag: alt trækkes mod sværtet brun. */
let burnt = false;
function C(hex) {
  if (!burnt) return hex;
  const [r, g, b] = rgb(hex);
  return toHex(BURNT[0] + (r - BURNT[0]) * 0.22, BURNT[1] + (g - BURNT[1]) * 0.2, BURNT[2] + (b - BURNT[2]) * 0.2);
}

// ---------- tegneværktøjer ----------
function shadow(ctx, x, gy, w) {
  ctx.fillStyle = 'rgba(20,20,30,0.28)';
  ctx.beginPath();
  ctx.ellipse(x, gy + 0.6, w / 2, 1.6, 0, 0, TAU);
  ctx.fill();
}

/** Kasse med lys top, mørk bund og kontur. */
function box(ctx, x, y, w, h, col, r = 0) {
  const c = C(col);
  ctx.fillStyle = OUT;
  rr(ctx, x - LW, y - LW, w + LW * 2, h + LW * 2, r + LW);
  ctx.fill();
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, shade(c, 0.32));
  g.addColorStop(Math.min(0.45, 1.2 / h), c);
  g.addColorStop(1, shade(c, -0.32));
  ctx.fillStyle = g;
  rr(ctx, x, y, w, h, r);
  ctx.fill();
}

/** Polygon med kontur og lodret toning. */
function poly(ctx, pts, col, y0, y1) {
  const c = C(col);
  ctx.beginPath();
  pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = OUT;
  ctx.lineWidth = LW * 2;
  ctx.stroke();
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, shade(c, 0.3));
  g.addColorStop(0.35, c);
  g.addColorStop(1, shade(c, -0.3));
  ctx.fillStyle = g;
  ctx.fill();
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (r > 0 && ctx.roundRect) ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
  else ctx.rect(x, y, w, h);
}

/** Kanonrør fra (px, py) i retning aim (omgange), med kontur og mundingsbremse. */
function barrel(ctx, px, py, aim, len, w, col = '#3a3d4a', brake = true) {
  const a = aim * TAU;
  const ex = px + Math.cos(a) * len;
  const ey = py - Math.sin(a) * len;
  ctx.lineCap = 'round';
  ctx.strokeStyle = OUT;
  ctx.lineWidth = w + LW * 2;
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  ctx.strokeStyle = C(col);
  ctx.lineWidth = w;
  ctx.stroke();
  ctx.strokeStyle = shade(C(col), 0.35);
  ctx.lineWidth = Math.max(0.35, w * 0.3);
  ctx.beginPath();
  ctx.moveTo(px - Math.sin(a) * w * 0.2, py - Math.cos(a) * w * 0.2);
  ctx.lineTo(ex - Math.sin(a) * w * 0.2, ey - Math.cos(a) * w * 0.2);
  ctx.stroke();
  if (brake) {
    ctx.strokeStyle = OUT;
    ctx.lineWidth = w * 1.7;
    ctx.beginPath();
    ctx.moveTo(ex - Math.cos(a) * 1.4, ey + Math.sin(a) * 1.4);
    ctx.lineTo(ex, ey);
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
  return [ex, ey];
}

/** Mundingsglimt ved (x, y) i retning aim. */
function flash(ctx, x, y, aim, s) {
  if (burnt) return;
  const a = aim * TAU;
  const fx = x + Math.cos(a) * s * 0.8;
  const fy = y - Math.sin(a) * s * 0.8;
  const g = ctx.createRadialGradient(fx, fy, 0, fx, fy, s * 1.6);
  g.addColorStop(0, 'rgba(255,250,210,0.95)');
  g.addColorStop(0.4, 'rgba(255,200,90,0.7)');
  g.addColorStop(1, 'rgba(255,140,40,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(fx, fy, s * 1.6, 0, TAU);
  ctx.fill();
}

function wheel(ctx, x, y, r) {
  ctx.fillStyle = OUT;
  ctx.beginPath();
  ctx.arc(x, y, r + LW * 0.6, 0, TAU);
  ctx.fill();
  ctx.fillStyle = C('#2e3038');
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.fillStyle = C('#7a7f8c');
  ctx.beginPath();
  ctx.arc(x, y, r * 0.45, 0, TAU);
  ctx.fill();
}

/** Bæltetræk: kæde med løbehjul og forskudte kædeled, der ruller når køretøjet kører. */
function tracks(ctx, x, gy, w, roll = 0) {
  const h = 4.2;
  const y = gy - h;
  ctx.fillStyle = OUT;
  rr(ctx, x - w / 2 - LW, y - LW, w + LW * 2, h + LW * 2, h / 2 + LW);
  ctx.fill();
  ctx.fillStyle = C('#3b3d45');
  rr(ctx, x - w / 2, y, w, h, h / 2);
  ctx.fill();
  // kædeled
  ctx.fillStyle = C('#565a66');
  const step = 1.6;
  const off = ((roll % step) + step) % step;
  for (let k = x - w / 2 + 1 + off; k < x + w / 2 - 1; k += step) ctx.fillRect(k, y, 0.6, 0.7);
  // løbehjul
  const n = Math.max(3, Math.round(w / 4.5));
  for (let i = 0; i < n; i++) {
    const wx = x - w / 2 + h / 2 + ((w - h) * i) / (n - 1);
    ctx.fillStyle = C('#6f7480');
    ctx.beginPath();
    ctx.arc(wx, y + h / 2, h * 0.36, 0, TAU);
    ctx.fill();
    ctx.fillStyle = C('#2e3038');
    ctx.beginPath();
    ctx.arc(wx, y + h / 2, h * 0.14, 0, TAU);
    ctx.fill();
  }
}

/** Sandsækkevold (halvcirkel af sække). */
function sandbags(ctx, x, gy, w, h) {
  const rows = Math.max(2, Math.round(h / 2.2));
  for (let r = 0; r < rows; r++) {
    const rw = w * (1 - (r / rows) * 0.55);
    const y = gy - (r + 1) * (h / rows);
    const n = Math.max(2, Math.round(rw / 3.4));
    for (let i = 0; i < n; i++) {
      const bx = x - rw / 2 + ((i + (r & 1) * 0.5) * rw) / n;
      if (bx + rw / n > x + rw / 2 + 0.5) continue;
      box(ctx, bx, y, rw / n - 0.3, h / rows - 0.2, '#b59b6c', 0.9);
    }
  }
}

function antenna(ctx, x, y0, y1) {
  ctx.strokeStyle = C('#2e3038');
  ctx.lineWidth = 0.55;
  ctx.beginPath();
  ctx.moveTo(x, y0);
  ctx.lineTo(x, y1);
  ctx.stroke();
}

/** Roterende radarskærm (set fra siden ser den ud til at blive bredere og smallere). */
function radarDish(ctx, x, y, r, time, speed, lit = false) {
  const sp = Math.cos(time * speed);
  const w = Math.max(0.6, Math.abs(sp) * r);
  box(ctx, x - w, y - 1.4, w * 2, 2.8, sp > 0 ? '#d4dae4' : '#8b98ac', 0.6);
  if (lit && !burnt && Math.floor(time * 6) % 2) {
    ctx.fillStyle = '#ff5050';
    ctx.fillRect(x - 0.6, y - 3.4, 1.2, 1.2);
  }
}

// ---------- røg og vrag ----------
function smoke(ctx, x, gy, time, n, h, s, a = 0.5) {
  for (let i = 0; i < n; i++) {
    const p = (time * 0.38 + i / n) % 1;
    const r = s * (0.5 + p * 1.6);
    const px = x + p * h * 0.3 + Math.sin(time + i * 1.7) * 1.5;
    const py = gy - 4 - p * h;
    const g = ctx.createRadialGradient(px, py, 0, px, py, r);
    const al = a * (1 - p) * Math.min(1, p * 6);
    g.addColorStop(0, `rgba(48,46,50,${al.toFixed(3)})`);
    g.addColorStop(1, 'rgba(60,58,62,0)');
    ctx.fillStyle = g;
    ctx.fillRect(px - r, py - r, r * 2, r * 2);
  }
}

function embers(ctx, x, gy, w, time) {
  for (let i = 0; i < 3; i++) {
    if ((Math.floor(time * 7) + i) % 3 === 0) continue;
    ctx.fillStyle = i ? '#ffb347' : '#fff0a0';
    ctx.fillRect(x - w / 2 + ((i * 0.37 + 0.2) % 1) * w, gy - 1.5 - (i & 1), 0.9, 0.9);
  }
}

// ---------- enhederne ----------
const DRAW = {
  mg(ctx, u, x, gy, time) {
    shadow(ctx, x, gy, 20);
    sandbags(ctx, x, gy, 18, 5);
    // skytte og våben på trefod
    const py = gy - 6.2;
    box(ctx, x - 4.5, py - 1, 2.6, 3.5, '#5a6630', 0.8);
    ctx.fillStyle = C('#6b5a3a');
    ctx.beginPath();
    ctx.arc(x - 3.2, py - 2, 1.4, 0, TAU);
    ctx.fill();
    const [ex, ey] = barrel(ctx, x, py, u.aim, 7, 1.1, '#2e3038', false);
    if (gunFiring(u, time)) flash(ctx, ex, ey, u.aim, 2.2);
  },

  archie(ctx, u, x, gy, time) {
    shadow(ctx, x, gy, 18);
    // hjullavet fra 1. verdenskrig
    box(ctx, x - 8, gy - 3.2, 16, 1.8, '#6b5a3e');
    wheel(ctx, x - 4.5, gy - 3, 3);
    wheel(ctx, x + 4.5, gy - 3, 3);
    box(ctx, x - 2.5, gy - 8, 5, 5, '#77694c', 0.6);
    const [ex, ey] = barrel(ctx, x, gy - 7, u.aim, 11, 1.6, '#3a3528');
    if (flakFiring(u)) flash(ctx, ex, ey, u.aim, 3);
  },

  flak88(ctx, u, x, gy, time, col = '#8a8a6a') {
    shadow(ctx, x, gy, 26);
    // korsformet lavet med udstyr
    box(ctx, x - 12, gy - 2.2, 24, 2.2, shade(col, -0.2));
    box(ctx, x - 3.5, gy - 5, 7, 3, shade(col, -0.08), 0.5);
    box(ctx, x - 3, gy - 9, 6, 4.5, col, 0.8);
    const [ex, ey] = barrel(ctx, x, gy - 7.5, u.aim, 16, 2);
    shield(ctx, x, gy - 7.5, u.aim, col);
    if (flakFiring(u)) flash(ctx, ex, ey, u.aim, 3.6);
  },

  aaa85(ctx, u, x, gy, time) {
    DRAW.flak88(ctx, u, x, gy, time, '#5f6b52');
    // ildledningsradar ved siden af
    box(ctx, x + 13, gy - 5, 7, 5, '#5f6b52', 0.6);
    antenna(ctx, x + 16.5, gy - 5, gy - 9);
    radarDish(ctx, x + 16.5, gy - 10, 3.6, time, 3, u.lock > 0);
  },

  bofors(ctx, u, x, gy, time) {
    shadow(ctx, x, gy, 18);
    box(ctx, x - 8, gy - 2, 16, 2, '#4a5838');
    box(ctx, x - 3.5, gy - 7.5, 7, 5.5, '#5a6b4a', 0.8);
    box(ctx, x - 1.5, gy - 9, 3, 2, '#4e5e40', 0.4);
    const [ex, ey] = barrel(ctx, x, gy - 7, u.aim, 11, 1.4);
    if (gunFiring(u, time)) flash(ctx, ex, ey, u.aim, 2.6);
  },

  aaa37(ctx, u, x, gy, time) {
    shadow(ctx, x, gy, 18);
    box(ctx, x - 8, gy - 2, 16, 2, '#4c5642');
    wheel(ctx, x - 5, gy - 2, 2.2);
    wheel(ctx, x + 5, gy - 2, 2.2);
    box(ctx, x - 3.5, gy - 7.5, 7, 5, '#5f6b52', 0.8);
    const a = u.aim;
    barrel(ctx, x, gy - 6.6, a, 11, 1.1);
    const [ex, ey] = barrel(ctx, x, gy - 7.8, a, 11, 1.1);
    shield(ctx, x, gy - 7, a, '#5f6b52');
    if (gunFiring(u, time)) flash(ctx, ex, ey, a, 2.4);
  },

  zpu(ctx, u, x, gy, time) {
    shadow(ctx, x, gy, 15);
    box(ctx, x - 6, gy - 3, 12, 1.6, '#4c5642');
    wheel(ctx, x - 4, gy - 2.4, 2.3);
    wheel(ctx, x + 4, gy - 2.4, 2.3);
    box(ctx, x - 3, gy - 7, 6, 4, '#5f6b52', 0.6);
    let e;
    for (const k of [-1.3, -0.45, 0.45, 1.3]) e = barrel(ctx, x, gy - 6 + k * 0.8, u.aim, 9, 0.55, '#2e3038', false);
    if (gunFiring(u, time)) flash(ctx, e[0], e[1], u.aim, 2.2);
  },

  sa2(ctx, u, x, gy, time) {
    shadow(ctx, x, gy, 36);
    // affyringsrampe
    box(ctx, x - 9, gy - 3, 14, 3, '#5f6b52');
    const a = Math.max(0.06, Math.min(0.2, u.aim > 0.5 ? 0.5 - u.aim + 0.25 : u.aim));
    const px = x - 5;
    const py = gy - 4;
    barrel(ctx, px, py, a, 19, 1.1, '#3a3d4a', false);
    if (u.cd <= 0.5 || burnt) {
      // det lange hvide missil med finner og rød spids
      const A = a * TAU;
      const cx = Math.cos(A);
      const sy = Math.sin(A);
      const ox = px - sy * 2.2;
      const oy = py - cx * 2.2;
      ctx.lineCap = 'round';
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(ox + cx * 1.5, oy - sy * 1.5);
      ctx.lineTo(ox + cx * 22, oy - sy * 22);
      ctx.stroke();
      ctx.strokeStyle = C('#e8eaee');
      ctx.lineWidth = 1.9;
      ctx.stroke();
      ctx.lineCap = 'butt';
      ctx.fillStyle = C('#b13e53');
      ctx.beginPath();
      ctx.arc(ox + cx * 22, oy - sy * 22, 1, 0, TAU);
      ctx.fill();
      ctx.fillStyle = C('#9aa0aa');
      for (const t of [3, 13]) {
        const fx = ox + cx * t;
        const fy = oy - sy * t;
        ctx.beginPath();
        ctx.moveTo(fx - cx * 2.5, fy + sy * 2.5);
        ctx.lineTo(fx - sy * 2.4, fy - cx * 2.4);
        ctx.lineTo(fx, fy);
        ctx.fill();
      }
    }
    // radarvogn ("Fan Song")
    box(ctx, x + 10, gy - 7.5, 11, 5, '#7a8a3a', 0.6);
    wheel(ctx, x + 12.5, gy - 2.2, 2);
    wheel(ctx, x + 18.5, gy - 2.2, 2);
    box(ctx, x + 13, gy - 13, 5, 5.5, '#c0cbdc', 0.4);
    ctx.fillStyle = C('#59647a');
    for (let k = 0; k < 3; k++) ctx.fillRect(x + 13.6, gy - 12.2 + k * 1.6, 3.8, 0.6);
    if (u.lock > 0 && !burnt && Math.floor(time * 6) % 2) {
      ctx.fillStyle = '#ff5050';
      ctx.fillRect(x + 20, gy - 9, 1.2, 1.2);
    }
  },

  sa7(ctx, u, x, gy, time) {
    soldier(ctx, u, x, gy, '#4f5a24', '#3a3d4a');
  },
  igla(ctx, u, x, gy, time) {
    soldier(ctx, u, x, gy, '#8a7a54', '#4a4e3a');
  },

  shilka(ctx, u, x, gy, time) {
    shadow(ctx, x, gy, 24);
    tracks(ctx, x, gy, 22, 0);
    poly(ctx, [[x - 11.5, gy - 4], [x - 10, gy - 7.5], [x + 9, gy - 7.5], [x + 11.5, gy - 4]], '#5f6b52', gy - 7.5, gy - 4);
    // flad tårnkasse med fire rør og radar bagpå
    box(ctx, x - 5.5, gy - 11.5, 11, 4.2, '#66734f', 0.8);
    let e;
    for (const k of [-1.2, -0.4, 0.4, 1.2]) e = barrel(ctx, x + 1.5, gy - 9.5 + k * 0.7, u.aim, 10, 0.55, '#2e3038', false);
    antenna(ctx, x - 3.5, gy - 11.5, gy - 13.5);
    radarDish(ctx, x - 3.5, gy - 14.5, 3, time, 3, u.lock > 0);
    if (gunFiring(u, time)) flash(ctx, e[0], e[1], u.aim, 2.6);
  },

  ciws(ctx, u, x, gy, time) {
    shadow(ctx, x, gy, 24);
    wheel(ctx, x - 7.5, gy - 2.4, 2.4);
    wheel(ctx, x - 2, gy - 2.4, 2.4);
    wheel(ctx, x + 6.5, gy - 2.4, 2.4);
    poly(ctx, [[x - 11, gy - 3.5], [x - 11, gy - 8], [x + 7, gy - 8], [x + 11, gy - 5], [x + 11, gy - 3.5]], '#a89062', gy - 8, gy - 3.5);
    box(ctx, x - 5, gy - 12.5, 9, 4.5, '#b49c6c', 0.8);
    const [ex, ey] = barrel(ctx, x + 1, gy - 10.5, u.aim, 11, 1);
    antenna(ctx, x - 3, gy - 12.5, gy - 14.5);
    radarDish(ctx, x - 3, gy - 15.5, 3, time, 3.5, u.lock > 0);
    if (gunFiring(u, time)) flash(ctx, ex, ey, u.aim, 2.8);
  },

  tor(ctx, u, x, gy, time) {
    shadow(ctx, x, gy, 26);
    tracks(ctx, x, gy, 24, 0);
    poly(ctx, [[x - 12.5, gy - 4], [x - 11, gy - 8], [x + 10, gy - 8], [x + 12.5, gy - 4]], '#b49a64', gy - 8, gy - 4);
    // høj tårnkasse med lodrette missiler og radar på toppen
    box(ctx, x - 4.5, gy - 17, 9, 9.2, '#a68c58', 0.8);
    ctx.fillStyle = C('#7f6a40');
    for (let k = 0; k < 4; k++) ctx.fillRect(x - 3.6 + k * 2.1, gy - 16, 1.3, 7);
    antenna(ctx, x, gy - 17, gy - 18.5);
    radarDish(ctx, x, gy - 19.5, 5, time, 4, u.lock > 0);
  },

  radar(ctx, u, x, gy, time) {
    shadow(ctx, x, gy, 22);
    wheel(ctx, x - 6.5, gy - 2.4, 2.4);
    wheel(ctx, x + 5.5, gy - 2.4, 2.4);
    box(ctx, x - 9.5, gy - 8.5, 19, 5.2, '#6f7a4c', 0.8);
    box(ctx, x + 4, gy - 11, 5, 2.6, '#5f6a40', 0.5);
    ctx.strokeStyle = C('#3a3d4a');
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(x - 2, gy - 8.5);
    ctx.lineTo(x - 2, gy - 15);
    ctx.stroke();
    radarDish(ctx, x - 2, gy - 16.5, 9, time, 2.2, true);
  },

  depot(ctx, u, x, gy, time) {
    shadow(ctx, x, gy, 32);
    for (const [dx, w, h] of [[-8, 13, 12], [7, 12, 10]]) {
      const c = C('#c9c3b0');
      const x0 = x + dx - w / 2;
      ctx.fillStyle = OUT;
      rr(ctx, x0 - LW, gy - h - 1.6 - LW, w + LW * 2, h + 1.6 + LW * 2, 1.5);
      ctx.fill();
      const g = ctx.createLinearGradient(x0, 0, x0 + w, 0);
      g.addColorStop(0, shade(c, -0.25));
      g.addColorStop(0.3, shade(c, 0.3));
      g.addColorStop(0.6, c);
      g.addColorStop(1, shade(c, -0.4));
      ctx.fillStyle = g;
      ctx.fillRect(x0, gy - h, w, h);
      ctx.fillStyle = shade(c, 0.15);
      ctx.beginPath();
      ctx.ellipse(x + dx, gy - h, w / 2, 1.6, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = C('#b13e53');
      ctx.fillRect(x0, gy - h * 0.45, w, 1.1);
      // stige
      ctx.fillStyle = C('#5a5a62');
      ctx.fillRect(x0 + w - 2.5, gy - h, 0.5, h);
    }
    // rør mellem tankene
    box(ctx, x - 2, gy - 2.5, 4, 1.2, '#6a6a72');
  },

  ammo(ctx, u, x, gy, time) {
    shadow(ctx, x, gy, 30);
    // kasser stablet bag en sandsækkevold
    box(ctx, x - 9, gy - 10, 7, 6, '#5a6b3a', 0.4);
    box(ctx, x - 1.5, gy - 10, 7, 6, '#5a6b3a', 0.4);
    box(ctx, x - 5, gy - 15.5, 7, 5.5, '#667a42', 0.4);
    box(ctx, x + 6, gy - 7, 5, 4, '#4e5e34', 0.4);
    ctx.fillStyle = C('#ffcd75');
    for (const [bx, by] of [[-7.5, -8], [0, -8], [-3.5, -13.5]]) ctx.fillRect(x + bx, gy + by, 3.5, 0.7);
    sandbags(ctx, x, gy, 28, 5);
  },

  hq(ctx, u, x, gy, time) {
    shadow(ctx, x, gy, 40);
    // betonbygning med fladt tag, vinduer, dør og tagantenne med holdets flag
    box(ctx, x - 16, gy - 15, 32, 15, '#b5a88a', 0.5);
    box(ctx, x - 18, gy - 17.5, 36, 3, '#6e6450', 0.6);
    box(ctx, x - 6, gy - 22, 10, 4.5, '#a0947a', 0.5);
    for (let k = 0; k < 4; k++) {
      const wx = x - 13 + k * 7.5;
      if (k === 2) continue;
      box(ctx, wx, gy - 11.5, 4, 4, '#3a3d4a', 0.3);
      ctx.fillStyle = burnt ? '#3a2a20' : Math.floor(time * 0.7 + k) % 4 ? '#ffcd75' : '#73a0c0';
      ctx.fillRect(wx + 0.6, gy - 10.9, 2.8, 1.2);
    }
    box(ctx, x + 2.5, gy - 8, 5, 8, '#5a4a36', 0.3);
    // sandsække foran
    sandbags(ctx, x - 8, gy, 10, 3);
    antenna(ctx, x + 12, gy - 17.5, gy - 32);
    if (!burnt) {
      ctx.fillStyle = u.side === 0 ? '#ffcd75' : '#73eff7';
      const fl = Math.sin(time * 5) * 1.5;
      ctx.beginPath();
      ctx.moveTo(x + 12, gy - 32);
      ctx.quadraticCurveTo(x + 16, gy - 31 - fl, x + 20, gy - 29 + fl);
      ctx.lineTo(x + 12, gy - 26);
      ctx.fill();
    }
  },

  truck(ctx, u, x, gy, time) {
    const d = u.vx < 0 ? -1 : 1;
    shadow(ctx, x, gy, 22);
    if (u.alive && u.vx && !burnt) {
      for (let i = 0; i < 3; i++) {
        const p = (time * 1.4 + i / 3) % 1;
        ctx.fillStyle = `rgba(170,150,110,${(0.45 * (1 - p)).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(x - d * (11 + p * 8), gy - 1.5 - p * 3, 1 + p * 2.5, 0, TAU);
        ctx.fill();
      }
    }
    // lad med presenning og førerhus foran
    const bx = d > 0 ? x - 10 : x - 2;
    box(ctx, bx, gy - 6, 12, 2.6, '#4f5a2f', 0.3);
    poly(ctx, [[bx, gy - 6], [bx, gy - 11], [bx + 1.5, gy - 12], [bx + 10.5, gy - 12], [bx + 12, gy - 11], [bx + 12, gy - 6]], '#7a8a4a', gy - 12, gy - 6);
    ctx.strokeStyle = C('#5f6b38');
    ctx.lineWidth = 0.5;
    for (const k of [3, 6, 9]) {
      ctx.beginPath();
      ctx.moveTo(bx + k, gy - 11.8);
      ctx.lineTo(bx + k, gy - 6.2);
      ctx.stroke();
    }
    const cx = d > 0 ? x + 2.5 : x - 9.5;
    const nose = d > 0 ? cx + 7 : cx;
    poly(ctx, d > 0
      ? [[cx, gy - 3.5], [cx, gy - 10], [cx + 4, gy - 10], [cx + 5.5, gy - 7], [nose, gy - 6.5], [nose, gy - 3.5]]
      : [[cx + 7, gy - 3.5], [cx + 7, gy - 10], [cx + 3, gy - 10], [cx + 1.5, gy - 7], [nose, gy - 6.5], [nose, gy - 3.5]], '#5f6b42', gy - 10, gy - 3.5);
    ctx.fillStyle = C('#a8c8e0');
    ctx.fillRect(d > 0 ? cx + 2.3 : cx + 2.2, gy - 9.2, 2.5, 2);
    wheel(ctx, x - 7 * d, gy - 2.2, 2.2);
    wheel(ctx, x - 3 * d, gy - 2.2, 2.2);
    wheel(ctx, x + 6.5 * d, gy - 2.2, 2.2);
  },

  tank(ctx, u, x, gy, time) {
    const d = u.vx < 0 ? -1 : 1;
    shadow(ctx, x, gy, 24);
    tracks(ctx, x, gy, 21, u.alive && !burnt ? time * 6 * d : 0);
    // skrå skrog, rundt tårn og langt rør
    poly(ctx, [[x - 11 * d, gy - 4], [x - 10 * d, gy - 7.5], [x + 7 * d, gy - 7.5], [x + 11.5 * d, gy - 4.5], [x + 11 * d, gy - 4]], '#59663f', gy - 7.5, gy - 4);
    const tx = x - 1 * d;
    poly(ctx, [[tx - 5.5, gy - 7.5], [tx - 4.5, gy - 11], [tx + 4, gy - 11.5], [tx + 5.5, gy - 7.5]], '#4f5a34', gy - 11.5, gy - 7.5);
    box(ctx, tx - 2.5 * d - 1, gy - 12.6, 2.6, 1.4, '#47512e', 0.5);
    barrel(ctx, tx + 4 * d, gy - 9.5, d < 0 ? 0.5 : burnt ? -0.02 : 0, 11, 1.3, '#3a4028');
  },
};

function shield(ctx, x, y, aim, col) {
  // skjoldplade foran skytterne (lodret plade, let skrå)
  poly(ctx, [[x + 1.2, y + 2.5], [x + 1.8, y - 4.5], [x + 3.4, y - 4], [x + 3, y + 2.5]], shade(col, 0.08), y - 4.5, y + 2.5);
}

function soldier(ctx, u, x, gy, uni, tube) {
  shadow(ctx, x, gy, 8);
  // knælende soldat med skulderraket
  box(ctx, x - 1.6, gy - 2, 3.8, 2, uni, 0.6);
  box(ctx, x - 1.3, gy - 6.5, 2.8, 4.6, uni, 0.8);
  ctx.fillStyle = OUT;
  ctx.beginPath();
  ctx.arc(x, gy - 7.6, 1.7, 0, TAU);
  ctx.fill();
  ctx.fillStyle = C('#d0a070');
  ctx.beginPath();
  ctx.arc(x, gy - 7.6, 1.15, 0, TAU);
  ctx.fill();
  ctx.fillStyle = C(shade(uni, -0.2));
  ctx.fillRect(x - 1.4, gy - 9.3, 2.8, 1.1);
  const a = Math.max(0.05, Math.min(0.45, u.aim));
  barrel(ctx, x - 3 * Math.cos(a * TAU), gy - 6.8 + 3 * Math.sin(a * TAU), a, 8.5, 1.5, tube, false);
}

/** Skyder en maskinkanon lige nu? (byger: u.bt tæller inde i bygen) */
function gunFiring(u, time) {
  const T = UNIT_TYPES[u.k];
  if (!u.alive || !(u.bt > 0) || u.cd > 0.2) return false;
  if (T.burst) {
    const period = T.burst[0] + T.burst[1];
    if (u.bt % period >= T.burst[0]) return false;
  }
  return Math.floor(time * 30) % 3 !== 0;
}
const flakFiring = (u) => {
  const T = UNIT_TYPES[u.k];
  return u.alive && T.reload && u.cd > T.reload * 0.85 - 0.12;
};

/** Tegn én jordenhed (ikke balloner, pilot og landingsplads). Returnerer false, hvis typen ikke findes her. */
export function drawUnitSharp(ctx, u, T, x, gy, time) {
  const f = DRAW[T.id];
  if (!f) return false;
  if (u.alive) {
    f(ctx, u, x, gy, time);
    return true;
  }
  // udbrændt vrag af samme form; bygninger falder sammen til en ruin
  burnt = true;
  const big = T.id === 'depot' || T.id === 'ammo' || T.id === 'hq';
  ctx.save();
  if (big) {
    ctx.translate(x, gy);
    ctx.scale(1, 0.45);
    ctx.translate(-x, -gy);
  }
  const ghost = { ...u, aim: Math.min(u.aim, 0.04), lock: 0, cd: 9 };
  f(ctx, ghost, x, gy, time);
  ctx.restore();
  burnt = false;
  embers(ctx, x, gy, T.r * 1.4, time + u.x);
  smoke(ctx, x, gy, time + (u.x % 7), big ? 5 : 3, big ? 55 : 32, big ? 5 : 3.5, big ? 0.6 : 0.5);
  return true;
}
