/**
 * Forhindringer (bygninger, tårne, klipper) tegnet skarpt med lys fra venstre, skygge til højre og kontur.
 * Kun udseende: kollisionsfladen er stadig rektanglet [x, y, w, h] fra banedata, og intet tegnes uden for det
 * (bortset fra røg, antenner og blink).
 */
const TAU = Math.PI * 2;
const OUT = '#1a1c2c';

function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Vandret toning: lys venstre side, mørk højre side (cylinder- eller kasseagtig). */
function sideLight(ctx, x, w, light, base, dark, round = false) {
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, light);
  g.addColorStop(round ? 0.3 : 0.08, base);
  g.addColorStop(round ? 0.7 : 0.75, base);
  g.addColorStop(1, dark);
  return g;
}

function outline(ctx, lw = 1) {
  ctx.strokeStyle = OUT;
  ctx.lineWidth = lw;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function building(ctx, x, y, w, h, time, seed) {
  // muret byhus/fabrik: facade med gesims, vinduer i rammer (nogle oplyste), dør og tagkant
  ctx.beginPath();
  ctx.rect(x, y + 3, w, h - 3);
  ctx.fillStyle = sideLight(ctx, x, w, '#dcc8a0', '#c8b48e', '#9a8664');
  ctx.fill();
  outline(ctx);
  // murstensfuger
  ctx.fillStyle = 'rgba(120,96,64,0.22)';
  for (let yy = y + 6; yy < y + h; yy += 3) ctx.fillRect(x + 0.5, yy, w - 1, 0.4);
  // gesims og tagkant
  ctx.beginPath();
  ctx.rect(x - 2, y, w + 4, 4);
  ctx.fillStyle = '#8a7656';
  ctx.fill();
  outline(ctx, 0.8);
  ctx.fillStyle = '#b8a37c';
  ctx.fillRect(x - 1.5, y + 0.5, w + 3, 1);
  // vinduer
  let i = 0;
  for (let yy = y + 9; yy < y + h - 14; yy += 14) {
    for (let xx = x + 5; xx < x + w - 9; xx += 13) {
      const lit = hash(seed + i++) < 0.3;
      ctx.fillStyle = '#6a5a44';
      ctx.fillRect(xx - 1, yy - 1, 9, 9.5);
      ctx.fillStyle = lit ? '#ffd88a' : '#3d4660';
      ctx.fillRect(xx, yy, 7, 7);
      if (!lit) {
        ctx.fillStyle = 'rgba(160,190,220,0.45)';
        ctx.fillRect(xx, yy, 3, 2.5);
      }
      ctx.fillStyle = '#6a5a44';
      ctx.fillRect(xx + 3.2, yy, 0.6, 7);
      ctx.fillRect(xx, yy + 3.2, 7, 0.6);
      ctx.fillStyle = '#e8dcc0';
      ctx.fillRect(xx - 1, yy + 7.5, 9, 1);
    }
  }
  // dør
  const dx = x + w / 2 - 4;
  ctx.fillStyle = '#4a3a2a';
  ctx.fillRect(dx, y + h - 11, 8, 11);
  ctx.fillStyle = '#6a5440';
  ctx.fillRect(dx + 1, y + h - 10, 2.6, 10);
}

function tower(ctx, x, y, w, h, time, seed) {
  // glasskyskraber: lodrette sprosser, skrå genspejling af himlen, oplyste etager og teknikhus på taget
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.fillStyle = sideLight(ctx, x, w, '#a8c8e0', '#6f96b4', '#3a5a76');
  ctx.fill();
  // genspejling
  ctx.save();
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  for (let k = 0; k < 3; k++) {
    const oy = y + ((seed * 7 + k * 160) % (h + 80)) - 40;
    ctx.beginPath();
    ctx.moveTo(x, oy);
    ctx.lineTo(x + w, oy - w * 0.9);
    ctx.lineTo(x + w, oy - w * 0.9 + 14 + k * 8);
    ctx.lineTo(x, oy + 14 + k * 8);
    ctx.fill();
  }
  // etager og sprosser
  ctx.fillStyle = 'rgba(20,30,50,0.35)';
  for (let yy = y + 5; yy < y + h; yy += 5) ctx.fillRect(x, yy, w, 0.7);
  ctx.fillStyle = 'rgba(20,30,50,0.25)';
  for (let xx = x + 5; xx < x + w; xx += 5) ctx.fillRect(xx, y, 0.6, h);
  // nogle oplyste vinduer
  let i = 0;
  for (let yy = y + 6; yy < y + h - 4; yy += 5) {
    for (let xx = x + 1; xx < x + w - 4; xx += 5) {
      if (hash(seed + i++) < 0.08) {
        ctx.fillStyle = 'rgba(255,230,150,0.8)';
        ctx.fillRect(xx, yy, 3.8, 3.6);
      }
    }
  }
  ctx.restore();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  outline(ctx);
  // teknikhus og antenne med blink
  ctx.beginPath();
  ctx.rect(x + w * 0.2, y - 5, w * 0.45, 5);
  ctx.fillStyle = '#5a6a7a';
  ctx.fill();
  outline(ctx, 0.8);
  ctx.fillStyle = '#3a3a48';
  ctx.fillRect(x + w / 2 - 0.6, y - 16, 1.2, 11);
  if (Math.floor(time * 2) % 2) {
    ctx.fillStyle = '#ff4040';
    ctx.beginPath();
    ctx.arc(x + w / 2, y - 16, 1.8, 0, TAU);
    ctx.fill();
  }
}

function mast(ctx, x, y, w, h, time) {
  // gittermast i røde og hvide bånd med tværstivere
  const band = 40;
  for (let yy = y, k = 0; yy < y + h; yy += band / 2, k++) {
    ctx.strokeStyle = k % 2 ? '#e8e8e8' : '#c23a3a';
    ctx.lineWidth = 1.4;
    const y1 = Math.min(y + h, yy + band / 2);
    ctx.beginPath();
    ctx.moveTo(x + 0.7, yy);
    ctx.lineTo(x + 0.7, y1);
    ctx.moveTo(x + w - 0.7, yy);
    ctx.lineTo(x + w - 0.7, y1);
    for (let z = yy; z < y1; z += 8) {
      ctx.moveTo(x + 0.7, z);
      ctx.lineTo(x + w - 0.7, Math.min(y1, z + 8));
      ctx.moveTo(x + w - 0.7, z);
      ctx.lineTo(x + 0.7, Math.min(y1, z + 8));
    }
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(26,28,44,0.6)';
  ctx.lineWidth = 0.5;
  ctx.strokeRect(x, y, w, h);
  // platforme og antenner
  for (let yy = y + 50; yy < y + h - 20; yy += 90) {
    ctx.fillStyle = '#5a5a62';
    ctx.fillRect(x - 2, yy, w + 4, 2);
    ctx.fillStyle = '#d0d4dc';
    ctx.fillRect(x - 4, yy - 6, 3, 6);
  }
  if (Math.floor(time * 2) % 2) {
    ctx.fillStyle = '#ff4040';
    ctx.beginPath();
    ctx.arc(x + w / 2, y - 1, 2.2, 0, TAU);
    ctx.fill();
  }
}

function church(ctx, x, y, w, h, time, seed) {
  // stenkirketårn: kvadersten, spir med kobbertag, kors, buede vinduer og ur
  ctx.beginPath();
  ctx.rect(x, y + 40, w, h - 40);
  ctx.fillStyle = sideLight(ctx, x, w, '#e4dcc8', '#cfc6b2', '#9c9482');
  ctx.fill();
  outline(ctx);
  ctx.fillStyle = 'rgba(110,100,84,0.3)';
  for (let yy = y + 44, r = 0; yy < y + h; yy += 5, r++) {
    ctx.fillRect(x + 0.5, yy, w - 1, 0.5);
    for (let xx = x + (r % 2) * 4 + 4; xx < x + w; xx += 8) ctx.fillRect(xx, yy, 0.5, 5);
  }
  // spir
  ctx.beginPath();
  ctx.moveTo(x - 2, y + 41);
  ctx.lineTo(x + w / 2, y + 2);
  ctx.lineTo(x + w + 2, y + 41);
  ctx.closePath();
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, '#7fa898');
  g.addColorStop(0.5, '#5a8070');
  g.addColorStop(0.5, '#456858');
  g.addColorStop(1, '#2f4a40');
  ctx.fillStyle = g;
  ctx.fill();
  outline(ctx);
  // kors
  ctx.fillStyle = '#d8b860';
  ctx.fillRect(x + w / 2 - 0.6, y - 6, 1.2, 9);
  ctx.fillRect(x + w / 2 - 2.5, y - 3.5, 5, 1.2);
  // ur
  ctx.fillStyle = OUT;
  ctx.beginPath();
  ctx.arc(x + w / 2, y + 52, 5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#f0e8d0';
  ctx.beginPath();
  ctx.arc(x + w / 2, y + 52, 4, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y + 52);
  ctx.lineTo(x + w / 2, y + 49);
  ctx.moveTo(x + w / 2, y + 52);
  ctx.lineTo(x + w / 2 + 2.4, y + 53);
  ctx.stroke();
  // buede lydhuller og vinduer
  for (let yy = y + 64; yy < y + h - 16; yy += 30) {
    ctx.fillStyle = '#2e2a30';
    ctx.beginPath();
    ctx.moveTo(x + w / 2 - 3.5, yy + 12);
    ctx.lineTo(x + w / 2 - 3.5, yy + 3.5);
    ctx.arc(x + w / 2, yy + 3.5, 3.5, Math.PI, TAU);
    ctx.lineTo(x + w / 2 + 3.5, yy + 12);
    ctx.fill();
    ctx.fillStyle = 'rgba(232,216,160,0.5)';
    ctx.fillRect(x + w / 2 - 2.6, yy + 2, 1.4, 9);
  }
  // dør
  ctx.fillStyle = '#4a3a2a';
  ctx.beginPath();
  ctx.moveTo(x + w / 2 - 4, y + h);
  ctx.lineTo(x + w / 2 - 4, y + h - 8);
  ctx.arc(x + w / 2, y + h - 8, 4, Math.PI, TAU);
  ctx.lineTo(x + w / 2 + 4, y + h);
  ctx.fill();
}

function chimney(ctx, x, y, w, h, time) {
  // fabriksskorsten i tegl: rund toning, bånd, krave og røg
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x + 0.8, y + 4);
  ctx.lineTo(x + w - 0.8, y + 4);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
  ctx.fillStyle = sideLight(ctx, x, w, '#b86a52', '#8c4a38', '#5a2e22', true);
  ctx.fill();
  outline(ctx);
  ctx.fillStyle = 'rgba(60,30,20,0.25)';
  for (let yy = y + 8; yy < y + h; yy += 2.5) ctx.fillRect(x + 1, yy, w - 2, 0.4);
  ctx.fillStyle = '#5e3226';
  for (let yy = y + 14; yy < y + h; yy += 30) ctx.fillRect(x + 0.5, yy, w - 1, 2.5);
  // krave
  ctx.beginPath();
  ctx.rect(x - 1.5, y, w + 3, 5);
  ctx.fillStyle = '#3a2a24';
  ctx.fill();
  outline(ctx, 0.8);
  ctx.fillStyle = '#6a4a3c';
  ctx.fillRect(x - 1, y + 0.6, w + 2, 1);
  // røg
  for (let i = 0; i < 6; i++) {
    const p = (time * 0.3 + i / 6) % 1;
    const r = 3 + p * 12;
    const px = x + w / 2 + p * 34 + Math.sin(time + i) * 2;
    const py = y - 2 - p * 44;
    const g = ctx.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, `rgba(72,70,78,${(0.5 * (1 - p)).toFixed(3)})`);
    g.addColorStop(1, 'rgba(80,78,86,0)');
    ctx.fillStyle = g;
    ctx.fillRect(px - r, py - r, r * 2, r * 2);
  }
}

