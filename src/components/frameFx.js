// Particle/light effects drawn on a <canvas> around the avatar. Coordinates are in avatar-radius units (R = 1).
// One shared requestAnimationFrame loop drives every visible canvas; off-screen/hidden ones are skipped.
const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[(Math.random() * a.length) | 0];

// ---- emitter recipes ------------------------------------------------------------------------
// Each emitter: { type, n (base count), ...params }. Tier scales n (tier1 x1, tier2 x1.6, tier3 x2.4).
const RECIPES = {
  basic:     [{ type: 'orbit', n: 5, r: [1.25, 1.45], speed: 0.35, size: 1.6, colors: ['#ffe9a8', '#f4c65d'], trail: 6 }],
  neon:      [{ type: 'perimeter', n: 2, sides: 6, r: 1.32, speed: 0.5, colors: ['#22d3ee', '#ec4899'], trail: 14 }, { type: 'sparkle', n: 3, r: [1.3, 1.5], colors: ['#fff', '#67e8f9'] }],
  fire:      [{ type: 'rise', n: 26, from: 'ring', colors: ['#fde047', '#fb923c', '#ef4444'], size: [1.5, 3.5], speed: [0.5, 1.1], sway: 0.25, add: true }],
  ice:       [{ type: 'fall', n: 20, colors: ['#ffffff', '#bae6fd', '#7dd3fc'], size: [1, 2.6], speed: [0.12, 0.3], shape: 'flake' }, { type: 'sparkle', n: 4, r: [1.25, 1.6], colors: ['#fff', '#bae6fd'] }],
  emerald:   [{ type: 'rise', n: 14, from: 'ring', colors: ['#6ee7b7', '#34d399', '#a7f3d0'], size: [2, 4], speed: [0.2, 0.45], sway: 0.5, shape: 'leaf' }],
  galaxy:    [{ type: 'orbit', n: 14, r: [1.2, 1.7], speed: 0.28, size: 1.5, colors: ['#fff', '#c4b5fd', '#7dd3fc', '#f9a8d4'], trail: 5, tilt: 0.45 }],
  royal:     [{ type: 'rise', n: 16, from: 'ring', colors: ['#fff3b0', '#fde68a', '#f4c65d'], size: [1, 2.4], speed: [0.2, 0.5], sway: 0.15, add: true }, { type: 'sparkle', n: 5, r: [1.2, 1.5], colors: ['#fff7d6'] }],
  rainbow:   [{ type: 'orbit', n: 3, r: [1.3, 1.3], speed: 0.6, size: 3, colors: ['rainbow'], trail: 22 }],
  lightning: [{ type: 'arc', every: [0.5, 1.4], n: 1, r: 1.38, colors: ['#fde047', '#e0f2fe'], bolts: 2 }],
  sunset:    [{ type: 'rise', n: 14, from: 'ring', colors: ['#fde047', '#fb923c', '#fb7185'], size: [1, 2.6], speed: [0.15, 0.35], sway: 0.2, add: true }, { type: 'sparkle', n: 4, r: [1.3, 1.7], colors: ['#fde68a'] }],
  ocean:     [{ type: 'rise', n: 14, from: 'bottom', colors: ['#e0f2fe', '#7dd3fc', '#67e8f9'], size: [1.5, 4], speed: [0.25, 0.55], sway: 0.35, shape: 'bubble' }],
  shadow:    [{ type: 'rise', n: 16, from: 'ring', colors: ['#7c3aed', '#4c1d95', '#a78bfa'], size: [3, 7], speed: [0.1, 0.3], sway: 0.3, shape: 'wisp' }],
  diamond:   [{ type: 'sparkle', n: 7, r: [1.15, 1.45], colors: ['#fff', '#bfdbfe', '#e0f2fe'], big: true }],
  phoenix:   [{ type: 'rise', n: 34, from: 'ring', colors: ['#fff3b0', '#fde047', '#f97316', '#dc2626'], size: [1.5, 4], speed: [0.6, 1.3], sway: 0.35, add: true }, { type: 'orbit', n: 2, r: [1.45, 1.45], speed: 0.5, size: 3, colors: ['#fde047'], trail: 16 }],
  dragon:    [{ type: 'rise', n: 24, from: 'ring', colors: ['#fde047', '#f97316', '#b91c1c'], size: [1.5, 3.5], speed: [0.5, 1], sway: 0.25, add: true }, { type: 'sparkle', n: 3, r: [1.2, 1.45], colors: ['#fca5a5'] }],
  cyber:     [{ type: 'glitch', n: 5, colors: ['#22d3ee', '#4ade80', '#f472b6'] }, { type: 'perimeter', n: 1, sides: 0, r: 1.32, speed: 0.8, colors: ['#4ade80'], trail: 10 }],
  storm:     [{ type: 'fall', n: 26, colors: ['#bfdbfe', '#93c5fd'], size: [1, 1.6], speed: [0.9, 1.5], shape: 'rain' }, { type: 'arc', every: [1.2, 2.6], n: 1, r: 1.3, colors: ['#fde047', '#fff'], bolts: 1 }],
  void:      [{ type: 'suck', n: 22, colors: ['#c4b5fd', '#f9a8d4', '#fde68a'] }],
  champion:  [{ type: 'rise', n: 22, from: 'ring', colors: ['#fff7d6', '#ffd76b', '#ffb800'], size: [1, 2.8], speed: [0.3, 0.7], sway: 0.15, add: true }, { type: 'orbit', n: 3, r: [1.5, 1.5], speed: 0.55, size: 3.4, colors: ['#fff3b0'], trail: 14 }, { type: 'sparkle', n: 5, r: [1.2, 1.6], colors: ['#fff'] }],
  admin:     [{ type: 'arc', every: [0.6, 1.5], n: 1, r: 1.4, colors: ['#22d3ee', '#ff3d6e', '#fff'], bolts: 2 }, { type: 'orbit', n: 4, r: [1.5, 1.5], speed: 0.6, size: 3.2, colors: ['#22d3ee', '#ff3d6e'], trail: 14 }, { type: 'sparkle', n: 5, r: [1.2, 1.6], colors: ['#fff', '#c4b5fd'] }],
  angel:     [{ type: 'fall', n: 14, colors: ['#ffffff', '#fff7d6'], size: [2, 4], speed: [0.1, 0.25], shape: 'feather' }, { type: 'sparkle', n: 6, r: [1.2, 1.6], colors: ['#fff7d6', '#fde68a'] }],
  samurai:   [{ type: 'fall', n: 18, colors: ['#fda4af', '#fb7185', '#fecdd3'], size: [2, 4], speed: [0.15, 0.4], shape: 'petal' }, { type: 'arc', every: [2.4, 4.2], n: 1, r: 1.35, colors: ['#fff', '#fb7185'], bolts: 1, slash: true }],
  quantum:   [{ type: 'orbit', n: 3, r: [1.3, 1.3], speed: 0.9, size: 3.4, colors: ['#22d3ee', '#a78bfa', '#4ade80'], trail: 18, tilt: 0.55, rings: true }],
};

