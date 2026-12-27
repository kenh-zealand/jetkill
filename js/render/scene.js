// scene.js – himmel, skyer, bakker, jord, fly og partikler. Kun grafik; påvirker ikke simuleringen.

import { WORLD_W, CEILING } from '../sim/flight.js';
import { planeSprites, pickSprite, frontSprite, rotorFrame, planeView } from './sprites.js';
import { Backdrop } from './backdrop.js';

export const SCREEN_W = 640;
export const SCREEN_H = 360;

/** Et kamera pr. spiller. w/h er visningens størrelse i pixels. */
import { themeOf, drawSolids, drawUnits, defaultUnits, drawFires, drawSmoke, drawBase } from './eras.js';

export class Camera {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.x = 300;
    this.y = 500;
  }

  /** Skærm-x for en verdens-x (håndterer at banen går rundt). */
  sx(wx) {
    let d = wx - this.x;
    d -= Math.round(d / WORLD_W) * WORLD_W;
    return this.w / 2 + d;
  }

  sy(wy) {
    return this.h / 2 - (wy - this.y);
  }

  /** focus: { dx, y } – et punkt, der også skal ses (bombens nedslag: afstand fra flyet og højde), eller undefined. */
  follow(x, y, a, v, dtFrame, snap, focus) {
    const lead = Math.min(v * 0.35, this.w * 0.2);
    let tx = x + Math.cos(a * Math.PI * 2) * lead;
    let ty = y + Math.sin(a * Math.PI * 2) * lead * 0.5;
    if (focus) {
      // bombesigte: kameraet ligger midt mellem flyet og nedslaget, men flyet holdes fri af kanterne
      const roomX = this.w / 2 - 60;
      const roomY = this.h / 2 - 50;
      tx = x + Math.max(-roomX, Math.min(roomX, focus.dx / 2));
      ty = y - Math.max(0, Math.min(roomY, (y - focus.y) / 2 + 20));
    }
    const minY = this.h / 2 - 40; // jorden kan ses i bunden
    const maxY = CEILING + 120 - this.h / 2;
    ty = Math.max(minY, Math.min(maxY, ty));
    if (snap) {
      this.x = tx;
      this.y = ty;
      return;
    }
    let dx = tx - this.x;
    dx -= Math.round(dx / WORLD_W) * WORLD_W;
    const k = 1 - Math.exp(-dtFrame * 5);
    this.x += dx * k;
    this.x -= Math.floor(this.x / WORLD_W) * WORLD_W;
    this.y += (ty - this.y) * k;
  }
}

/** Pilot i faldskærm i pixelstil (x, y = pilotens fødder). */
function drawChutePixel(ctx, x, y, p) {
  if (p.seat && p.age < 0.6) {
    // stadig i sædet
    ctx.fillStyle = '#333c57';
    ctx.fillRect(x - 1, y - 2, 2, 3);
    return;
  }
  ctx.fillStyle = '#1a1c2c';
  ctx.fillRect(x, y - 2, 1, 2); // piloten
  ctx.fillStyle = '#ffcd75';
  ctx.fillRect(x, y - 3, 1, 1); // hjelmen
  if (p.age < p.open) return;
  const k = Math.min(1, (p.age - p.open) / 0.4); // skærmen folder sig ud
  const w = Math.max(1, Math.round(3 * k)); // halv bredde
  const top = y - 10;
  const lean = Math.round(p.vx * 0.15);
  ctx.fillStyle = '#c2c3c7';
  for (let i = 1; i < 6; i++) {
    const f = i / 6;
    ctx.fillRect(Math.round(x + (-w + lean) * (1 - f)), Math.round(top + 2 + (y - 3 - top - 2) * f), 1, 1);
    ctx.fillRect(Math.round(x + (w + lean) * (1 - f)), Math.round(top + 2 + (y - 3 - top - 2) * f), 1, 1);
  }
  for (let dx = -w; dx <= w; dx++) {
    const h = Math.abs(dx) === w ? 1 : 2;
    ctx.fillStyle = (dx + w) % 2 ? '#f4f4f4' : '#ef7d57';
    ctx.fillRect(x + lean + dx, top + (Math.abs(dx) === w ? 1 : 0), 1, h);
  }
}

