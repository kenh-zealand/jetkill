// eras.js – tegning af æraverdenerne: himmel og jord pr. æra, bygninger og bjerge (forhindringer),
// jordforsvaret (kanoner, SAM, balloner), brande og røg. Kun grafik; tegnes skarpt på det store lærred
// i 640×360-koordinater (samme som pixellaget).

import { WORLD_W } from '../sim/flight.js';
import { SKY_THEME } from './backdrop.js';
import { UNIT_TYPES } from '../data/ground.js';
import { initUnits } from '../sim/ground.js';

const TAU = Math.PI * 2;
const OUT = '#1a1c2c';

function lcg(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Er verdens-x inden for et område [a, b] (med banens wrap)? */
function inSpan(x, a, b) {
  const m = (v) => ((v % WORLD_W) + WORLD_W) % WORLD_W;
  const xx = m(x);
  const aa = m(a);
  const bb = m(b);
  return aa <= bb ? xx >= aa && xx <= bb : xx >= aa || xx <= bb;
}

/** Fronternes områder (ved 1440 og ved 0/2880). */
function nearFront(x, w) {
  return inSpan(x, WORLD_W / 2 - w, WORLD_W / 2 + w) || inSpan(x, WORLD_W - w, w);
}

// ---------- pyntelister pr. æra (fast mønster, beregnes én gang) ----------
const decoCache = new Map();
function deco(era) {
  if (decoCache.has(era)) return decoCache.get(era);
  const rand = lcg(era.length * 977 + 13);
  const list = [];
  const add = (step, jitter, fn) => {
    for (let x = 0; x < WORLD_W; x += step + rand() * jitter) fn(x);
  };
  if (era === 'ww1') {
    add(22, 40, (x) => list.push({ x, k: 'crater', r: 4 + rand() * 9 }));
    add(60, 90, (x) => { if (!nearFront(x, 160)) list.push({ x, k: 'stump', h: 6 + rand() * 14, lean: (rand() - 0.5) * 0.5 }); });
    add(9, 0, (x) => { if (nearFront(x, 70)) list.push({ x, k: 'wire' }); });
  } else if (era === 'ww2') {
    add(70, 60, (x) => list.push({ x, k: 'field', w: 60 + rand() * 60, c: Math.floor(rand() * 3) }));
    add(30, 60, (x) => list.push({ x, k: 'hedge', r: 4 + rand() * 4 }));
    for (const base of [440, 520, 2880 - 480, 2880 - 560]) for (let i = 0; i < 3; i++) list.push({ x: base + i * 24, k: 'house', w: 16 + rand() * 6, h: 10 + rand() * 6 });
    // fabrikken ved skorstenene (flyvepladsen ligger øst for den)
    for (const base of [640, 2880 - 790]) list.push({ x: base, k: 'factory' });
  } else if (era === 'korea') {
    add(18, 45, (x) => list.push({ x, k: 'pine', h: 8 + rand() * 10 }));
    add(140, 160, (x) => list.push({ x, k: 'hut' }));
  } else if (era === 'vietnam') {
    add(80, 80, (x) => list.push({ x, k: 'paddy', w: 40 + rand() * 50 }));
    add(8, 18, (x) => list.push({ x, k: 'bush', r: 4 + rand() * 6, c: rand() }));
    add(45, 70, (x) => list.push({ x, k: 'palm', h: 14 + rand() * 10, lean: (rand() - 0.5) * 0.5 }));
  } else if (era === 'modern') {
    add(120, 140, (x) => list.push({ x, k: 'house', w: 14 + rand() * 14, h: 7 + rand() * 7, flat: 1 }));
    add(60, 90, (x) => list.push({ x, k: 'palm', h: 12 + rand() * 8, lean: (rand() - 0.5) * 0.3 }));
    for (const base of [1240, 2880 - 1300]) list.push({ x: base, k: 'derrick' });
  }
  decoCache.set(era, list);
  return list;
}

function eachVisible(cam, list, margin, fn) {
  for (const it of list) {
    const x = cam.sx(it.x);
    if (x < -margin || x > cam.w + margin) continue;
    fn(it, x);
  }
}

// ---------- jordens pynt ----------
function decoWW1(ctx, cam, gy, W, time) {
  const list = deco('ww1');
  eachVisible(cam, list, 30, (it, x) => {
    if (it.k === 'crater') {
      ctx.fillStyle = 'rgba(40,30,20,0.55)';
      ctx.beginPath();
      ctx.ellipse(x, gy + 1.5, it.r, it.r * 0.35, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(160,130,95,0.6)';
      ctx.fillRect(x - it.r, gy - 0.6, it.r * 2, 0.8);
    } else if (it.k === 'stump') {
      ctx.strokeStyle = '#3b2d22';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, gy);
      ctx.lineTo(x + it.lean * it.h, gy - it.h);
      ctx.lineTo(x + it.lean * it.h + 3, gy - it.h - 3);
      ctx.moveTo(x + it.lean * it.h * 0.6, gy - it.h * 0.6);
      ctx.lineTo(x + it.lean * it.h * 0.6 - 4, gy - it.h * 0.6 - 2);
      ctx.stroke();
    } else if (it.k === 'wire') {
      ctx.strokeStyle = '#2a2420';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(x - 3, gy);
      ctx.lineTo(x + 3, gy - 7);
      ctx.moveTo(x + 3, gy);
      ctx.lineTo(x - 3, gy - 7);
      ctx.moveTo(x - 6, gy - 5);
      ctx.lineTo(x + 6, gy - 4);
      ctx.moveTo(x - 6, gy - 2);
      ctx.lineTo(x + 6, gy - 3);
      ctx.stroke();
    }
  });
  // skyttegrave: mørk grøft med sandsække ved fronterne
  for (const [a, b] of [[1250, 1420], [1460, 1630], [2780, 2880], [0, 100], [2700, 2760], [120, 180]]) {
    const x0 = cam.sx(a);
    const x1 = x0 + (b - a);
    if (x1 < -10 || x0 > W + 10) continue;
    ctx.fillStyle = '#2b2119';
    ctx.fillRect(x0, gy + 1, b - a, 4);
    ctx.fillStyle = '#a8916a';
    for (let x = x0; x < x1; x += 5) {
      ctx.beginPath();
      ctx.ellipse(x + 2.5, gy - 0.5, 2.6, 1.6, 0, 0, TAU);
      ctx.fill();
    }
  }
}

function decoWW2(ctx, cam, gy, W) {
  const list = deco('ww2');
  const fields = ['#8fb35a', '#c9b45a', '#6f9a4a'];
  eachVisible(cam, list, 130, (it, x) => {
    if (it.k === 'field') {
      ctx.fillStyle = fields[it.c];
      ctx.fillRect(x, gy, it.w, 3);
    }
  });
  eachVisible(cam, list, 40, (it, x) => {
    if (it.k === 'hedge') {
      ctx.fillStyle = '#2f5e2a';
      ctx.beginPath();
      ctx.arc(x, gy - it.r * 0.5, it.r, Math.PI, TAU);
      ctx.fill();
    } else if (it.k === 'house') {
      ctx.fillStyle = '#d8cdb6';
      ctx.fillRect(x - it.w / 2, gy - it.h, it.w, it.h);
      ctx.fillStyle = '#8c3b2e';
      ctx.beginPath();
      ctx.moveTo(x - it.w / 2 - 2, gy - it.h);
      ctx.lineTo(x, gy - it.h - 7);
      ctx.lineTo(x + it.w / 2 + 2, gy - it.h);
      ctx.fill();
      ctx.fillStyle = '#3a3a48';
      ctx.fillRect(x - 2, gy - it.h * 0.6, 3, 3);
    } else if (it.k === 'factory') {
      ctx.fillStyle = '#7d6a5c';
      ctx.fillRect(x, gy - 22, 150, 22);
      ctx.fillStyle = '#5a4b42';
      for (let k = 0; k < 6; k++) {
        ctx.beginPath();
        ctx.moveTo(x + k * 25, gy - 22);
        ctx.lineTo(x + k * 25 + 25, gy - 30);
        ctx.lineTo(x + k * 25 + 25, gy - 22);
        ctx.fill();
      }
      ctx.fillStyle = '#c9b45a';
      for (let k = 0; k < 10; k++) ctx.fillRect(x + 6 + k * 14, gy - 14, 6, 4);
    }
  });
}

function decoKorea(ctx, cam, gy) {
  eachVisible(cam, deco('korea'), 30, (it, x) => {
    if (it.k === 'pine') {
      ctx.fillStyle = '#2c4a3a';
      ctx.beginPath();
      ctx.moveTo(x, gy - it.h);
      ctx.lineTo(x + it.h * 0.35, gy);
      ctx.lineTo(x - it.h * 0.35, gy);
      ctx.fill();
      ctx.fillStyle = '#eef4f8';
      ctx.beginPath();
      ctx.moveTo(x, gy - it.h);
      ctx.lineTo(x + it.h * 0.12, gy - it.h * 0.65);
      ctx.lineTo(x - it.h * 0.12, gy - it.h * 0.65);
      ctx.fill();
    } else if (it.k === 'hut') {
      ctx.fillStyle = '#8a7660';
      ctx.fillRect(x - 7, gy - 7, 14, 7);
      ctx.fillStyle = '#e8eef2';
      ctx.beginPath();
      ctx.moveTo(x - 10, gy - 6);
      ctx.quadraticCurveTo(x, gy - 14, x + 10, gy - 6);
      ctx.fill();
    }
  });
}

function decoVietnam(ctx, cam, gy, W, time) {
  const list = deco('vietnam');
  eachVisible(cam, list, 100, (it, x) => {
    if (it.k === 'paddy') {
      ctx.fillStyle = 'rgba(170,215,220,0.7)';
      ctx.fillRect(x, gy, it.w, 2);
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fillRect(x + ((time * 6) % it.w), gy, 3, 0.8);
    }
  });
  eachVisible(cam, list, 30, (it, x) => {
    if (it.k === 'bush') {
      ctx.fillStyle = it.c > 0.5 ? '#1f5a32' : '#2d7040';
      ctx.beginPath();
      ctx.arc(x, gy - it.r * 0.3, it.r, Math.PI, TAU);
      ctx.fill();
    } else if (it.k === 'palm') {
      drawPalm(ctx, x, gy, it, '#2d7040');
    }
  });
}

function drawPalm(ctx, x, gy, it, leaf) {
  const tx = x + it.lean * it.h;
  const ty = gy - it.h;
  ctx.strokeStyle = '#6b5236';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x, gy);
  ctx.quadraticCurveTo(x, gy - it.h * 0.5, tx, ty);
  ctx.stroke();
  ctx.strokeStyle = leaf;
  ctx.lineWidth = 1.6;
  for (let k = 0; k < 5; k++) {
    const a = Math.PI * (0.1 + k * 0.2);
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.quadraticCurveTo(tx + Math.cos(a) * 6, ty - Math.sin(a) * 4 - 2, tx + Math.cos(a) * 9, ty - Math.sin(a) * 2 + 2);
    ctx.stroke();
  }
}

