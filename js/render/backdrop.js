// backdrop.js – skarp baggrund i fuld skærmopløsning: himmel, sol, skyer, bakker, jord og træer.
//
// Tegnes med bløde forløb og kurver (ikke pixelgrafik) på det store lærred, før pixellaget med
// fly, skud og instrumenter lægges ovenpå. Koordinaterne er de samme som pixellagets (640×360),
// men lærredet er skaleret op, så alt bliver skarpt.

import { WORLD_W, CEILING } from '../sim/flight.js';

const SKY_TOP = CEILING + 300;

/** Standardudseendet (åben himmel). En æraverden giver sit eget tema (render/eras.js). */
export const SKY_THEME = {
  sky: ['#0d1f4f', '#2556b8', '#5fa4ea', '#a9d8fb', '#e4f5ff'],
  sun: true,
  cloud: ['rgba(255,255,255,0.97)', 'rgba(244,248,252,0.95)', 'rgba(196,214,232,0.92)'],
  hills: [['#8fb9cf', '#a9cddd'], ['#4f9a72', '#6fb889']],
  ground: ['#6cc35a', '#4fa843', '#2f6f2d'],
  trees: true,
  poles: true,
};

function lcg(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export class Backdrop {
  constructor() {
    const rand = lcg(4321);
    // skyer: et antal bløde "puder" pr. sky
    this.clouds = [];
    for (let i = 0; i < 24; i++) {
      const w = 50 + rand() * 90;
      const puffs = [];
      const n = 4 + Math.floor(rand() * 4);
      for (let k = 0; k < n; k++) {
        const r = w * (0.16 + rand() * 0.14);
        puffs.push({ dx: (k / (n - 1) - 0.5) * w * 0.8, dy: -rand() * r * 0.7, r });
      }
      this.clouds.push({ x: rand() * WORLD_W, y: 200 + rand() * 1150, w, puffs, depth: 0.85 + rand() * 0.15 });
    }
    this.trees = [];
    for (let x = 0; x < WORLD_W; x += 26 + Math.floor(rand() * 80)) {
      this.trees.push({ x, h: 10 + rand() * 9, r: 5 + rand() * 4, kind: rand() < 0.3 ? 1 : 0 });
    }
  }

  /** Bakkernes højde (verdenskoordinater) for et lag. */
  hill(x, layer) {
    const k = (2 * Math.PI) / WORLD_W; // gentages præcist rundt om banen
    if (layer === 0) return 46 + Math.sin(x * k * 3) * 22 + Math.sin(x * k * 7 + 1.3) * 12 + Math.sin(x * k * 13 + 0.5) * 5;
    return 22 + Math.sin(x * k * 5 + 2) * 12 + Math.sin(x * k * 11 + 0.2) * 6 + Math.sin(x * k * 23) * 2.5;
  }

  draw(ctx, cam, shake, th = SKY_THEME, time = 0) {
    const W = cam.w;
    const H = cam.h;
    const sy = (wy) => cam.sy(wy);
    ctx.save();
    if (shake > 0) ctx.translate((Math.random() - 0.5) * shake * 6, (Math.random() - 0.5) * shake * 6);

    // --- himmel: blødt forløb efter højde ---
    const g = ctx.createLinearGradient(0, sy(SKY_TOP), 0, sy(0));
    [0, 0.35, 0.7, 0.92, 1].forEach((o, i) => g.addColorStop(o, th.sky[i]));
    ctx.fillStyle = g;
    ctx.fillRect(-10, -10, W + 20, H + 20);

    // --- sol med glød (bevæger sig næsten ikke) ---
    if (th.sun) {
    const sunX = W * 0.8 - (((cam.x * 0.03) % 200) - 100) * 0.2;
    const sunY = H * 0.2 + (cam.y - 700) * 0.04;
    const sg = ctx.createRadialGradient(sunX, sunY, 2, sunX, sunY, 70);
    sg.addColorStop(0, 'rgba(255,250,225,0.95)');
    sg.addColorStop(0.12, 'rgba(255,240,190,0.75)');
    sg.addColorStop(0.4, 'rgba(255,230,170,0.18)');
    sg.addColorStop(1, 'rgba(255,230,170,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(sunX - 70, sunY - 70, 140, 140);
    }

    // --- skyer ---
    for (const c of this.clouds) {
      const x = cam.sx(c.x);
      const y = sy(c.y);
      if (x < -c.w || x > W + c.w || y < -60 || y > H + 60) continue;
      this.drawCloud(ctx, x, y, c, th.cloud);
    }

    // --- bakker i to lag (parallakse) og jord ---
    const gy = sy(0);
    if (gy < H + 80) {
      if (th.far) th.far(ctx, cam, gy, W, time);
      this.drawHills(ctx, cam, gy, 0, 0.35, th.hills[0]);
      this.drawHills(ctx, cam, gy, 1, 0.65, th.hills[1]);

      const gg = ctx.createLinearGradient(0, gy, 0, gy + 60);
      gg.addColorStop(0, th.ground[0]);
      gg.addColorStop(0.15, th.ground[1]);
      gg.addColorStop(1, th.ground[2]);
      ctx.fillStyle = gg;
      ctx.fillRect(-10, gy, W + 20, H - gy + 20);
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(-10, gy, W + 20, 0.75);

      if (th.decorate) th.decorate(ctx, cam, gy, W, time);
      if (!th.trees) {
        ctx.restore();
        return;
      }
      // træer
      for (const t of this.trees) {
        const x = cam.sx(t.x);
        if (x < -20 || x > W + 20) continue;
        this.drawTree(ctx, x, gy, t);
      }
      // sektorpæle hver 480 px, så man kan se hvor man er
      for (let i = 0; i < WORLD_W / 480; i++) {
        const x = cam.sx(i * 480 + 240);
        if (x < -10 || x > W + 10) continue;
        ctx.strokeStyle = '#3a3a48';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(x, gy);
        ctx.lineTo(x, gy - 24);
        ctx.stroke();
        ctx.fillStyle = i % 2 ? '#d9534f' : '#f0c040';
        ctx.beginPath();
        ctx.moveTo(x, gy - 24);
        ctx.quadraticCurveTo(x + 4, gy - 23, x + 8, gy - 21.5);
        ctx.lineTo(x, gy - 19);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
  }

  drawCloud(ctx, x, y, c, cols = SKY_THEME.cloud) {
    // skygge i bunden, lys top
    const top = y - c.w * 0.35;
    const bottom = y + c.w * 0.12;
    const g = ctx.createLinearGradient(0, top, 0, bottom);
    g.addColorStop(0, cols[0]);
    g.addColorStop(0.6, cols[1]);
    g.addColorStop(1, cols[2]);
    ctx.fillStyle = g;
    ctx.beginPath();
    for (const p of c.puffs) {
      ctx.moveTo(x + p.dx + p.r, y + p.dy);
      ctx.arc(x + p.dx, y + p.dy, p.r, 0, Math.PI * 2);
    }
    // flad bund
    ctx.rect(x - c.w * 0.42, y - c.w * 0.05, c.w * 0.84, c.w * 0.1);
    ctx.fill();
  }

  drawHills(ctx, cam, gy, layer, par, cols) {
    const W = cam.w;
    const offset = cam.x * par;
    const g = ctx.createLinearGradient(0, gy - 70, 0, gy);
    g.addColorStop(0, cols[1]);
    g.addColorStop(1, cols[0]);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-10, gy + 1);
    for (let x = -10; x <= W + 10; x += 4) {
      const wx = x - W / 2 + offset;
      ctx.lineTo(x, gy - this.hill(wx, layer) * (layer === 0 ? 1 : 0.9));
    }
    ctx.lineTo(W + 10, gy + 1);
    ctx.closePath();
    ctx.fill();
  }

  drawTree(ctx, x, gy, t) {
    ctx.fillStyle = '#6b4a2b';
    ctx.fillRect(x - 0.8, gy - t.h * 0.55, 1.6, t.h * 0.55);
    if (t.kind === 1) {
      // gran
      ctx.fillStyle = '#2f7a46';
      ctx.beginPath();
      ctx.moveTo(x, gy - t.h - 4);
      ctx.lineTo(x + t.r, gy - t.h * 0.3);
      ctx.lineTo(x - t.r, gy - t.h * 0.3);
      ctx.closePath();
      ctx.fill();
    } else {
      // løvtræ med lys side
      const cy = gy - t.h;
      const g = ctx.createRadialGradient(x - t.r * 0.4, cy - t.r * 0.4, 1, x, cy, t.r * 1.3);
      g.addColorStop(0, '#8fd36f');
      g.addColorStop(1, '#3d8c3e');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, cy, t.r, 0, Math.PI * 2);
      ctx.arc(x - t.r * 0.7, cy + t.r * 0.35, t.r * 0.7, 0, Math.PI * 2);
      ctx.arc(x + t.r * 0.7, cy + t.r * 0.35, t.r * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