export class Scene {
  constructor() {
    this.backdrop = new Backdrop();
    this.particles = [];
    this.shake = 0;
  }

  // ---------- partikler ----------
  addParticle(p) {
    if (this.particles.length < 800) this.particles.push(p);
  }

  /**
   * Piloten forlader et nedskudt fly. seat = katapultsæde (jetfly, Ka-52): skydes op med en raketflamme.
   * Ellers springer piloten ud (propelfly fra 2. verdenskrig) og falder et stykke, før skærmen folder sig ud.
   * Ren pynt: påvirker ikke simuleringen.
   */
  eject(x, y, vx, vy, seat) {
    this.particles.push({
      x, y: y + 4, vx: vx * 0.6, vy: seat ? vy * 0.3 + 110 : vy * 0.5 + 10,
      kind: 'chute', seat, age: 0, open: seat ? 0.9 : 1.3, life: 60, max: 60, side: Math.random() < 0.5 ? -1 : 1,
    });
  }

  vapor(x, y) {
    this.addParticle({ x, y, vx: 0, vy: 0, life: 0.6, max: 0.6, kind: 'vapor' });
  }

  smoke(x, y, dark) {
    this.addParticle({ x, y, vx: (Math.random() - 0.5) * 6, vy: 4 + Math.random() * 6, life: 1.2, max: 1.2, kind: dark ? 'darksmoke' : 'smoke' });
  }

  spark(x, y) {
    for (let i = 0; i < 6; i++) {
      const ang = Math.random() * Math.PI * 2;
      const sp = 20 + Math.random() * 60;
      this.addParticle({ x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, life: 0.15 + Math.random() * 0.2, max: 0.35, kind: 'spark', drag: true });
    }
  }

  dust(x) {
    for (let i = 0; i < 3; i++) {
      this.addParticle({ x: x + (Math.random() - 0.5) * 4, y: 1, vx: (Math.random() - 0.5) * 20, vy: 10 + Math.random() * 20, life: 0.4, max: 0.4, kind: 'dust', grav: true });
    }
  }

  explosion(x, y) {
    this.shake = 0.5;
    for (let i = 0; i < 70; i++) {
      const ang = Math.random() * Math.PI * 2;
      const debris = i < 25;
      const sp = debris ? 30 + Math.random() * 90 : 10 + Math.random() * 40;
      this.addParticle({
        x, y,
        vx: Math.cos(ang) * sp,
        vy: Math.abs(Math.sin(ang)) * sp,
        life: debris ? 0.8 + Math.random() * 1.2 : 0.3 + Math.random() * 0.6,
        max: debris ? 2 : 0.9,
        kind: debris ? 'debris' : 'fire',
        grav: debris,
        drag: !debris,
      });
    }
    for (let i = 0; i < 20; i++) this.smoke(x + (Math.random() - 0.5) * 16, y + Math.random() * 8, true);
  }