const TIER_SCALE = [0, 1, 1.6, 2.4];
const rainbow = h => `hsl(${h % 360} 95% 62%)`;
const col = (c, t) => (c === 'rainbow' ? rainbow(t * 80) : c);

function makeEmitters(frame, tier) {
  const base = RECIPES[frame] || RECIPES.basic;
  const k = TIER_SCALE[tier] || 1;
  const list = base.map(r => ({ ...r, count: Math.max(1, Math.round((r.n || 1) * k)), parts: [], timer: rnd(...(r.every || [0, 0])), seed: Math.random() * TAU }));
  if (tier >= 3 && !list.some(e => e.type === 'sparkle')) list.push({ type: 'sparkle', count: 5, r: [1.2, 1.6], colors: ['#fff'], parts: [], timer: 0 });
  return list;
}

// ---- per-type update/draw -------------------------------------------------------------------
function spawnRise(e) {
  const a = rnd(0, TAU);
  const from = e.from === 'bottom' ? { x: rnd(-0.9, 0.9), y: rnd(0.6, 1.1) } : { x: Math.cos(a) * rnd(0.95, 1.2), y: Math.sin(a) * rnd(0.95, 1.2) };
  return { x: from.x, y: from.y, vx: rnd(-0.1, 0.1), vy: -rnd(...e.speed), life: 0, max: rnd(0.9, 1.9), size: rnd(...e.size), color: pick(e.colors), ph: rnd(0, TAU), rot: rnd(0, TAU) };
}
function spawnFall(e) {
  const rain = e.shape === 'rain';
  return { x: rnd(-1.4, 1.4), y: rain ? rnd(-1.5, -1.2) : rnd(-1.4, -1.15), vx: rain ? -0.12 : rnd(-0.06, 0.06), vy: rnd(...e.speed), life: 0, max: rain ? 2.4 : 9, size: rnd(...e.size), color: pick(e.colors), ph: rnd(0, TAU), rot: rnd(0, TAU) };
}
function drawShape(ctx, p, e, R, alpha, t) {
  const s = p.size * (R / 55);
  ctx.globalAlpha = Math.max(0, alpha);
  const color = col(p.color, t);
  ctx.fillStyle = color; ctx.strokeStyle = color;
  const X = p.x * R, Y = p.y * R;
  switch (e.shape) {
    case 'leaf': ctx.save(); ctx.translate(X, Y); ctx.rotate(p.rot + t * 1.2); ctx.beginPath(); ctx.ellipse(0, 0, s * 1.6, s * 0.8, 0, 0, TAU); ctx.fill(); ctx.restore(); break;
    case 'petal': ctx.save(); ctx.translate(X, Y); ctx.rotate(p.rot + t * 1.6); ctx.beginPath(); ctx.ellipse(0, 0, s * 1.5, s * 0.9, 0, 0, TAU); ctx.fill(); ctx.restore(); break;
    case 'feather': ctx.save(); ctx.translate(X, Y); ctx.rotate(p.rot + Math.sin(t + p.ph) * 0.8); ctx.beginPath(); ctx.ellipse(0, 0, s * 0.7, s * 2.2, 0, 0, TAU); ctx.fill(); ctx.restore(); break;
    case 'bubble': ctx.lineWidth = Math.max(0.8, s * 0.3); ctx.beginPath(); ctx.arc(X, Y, s, 0, TAU); ctx.stroke(); break;
    case 'wisp': { const g = ctx.createRadialGradient(X, Y, 0, X, Y, s * 2.2); g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(X, Y, s * 2.2, 0, TAU); ctx.fill(); break; }
    case 'rain': ctx.lineWidth = Math.max(0.8, s * 0.8); ctx.beginPath(); ctx.moveTo(X, Y); ctx.lineTo(X + p.vx * R * 0.25, Y + p.vy * R * 0.25); ctx.stroke(); break;
    case 'flake': ctx.lineWidth = Math.max(0.6, s * 0.35); for (let i = 0; i < 3; i++) { const a = p.rot + (i * Math.PI) / 3 + t * 0.5; ctx.beginPath(); ctx.moveTo(X - Math.cos(a) * s, Y - Math.sin(a) * s); ctx.lineTo(X + Math.cos(a) * s, Y + Math.sin(a) * s); ctx.stroke(); } break;
    default: ctx.beginPath(); ctx.arc(X, Y, s, 0, TAU); ctx.fill();
  }
}
function star(ctx, x, y, s, a) { ctx.globalAlpha = Math.max(0, a); ctx.beginPath(); ctx.moveTo(x, y - s); ctx.quadraticCurveTo(x, y, x + s, y); ctx.quadraticCurveTo(x, y, x, y + s); ctx.quadraticCurveTo(x, y, x - s, y); ctx.quadraticCurveTo(x, y, x, y - s); ctx.fill(); }
const polyPoint = (sides, r, u) => { if (!sides) { const a = u * TAU - Math.PI / 2; return [Math.cos(a) * r, Math.sin(a) * r]; } const f = u * sides, i = Math.floor(f) % sides, k = f - Math.floor(f); const a1 = (i / sides) * TAU - Math.PI / 2, a2 = (((i + 1) % sides) / sides) * TAU - Math.PI / 2; return [Math.cos(a1) * r * (1 - k) + Math.cos(a2) * r * k, Math.sin(a1) * r * (1 - k) + Math.sin(a2) * r * k]; };
function bolt(ctx, x1, y1, x2, y2, R) { const seg = 7; ctx.beginPath(); ctx.moveTo(x1, y1); for (let i = 1; i < seg; i++) { const k = i / seg; ctx.lineTo(x1 + (x2 - x1) * k + rnd(-0.1, 0.1) * R, y1 + (y2 - y1) * k + rnd(-0.1, 0.1) * R); } ctx.lineTo(x2, y2); ctx.stroke(); }

