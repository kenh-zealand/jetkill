// font.js – lille 3×5-pixelskrift (med Æ, Ø og Å), så teksten er skarp i lav opløsning.

const G = {
  '"': ['x.x', 'x.x', '...', '...', '...'],
  "'": ['.x.', '.x.', '...', '...', '...'],
  '–': ['...', '...', 'xxx', '...', '...'],
  A: ['.x.', 'x.x', 'xxx', 'x.x', 'x.x'],
  B: ['xx.', 'x.x', 'xx.', 'x.x', 'xx.'],
  C: ['.xx', 'x..', 'x..', 'x..', '.xx'],
  D: ['xx.', 'x.x', 'x.x', 'x.x', 'xx.'],
  E: ['xxx', 'x..', 'xx.', 'x..', 'xxx'],
  F: ['xxx', 'x..', 'xx.', 'x..', 'x..'],
  G: ['.xx', 'x..', 'x.x', 'x.x', '.xx'],
  H: ['x.x', 'x.x', 'xxx', 'x.x', 'x.x'],
  I: ['xxx', '.x.', '.x.', '.x.', 'xxx'],
  J: ['..x', '..x', '..x', 'x.x', '.x.'],
  K: ['x.x', 'xx.', 'x..', 'xx.', 'x.x'],
  L: ['x..', 'x..', 'x..', 'x..', 'xxx'],
  M: ['x.x', 'xxx', 'xxx', 'x.x', 'x.x'],
  N: ['xx.', 'x.x', 'x.x', 'x.x', 'x.x'],
  O: ['.x.', 'x.x', 'x.x', 'x.x', '.x.'],
  P: ['xx.', 'x.x', 'xx.', 'x..', 'x..'],
  Q: ['.x.', 'x.x', 'x.x', 'xx.', '.xx'],
  R: ['xx.', 'x.x', 'xx.', 'x.x', 'x.x'],
  S: ['.xx', 'x..', '.x.', '..x', 'xx.'],
  T: ['xxx', '.x.', '.x.', '.x.', '.x.'],
  U: ['x.x', 'x.x', 'x.x', 'x.x', 'xxx'],
  V: ['x.x', 'x.x', 'x.x', 'x.x', '.x.'],
  W: ['x.x', 'x.x', 'xxx', 'xxx', 'x.x'],
  X: ['x.x', 'x.x', '.x.', 'x.x', 'x.x'],
  Y: ['x.x', 'x.x', '.x.', '.x.', '.x.'],
  Z: ['xxx', '..x', '.x.', 'x..', 'xxx'],
  Æ: ['.xx', 'xx.', 'xxx', 'xx.', 'x.x'],
  Ø: ['.xx', 'x.x', 'xxx', 'x.x', 'xx.'],
  Å: ['.x.', '...', 'xxx', 'x.x', 'xxx', 'x.x'], // 6 rækker: ringen står over linjen
  0: ['xxx', 'x.x', 'x.x', 'x.x', 'xxx'],
  1: ['.x.', 'xx.', '.x.', '.x.', 'xxx'],
  2: ['xx.', '..x', '.x.', 'x..', 'xxx'],
  3: ['xx.', '..x', '.x.', '..x', 'xx.'],
  4: ['x.x', 'x.x', 'xxx', '..x', '..x'],
  5: ['xxx', 'x..', 'xx.', '..x', 'xx.'],
  6: ['.xx', 'x..', 'xxx', 'x.x', 'xxx'],
  7: ['xxx', '..x', '.x.', '.x.', '.x.'],
  8: ['xxx', 'x.x', 'xxx', 'x.x', 'xxx'],
  9: ['xxx', 'x.x', 'xxx', '..x', 'xx.'],
  '.': ['...', '...', '...', '...', '.x.'],
  ',': ['...', '...', '...', '.x.', 'x..'],
  ':': ['...', '.x.', '...', '.x.', '...'],
  '-': ['...', '...', 'xxx', '...', '...'],
  '+': ['...', '.x.', 'xxx', '.x.', '...'],
  '/': ['..x', '..x', '.x.', 'x..', 'x..'],
  '%': ['x.x', '..x', '.x.', 'x..', 'x.x'],
  '!': ['.x.', '.x.', '.x.', '...', '.x.'],
  '?': ['xx.', '..x', '.x.', '...', '.x.'],
  '(': ['.x.', 'x..', 'x..', 'x..', '.x.'],
  ')': ['.x.', '..x', '..x', '..x', '.x.'],
  '<': ['..x', '.x.', 'x..', '.x.', '..x'],
  '>': ['x..', '.x.', '..x', '.x.', 'x..'],
  '=': ['...', 'xxx', '...', 'xxx', '...'],
  '°': ['xx.', 'xx.', '...', '...', '...'],
  '↑': ['.x.', 'xxx', '.x.', '.x.', '.x.'],
  '↓': ['.x.', '.x.', '.x.', 'xxx', '.x.'],
  '←': ['...', 'x..', 'xxx', 'x..', '...'],
  '→': ['...', '..x', 'xxx', '..x', '...'],
  ' ': ['...', '...', '...', '...', '...'],
  '×': ['...', 'x.x', '.x.', 'x.x', '...'],
};
export function textWidth(str) {
  return String(str).length * 4 - 1;
}

// ------------------------------------------------------------ skarp tekst
// Små tekster (skala 1 og 2) tegnes ikke i pixellaget, men samles og tegnes til sidst i skærmens
// fulde opløsning med en fed skrift og mørk kant. Bredden følger pixelskriftens (4 enheder pr. tegn),
// så alle layouts passer. Store titler (skala 3+) beholder pixelskriften.
const FONT = '"Trebuchet MS", "DejaVu Sans Condensed", "Liberation Sans Narrow", "Arial Narrow", "DejaVu Sans", Arial, sans-serif';
// mørke farver til lys tekst på mørk bund løftes, så de kan læses
const LIFT = { '#566c86': '#8ea3bf', '#333c57': '#6f7fa3', '#b13e53': '#f0627a' };
let layer = null;