  updateParticles(dt) {
    const born = [];
    for (const p of this.particles) {
      if (p.kind === 'chute') {
        p.age += dt;
        p.life -= dt;
        if (p.age < p.open) {
          // frit fald (og raketten i sædet de første tiendedele)
          if (p.seat && p.age < 0.35) {
            born.push({ x: p.x, y: p.y - 3, vx: 0, vy: -20, life: 0.25, max: 0.4, kind: 'fire' });
            if (Math.random() < 0.5) born.push({ x: p.x, y: p.y - 4, vx: (Math.random() - 0.5) * 6, vy: 2, life: 1, max: 1.2, kind: 'smoke' });
          }
          p.vy -= 120 * dt;
          p.vx *= 1 - 0.8 * dt;
        } else {
          // skærmen er ude: daler langsomt og svajer
          p.vy += (-14 - p.vy) * Math.min(1, 3 * dt);
          p.vx += (p.side * 4 * Math.sin(p.age * 1.3) - p.vx) * Math.min(1, 2 * dt);
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.y <= 2) {
          p.y = 2; p.vy = 0; p.vx = 0;
          if (!p.landed) { p.landed = 1; p.life = Math.min(p.life, 1.5); }
        }
        continue;
      }
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.grav) p.vy -= 120 * dt;
      if (p.drag) { p.vx *= 1 - 3 * dt; p.vy *= 1 - 3 * dt; }
      if (p.y < 1 && p.grav) { p.y = 1; p.vy *= -0.3; p.vx *= 0.6; }
    }
    for (const b of born) this.addParticle(b);
    this.particles = this.particles.filter((p) => p.life > 0);
    if (this.shake > 0) this.shake -= dt;
  }

  // ---------- tegning ----------
  /** Skarp baggrund. ctx skal være det store lærred, skaleret til 640×360-koordinater. */
  /** Baggrund og forhindringer for banen ar (data/arenas.js) i tik nr. tick. */
  drawBackground(ctx, cam, ar, tick = 0, time = 0, ground = null, bases = null) {
    this.backdrop.draw(ctx, cam, this.shake, themeOf(ar), time);
    if (!ar) return;
    ctx.save();
    if (this.shake > 0) ctx.translate((Math.random() - 0.5) * this.shake * 6, (Math.random() - 0.5) * this.shake * 6);
    if (ar.solid.length) drawSolids(ctx, cam, ar, time);
    if (bases) for (const b of bases) if (b) drawBase(ctx, cam, b, b.color, ar.era, time);
    if (ar.heat) drawFires(ctx, cam, ar, time);
    if ((ar.units || []).length) drawUnits(ctx, cam, ground || defaultUnits(ar), time);
    ctx.restore();
  }

  /** Røg over flyene (på det skarpe lærred, efter pixellaget er lagt på). */
  drawFog(ctx, cam, ar, time) {
    if (ar && ar.fog && ar.fog.length) drawSmoke(ctx, cam, ar, time);
  }

  drawParticles(ctx, cam, layer) {
    const W = cam.w;
    const H = cam.h;
    for (const p of this.particles) {
      const isBack = p.kind === 'vapor' || p.kind === 'smoke' || p.kind === 'darksmoke' || p.kind === 'swoosh' || p.kind === 'mtrail' || p.kind === 'ftrail' || p.kind === 'flak' || p.kind === 'flakw';
      if ((layer === 'back') !== isBack) continue;
      const x = Math.round(cam.sx(p.x));
      const y = Math.round(cam.sy(p.y));
      if (x < -4 || x > W + 4 || y < -4 || y > H + 4) continue;
      const t = p.life / p.max;
      switch (p.kind) {
        case 'vapor':
          if (t < 0.3 && ((x + y) & 1)) continue;
          ctx.fillStyle = '#f4f4f4';
          ctx.fillRect(x, y, 1, 1);
          break;
        case 'smoke':
        case 'darksmoke': {
          const s = t > 0.6 ? 2 : t > 0.3 ? 3 : 4;
          if (t < 0.25 && ((x + y) & 1)) continue;
          ctx.fillStyle = p.kind === 'darksmoke' ? (t > 0.5 ? '#333c57' : '#566c86') : '#94b0c2';
          ctx.fillRect(x - (s >> 1), y - (s >> 1), s, s);
          break;
        }
        case 'fire':
          ctx.fillStyle = t > 0.7 ? '#f4f4f4' : t > 0.45 ? '#ffcd75' : t > 0.2 ? '#ef7d57' : '#b13e53';
          ctx.fillRect(x - 1, y - 1, t > 0.4 ? 3 : 2, t > 0.4 ? 3 : 2);
          break;
        case 'swoosh':
          ctx.fillStyle = t > 0.5 ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.5)';
          ctx.fillRect(x, y, 2, 1);
          break;
        case 'mtrail': {
          // missilets røgspor: hvidt og tæt, bliver gråt og spredt
          if (t < 0.35 && ((x + y) & 1)) continue;
          const s = t > 0.75 ? 1 : t > 0.4 ? 2 : 3;
          ctx.fillStyle = t > 0.6 ? '#f4f4f4' : t > 0.3 ? '#c2d3e0' : '#94b0c2';
          ctx.fillRect(x - (s >> 1), y - (s >> 1), s, s);
          break;
        }
        case 'ftrail':
          if (t < 0.4 && ((x + y) & 1)) continue;
          ctx.fillStyle = t > 0.7 ? '#ffcd75' : '#e8d8c0';
          ctx.fillRect(x, y, 1, 1);
          break;
        case 'spark':
          ctx.fillStyle = t > 0.5 ? '#f4f4f4' : '#ffcd75';
          ctx.fillRect(x, y, 1, 1);
          break;
        case 'dust':
          ctx.fillStyle = '#d9b38c';
          ctx.fillRect(x, y, 1, 1);
          break;
        case 'flak':
        case 'flakw': {
          const s = t > 0.75 ? 3 : t > 0.4 ? 4 : 5;
          if (t < 0.3 && ((x + y) & 1)) continue;
          ctx.fillStyle = p.kind === 'flakw' ? (t > 0.5 ? '#e8e8e0' : '#c2c3c0') : t > 0.6 ? '#1a1c2c' : t > 0.3 ? '#333c57' : '#566c86';
          ctx.fillRect(x - (s >> 1), y - (s >> 1), s, s);
          break;
        }
        case 'debris':
          ctx.fillStyle = '#1a1c2c';
          ctx.fillRect(x, y, 2, 1);
          break;
        case 'chute':
          drawChutePixel(ctx, x, y, p);
          break;
      }
    }
  }

  /** Tegn et fly. view: { x, y, a, inv, roll (0..1), ab (0..1), alive }. */
  drawPlane(ctx, cam, planeId, view, tag) {
    if (!view.alive) return;
    const set = planeSprites(rotorFrame(planeId));
    if (set.model) {
      this.drawModelPlane(ctx, cam, planeId, set, view, tag);
      return;
    }
    if (view.flat > 0) {
      this.drawFlatTurn(ctx, cam, planeId, set, view, tag);
      return;
    }
    const img = pickSprite(set, view.a, view.inv, view.roll);
    const x = Math.round(cam.sx(view.x));
    const y = Math.round(cam.sy(view.y));
    // efterbrænder-flamme bag flyet
    if (view.ab > 0) {
      const ca = Math.cos(view.a * Math.PI * 2);
      const sa = Math.sin(view.a * Math.PI * 2);
      const len = 4 + Math.round(view.ab * 6 + Math.random() * 3);
      for (let i = 0; i < len; i++) {
        const d = set.w / 2 + i;
        const fx = Math.round(x - ca * d);
        const fy = Math.round(y + sa * d);
        ctx.fillStyle = i < 2 ? '#f4f4f4' : i < len * 0.5 ? '#ffcd75' : '#ef7d57';
        ctx.fillRect(fx, fy - 1, 1, 2);
      }
    }
    if (this.hi) {
      // skarpt: drej pixelbilledet i skærmens fulde opløsning (hver pixel er en skarp firkant)
      const sy = view.roll > 0.2 && view.roll < 0.8 ? 0.3 : view.inv ? -1 : 1;
      this.hiDraw(cam.sx(view.x), cam.sy(view.y), view.a, 1, sy, set.base);
    } else ctx.drawImage(img, x - (img.width >> 1), y - (img.height >> 1));
    // farvet mærke over flyet, så man kan kende spillerne fra hinanden
    if (tag) {
      const ty = y - (set.h >> 1) - 9;
      ctx.fillStyle = '#1a1c2c';
      ctx.fillRect(x - 3, ty - 1, 7, 4);
      ctx.fillStyle = tag;
      ctx.fillRect(x - 2, ty, 5, 1);
      ctx.fillRect(x - 1, ty + 1, 3, 1);
      ctx.fillRect(x, ty + 2, 1, 1);
    }
  }

  /**
   * Fly med 3D-model. Rul (phi) og kurs (psi) vælger billedet; vinklen a drejer det på skærmen.
   * - halvrul: flyet ruller med oversiden mod beskueren, så vingerne ses ude til siderne
   * - hårde sving: flyet krænger, så vingernes overside kommer til syne
   * - pedalsving: flyet krænger og drejer ind i skærmen og kommer ud den anden vej
   */
  drawModelPlane(ctx, cam, planeId, set, view, tag) {
    const PI = Math.PI;
    let phi;
    let psi = 0;
    let a = view.a;
    if (view.flat > 0) {
      const p = view.flat;
      const bank = Math.sin(PI * p) * 0.95;
      if (p < 0.5) {
        psi = PI * p;
        phi = (view.flatInv ? PI : 0) + bank;
        a = view.flatA;
      } else {
        psi = PI * (1 - p);
        phi = (view.flatInv ? 0 : PI) + bank;
        a = 0.5 - view.flatA;
      }
    } else if (view.roll > 0) {
      const r = view.roll;
      const inv0 = r < 0.5 ? view.inv : 1 - view.inv;
      phi = inv0 ? PI * (1 - r) : PI * r;
    } else {
      // krængning i sving: jo flere g, jo mere ses vingernes overside
      const g = Math.abs(view.n || 0);
      const bank = Math.max(0, Math.min(1, (g - 1.4) / 3.5)) * 0.8;
      phi = view.inv ? PI - bank : bank;
    }
    const x = Math.round(cam.sx(view.x));
    const y = Math.round(cam.sy(view.y));
    if (view.ab > 0 && !(view.flat > 0)) {
      const ca = Math.cos(a * PI * 2);
      const sa = Math.sin(a * PI * 2);
      const len = 4 + Math.round(view.ab * 6 + Math.random() * 3);
      for (let i = 0; i < len; i++) {
        const d = set.w / 2 + i;
        ctx.fillStyle = i < 2 ? '#f4f4f4' : i < len * 0.5 ? '#ffcd75' : '#ef7d57';
        ctx.fillRect(Math.round(x - ca * d), Math.round(y + sa * d) - 1, 1, 2);
      }
    }
    if (this.hi) {
      // dobbelt opløsning på det skarpe lag
      this.hiDraw(cam.sx(view.x), cam.sy(view.y), a, 0.5, 0.5, planeView(planeId, phi, psi, 2, view.gear));
    } else {
      const img = planeView(planeId, phi, psi, 1, view.gear);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.translate(x, y);
      ctx.rotate(-a * PI * 2);
      ctx.drawImage(img, -(img.width >> 1), -(img.height >> 1));
      ctx.restore();
    }
    if (tag) this.drawTag(ctx, x, y - (set.h >> 1) - 9, tag);
  }

  /**
   * Fladt sving: flyet drejer ind i skærmen. Det bliver kortere (perspektiv), ses forfra
   * midt i svinget og kommer ud igen spejlvendt. view.flat = 0..1 (hvor langt i svinget).
   */
  drawFlatTurn(ctx, cam, planeId, set, view, tag) {
    const x = Math.round(cam.sx(view.x));
    const y = Math.round(cam.sy(view.y));
    const p = view.flat;
    const hx = Math.cos(Math.PI * p);
    if (this.hi) {
      if (Math.abs(hx) < 0.3) this.hiDraw(cam.sx(view.x), cam.sy(view.y), 0, 1 - Math.abs(hx) * 0.6, 1, frontSprite(planeId));
      else {
        const first = hx > 0;
        const a = first ? view.flatA : 0.5 - view.flatA;
        const inv = first ? view.flatInv : 1 - view.flatInv;
        this.hiDraw(cam.sx(view.x), cam.sy(view.y), a, Math.abs(hx), inv ? -1 : 1, set.base);
      }
      if (tag) this.drawTag(ctx, x, y - (set.h >> 1) - 9, tag);
      return;
    }
    ctx.save();
    ctx.translate(x, y);
    if (Math.abs(hx) < 0.3) {
      // forfra: vingerne ud til siden
      const f = frontSprite(planeId);
      const s = 1 - Math.abs(hx) * 0.6;
      ctx.drawImage(f, Math.round(-f.width * s / 2), -(f.height >> 1), Math.round(f.width * s), f.height);
    } else {
      const first = hx > 0;
      const a = first ? view.flatA : 0.5 - view.flatA;
      const inv = first ? view.flatInv : 1 - view.flatInv;
      ctx.rotate(-a * Math.PI * 2);
      ctx.scale(Math.abs(hx), inv ? -1 : 1);
      const b = set.base;
      ctx.drawImage(b, -(b.width >> 1), -(b.height >> 1));
    }
    ctx.restore();
    if (tag) this.drawTag(ctx, x, y - (set.h >> 1) - 9, tag);
  }

  /**
   * Tegn et pixelbillede på det skarpe lag (this.hi = { ctx, k, oy, w, h }): drejet a (omgange, mod uret)
   * og skaleret sx/sy i billedets egne akser, centreret i (x, y) i 640×360-koordinater.
   */
  hiDraw(x, y, a, sx, sy, img) {
    const { ctx, k, oy, w, h } = this.hi;
    ctx.save();
    ctx.setTransform(k, 0, 0, k, 0, oy * k);
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.clip();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(x, y);
    ctx.rotate(-a * Math.PI * 2);
    ctx.scale(sx, sy);
    ctx.drawImage(img, -img.width / 2, -img.height / 2);
    ctx.restore();
  }

  drawTag(ctx, x, ty, tag) {
    ctx.fillStyle = '#1a1c2c';
    ctx.fillRect(x - 3, ty - 1, 7, 4);
    ctx.fillStyle = tag;
    ctx.fillRect(x - 2, ty, 5, 1);
    ctx.fillRect(x - 1, ty + 1, 3, 1);
    ctx.fillRect(x, ty + 2, 1, 1);
  }

  /** Flakgranaten springer: en røgsky der vokser og bliver hængende (hvid for Archie). */
  flak(x, y, white) {
    for (let i = 0; i < 9; i++) {
      const ang = Math.random() * Math.PI * 2;
      const r = Math.random() * 5;
      this.addParticle({ x: x + Math.cos(ang) * r, y: y + Math.sin(ang) * r, vx: Math.cos(ang) * 6, vy: Math.sin(ang) * 6 + 1, life: 1.6 + Math.random() * 0.8, max: 2.4, kind: white ? 'flakw' : 'flak' });
    }
    for (let i = 0; i < 5; i++) {
      const ang = Math.random() * Math.PI * 2;
      this.addParticle({ x, y, vx: Math.cos(ang) * 40, vy: Math.sin(ang) * 40, life: 0.12, max: 0.12, kind: 'fire', drag: true });
    }
  }

  /** Mundingsglimt fra en kanon på jorden. */
  muzzle(x, y) {
    this.addParticle({ x, y: y + 2, vx: 0, vy: 0, life: 0.06, max: 0.06, kind: 'spark' });
  }

  /** Flakgranater i luften: små mørke prikker. */
  drawShells(ctx, cam, shells) {
    if (this.hi) {
      // granaten på vej op: et glødende punkt med et kort røgspor bag sig, så man kan se den komme
      this.hiBegin();
      const h = this.hi.ctx;
      h.lineCap = 'round';
      for (const s of shells) {
        const x = cam.sx(s.x);
        const y = cam.sy(s.y);
        if (x < -20 || x > cam.w + 20 || y < -20 || y > cam.h + 20) continue;
        const L = 0.06;
        h.strokeStyle = 'rgba(70,70,80,0.45)';
        h.lineWidth = 1.3;
        h.beginPath();
        h.moveTo(x, y);
        h.lineTo(x - s.vx * L, y + s.vy * L);
        h.stroke();
        h.strokeStyle = 'rgba(255,150,60,0.8)';
        h.lineWidth = 0.7;
        h.beginPath();
        h.moveTo(x, y);
        h.lineTo(x - s.vx * L * 0.35, y + s.vy * L * 0.35);
        h.stroke();
        h.fillStyle = '#1a1c2c';
        h.beginPath();
        h.arc(x, y, 1.1, 0, Math.PI * 2);
        h.fill();
        h.fillStyle = '#ffd08a';
        h.beginPath();
        h.arc(x, y, 0.55, 0, Math.PI * 2);
        h.fill();
      }
      this.hiEnd();
      return;
    }
    ctx.fillStyle = '#1a1c2c';
    for (const s of shells) {
      const x = Math.round(cam.sx(s.x));
      const y = Math.round(cam.sy(s.y));
      if (x < 0 || x > cam.w || y < 0 || y > cam.h) continue;
      ctx.fillRect(x, y, 1, 1);
    }
  }

  /** Svingspor: hvide striber fra vingespidserne under et fladt sving. */
  swoosh(x, y, spread) {
    this.addParticle({ x: x, y: y + spread, vx: 0, vy: 0, life: 0.5, max: 0.5, kind: 'swoosh' });
    this.addParticle({ x: x, y: y - spread, vx: 0, vy: 0, life: 0.5, max: 0.5, kind: 'swoosh' });
  }

  /** Små eksplosioner (missil der rammer jorden, en flare eller sprænger forbi). */
  pop(x, y, big) {
    for (let i = 0; i < (big ? 30 : 14); i++) {
      const ang = Math.random() * Math.PI * 2;
      const sp = 10 + Math.random() * (big ? 60 : 35);
      this.addParticle({ x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, life: 0.2 + Math.random() * 0.4, max: 0.6, kind: 'fire', drag: true });
    }
    for (let i = 0; i < (big ? 8 : 4); i++) this.smoke(x + (Math.random() - 0.5) * 8, y + Math.random() * 6, true);
  }

  /** Missiler: kort pixelkrop med flamme, mens motoren brænder. */
  drawMissiles(ctx, cam, missiles, defs) {
    for (const m of missiles) {
      const x = cam.sx(m.x);
      const y = cam.sy(m.y);
      if (x < -10 || x > cam.w + 10 || y < -10 || y > cam.h + 10) continue;
      const ca = Math.cos(m.a * Math.PI * 2);
      const sa = -Math.sin(m.a * Math.PI * 2);
      const def = defs[m.type];
      if (def.kind === 'bomb') {
        // bombe: mørk dråbe med hale
        ctx.fillStyle = '#333c57';
        for (let j = -2; j <= 2; j++) ctx.fillRect(Math.round(x + ca * j), Math.round(y + sa * j), j === 0 || j === 1 ? 2 : 1, j === 0 || j === 1 ? 2 : 1);
        ctx.fillStyle = '#566c86';
        ctx.fillRect(Math.round(x - ca * 3 + sa), Math.round(y - sa * 3 - ca), 1, 1);
        ctx.fillRect(Math.round(x - ca * 3 - sa), Math.round(y - sa * 3 + ca), 1, 1);
        continue;
      }
      for (let j = -3; j <= 2; j++) {
        ctx.fillStyle = j === 2 ? (def.kind === 'ir' ? '#b13e53' : '#ffcd75') : '#f4f4f4';
        ctx.fillRect(Math.round(x + ca * j), Math.round(y + sa * j), 1, 1);
      }
      ctx.fillStyle = '#566c86';
      ctx.fillRect(Math.round(x - ca * 3 + sa), Math.round(y - sa * 3 - ca), 1, 1);
      ctx.fillRect(Math.round(x - ca * 3 - sa), Math.round(y - sa * 3 + ca), 1, 1);
      if (m.t < def.burn) {
        const fl = 2 + (Math.random() * 3) | 0;
        for (let j = 1; j <= fl; j++) {
          ctx.fillStyle = j === 1 ? '#f4f4f4' : j === 2 ? '#ffcd75' : '#ef7d57';
          ctx.fillRect(Math.round(x - ca * (3 + j)), Math.round(y - sa * (3 + j)), 1, 1);
        }
      }
    }
  }

  /** Flares (glødende, blinker) og chaff (glimtende sky af små stykker). */
  drawDecoys(ctx, cam, decoys) {
    for (const d of decoys) {
      const x = Math.round(cam.sx(d.x));
      const y = Math.round(cam.sy(d.y));
      if (x < -20 || x > cam.w + 20 || y < -20 || y > cam.h + 20) continue;
      if (d.kind === 0) {
        const f = d.life > 0.6 || (d.life * 20) & 1;
        if (!f) continue;
        ctx.fillStyle = 'rgba(255,205,117,0.45)';
        ctx.fillRect(x - 2, y - 2, 5, 5);
        ctx.fillStyle = '#ffcd75';
        ctx.fillRect(x - 1, y - 1, 3, 3);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x, y, 1, 1);
      } else {
        const age = 2.4 - d.life;
        const spread = 2 + age * 9;
        for (let k = 0; k < 14; k++) {
          // fast mønster pr. chaff-bundt, så skyen ikke hopper fra billede til billede
          const h = Math.sin(d.id * 12.9898 + k * 78.233) * 43758.5453;
          const r1 = h - Math.floor(h);
          const h2 = Math.sin(d.id * 4.1414 + k * 19.19) * 23421.631;
          const r2 = h2 - Math.floor(h2);
          const px = Math.round(x + (r1 - 0.5) * 2 * spread);
          const py = Math.round(y + (r2 - 0.5) * 2 * spread + age * age * 2);
          const glint = ((k + Math.floor(age * 12)) % 4) === 0;
          if (d.life < 0.6 && k % 2) continue;
          ctx.fillStyle = glint ? '#ffffff' : '#94b0c2';
          ctx.fillRect(px, py, 1, 1);
        }
      }
    }
  }

  /** Start tegning på det skarpe lag (i 640×360-koordinater, klippet til kameraets vindue). */
  hiBegin() {
    const { ctx, k, oy, w, h } = this.hi;
    ctx.save();
    ctx.setTransform(k, 0, 0, k, 0, oy * k);
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.clip();
  }

  hiEnd() {
    this.hi.ctx.restore();
  }

  /** Projektiler som korte sporlys. */
  drawBullets(ctx, cam, bullets) {
    if (this.hi) {
      // sporlys i fuld opløsning: en lysende stribe med et hvidt hoved. Luftværnets er længere og orange.
      this.hiBegin();
      const h = this.hi.ctx;
      h.lineCap = 'round';
      for (let i = 0; i < bullets.length; i++) {
        const b = bullets[i];
        const x = cam.sx(b.x);
        const y = cam.sy(b.y);
        if (x < -30 || x > cam.w + 30 || y < -30 || y > cam.h + 30) continue;
        const big = b.dmg >= 10; // GAU-8: tykke, lange 30 mm-spor
        const L = b.g ? 0.04 : big ? 0.045 : 0.028;
        const x2 = x - b.vx * L;
        const y2 = y + b.vy * L;
        const col = b.g ? '255,110,40' : b.owner === 0 ? '255,205,117' : '115,239,247';
        h.strokeStyle = `rgba(${col},0.35)`;
        h.lineWidth = b.g ? 2 : big ? 3 : 1.5;
        h.beginPath();
        h.moveTo(x, y);
        h.lineTo(x2, y2);
        h.stroke();
        h.strokeStyle = `rgb(${col})`;
        h.lineWidth = b.g ? 0.9 : big ? 1.4 : 0.7;
        h.beginPath();
        h.moveTo(x, y);
        h.lineTo(x2, y2);
        h.stroke();
        h.fillStyle = '#fffbe8';
        h.fillRect(x - 0.5, y - 0.5, 1, 1);
      }
      this.hiEnd();
      return;
    }
    for (let i = 0; i < bullets.length; i++) {
      const b = bullets[i];
      const x = cam.sx(b.x);
      const y = cam.sy(b.y);
      if (x < -10 || x > cam.w + 10 || y < -10 || y > cam.h + 10) continue;
      const big = b.dmg >= 10; // GAU-8: større og længere spor
      const k = big ? 0.03 : 0.012;
      const x2 = x - b.vx * k;
      const y2 = y + b.vy * k;
      const n = big ? 7 : 3;
      const sz = big ? 2 : 1;
      for (let j = 0; j <= n; j++) {
        const px = Math.round(x + (x2 - x) * (j / n));
        const py = Math.round(y + (y2 - y) * (j / n));
        ctx.fillStyle = j === 0 ? '#f4f4f4' : b.g || big ? '#ef7d57' : b.owner === 0 ? '#ffcd75' : '#73eff7';
        ctx.fillRect(px, py, sz, sz);
      }
    }
  }
}