function step(e, ctx, dt, t, R, h) {
  const sc = level === 2 ? 1 : 0.5;
  switch (e.type) {
    case 'rise': case 'fall': {
      const spawn = e.type === 'rise' ? spawnRise : spawnFall;
      while (e.parts.length < Math.max(1, Math.round(e.count * sc))) { const p = spawn(e); p.life = Math.random() * p.max; e.parts.push(p); }
      if (e.parts.length > Math.max(1, Math.round(e.count * sc))) e.parts.length = Math.max(1, Math.round(e.count * sc));
      ctx.globalCompositeOperation = e.add ? 'lighter' : 'source-over';
      for (let i = 0; i < e.parts.length; i++) {
        const p = e.parts[i]; p.life += dt;
        p.x += (p.vx + Math.sin(t * 2 + p.ph) * (e.sway || 0) * 0.15) * dt; p.y += p.vy * dt;
        if (h.pointer) { const dx = p.x - h.pointer.x, dy = p.y - h.pointer.y, d2 = dx * dx + dy * dy; if (d2 < 0.36 && d2 > 0.0001) { const f = (0.6 - Math.sqrt(d2)) * 2.2 * dt; p.x += (dx / Math.sqrt(d2)) * f; p.y += (dy / Math.sqrt(d2)) * f; } }
        const k = p.life / p.max;
        const edge = Math.max(0, Math.min(1, (1.64 - Math.max(Math.abs(p.x), Math.abs(p.y))) / 0.22));
        if (k >= 1 || edge <= 0) { e.parts[i] = spawn(e); continue; }
        drawShape(ctx, p, e, R, (e.type === 'fall' && e.shape !== 'rain' ? 0.85 : Math.sin(Math.min(1, k) * Math.PI) * 0.95) * edge, t);
      }
      break;
    }
    case 'orbit': {
      if (!e.parts.length) for (let i = 0; i < e.count; i++) e.parts.push({ a: (i / e.count) * TAU, r: rnd(e.r[0], e.r[1]), sp: e.speed * rnd(0.8, 1.25) * (i % 2 ? -1 : 1), color: pick(e.colors), tilt: e.tilt ? rnd(0.2, e.tilt) : 0, rot: rnd(0, Math.PI), hist: [] }); 
      ctx.globalCompositeOperation = 'lighter';
      for (const p of e.parts) {
        p.a += p.sp * dt * TAU * 0.35;
        const ex = Math.cos(p.a) * p.r, ey = Math.sin(p.a) * p.r * (1 - p.tilt);
        const x = ex * Math.cos(p.rot) - ey * Math.sin(p.rot), y = ex * Math.sin(p.rot) + ey * Math.cos(p.rot);
        p.hist.push([x, y]); if (p.hist.length > (e.trail || 6)) p.hist.shift();
        const c = col(p.color, t + p.a);
        ctx.fillStyle = c;
        for (let i = 0; i < p.hist.length; i++) { const k = (i + 1) / p.hist.length; ctx.globalAlpha = k * 0.6; ctx.beginPath(); ctx.arc(p.hist[i][0] * R, p.hist[i][1] * R, e.size * k * (R / 55), 0, TAU); ctx.fill(); }
        ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(x * R, y * R, e.size * (R / 55) * 1.2, 0, TAU); ctx.fill();
      }
      if (e.rings) { ctx.globalAlpha = 0.35; ctx.lineWidth = 1; for (const p of e.parts) { ctx.strokeStyle = col(p.color, t); ctx.beginPath(); ctx.ellipse(0, 0, p.r * R, p.r * R * (1 - p.tilt), p.rot, 0, TAU); ctx.stroke(); } }
      break;
    }
    case 'perimeter': {
      if (!e.parts.length) for (let i = 0; i < e.count; i++) e.parts.push({ u: i / e.count, color: pick(e.colors) });
      ctx.globalCompositeOperation = 'lighter';
      for (const p of e.parts) {
        p.u = (p.u + e.speed * dt * 0.25) % 1;
        for (let i = 0; i <= e.trail; i++) { const [x, y] = polyPoint(e.sides, e.r, (p.u - i * 0.006 + 1) % 1); ctx.globalAlpha = (1 - i / e.trail) * 0.85; ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(x * R, y * R, (3 - (i / e.trail) * 2) * (R / 55), 0, TAU); ctx.fill(); }
      }
      break;
    }
    case 'sparkle': {
      while (e.parts.length < e.count) e.parts.push({ a: rnd(0, TAU), r: rnd(e.r[0], e.r[1]), life: rnd(0, 2), max: rnd(0.9, 1.8), color: pick(e.colors) });
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < e.parts.length; i++) {
        const p = e.parts[i]; p.life += dt;
        if (p.life > p.max) { e.parts[i] = { a: rnd(0, TAU), r: rnd(e.r[0], e.r[1]), life: 0, max: rnd(0.9, 1.8), color: pick(e.colors) }; continue; }
        const k = Math.sin((p.life / p.max) * Math.PI);
        ctx.fillStyle = p.color; star(ctx, Math.cos(p.a) * p.r * R, Math.sin(p.a) * p.r * R, (e.big ? 7 : 4.5) * k * (R / 55), k);
      }
      break;
    }
    case 'arc': {
      e.timer -= dt;
      if (e.timer <= 0) { e.timer = rnd(...e.every); e.flash = []; for (let b = 0; b < e.bolts; b++) { const a1 = rnd(0, TAU), a2 = a1 + rnd(0.6, 1.7) * (Math.random() < 0.5 ? -1 : 1); e.flash.push({ a1, a2, color: pick(e.colors), t: 0 }); } }
      ctx.globalCompositeOperation = 'lighter';
      for (const f of e.flash || []) {
        f.t += dt; if (f.t > 0.22) continue;
        const k = 1 - f.t / 0.22; ctx.globalAlpha = k; ctx.strokeStyle = f.color; ctx.shadowColor = f.color; ctx.shadowBlur = 12 * (R / 55); ctx.lineWidth = (e.slash ? 2.4 : 1.8) * (R / 55);
        const r2 = e.slash ? e.r : e.r - 0.1;
        bolt(ctx, Math.cos(f.a1) * e.r * R, Math.sin(f.a1) * e.r * R, Math.cos(f.a2) * r2 * R, Math.sin(f.a2) * r2 * R, R);
        ctx.shadowBlur = 0;
      }
      break;
    }
    case 'glitch': {
      e.timer -= dt;
      if (e.timer <= 0) { e.timer = rnd(0.12, 0.5); e.parts = Array.from({ length: e.count }, () => ({ x: rnd(-1.5, 1.5), y: rnd(-1.5, 1.5), w: rnd(0.08, 0.4), h: rnd(0.02, 0.05), color: pick(e.colors) })); }
      ctx.globalCompositeOperation = 'lighter';
      for (const p of e.parts) { ctx.globalAlpha = 0.65; ctx.fillStyle = p.color; if (Math.hypot(p.x, p.y) > 1.02) ctx.fillRect(p.x * R, p.y * R, p.w * R, p.h * R); }
      break;
    }
    case 'suck': {
      while (e.parts.length < e.count) e.parts.push({ a: rnd(0, TAU), r: rnd(1.1, 1.8), life: 0, color: pick(e.colors), sp: rnd(0.6, 1.2) });
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < e.parts.length; i++) {
        const p = e.parts[i]; p.r -= dt * 0.28 * p.sp; p.a += dt * (1.2 / Math.max(0.5, p.r)) * 0.9;
        if (p.r < 1.0) { e.parts[i] = { a: rnd(0, TAU), r: rnd(1.5, 1.85), life: 0, color: pick(e.colors), sp: rnd(0.6, 1.2) }; continue; }
        ctx.globalAlpha = Math.min(1, (p.r - 1) * 2.2); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(Math.cos(p.a) * p.r * R, Math.sin(p.a) * p.r * R, 1.6 * (R / 55), 0, TAU); ctx.fill();
      }
      break;
    }
    default:
  }
}