/** Start et nyt billede: tekst til lærredet ctx samles og tegnes skarpt med flushText. */
export function beginText(ctx) {
  layer = { ctx, q: [] };
}

/** Tegn den samlede tekst på det store lærred out (k = skærmpixel pr. spilpixel). */
export function flushText(out, k) {
  if (!layer) return;
  out.save();
  out.textBaseline = 'middle';
  out.lineJoin = 'round';
  // først billeder i høj opløsning (fly i menuerne), så teksten
  out.imageSmoothingEnabled = false;
  for (const t of layer.q) {
    if (!t.img) continue;
    out.setTransform(1, 0, 0, 1, 0, 0);
    out.globalAlpha = t.alpha;
    out.drawImage(t.img, (t.m.a * t.x + t.m.e) * k, (t.m.d * t.y + t.m.f) * k, t.w * t.m.a * k, t.h * t.m.d * k);
  }
  for (const t of layer.q) {
    if (t.img) continue;
    const f = 7.4 * t.scale; // skriftstørrelse i spilpixel: versaler ca. 5,5 høje
    out.font = `bold ${Math.round(f * k * t.m.a)}px ${FONT}`;
    const target = textWidth(t.str) * t.scale * t.m.a * k;
    const mw = out.measureText(t.str).width || 1;
    // korte tekster (fx + og -) klemmes ikke, de centreres i deres felt
    const short = t.str.length <= 2;
    const sx = mw > target && !short ? target / mw : 1;
    const w = mw * sx;
    let px = (t.m.a * t.x + t.m.e) * k;
    if (short && t.align === 'left') px += (target - w) / 2;
    const py = (t.m.d * (t.y + 2.5 * t.scale) + t.m.f) * k;
    const x0 = t.align === 'center' ? px - w / 2 : t.align === 'right' ? px - w : px;
    out.setTransform(sx, 0, 0, 1, x0, py);
    out.globalAlpha = t.alpha;
    // kant: tyk ved tekst med skygge (på himlen), tynd ellers
    out.lineWidth = (t.shadow ? 0.34 : 0.16) * f * k * t.m.a / sx;
    out.strokeStyle = '#1a1c2c';
    out.strokeText(t.str, 0, 0);
    if (t.shadow) {
      out.fillStyle = 'rgba(26,28,44,0.55)';
      out.fillText(t.str, 0, Math.max(1, 0.09 * f * k));
    }
    out.fillStyle = t.color;
    out.fillText(t.str, 0, 0);
  }
  out.restore();
  layer.q = [];
}

/**
 * Tegn et billede i høj opløsning ovenpå (x, y, w, h i spilpixel). Giver false, hvis der ikke
 * er et tekstlag til ctx; så må kalderen selv tegne et billede i lav opløsning.
 */
export function drawHiImage(ctx, img, x, y, w, h) {
  if (!layer || ctx !== layer.ctx) return false;
  layer.q.push({ img, x, y, w, h, m: ctx.getTransform(), alpha: ctx.globalAlpha });
  return true;
}

function queue(ctx, str, x, y, color, align, scale, shadow) {
  if (!layer || ctx !== layer.ctx || scale >= 3 || typeof color !== 'string') return false;
  const m = ctx.getTransform();
  const c = color.toLowerCase();
  layer.q.push({ str, x, y, color: shadow ? color : LIFT[c] || color, align, scale, shadow, m, alpha: ctx.globalAlpha });
  return true;
}

/** Tegn tekst. align: 'left' | 'center' | 'right'. scale: heltal. */
export function drawText(ctx, str, x, y, color, align = 'left', scale = 1) {
  str = String(str).toUpperCase();
  if (queue(ctx, str, x, y, color, align, scale, false)) return;
  let w = textWidth(str) * scale;
  let cx = align === 'center' ? Math.round(x - w / 2) : align === 'right' ? x - w : x;
  ctx.fillStyle = color;
  for (const ch of str) {
    const gl = G[ch] || G['?'];
    const off = gl.length === 6 ? -1 : 0;
    for (let r = 0; r < gl.length; r++) {
      const row = gl[r];
      for (let c = 0; c < 3; c++) {
        if (row[c] === 'x') ctx.fillRect(cx + c * scale, y + (r + off) * scale, scale, scale);
      }
    }
    cx += 4 * scale;
  }
}

/** Tekst med mørk skygge, så den kan læses på himlen. */
export function drawTextShadow(ctx, str, x, y, color, align = 'left', scale = 1) {
  if (queue(ctx, String(str).toUpperCase(), x, y, color, align, scale, true)) return;
  if (scale >= 3) {
    // store titler: pixelskrift med mørk kant hele vejen rundt og skygge under
    const o = Math.max(1, Math.floor(scale / 3));
    for (const [dx, dy] of [[-o, 0], [o, 0], [0, -o], [0, o], [o, o + Math.ceil(scale / 2)]]) drawText(ctx, str, x + dx, y + dy, '#1a1c2c', align, scale);
    drawText(ctx, str, x, y, color, align, scale);
    return;
  }
  if (scale === 1) drawText(ctx, str, x + 1, y + 1, '#1a1c2c', align, scale);
  else drawText(ctx, str, x, y + Math.ceil(scale / 2), '#1a1c2c', align, scale);
  drawText(ctx, str, x, y, color, align, scale);
}