function decoModern(ctx, cam, gy) {
  eachVisible(cam, deco('modern'), 40, (it, x) => {
    if (it.k === 'house') {
      ctx.fillStyle = '#d9c49a';
      ctx.fillRect(x - it.w / 2, gy - it.h, it.w, it.h);
      ctx.fillStyle = '#8a7350';
      ctx.fillRect(x - it.w / 2, gy - it.h, it.w, 1);
      ctx.fillStyle = '#4a4458';
      for (let k = 0; k < it.w / 6 - 1; k++) ctx.fillRect(x - it.w / 2 + 3 + k * 6, gy - it.h + 3, 2, 2);
    } else if (it.k === 'palm') {
      drawPalm(ctx, x, gy, it, '#4d7a3a');
    } else if (it.k === 'derrick') {
      ctx.strokeStyle = '#3a3a48';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x - 7, gy);
      ctx.lineTo(x, gy - 28);
      ctx.lineTo(x + 7, gy);
      for (let k = 1; k < 4; k++) {
        ctx.moveTo(x - 7 + k * 1.7, gy - k * 7);
        ctx.lineTo(x + 7 - k * 1.7, gy - k * 7);
      }
      ctx.stroke();
    }
  });
  // vej
  ctx.fillStyle = '#6b6258';
  ctx.fillRect(-10, gy + 3, cam.w + 20, 2);
  ctx.fillStyle = '#e8dcb0';
  for (let wx = Math.floor((cam.x - cam.w) / 30) * 30; wx < cam.x + cam.w; wx += 30) ctx.fillRect(cam.sx(wx), gy + 3.7, 8, 0.6);
}

