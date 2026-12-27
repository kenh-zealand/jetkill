/**
 * Partikler (røg, ild, flak, missilspor, gnister, vragdele) tegnet skarpt og blødt på det store lærred.
 * Bruges, når "skarp grafik" er slået til; ellers tegnes de som pixels (Scene.drawParticles).
 * hi = { ctx, k, oy, w, h } som Scene.hi. Partiklernes data ændres ikke, så det er kun udseende.
 */
const TAU = Math.PI * 2;
const BACK = new Set(['vapor', 'smoke', 'darksmoke', 'swoosh', 'mtrail', 'ftrail', 'flak', 'flakw']);

// forudtegnede bløde puffer (radial toning), én pr. farve – meget hurtigere end en ny toning pr. partikel
const puffs = new Map();
function puff(col) {
  let c = puffs.get(col);
  if (!c) {
    c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, `rgba(${col},1)`);
    gr.addColorStop(0.45, `rgba(${col},0.75)`);
    gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    puffs.set(col, c);
  }
  return c;
}

function blob(ctx, x, y, r, col, a) {
  if (a <= 0.01 || r <= 0.1) return;
  ctx.globalAlpha = Math.min(1, a);
  ctx.drawImage(puff(col), x - r, y - r, r * 2, r * 2);
}

/** Tegn partiklerne i laget 'back' (bag flyene) eller 'front' (foran). */
export function drawParticlesSharp(hi, cam, particles, layer) {
  const { ctx, k, oy, w, h } = hi;
  ctx.save();
  ctx.setTransform(k, 0, 0, k, 0, oy * k);
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  const glow = [];
  for (const p of particles) {
    if ((layer === 'back') !== BACK.has(p.kind)) continue;
    const x = cam.sx(p.x);
    const y = cam.sy(p.y);
    if (x < -20 || x > w + 20 || y < -20 || y > h + 20) continue;
    const t = Math.max(0, p.life / p.max); // 1 = ny, 0 = død
    const age = 1 - t;
    switch (p.kind) {
      case 'vapor':
        blob(ctx, x, y, 0.9 + age * 1.2, '255,255,255', 0.55 * t);
        break;
      case 'smoke':
        blob(ctx, x, y, 2.2 + age * 6, '170,186,200', 0.5 * t);
        break;
      case 'darksmoke':
        blob(ctx, x, y, 3.2 + age * 9, age < 0.3 ? '46,48,60' : '84,90,106', 0.62 * Math.min(1, t * 1.6));
        break;
      case 'mtrail':
        blob(ctx, x, y, 1 + age * 3.6, age < 0.35 ? '255,255,255' : '200,214,226', 0.75 * t);
        break;
      case 'ftrail':
        blob(ctx, x, y, 0.8 + age * 1.6, age < 0.3 ? '255,214,130' : '236,224,206', 0.6 * t);
        break;
      case 'swoosh':
        ctx.globalAlpha = 0.8 * t;
        ctx.fillStyle = '#fff';
        ctx.fillRect(x - 1, y - 0.3, 2.4, 0.6);
        break;
      case 'flak':
      case 'flakw': {
        // sort (eller hvid) sky der vokser, med et kort ildglimt i midten
        const white = p.kind === 'flakw';
        const r = 2.5 + Math.sqrt(age) * 4.5;
        blob(ctx, x, y, r * 1.15, white ? '200,200,196' : '40,42,54', 0.55 * t);
        blob(ctx, x + 0.6, y - 0.4, r * 0.8, white ? '240,240,232' : '22,24,34', 0.75 * t);
        if (age < 0.18) glow.push([x, y, 6 * (1 - age / 0.18) + 2, 1 - age / 0.18]);
        break;
      }
      case 'fire': {
        const col = t > 0.7 ? '255,250,220' : t > 0.45 ? '255,205,117' : t > 0.2 ? '239,125,87' : '177,62,83';
        glow.push([x, y, 1.2 + t * 2.2, t]);
        blob(ctx, x, y, 0.8 + t * 1.6, col, 1);
        break;
      }
      case 'spark':
        ctx.globalAlpha = t;
        ctx.fillStyle = t > 0.5 ? '#fff8e0' : '#ffcd75';
        ctx.fillRect(x - 0.5, y - 0.5, 1, 1);
        ctx.strokeStyle = ctx.fillStyle;
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - (p.vx || 0) * 0.012, y + (p.vy || 0) * 0.012);
        ctx.stroke();
        break;
      case 'dust':
        blob(ctx, x, y, 0.8 + age * 2, '217,179,140', 0.7 * t);
        break;
      case 'chute': {
        ctx.globalAlpha = Math.min(1, p.life / 0.6);
        if (p.seat && p.age < 0.6) {
          ctx.fillStyle = '#333c57';
          ctx.fillRect(x - 1.2, y - 2.6, 2.4, 3);
          ctx.fillStyle = '#ffcd75';
          ctx.fillRect(x - 0.5, y - 3.4, 1, 1);
          break;
        }
        // piloten
        ctx.fillStyle = '#29366f';
        ctx.fillRect(x - 0.5, y - 2.4, 1, 2.4);
        ctx.fillStyle = '#ffcd75';
        ctx.beginPath();
        ctx.arc(x, y - 3, 0.6, 0, TAU);
        ctx.fill();
        if (p.age < p.open) break;
        const k = Math.min(1, (p.age - p.open) / 0.4);
        const w = 1 + 3.2 * k;
        const lean = p.vx * 0.15;
        const cx = x + lean;
        const cy = y - 9.5;
        // liner
        ctx.strokeStyle = 'rgba(200,200,205,0.9)';
        ctx.lineWidth = 0.25;
        ctx.beginPath();
        for (const f of [-1, -0.35, 0.35, 1]) { ctx.moveTo(x, y - 2.6); ctx.lineTo(cx + f * w, cy + 0.2); }
        ctx.stroke();
        // kalot med striber
        const n = 6;
        for (let i = 0; i < n; i++) {
          ctx.fillStyle = i % 2 ? '#f4f4f4' : '#ef7d57';
          ctx.beginPath();
          ctx.moveTo(cx, cy + 0.2);
          ctx.arc(cx, cy + 0.2, w, Math.PI + (i / n) * Math.PI, Math.PI + ((i + 1) / n) * Math.PI);
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillStyle = 'rgba(26,28,44,0.35)';
        ctx.fillRect(cx - w, cy, w * 2, 0.4);
        break;
      }
      case 'debris': {
        // små tumlende vragdele
        ctx.globalAlpha = Math.min(1, t * 3);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate((p.x * 0.3 + p.life * 9) % TAU);
        ctx.fillStyle = '#1a1c2c';
        ctx.fillRect(-1.3, -0.6, 2.6, 1.2);
        ctx.fillStyle = '#566c86';
        ctx.fillRect(-1.1, -0.5, 1.2, 0.5);
        ctx.restore();
        break;
      }
    }
  }
  // lysskær fra ild og flak lægges på med "lighter", så de gløder
  if (glow.length) {
    ctx.globalCompositeOperation = 'lighter';
    for (const [x, y, r, a] of glow) blob(ctx, x, y, r * 2.2, '255,150,60', 0.32 * a);
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}
