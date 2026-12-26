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

/** Tegn tekst. align: 'left' | 'center' | 'right'. scale: heltal. */
export function drawText(ctx, str, x, y, color, align = 'left', scale = 1) {
  str = String(str).toUpperCase();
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
  if (scale === 1) drawText(ctx, str, x + 1, y + 1, '#1a1c2c', align, scale);
  else drawText(ctx, str, x, y + Math.ceil(scale / 2), '#1a1c2c', align, scale);
  drawText(ctx, str, x, y, color, align, scale);
}