/** Fjerne bjerge/silhuetter bag bakkerne. */
function farMountains(cols, snow, seed, height) {
  return (ctx, cam, gy, W) => {
    const off = cam.x * 0.2;
    const k = TAU / WORLD_W;
    const h = (wx) => height * (0.55 + 0.25 * Math.sin(wx * k * 4 + seed) + 0.2 * Math.sin(wx * k * 11 + seed * 2) + 0.12 * Math.abs(Math.sin(wx * k * 29 + seed)));
    const g = ctx.createLinearGradient(0, gy - height, 0, gy);
    g.addColorStop(0, cols[0]);
    g.addColorStop(1, cols[1]);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-10, gy);
    for (let x = -10; x <= W + 10; x += 4) ctx.lineTo(x, gy - h(x - W / 2 + off));
    ctx.lineTo(W + 10, gy);
    ctx.fill();
    if (snow) {
      ctx.fillStyle = snow;
      ctx.beginPath();
      for (let x = -10; x <= W + 10; x += 4) {
        const y = gy - h(x - W / 2 + off);
        if (gy - y > height * 0.78) {
          ctx.moveTo(x - 4, y + 5);
          ctx.lineTo(x, y);
          ctx.lineTo(x + 4, y + 5);
        }
      }
      ctx.fill();
    }
  };
}

function karstFar(ctx, cam, gy, W) {
  const off = cam.x * 0.25;
  ctx.fillStyle = 'rgba(120,150,140,0.55)';
  for (let i = 0; i < 40; i++) {
    const wx = (i * 211.7) % WORLD_W;
    const span = W + 200;
    let x = wx - off;
    x = x - Math.floor(x / span) * span - 100;
    const h = 40 + ((i * 37) % 50);
    const w = 18 + ((i * 13) % 16);
    ctx.beginPath();
    ctx.moveTo(x - w / 2, gy);
    ctx.lineTo(x - w / 2, gy - h * 0.7);
    ctx.quadraticCurveTo(x, gy - h - 8, x + w / 2, gy - h * 0.7);
    ctx.lineTo(x + w / 2, gy);
    ctx.fill();
  }
}

export const THEMES = {
  sky: SKY_THEME,
  ww1: {
    sky: ['#2f3540', '#56606e', '#8a929b', '#b4b6b2', '#cfc8b8'],
    sun: false,
    cloud: ['rgba(214,214,210,0.95)', 'rgba(184,186,184,0.95)', 'rgba(130,134,138,0.92)'],
    hills: [['#7c7a70', '#8f8b80'], ['#5e5544', '#6f6450']],
    ground: ['#6b5a44', '#5a4a36', '#3b3024'],
    decorate: decoWW1,
  },
  ww2: {
    sky: ['#1b3463', '#3d68a8', '#79a6d0', '#b9d2e2', '#e2e6dc'],
    sun: true,
    cloud: SKY_THEME.cloud,
    hills: [['#8aa6b8', '#a2b9c6'], ['#5f8a55', '#77a06a']],
    ground: ['#7fa858', '#5f8a45', '#3b5a2c'],
    decorate: decoWW2,
  },
  korea: {
    sky: ['#2a3b5a', '#5f7da3', '#a3bcd3', '#d4e0ea', '#eef3f6'],
    sun: true,
    cloud: ['rgba(250,252,255,0.97)', 'rgba(230,238,245,0.95)', 'rgba(190,205,220,0.92)'],
    far: farMountains(['#7e93ad', '#9fb1c4'], '#f2f6fa', 1.3, 150),
    hills: [['#a8b8c8', '#c4d0dc'], ['#d6dfe6', '#eaf0f4']],
    ground: ['#f1f5f8', '#dfe7ee', '#b9c6d2'],
    decorate: decoKorea,
  },
  vietnam: {
    sky: ['#2b4f63', '#4f8aa0', '#8fbfc6', '#c8dfd6', '#e8eedf'],
    sun: true,
    cloud: ['rgba(246,248,244,0.95)', 'rgba(226,232,226,0.93)', 'rgba(180,196,190,0.9)'],
    far: karstFar,
    hills: [['#6f9c8a', '#89b29f'], ['#2f6b46', '#3f8255']],
    ground: ['#3f7d47', '#2f6338', '#1d4226'],
    decorate: decoVietnam,
  },
  modern: {
    sky: ['#3a6fa8', '#6ea2cf', '#b2d0de', '#e6dfc4', '#f2e2b8'],
    sun: true,
    cloud: ['rgba(255,252,244,0.9)', 'rgba(246,238,222,0.88)', 'rgba(214,200,176,0.85)'],
    far: farMountains(['#c9a877', '#dcc092'], null, 0.4, 60),
    hills: [['#d9be8c', '#e5cfa2'], ['#d2b07a', '#dfc08c']],
    ground: ['#e5cd96', '#d6b77c', '#b08f58'],
    decorate: decoModern,
  },
};

export function themeOf(ar) {
  return THEMES[(ar && ar.era) || 'sky'] || SKY_THEME;
}

// ---------- forhindringer ----------
export function drawSolids(ctx, cam, ar, time) {
  const gy = cam.sy(0);
  for (const o of ar.solid) {
    if (o.r) {
      const [rx, ry, rw, rh] = o.r;
      const x = cam.sx(rx + rw / 2) - rw / 2;
      if (x > cam.w + 20 || x + rw < -20) continue;
      const y = cam.sy(ry + rh);
      drawRectSolid(ctx, o.k, x, y, rw, rh, time, rx);
    } else {
      const [cx, cy, cr] = o.c;
      const x = cam.sx(cx);
      if (x - cr > cam.w + 20 || x + cr < -20) continue;
      drawMountain(ctx, x, cam.sy(cy), cr, gy, o.k);
    }
  }
}