// ---- quality levels (auto-degrades on slow devices) ---------------------------------------------
const readQ = () => { try { const v = localStorage.getItem('nis-fx-quality'); return ['auto', 'high', 'low', 'off'].includes(v) ? v : 'auto'; } catch { return 'auto'; } };
let quality = typeof window !== 'undefined' ? readQ() : 'auto';
let level = quality === 'low' ? 1 : quality === 'off' ? 0 : 2;
let ema = 16, bad = 0, acc = 0;
export const getFxQuality = () => quality;
export const getFxLevel = () => level;
export function setFxQuality(q) {
  quality = q; try { localStorage.setItem('nis-fx-quality', q); } catch { /* ignore */ }
  level = q === 'low' ? 1 : q === 'off' ? 0 : 2; bad = 0; ema = 16;
  registry.forEach(h => h.ctx.clearRect(0, 0, h.canvas.width, h.canvas.height));
  if (level > 0 && !raf && registry.size) { last = performance.now(); raf = requestAnimationFrame(loop); }
}

// ---- special moves + free particles ----------------------------------------------------------------
const SPECIAL = { dragon: 'breath', phoenix: 'flare', fire: 'flare', lightning: 'strike', storm: 'strike', admin: 'confetti', champion: 'confetti', royal: 'confetti', void: 'collapse', angel: 'beam', samurai: 'slash', galaxy: 'comet', ice: 'frost', cyber: 'scan', ocean: 'swell', quantum: 'jump', neon: 'surge' };
const DUR = { breath: 1.3, flare: 1.4, strike: 0.7, confetti: 1.6, collapse: 1.7, beam: 1.8, slash: 0.6, comet: 1.2, frost: 1.3, scan: 1.1, swell: 1.5, jump: 1.0, surge: 0.9, ripple: 1.1, intro: 1.0 };
const AURA = { fire: '#f97316', phoenix: '#f97316', dragon: '#dc2626', galaxy: '#8b5cf6', void: '#a855f7', ice: '#7dd3fc', champion: '#ffb800', royal: '#f59e0b', admin: '#ff3d6e', neon: '#22d3ee', cyber: '#22d3ee', lightning: '#facc15', storm: '#60a5fa', angel: '#fff3b0', quantum: '#a78bfa', samurai: '#fb7185', ocean: '#38bdf8', emerald: '#34d399', sunset: '#fb7185', shadow: '#7c3aed', diamond: '#bfdbfe', rainbow: '#ec4899', basic: '#f4c65d' };
const RUNES = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃ';