function ruin(ctx, x, y, w, h, time, seed) {
  // udbombet husgavl: takket top, synlige etager, tomme vinduer og murbrokker
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x, y + 18);
  ctx.lineTo(x + w * 0.12, y + 14);
  ctx.lineTo(x + w * 0.3, y);
  ctx.lineTo(x + w * 0.38, y + 8);
  ctx.lineTo(x + w * 0.45, y + 12);
  ctx.lineTo(x + w * 0.58, y + 4);
  ctx.lineTo(x + w * 0.7, y + 6);
  ctx.lineTo(x + w * 0.85, y + 22);
  ctx.lineTo(x + w, y + 30);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
  ctx.fillStyle = sideLight(ctx, x, w, '#a49c8e', '#8b8478', '#625c52');
  ctx.fill();
  outline(ctx);
  ctx.save();
  ctx.clip();
  // pudsskader og sod
  for (let k = 0; k < 6; k++) {
    const px = x + hash(seed + k) * w;
    const py = y + 20 + hash(seed + k + 9) * (h - 30);
    ctx.fillStyle = k % 2 ? 'rgba(160,110,80,0.35)' : 'rgba(40,36,34,0.3)';
    ctx.beginPath();
    ctx.ellipse(px, py, 4 + hash(k) * 4, 3, 0, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(60,55,48,0.5)';
  for (let yy = y + 26; yy < y + h; yy += 26) ctx.fillRect(x, yy, w, 1.2);
  ctx.restore();
  // tomme vinduer
  for (let yy = y + 32; yy < y + h - 10; yy += 26) {
    for (const fx of [0.3, 0.7]) {
      const wx = x + w * fx;
      ctx.fillStyle = '#2a2624';
      ctx.beginPath();
      ctx.moveTo(wx - 3.5, yy + 10);
      ctx.lineTo(wx - 3.5, yy + 3.5);
      ctx.arc(wx, yy + 3.5, 3.5, Math.PI, TAU);
      ctx.lineTo(wx + 3.5, yy + 10);
      ctx.fill();
    }
  }
  // murbrokker ved foden
  for (let k = 0; k < 7; k++) {
    const bx = x - 2 + hash(seed * 3 + k) * (w + 4);
    const s = 2 + hash(k + seed) * 3;
    ctx.fillStyle = k % 2 ? '#7a7266' : '#948c7e';
    ctx.fillRect(bx, y + h - s, s * 1.3, s);
  }
}

function karst(ctx, x, y, w, h, time, seed) {
  // kalkstenstårn: lodrette furer, afrundet top, mørke sprækker og bevoksning i klynger på hylderne
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x + 2, y + 30);
  ctx.quadraticCurveTo(x + w * 0.2, y - 4, x + w * 0.55, y + 4);
  ctx.quadraticCurveTo(x + w, y + 8, x + w - 2, y + 40);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
  ctx.fillStyle = sideLight(ctx, x, w, '#c4cac0', '#a2a99e', '#646c62', true);
  ctx.fill();
  outline(ctx);
  ctx.save();
  ctx.clip();
  // furer og regnstriber
  for (let k = 0; k < 9; k++) {
    const fx = x + (k + 0.5) * (w / 9) + (hash(seed + k) - 0.5) * 4;
    ctx.strokeStyle = k % 3 ? 'rgba(70,78,70,0.25)' : 'rgba(50,56,52,0.4)';
    ctx.lineWidth = 0.8 + hash(k) * 1.2;
    ctx.beginPath();
    ctx.moveTo(fx, y + 10 + hash(seed + k * 3) * 30);
    ctx.bezierCurveTo(fx + 2, y + h * 0.4, fx - 2, y + h * 0.7, fx + 1, y + h);
    ctx.stroke();
  }
  // vandrette hylder med skygge
  for (let k = 0; k < 4; k++) {
    const ly = y + 40 + hash(seed + k * 5) * (h - 60);
    ctx.fillStyle = 'rgba(40,44,40,0.3)';
    ctx.fillRect(x, ly + 1, w, 1.5);
    ctx.fillStyle = 'rgba(230,236,226,0.35)';
    ctx.fillRect(x, ly, w, 0.8);
  }
  ctx.restore();
  // bevoksning: klynger af løv med lys top, i to grønne toner
  const tuft = (cx, cy, s) => {
    for (const [dx, dy, r, c] of [[0, 1, 1, '#24563a'], [-0.7, 0.6, 0.75, '#2f6b46'], [0.7, 0.7, 0.7, '#2f6b46'], [-0.2, -0.1, 0.65, '#3f8a56'], [0.35, 0.1, 0.5, '#58a868']]) {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(cx + dx * s, cy + dy * s, r * s, 0, TAU);
      ctx.fill();
    }
  };
  // på toppen
  for (let k = 0; k < 4; k++) tuft(x + w * (0.15 + k * 0.22), y + 4 + Math.abs(k - 1.5) * 3, 4.5 + hash(seed + k) * 2);
  // på siderne
  for (let k = 0; k < 7; k++) {
    const side = k % 2;
    const ty = y + 40 + hash(seed + k * 7) * (h - 70);
    tuft(side ? x + w - 3 : x + 3, ty, 3 + hash(seed + k) * 2.5);
  }
}