function drawMountain(ctx, x, y, r, gy) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - r - 2, y - r - 2, r * 2 + 4, gy - (y - r) + 2);
  ctx.clip();
  const g = ctx.createLinearGradient(x - r, 0, x + r, 0);
  g.addColorStop(0, '#9aa8b6');
  g.addColorStop(0.5, '#7d8c9c');
  g.addColorStop(1, '#5d6b7a');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  // sne på toppen
  ctx.fillStyle = '#f2f6fa';
  ctx.beginPath();
  ctx.arc(x, y, r, Math.PI * 1.2, Math.PI * 1.8);
  ctx.lineTo(x + r * 0.55, y - r * 0.72);
  for (let k = 0; k <= 8; k++) {
    const a = Math.PI * 1.8 - (k / 8) * Math.PI * 0.6;
    const rr = r * (0.86 + (k % 2) * 0.05);
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.fill();
  // klipper og graner
  ctx.fillStyle = 'rgba(40,60,70,0.35)';
  for (let k = 0; k < 9; k++) {
    const a = Math.PI * (1.08 + k * 0.1);
    const rr = r * 0.97;
    ctx.fillRect(x + Math.cos(a) * rr - 1, y + Math.sin(a) * rr, 2, 5);
  }
  ctx.restore();
}

function drawRectSolid(ctx, k, x, y, w, h, time, seed) {
  if (k === 'ruin') {
    ctx.fillStyle = '#8b8478';
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    ctx.lineTo(x, y + 18);
    ctx.lineTo(x + w * 0.3, y);
    ctx.lineTo(x + w * 0.45, y + 12);
    ctx.lineTo(x + w * 0.7, y + 6);
    ctx.lineTo(x + w, y + 30);
    ctx.lineTo(x + w, y + h);
    ctx.fill();
    ctx.fillStyle = '#5c564d';
    for (let yy = y + 30; yy < y + h - 10; yy += 26) {
      ctx.beginPath();
      ctx.moveTo(x + w / 2 - 4, yy + 10);
      ctx.lineTo(x + w / 2 - 4, yy + 4);
      ctx.arc(x + w / 2, yy + 4, 4, Math.PI, TAU);
      ctx.lineTo(x + w / 2 + 4, yy + 10);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(60,55,48,0.6)';
    ctx.lineWidth = 0.5;
    for (let yy = y + 20; yy < y + h; yy += 7) {
      ctx.beginPath();
      ctx.moveTo(x, yy);
      ctx.lineTo(x + w, yy);
      ctx.stroke();
    }
  } else if (k === 'church') {
    ctx.fillStyle = '#cfc6b2';
    ctx.fillRect(x, y + 40, w, h - 40);
    ctx.fillStyle = '#5a5f6e';
    ctx.beginPath();
    ctx.moveTo(x - 1, y + 41);
    ctx.lineTo(x + w / 2, y);
    ctx.lineTo(x + w + 1, y + 41);
    ctx.fill();
    ctx.fillStyle = '#3a3a48';
    ctx.fillRect(x + w / 2 - 3, y + 55, 6, 12);
    ctx.fillStyle = '#e8d8a0';
    ctx.beginPath();
    ctx.arc(x + w / 2, y + 82, 4, 0, TAU);
    ctx.fill();
  } else if (k === 'chimney') {
    ctx.fillStyle = '#8c4a38';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#6e3a2c';
    for (let yy = y + 8; yy < y + h; yy += 30) ctx.fillRect(x, yy, w, 3);
    ctx.fillStyle = '#3a2a24';
    ctx.fillRect(x - 1, y, w + 2, 4);
    // røg fra skorstenen
    for (let i = 0; i < 5; i++) {
      const p = (time * 0.35 + i / 5) % 1;
      ctx.fillStyle = `rgba(70,70,78,${0.45 * (1 - p)})`;
      ctx.beginPath();
      ctx.arc(x + w / 2 + p * 30, y - p * 40, 4 + p * 10, 0, TAU);
      ctx.fill();
    }
  } else if (k === 'karst') {
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, '#a9b0a6');
    g.addColorStop(1, '#6f776d');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    ctx.lineTo(x + 2, y + 30);
    ctx.quadraticCurveTo(x + w * 0.2, y - 4, x + w * 0.55, y + 4);
    ctx.quadraticCurveTo(x + w, y + 8, x + w - 2, y + 40);
    ctx.lineTo(x + w, y + h);
    ctx.fill();
    ctx.fillStyle = '#2f6b46';
    for (let k2 = 0; k2 < 10; k2++) {
      const yy = y + 6 + ((k2 * 37 + seed) % (h - 20));
      const xx = x + ((k2 * 23 + seed) % w);
      ctx.beginPath();
      ctx.arc(xx, yy, 5 + (k2 % 3), 0, TAU);
      ctx.fill();
    }
  } else if (k === 'building') {
    ctx.fillStyle = '#c8b48e';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#5b5f73';
    for (let yy = y + 8; yy < y + h - 8; yy += 14) for (let xx = x + 6; xx < x + w - 8; xx += 14) ctx.fillRect(xx, yy, 7, 7);
    ctx.fillStyle = '#9c8a68';
    ctx.fillRect(x - 2, y, w + 4, 4);
  } else if (k === 'tower') {
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, '#7fa6c2');
    g.addColorStop(1, '#3f5f7a');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    for (let yy = y + 4; yy < y + h; yy += 6) ctx.fillRect(x, yy, w, 1);
    ctx.fillStyle = '#3a3a48';
    ctx.fillRect(x + w / 2 - 1, y - 12, 2, 12);
    if (Math.floor(time * 2) % 2) {
      ctx.fillStyle = '#e43b44';
      ctx.fillRect(x + w / 2 - 1.5, y - 14, 3, 3);
    }
  } else if (k === 'mast') {
    ctx.strokeStyle = '#b13e53';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let yy = y; yy < y + h; yy += 10) {
      ctx.moveTo(x, yy);
      ctx.lineTo(x + w, yy + 10);
      ctx.moveTo(x + w, yy);
      ctx.lineTo(x, yy + 10);
    }
    ctx.stroke();
    ctx.fillStyle = '#e8e8e8';
    for (let yy = y; yy < y + h; yy += 40) ctx.fillRect(x, yy, w, 20);
    ctx.strokeStyle = '#b13e53';
    ctx.strokeRect(x, y, w, h);
    if (Math.floor(time * 2) % 2) {
      ctx.fillStyle = '#e43b44';
      ctx.fillRect(x + w / 2 - 2, y - 3, 4, 4);
    }
  } else {
    ctx.fillStyle = '#7d7468';
    ctx.fillRect(x, y, w, h);
  }
}