function burst(h, n, o) {
  for (let i = 0; i < n && h.free.length < 220; i++) {
    const a = o.a0 + rnd(0, o.spread), sp = rnd(o.v[0], o.v[1]);
    h.free.push({ x: o.ring ? Math.cos(a) * 1.02 : (o.x || 0), y: o.ring ? Math.sin(a) * 1.02 : (o.y || 0), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: rnd(o.life[0], o.life[1]), size: rnd(o.size[0], o.size[1]), color: pick(o.colors), g: o.g || 0, add: o.add !== false });
  }
}
function startSpecial(h, name) {
  const accent = AURA[h.frame] || '#fff';
  h.sp = { name, t: 0, dur: DUR[name] || 1.1, a: rnd(0, TAU), pts: null };
  const cols = [accent, '#fff'];
  if (name === 'breath') { const a = -Math.PI / 2 + rnd(-0.9, 0.9); h.sp.a = a; burst(h, 50, { a0: a - 0.25, spread: 0.5, v: [1.2, 2.5], life: [0.5, 1.1], size: [1.5, 4], colors: ['#fde047', '#f97316', '#ef4444'], x: Math.cos(a), y: Math.sin(a) }); }
  else if (name === 'flare') burst(h, 70, { ring: true, a0: 0, spread: TAU, v: [0.6, 1.9], life: [0.6, 1.3], size: [1.5, 4], colors: ['#fff3b0', '#fde047', '#f97316'] });
  else if (name === 'confetti') burst(h, 60, { a0: -Math.PI * 0.95, spread: Math.PI * 0.9, v: [0.9, 2.3], life: [1, 1.8], size: [1.5, 3.2], colors: ['#ffd76b', '#fff', '#ff3d6e', '#22d3ee', '#a78bfa'], y: -1, g: 1.7 });
  else if (name === 'slash') burst(h, 28, { ring: true, a0: 0, spread: TAU, v: [0.5, 1.6], life: [0.4, 0.9], size: [1, 2.6], colors: ['#fff', '#fb7185', '#fecdd3'] });
  else if (name === 'strike') { const x0 = rnd(-0.4, 0.4), a = rnd(0.2, 1.2) * (Math.random() < 0.5 ? -1 : 1); h.sp.pts = Array.from({ length: 9 }, (_, i) => { const k = i / 8; return [x0 + (Math.sin(a) * 1.05) * k + (i && i < 8 ? rnd(-0.12, 0.12) : 0), -1.62 + (1.62 - 1.05 * Math.cos(a)) * k]; }); burst(h, 20, { a0: 0, spread: TAU, v: [0.4, 1.4], life: [0.3, 0.7], size: [1, 2.4], colors: ['#fde047', '#fff', '#93c5fd'], x: h.sp.pts[8][0], y: h.sp.pts[8][1] }); }
  else if (['frost', 'swell', 'jump', 'surge', 'ripple', 'scan'].includes(name)) burst(h, name === 'scan' ? 14 : 24, { ring: true, a0: 0, spread: TAU, v: [0.3, 1.2], life: [0.5, 1], size: [1, 2.4], colors: cols });
  else if (name === 'intro') burst(h, 36, { ring: true, a0: 0, spread: TAU, v: [0.5, 1.6], life: [0.6, 1.2], size: [1.5, 3.5], colors: [accent, '#fff', '#ffe9a8'] });
}
function drawFree(ctx, h, dt, R) {
  for (let i = h.free.length - 1; i >= 0; i--) {
    const p = h.free[i]; p.life += dt;
    if (p.life >= p.max) { h.free.splice(i, 1); continue; }
    p.vy += p.g * dt; p.vx *= 1 - 0.9 * dt; p.vy *= 1 - 0.6 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    const k = 1 - p.life / p.max;
    ctx.globalCompositeOperation = p.add ? 'lighter' : 'source-over'; ctx.globalAlpha = Math.min(1, k * 1.4); ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x * R, p.y * R, p.size * (R / 55) * (0.4 + k * 0.6), 0, TAU); ctx.fill();
  }
}
const ringAt = (ctx, x, y, r, w, color, a) => { ctx.globalAlpha = Math.max(0, a); ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(x, y, Math.max(0.1, r), 0, TAU); ctx.stroke(); };
const hexPath = (ctx, r, rot = -Math.PI / 2) => { ctx.beginPath(); for (let i = 0; i <= 6; i++) { const a = (i / 6) * TAU + rot; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } };
function drawSpecial(ctx, h, dt, R) {
  const s = h.sp; if (!s) return;
  s.t += dt; const k = s.t / s.dur;
  if (k >= 1) { h.sp = null; return; }
  const acc = AURA[h.frame] || '#fff', fade = 1 - k, e = 1 - Math.pow(1 - k, 3), u = R / 55;
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  switch (s.name) {
    case 'breath': { const L = R * (0.9 + 1.3 * Math.min(1, k * 2.2)); ctx.rotate(s.a); const g = ctx.createLinearGradient(R * 0.9, 0, R * 0.9 + L, 0); g.addColorStop(0, '#fde047cc'); g.addColorStop(0.5, '#f9731688'); g.addColorStop(1, '#ef444400'); ctx.globalAlpha = fade; ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(R * 0.9, -R * 0.06); ctx.lineTo(R * 0.9 + L, -R * 0.34 * e); ctx.lineTo(R * 0.9 + L, R * 0.34 * e); ctx.lineTo(R * 0.9, R * 0.06); ctx.fill(); break; }
    case 'flare': ringAt(ctx, 0, 0, R * (1 + 0.7 * e), R * 0.14 * fade, '#fde047', fade * 0.9); ringAt(ctx, 0, 0, R * (1 + 0.45 * e), R * 0.06 * fade, '#fff', fade * 0.8); break;
    case 'strike': { if (k < 0.22) { const g = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 1.7); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, `rgba(200,225,255,${0.3 * (1 - k / 0.22)})`); ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R * 1.7, 0, TAU); ctx.fill(); } ctx.strokeStyle = '#fff'; ctx.shadowColor = '#93c5fd'; ctx.shadowBlur = 14 * u; ctx.lineWidth = 2.6 * u; ctx.globalAlpha = Math.min(1, fade * 2); ctx.beginPath(); s.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * R, y * R) : ctx.moveTo(x * R, y * R))); ctx.stroke(); break; }
    case 'confetti': ringAt(ctx, 0, 0, R * (1.05 + 0.5 * e), R * 0.07 * fade, '#ffd76b', fade * 0.8); break;
    case 'collapse': { const r = R * (1.9 - 0.9 * e); ringAt(ctx, 0, 0, r, R * (0.05 + 0.16 * k), '#c084fc', 0.35 + 0.65 * k); ringAt(ctx, 0, 0, r * 1.12, R * 0.04, '#f9a8d4', 0.4 * k); break; }
    case 'beam': { const w = R * (0.28 + 0.2 * Math.sin(k * Math.PI)); const g = ctx.createLinearGradient(0, -R * 1.66, 0, -R * 0.4); g.addColorStop(0, 'rgba(255,247,214,0)'); g.addColorStop(0.45, 'rgba(255,247,214,0.85)'); g.addColorStop(1, 'rgba(253,230,138,0)'); ctx.globalAlpha = Math.sin(k * Math.PI) * 0.8; ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-w * 0.45, -R * 1.66); ctx.lineTo(w * 0.45, -R * 1.66); ctx.lineTo(w * 1.5, -R * 0.4); ctx.lineTo(-w * 1.5, -R * 0.4); ctx.fill(); break; }
    case 'slash': { const p = Math.min(1, k * 3.2); ctx.strokeStyle = '#fff'; ctx.shadowColor = '#fb7185'; ctx.shadowBlur = 16 * u; ctx.lineWidth = 3.4 * u * (1 - k * 0.6); ctx.globalAlpha = Math.min(1, fade * 2.2); ctx.beginPath(); ctx.moveTo(-1.35 * R, -1.1 * R); ctx.lineTo((-1.35 + 2.7 * p) * R, (-1.1 + 2.2 * p) * R); ctx.stroke(); ctx.strokeStyle = '#fb7185'; ctx.lineWidth *= 2.2; ctx.globalAlpha *= 0.45; ctx.stroke(); break; }
    case 'comet': { const x = (-1.6 + 3.2 * k) * R, y = (-1.1 + 2.2 * k) * R; for (let i = 0; i < 16; i++) { const f = i / 16; ctx.globalAlpha = (1 - f) * 0.9; ctx.fillStyle = f < 0.2 ? '#fff' : '#c4b5fd'; ctx.beginPath(); ctx.arc(x - f * 1.08 * R, y - f * 0.68 * R, (4 - f * 3) * u, 0, TAU); ctx.fill(); } break; }
    case 'frost': { ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 2.4 * u; ctx.globalAlpha = fade; hexPath(ctx, R * (1 + 0.7 * e)); ctx.stroke(); ctx.globalAlpha = fade * 0.5; hexPath(ctx, R * (1 + 0.7 * e) * 0.82, 0); ctx.stroke(); break; }
    case 'scan': { const y = (-1.65 + 3.3 * k) * R; const g = ctx.createLinearGradient(0, y - R * 0.12, 0, y + R * 0.12); g.addColorStop(0, 'rgba(34,211,238,0)'); g.addColorStop(0.5, 'rgba(110,255,230,0.9)'); g.addColorStop(1, 'rgba(34,211,238,0)'); ctx.globalAlpha = Math.sin(k * Math.PI); ctx.fillStyle = g; ctx.fillRect(-1.65 * R, y - R * 0.12, 3.3 * R, R * 0.24); break; }
    case 'swell': { ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 3 * u; ctx.globalAlpha = fade; const r = R * (1 + 0.55 * e); ctx.beginPath(); for (let i = 0; i <= 90; i++) { const a = (i / 90) * TAU, rr = r + Math.sin(a * 10 + s.t * 9) * R * 0.05; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr); } ctx.stroke(); break; }
    case 'jump': ringAt(ctx, 0, 0, R * (1.15 + 0.5 * e), 2.4 * u, '#22d3ee', fade); ringAt(ctx, 0, 0, R * (1.05 + 0.3 * e), 2 * u, '#a78bfa', fade * 0.8); break;
    case 'surge': { ctx.strokeStyle = '#22d3ee'; ctx.shadowColor = '#22d3ee'; ctx.shadowBlur = 18 * u; ctx.lineWidth = 4 * u; ctx.globalAlpha = Math.sin(k * Math.PI); hexPath(ctx, R * 1.34); ctx.stroke(); break; }
    case 'intro': ringAt(ctx, 0, 0, R * (0.9 + 0.95 * e), R * 0.12 * fade, acc, fade); ringAt(ctx, 0, 0, R * (0.85 + 0.6 * e), R * 0.05, '#fff', fade * 0.7); break;
    default: ringAt(ctx, 0, 0, R * (1.05 + 0.6 * e), R * 0.06 * fade, acc, fade * 0.8);
  }
  ctx.restore();
}
const ripple = (ctx, rp, dt, R, acc) => { rp.t += dt; const k = rp.t / 0.7; if (k >= 1) return false; ctx.globalCompositeOperation = 'lighter'; ringAt(ctx, rp.x * R, rp.y * R, R * (0.05 + 0.45 * k), 2.2 * (R / 55), acc, 1 - k); return true; };