function rock(ctx, x, y, w, h) {
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.fillStyle = sideLight(ctx, x, w, '#958c80', '#7d7468', '#544d44');
  ctx.fill();
  outline(ctx);
}

const KINDS = { building, tower, mast, church, chimney, ruin, karst };

/** Tegn en rektangulær forhindring af slagsen k. */
export function drawRectSolidSharp(ctx, k, x, y, w, h, time, seed) {
  (KINDS[k] || rock)(ctx, x, y, w, h, time, seed);
}

/** Bjerg (cirkel i banedata): klippeflader med lys fra venstre, sne på toppen og graner. */
export function drawMountainSharp(ctx, x, y, r, gy) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - r - 2, y - r - 2, r * 2 + 4, gy - (y - r) + 2);
  ctx.clip();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  const g = ctx.createLinearGradient(x - r, y - r, x + r, y + r * 0.3);
  g.addColorStop(0, '#a8b6c4');
  g.addColorStop(0.5, '#7d8c9c');
  g.addColorStop(1, '#4d5a68');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // klippeflader: skrå mørke kiler fra toppen
  for (let k = 0; k < 7; k++) {
    const a = Math.PI * (1.15 + k * 0.11);
    const tx = x + Math.cos(a) * r * 0.85;
    const ty = y + Math.sin(a) * r * 0.85;
    ctx.fillStyle = k % 2 ? 'rgba(40,52,64,0.22)' : 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(tx + r * 0.12, ty + r * 0.9);
    ctx.lineTo(tx + r * 0.32, ty + r * 0.9);
    ctx.fill();
  }
  // sne
  ctx.fillStyle = '#f2f6fa';
  ctx.beginPath();
  ctx.arc(x, y, r, Math.PI * 1.25, Math.PI * 1.75);
  for (let k = 0; k <= 10; k++) {
    const a = Math.PI * 1.75 - (k / 10) * Math.PI * 0.5;
    const rr = r * (0.8 + (k % 2) * 0.09 + hash(k + r) * 0.04);
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  outline(ctx);
  // graner langs foden
  for (let k = 0; k < 12; k++) {
    const a = Math.PI * (1.02 + k * 0.08);
    const rr = r * 0.96;
    const tx = x + Math.cos(a) * rr;
    const ty = y + Math.sin(a) * rr;
    if (ty < y - r * 0.55) continue;
    ctx.fillStyle = '#2e4a3c';
    ctx.beginPath();
    ctx.moveTo(tx, ty - 7);
    ctx.lineTo(tx - 2.5, ty + 1);
    ctx.lineTo(tx + 2.5, ty + 1);
    ctx.fill();
  }
  ctx.restore();
}