// ---------- jordforsvaret ----------
const menuUnits = new Map();
/** Enhederne fra banens data (til menuernes baggrund, hvor der ikke er nogen verden). */
export function defaultUnits(ar) {
  if (!menuUnits.has(ar.id)) menuUnits.set(ar.id, initUnits(ar));
  return menuUnits.get(ar.id);
}

function barrel(ctx, px, py, aim, len, width, col) {
  const a = aim * TAU;
  ctx.strokeStyle = col;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(px + Math.cos(a) * len, py - Math.sin(a) * len);
  ctx.stroke();
}

function wheels(ctx, x, gy, xs, r) {
  ctx.fillStyle = OUT;
  for (const dx of xs) {
    ctx.beginPath();
    ctx.arc(x + dx, gy - r, r, 0, TAU);
    ctx.fill();
  }
}

function tracks(ctx, x, gy, w, col) {
  ctx.fillStyle = OUT;
  ctx.beginPath();
  ctx.ellipse(x, gy - 2.2, w / 2, 2.4, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = col;
  ctx.fillRect(x - w / 2 + 1, gy - 7, w - 2, 4.5);
}

/** Tegn alle enheder. units: world.ground (eller defaultUnits). */
export function drawUnits(ctx, cam, units, time) {
  const gy = cam.sy(0);
  for (const u of units) {
    const T = UNIT_TYPES[u.k];
    const x = cam.sx(u.x);
    if (x < -40 || x > cam.w + 40) continue;
    if (u.tgt === 2) continue; // konvojkøretøj nået frem / pilot hentet
    if (T.alt) drawBalloon(ctx, cam, u, T, x, gy, time);
    else drawGroundUnit(ctx, u, T, x, gy, time);
  }
}

function drawBalloon(ctx, cam, u, T, x, gy, time) {
  const y = cam.sy(u.y);
  if (!u.alive) {
    // nedskudt: kun wiren hænger tilbage et øjeblik
    return;
  }
  const sway = Math.sin(time * 0.8 + u.x) * 1.5;
  // wire til spillet på jorden
  ctx.strokeStyle = T.cable ? 'rgba(40,40,50,0.8)' : 'rgba(40,40,50,0.55)';
  ctx.lineWidth = T.cable ? 0.8 : 0.5;
  ctx.beginPath();
  ctx.moveTo(x + sway, y + T.r * 0.5);
  ctx.lineTo(x, gy - 3);
  ctx.stroke();
  ctx.fillStyle = '#4a4a52';
  ctx.fillRect(x - 4, gy - 4, 8, 4);
  const bx = x + sway;
  if (T.cable) {
    // spærreballon: sølvgrå med tre finner
    const g = ctx.createLinearGradient(0, y - T.r, 0, y + T.r);
    g.addColorStop(0, '#e4e8ec');
    g.addColorStop(1, '#8b9bb4');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(bx, y, T.r * 1.5, T.r * 0.75, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#9aa6b6';
    ctx.beginPath();
    ctx.moveTo(bx - T.r * 1.2, y);
    ctx.lineTo(bx - T.r * 1.9, y - T.r * 0.8);
    ctx.lineTo(bx - T.r * 1.5, y);
    ctx.lineTo(bx - T.r * 1.9, y + T.r * 0.8);
    ctx.fill();
  } else {
    // observationsballon (pølseformet) med kurv og observatør
    const g = ctx.createLinearGradient(0, y - T.r, 0, y + T.r);
    g.addColorStop(0, '#d8c89a');
    g.addColorStop(1, '#8f7f58');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(bx, y, T.r * 1.25, T.r * 0.7, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#7f6f4a';
    ctx.beginPath();
    ctx.ellipse(bx - T.r * 1.1, y + 3, 5, 3, 0.4, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,40,50,0.6)';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(bx - 4, y + T.r * 0.6);
    ctx.lineTo(bx - 1, y + T.r + 6);
    ctx.moveTo(bx + 4, y + T.r * 0.6);
    ctx.lineTo(bx + 1, y + T.r + 6);
    ctx.stroke();
    ctx.fillStyle = '#5c4630';
    ctx.fillRect(bx - 2, y + T.r + 5, 4, 3);
  }
}

function drawGroundUnit(ctx, u, T, x, gy, time) {
  if (T.id === 'pad') return drawPad(ctx, x, gy);
  if (T.id === 'pilot') return drawPilot(ctx, x, gy, time);
  if (!u.alive && (T.id === 'depot' || T.id === 'ammo' || T.id === 'hq')) return drawRubble(ctx, x, gy, T, time);
  if (!u.alive) {
    // vrag: sværtet og rygende
    ctx.fillStyle = '#2b2622';
    ctx.beginPath();
    ctx.ellipse(x, gy - 1.5, T.r, 3, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#2b2622';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x - 2, gy - 2);
    ctx.lineTo(x + 5, gy - 6);
    ctx.stroke();
    for (let i = 0; i < 3; i++) {
      const p = (time * 0.4 + i / 3) % 1;
      ctx.fillStyle = `rgba(50,50,55,${0.5 * (1 - p)})`;
      ctx.beginPath();
      ctx.arc(x + p * 10, gy - 4 - p * 30, 2 + p * 6, 0, TAU);
      ctx.fill();
    }
    return;
  }
  const aim = u.aim;
  const py = gy - T.h;
  switch (T.id) {
    case 'mg': {
      ctx.fillStyle = '#a8916a';
      ctx.beginPath();
      ctx.ellipse(x, gy, 9, 5, 0, Math.PI, TAU);
      ctx.fill();
      ctx.strokeStyle = '#7f6b4c';
      ctx.lineWidth = 0.5;
      ctx.stroke();
      barrel(ctx, x, py + 1, aim, 7, 1.2, OUT);
      ctx.fillStyle = '#4f5a24';
      ctx.beginPath();
      ctx.arc(x - 3, py + 1, 2, 0, TAU);
      ctx.fill();
      break;
    }
    case 'archie':
    case 'flak88':
    case 'aaa85':
    case 'aaa37':
    case 'bofors': {
      const big = T.id === 'flak88' || T.id === 'aaa85';
      const col = T.id === 'archie' ? '#6f6450' : T.id === 'flak88' ? '#8a8a6a' : T.id === 'bofors' ? '#5a6b4a' : '#5f6b52';
      // kors-lavet / hjul
      ctx.fillStyle = OUT;
      ctx.fillRect(x - (big ? 11 : 8), gy - 2, big ? 22 : 16, 2);
      if (T.id === 'archie') wheels(ctx, x, gy, [-5, 5], 3);
      ctx.fillStyle = col;
      ctx.fillRect(x - 4, py, 8, T.h - 2);
      barrel(ctx, x, py + 1, aim, big ? 15 : 11, big ? 2 : 1.6, OUT);
      if (big) {
        // skjold
        const a = aim * TAU;
        ctx.strokeStyle = col;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(a + 1.4) * 4, py - Math.sin(a + 1.4) * 4);
        ctx.lineTo(x + Math.cos(a - 1.4) * 4, py - Math.sin(a - 1.4) * 4);
        ctx.stroke();
      }
      if (T.id === 'aaa85') {
        // radar til ildledning
        ctx.strokeStyle = '#3a3a48';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(x + 16, gy);
        ctx.lineTo(x + 16, gy - 10);
        ctx.stroke();
        const sp = Math.cos(time * 3) * 4;
        ctx.fillStyle = '#c0cbdc';
        ctx.fillRect(x + 16 - Math.abs(sp), gy - 13, Math.abs(sp) * 2 + 1, 3);
      }
      break;
    }
    case 'zpu': {
      wheels(ctx, x, gy, [-4, 4], 2.5);
      ctx.fillStyle = '#5f6b52';
      ctx.fillRect(x - 5, py, 10, 4);
      for (let k = -1; k <= 1; k += 2) barrel(ctx, x, py + 1 + k, aim, 9, 0.9, OUT);
      break;
    }
    case 'sa2': {
      // affyringsrampe med et langt hvidt missil, og en radarvogn ved siden af
      ctx.fillStyle = '#5f6b52';
      ctx.fillRect(x - 8, gy - 4, 16, 4);
      const a = Math.max(0.06, Math.min(0.2, aim > 0.5 ? 0.5 - aim + 0.25 : aim)) * TAU;
      const reloading = u.cd > 0.5;
      ctx.strokeStyle = '#3a3a48';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x - 6, gy - 4);
      ctx.lineTo(x - 6 + Math.cos(a) * 20, gy - 4 - Math.sin(a) * 20);
      ctx.stroke();
      if (!reloading) {
        ctx.strokeStyle = '#e8e8e8';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(x - 6 + Math.cos(a) * 2, gy - 6 - Math.sin(a) * 2);
        ctx.lineTo(x - 6 + Math.cos(a) * 22, gy - 6 - Math.sin(a) * 22);
        ctx.stroke();
        ctx.fillStyle = '#b13e53';
        ctx.fillRect(x - 6 + Math.cos(a) * 21 - 1, gy - 6 - Math.sin(a) * 21 - 1, 2, 2);
      }
      // radar ("Fan Song")
      ctx.fillStyle = '#7a8a3a';
      ctx.fillRect(x + 12, gy - 6, 10, 6);
      ctx.fillStyle = '#c0cbdc';
      const sp = Math.sin(time * 2.5) * 3;
      ctx.fillRect(x + 14 + sp, gy - 12, 4, 6);
      break;
    }
    case 'sa7':
    case 'igla': {
      // soldat med skulderraket
      ctx.fillStyle = T.id === 'igla' ? '#8a7a54' : '#4f5a24';
      ctx.fillRect(x - 1, gy - 6, 2.5, 6);
      ctx.beginPath();
      ctx.arc(x, gy - 7.5, 1.6, 0, TAU);
      ctx.fill();
      barrel(ctx, x - 2, gy - 6.5, aim, 7, 1.6, '#3a3a48');
      break;
    }
    case 'shilka':
    case 'ciws':
    case 'tor': {
      const col = T.id === 'tor' ? '#b49a64' : T.id === 'ciws' ? '#a89062' : '#5f6b52';
      if (T.id === 'ciws') {
        wheels(ctx, x, gy, [-7, -2, 6], 2.4);
        ctx.fillStyle = col;
        ctx.fillRect(x - 10, gy - 8, 20, 4.5);
      } else tracks(ctx, x, gy, 22, col);
      ctx.fillStyle = col;
      ctx.fillRect(x - 5, gy - 12, 10, 5);
      if (T.id === 'tor') {
        // lodret affyringskasse og roterende radar
        ctx.fillStyle = '#8f7a4c';
        ctx.fillRect(x - 3, gy - 19, 6, 7);
        const sp = Math.cos(time * 4) * 5;
        ctx.fillStyle = '#d0d0c0';
        ctx.fillRect(x - Math.abs(sp), gy - 22, Math.abs(sp) * 2 + 1, 2);
      } else {
        for (let k = -1; k <= 1; k += 2) barrel(ctx, x, gy - 10 + k * 0.8, aim, 10, 0.9, OUT);
        const sp = Math.cos(time * 3) * 3;
        ctx.fillStyle = '#c0cbdc';
        ctx.fillRect(x - 4 - Math.abs(sp) / 2, gy - 15, Math.abs(sp) + 1, 3);
      }
      break;
    }
    case 'radar': {
      // radarvogn med en roterende antenne
      wheels(ctx, x, gy, [-6, 5], 2.4);
      ctx.fillStyle = '#6f7a4c';
      ctx.fillRect(x - 9, gy - 8, 18, 5);
      ctx.strokeStyle = '#3a3a48';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, gy - 8);
      ctx.lineTo(x, gy - 14);
      ctx.stroke();
      const sp = Math.cos(time * 2.2) * 8;
      ctx.fillStyle = '#c0cbdc';
      ctx.fillRect(x - Math.abs(sp), gy - 17, Math.abs(sp) * 2 + 1, 3);
      ctx.fillStyle = '#e43b44';
      if (Math.floor(time * 3) % 2) ctx.fillRect(x - 1, gy - 19, 2, 2);
      break;
    }
    case 'depot': {
      // brændstoftanke
      for (const dx of [-7, 6]) {
        const g = ctx.createLinearGradient(x + dx - 6, 0, x + dx + 6, 0);
        g.addColorStop(0, '#c9c3b0');
        g.addColorStop(1, '#7d7766');
        ctx.fillStyle = g;
        ctx.fillRect(x + dx - 6, gy - 11, 12, 11);
        ctx.beginPath();
        ctx.ellipse(x + dx, gy - 11, 6, 2, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#b13e53';
        ctx.fillRect(x + dx - 6, gy - 6, 12, 1);
      }
      break;
    }
    case 'ammo': {
      // sandsækkevold med kasser
      ctx.fillStyle = '#a8916a';
      ctx.beginPath();
      ctx.ellipse(x, gy, 14, 6, 0, Math.PI, TAU);
      ctx.fill();
      ctx.fillStyle = '#5a6b3a';
      ctx.fillRect(x - 8, gy - 9, 7, 6);
      ctx.fillRect(x + 1, gy - 9, 7, 6);
      ctx.fillRect(x - 4, gy - 14, 7, 5);
      ctx.fillStyle = '#ffcd75';
      ctx.fillRect(x - 6, gy - 7, 3, 1);
      ctx.fillRect(x + 3, gy - 7, 3, 1);
      break;
    }
    case 'hq': {
      // basen: bygning med flag og antenne
      ctx.fillStyle = '#b5a88a';
      ctx.fillRect(x - 15, gy - 14, 30, 14);
      ctx.fillStyle = '#6e6450';
      ctx.fillRect(x - 17, gy - 16, 34, 3);
      ctx.fillStyle = '#3a3a48';
      for (let k = 0; k < 4; k++) ctx.fillRect(x - 12 + k * 7, gy - 10, 4, 4);
      ctx.strokeStyle = '#3a3a48';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x + 10, gy - 16);
      ctx.lineTo(x + 10, gy - 30);
      ctx.stroke();
      ctx.fillStyle = u.side === 0 ? '#ffcd75' : '#73eff7';
      const fl = Math.sin(time * 5) * 1.5;
      ctx.beginPath();
      ctx.moveTo(x + 10, gy - 30);
      ctx.lineTo(x + 18, gy - 27 + fl);
      ctx.lineTo(x + 10, gy - 24);
      ctx.fill();
      break;
    }
    case 'truck': {
      const dir = u.vx < 0 ? -1 : 1;
      wheels(ctx, x, gy, [-5, 0, 5], 2);
      ctx.fillStyle = '#5f6b42';
      ctx.fillRect(x - 8, gy - 9, 11, 5);
      ctx.fillStyle = '#7a8a4a';
      ctx.fillRect(x - 8, gy - 11, 11, 2);
      ctx.fillStyle = '#4f5a24';
      ctx.fillRect(dir > 0 ? x + 3 : x - 13, gy - 8, 6, 5);
      ctx.fillStyle = '#c0cbdc';
      ctx.fillRect(dir > 0 ? x + 6 : x - 12, gy - 7, 2, 2);
      if (u.alive && u.vx) {
        ctx.fillStyle = 'rgba(180,160,120,0.5)';
        ctx.fillRect(dir > 0 ? x - 13 : x + 9, gy - 3, 4, 2);
      }
      break;
    }
    case 'tank': {
      tracks(ctx, x, gy, 20, '#59663f');
      ctx.fillStyle = '#4f5a34';
      ctx.fillRect(x - 5, gy - 11, 10, 5);
      barrel(ctx, x, gy - 9, u.vx < 0 ? 0.5 : 0, 11, 1.5, OUT);
      break;
    }
    default:
      ctx.fillStyle = '#5f6b52';
      ctx.fillRect(x - 5, gy - T.h, 10, T.h);
  }
}

function drawPad(ctx, x, gy) {
  // landingsplads: cirkel med H
  ctx.fillStyle = '#5a5a62';
  ctx.beginPath();
  ctx.ellipse(x, gy + 1, 20, 3.5, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#f4f4f4';
  ctx.fillRect(x - 4, gy, 1.5, 2.5);
  ctx.fillRect(x + 2.5, gy, 1.5, 2.5);
  ctx.fillRect(x - 4, gy + 0.8, 8, 0.9);
  ctx.fillStyle = '#ffcd75';
  for (const dx of [-18, 18]) ctx.fillRect(x + dx - 1, gy - 2, 2, 2);
}

function drawPilot(ctx, x, gy, time) {
  // nedskudt pilot, der vinker, med sin faldskærm på jorden
  ctx.fillStyle = '#f4f4f4';
  ctx.beginPath();
  ctx.ellipse(x + 12, gy - 1, 8, 3, 0.15, Math.PI, TAU);
  ctx.fill();
  ctx.fillStyle = '#e43b44';
  ctx.fillRect(x + 8, gy - 3, 2, 2);
  ctx.fillStyle = '#4f6b8a';
  ctx.fillRect(x - 1, gy - 6, 2.5, 6);
  ctx.fillStyle = '#d9b38c';
  ctx.beginPath();
  ctx.arc(x, gy - 7.5, 1.6, 0, TAU);
  ctx.fill();
  const wave = Math.sin(time * 8) * 0.6;
  ctx.strokeStyle = '#4f6b8a';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, gy - 5);
  ctx.lineTo(x - 2 + wave, gy - 10);
  ctx.stroke();
  // røgsignal
  for (let i = 0; i < 4; i++) {
    const p = (time * 0.5 + i / 4) % 1;
    ctx.fillStyle = `rgba(255,140,60,${0.45 * (1 - p)})`;
    ctx.beginPath();
    ctx.arc(x - 6 + p * 8, gy - 2 - p * 26, 1.5 + p * 4, 0, TAU);
    ctx.fill();
  }
}

function drawRubble(ctx, x, gy, T, time) {
  ctx.fillStyle = '#3a322c';
  ctx.beginPath();
  ctx.ellipse(x, gy, T.r, 4, 0, Math.PI, TAU);
  ctx.fill();
  ctx.fillStyle = '#5c4f44';
  for (let k = -2; k <= 2; k++) ctx.fillRect(x + k * 4 - 1, gy - 3 - (k & 1) * 2, 3, 2);
  for (let i = 0; i < 4; i++) {
    const p = (time * 0.35 + i / 4) % 1;
    ctx.fillStyle = `rgba(40,40,44,${0.55 * (1 - p)})`;
    ctx.beginPath();
    ctx.arc(x + p * 14, gy - 6 - p * 50, 3 + p * 9, 0, TAU);
    ctx.fill();
  }
  if (Math.floor(time * 6) % 3) {
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(x - 3, gy - 4, 2, 2);
  }
}

// ---------- brande og røg ----------
export function drawFires(ctx, cam, ar, time) {
  for (const [hx, hy, str] of ar.heat || []) {
    const x = cam.sx(hx);
    if (x < -40 || x > cam.w + 40) continue;
    const y = cam.sy(hy);
    const s = 5 + str * 4;
    const glow = ctx.createRadialGradient(x, y, 1, x, y, s * 3);
    glow.addColorStop(0, 'rgba(255,200,90,0.55)');
    glow.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - s * 3, y - s * 3, s * 6, s * 6);
    for (let i = 0; i < 7; i++) {
      const p = (time * 1.6 + i / 7) % 1;
      const fx = x + Math.sin(i * 2.3 + time * 5) * s * 0.5;
      const fy = y - p * s * 2.2;
      ctx.fillStyle = p < 0.3 ? '#fff2b0' : p < 0.6 ? '#ffb347' : '#e4573a';
      ctx.beginPath();
      ctx.arc(fx, fy, s * 0.55 * (1 - p * 0.7), 0, TAU);
      ctx.fill();
    }
  }
}