// ---- shared loop ------------------------------------------------------------------------------
const registry = new Set();
let raf = 0, last = 0;
function loop(now) {
  const raw = now - last; last = now;
  if (quality === 'auto' && raw < 400) {
    ema = ema * 0.95 + raw * 0.05;
    if (level === 2 && ema > 40) { if (++bad > 90) { level = 1; bad = 0; } } else if (level === 1 && ema > 75) { if (++bad > 90) { level = 0; bad = 0; } } else bad = 0;
  }
  if (level === 0) { registry.forEach(h => h.ctx.clearRect(0, 0, h.canvas.width, h.canvas.height)); raf = 0; return; }
  acc += Math.min(0.1, raw / 1000);
  if (level === 1 && acc < 0.03) { raf = requestAnimationFrame(loop); return; }
  const dt = Math.min(0.05, acc); acc = 0;
  registry.forEach(h => {
    if (!h.active || document.hidden) return;
    const { ctx, w, R, emitters, tier } = h;
    ctx.setTransform(h.dpr, 0, 0, h.dpr, 0, 0);
    ctx.clearRect(0, 0, w, w);
    ctx.save(); ctx.translate(w / 2, w / 2);
    h.t += dt;
    const hue = tier >= 4 ? `hsl(${(h.t * 45) % 360} 90% 62%)` : null;
    if (tier >= 3 && level === 2) {
      ctx.globalCompositeOperation = 'lighter';
      const col = hue || h.aura, g = ctx.createRadialGradient(0, 0, R * 1.03, 0, 0, R * 1.68);
      g.addColorStop(0, hue ? hue.replace(')', ' / 0.35)') : h.aura + '55'); g.addColorStop(1, hue ? hue.replace(')', ' / 0)') : h.aura + '00');
      ctx.globalAlpha = 0.55 + Math.sin(h.t * 2) * 0.25; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R * 1.68, 0, TAU); ctx.fill();
      ctx.globalAlpha = 0.5 + Math.sin(h.t * 1.6) * 0.25; ctx.fillStyle = col; ctx.font = `${Math.round(R * 0.15)}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + h.t * 0.25; ctx.save(); ctx.translate(Math.cos(a) * R * 1.5, Math.sin(a) * R * 1.5); ctx.rotate(a + Math.PI / 2); ctx.fillText(RUNES[i], 0, 0); ctx.restore(); }
      if (tier >= 4) for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU - h.t * 0.4; ctx.save(); ctx.translate(Math.cos(a) * R * 1.62, Math.sin(a) * R * 1.62); ctx.rotate(a + Math.PI / 2); ctx.fillText(RUNES[(i + 5) % 12], 0, 0); ctx.restore(); }
    }
    for (const e of emitters) { ctx.globalAlpha = 1; step(e, ctx, dt, h.t, R, h); }
    ctx.globalCompositeOperation = 'source-over';
    drawFree(ctx, h, dt, R);
    if (level === 2) {
      h.spTimer -= dt;
      if (h.spTimer <= 0 && !h.sp) { startSpecial(h, SPECIAL[h.frame] || 'ripple'); h.spTimer = rnd(10, 18) * (tier >= 2 ? 0.7 : 1); }
      drawSpecial(ctx, h, dt, R);
      h.ripples = h.ripples.filter(rp => ripple(ctx, rp, dt, R, AURA[h.frame] || '#fff'));
    }
    ctx.restore(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  });
  raf = registry.size ? requestAnimationFrame(loop) : 0;
}

export function attachFx(canvas, { frame, tier = 1, size, intro = true }) {
  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (reduced || !canvas) return { setActive() {}, destroy() {}, poke() {}, trigger() {}, hover() {} };
  const w = Math.round(size * 1.6667);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = w * dpr; canvas.height = w * dpr;
  const h = { canvas, ctx: canvas.getContext('2d'), w, R: size / 2, dpr, t: Math.random() * 10, tier, frame, active: true, aura: AURA[frame] || '#f4c65d', emitters: makeEmitters(frame, tier), free: [], ripples: [], sp: null, spTimer: rnd(3, 7), pointer: null };
  registry.add(h);
  if (intro) startSpecial(h, 'intro');
  if (level > 0 && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); }
  const toUnits = (x, y) => ({ x: (x - 0.5) * (w / h.R), y: (y - 0.5) * (w / h.R) });
  return {
    setActive(v) { h.active = v; if (v && level > 0 && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); } },
    destroy() { registry.delete(h); },
    poke(fx, fy) {
      const u = toUnits(fx, fy);
      if (Math.hypot(u.x, u.y) < 1.0 && !h.sp) startSpecial(h, SPECIAL[frame] || 'ripple');
      else { h.ripples.push({ x: u.x, y: u.y, t: 0 }); burst(h, 16, { a0: 0, spread: TAU, v: [0.3, 1.1], life: [0.4, 0.9], size: [1, 2.6], colors: [AURA[frame] || '#fff', '#fff'], x: u.x, y: u.y }); }
      try { navigator.vibrate?.(12); } catch { /* ignore */ }
    },
    trigger() { startSpecial(h, SPECIAL[frame] || 'ripple'); },
    hover(fx, fy) { h.pointer = fx === null ? null : toUnits(fx, fy); },
  };
}
export function triggerAllSpecials() { registry.forEach(h => startSpecial(h, SPECIAL[h.frame] || 'ripple')); }
export const fxFrames = Object.keys(RECIPES);