/** Røgzoner (tegnes oven på flyene, så de skjules). */
export function drawSmoke(ctx, cam, ar, time) {
  for (const [zx, zy, zw, zh] of ar.fog || []) {
    const x0 = cam.sx(zx + zw / 2) - zw / 2;
    if (x0 > cam.w + 40 || x0 + zw < -40) continue;
    const yTop = cam.sy(zy + zh);
    const n = Math.max(6, Math.floor((zw * zh) / 2200));
    for (let i = 0; i < n; i++) {
      const fx = ((i * 0.618) % 1);
      const p = (time * 0.05 + (i * 0.37) % 1) % 1; // driver opad
      const px = x0 + fx * zw + Math.sin(time * 0.6 + i) * 8;
      const py = yTop + zh - p * zh;
      const r = 14 + ((i * 7) % 12) + p * 10;
      const a = 0.42 * Math.sin(Math.PI * p);
      const g = ctx.createRadialGradient(px, py, r * 0.2, px, py, r);
      g.addColorStop(0, `rgba(78,76,80,${a.toFixed(3)})`);
      g.addColorStop(0.6, `rgba(84,82,86,${(a * 0.7).toFixed(3)})`);
      g.addColorStop(1, 'rgba(90,88,92,0)');
      ctx.fillStyle = g;
      ctx.fillRect(px - r, py - r, r * 2, r * 2);
    }
  }
}

/**
 * Flybase i duel: landingsbane, hangar, kontroltårn med holdets flag og vindpose.
 * b = { x, len, dir } fra baseOf (sim/state.js). Hangaren står i banens bageste ende.
 */
export function drawBase(ctx, cam, b, color, era, time) {
  const cx = cam.sx(b.x);
  const half = b.len / 2;
  if (cx + half + 80 < 0 || cx - half - 80 > cam.w) return;
  const gy = cam.sy(0);
  const x0 = cx - half;
  // banen: asfalt (græsbane i 1. verdenskrig) med midterlinje og tærskelstriber
  const grass = era === 'ww1';
  ctx.fillStyle = grass ? '#5d7a3a' : '#3b3f4a';
  ctx.fillRect(x0, gy - 3, b.len, 4);
  ctx.fillStyle = grass ? '#7a9a4a' : '#565b68';
  ctx.fillRect(x0, gy - 3, b.len, 1);
  if (!grass) {
    ctx.fillStyle = '#e8e8e8';
    for (let x = x0 + 22; x < x0 + b.len - 24; x += 16) ctx.fillRect(x, gy - 2, 8, 1);
    for (const ex of [x0 + 3, x0 + b.len - 13]) for (let k = 0; k < 5; k += 2) ctx.fillRect(ex + k * 2, gy - 3, 2, 1);
  }
  // lys langs banen
  const blink = Math.floor(time * 2) % 2 === 0;
  ctx.fillStyle = blink ? '#ffcd75' : '#b86f50';
  for (let x = x0; x <= x0 + b.len; x += 20) ctx.fillRect(x, gy - 4, 1, 1);

  // hangar og tårn bag banens startende
  const back = b.dir > 0 ? x0 - 8 : x0 + b.len + 8;
  const hx = back - b.dir * 22;
  ctx.fillStyle = grass ? '#a08a5a' : '#8b98a8';
  ctx.beginPath();
  ctx.moveTo(hx - 20, gy);
  ctx.quadraticCurveTo(hx - 20, gy - 24, hx, gy - 24);
  ctx.quadraticCurveTo(hx + 20, gy - 24, hx + 20, gy);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(hx - 12, gy - 12, 24, 12);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 0.6;
  for (let k = -12; k <= 12; k += 6) {
    ctx.beginPath();
    ctx.moveTo(hx + k, gy - 12);
    ctx.lineTo(hx + k, gy);
    ctx.stroke();
  }
  const tx = back - b.dir * 52;
  ctx.fillStyle = grass ? '#7b5b3a' : '#c2c3c7';
  ctx.fillRect(tx - 3, gy - 30, 6, 30);
  ctx.fillStyle = '#73eff7';
  ctx.fillRect(tx - 5, gy - 36, 10, 6);
  ctx.fillStyle = '#333c57';
  ctx.fillRect(tx - 5, gy - 37, 10, 1);
  // holdets flag på tårnet
  ctx.fillStyle = '#ddd';
  ctx.fillRect(tx, gy - 48, 1, 11);
  const wave = Math.sin(time * 5) * 1.2;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(tx + 1, gy - 48);
  ctx.lineTo(tx + 10, gy - 46 + wave);
  ctx.lineTo(tx + 1, gy - 43);
  ctx.closePath();
  ctx.fill();
  // vindpose ved banens anden ende
  const wx = b.dir > 0 ? x0 + b.len + 10 : x0 - 10;
  ctx.fillStyle = '#ddd';
  ctx.fillRect(wx, gy - 14, 1, 14);
  ctx.fillStyle = Math.floor(time * 1.5) % 2 ? '#ef7d57' : '#f4f4f4';
  ctx.fillRect(wx + (b.dir > 0 ? 1 : -6), gy - 14, 6, 2);
}
