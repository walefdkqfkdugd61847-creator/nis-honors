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

function step(e, ctx, dt, t, R) {
  switch (e.type) {
    case 'rise': case 'fall': {
      const spawn = e.type === 'rise' ? spawnRise : spawnFall;
      while (e.parts.length < e.count) { const p = spawn(e); p.life = Math.random() * p.max; e.parts.push(p); }
      ctx.globalCompositeOperation = e.add ? 'lighter' : 'source-over';
      for (let i = 0; i < e.parts.length; i++) {
        const p = e.parts[i]; p.life += dt;
        p.x += (p.vx + Math.sin(t * 2 + p.ph) * (e.sway || 0) * 0.15) * dt; p.y += p.vy * dt;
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

// ---- shared loop ------------------------------------------------------------------------------
const registry = new Set();
let raf = 0, last = 0;
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
  let any = false;
  registry.forEach(h => {
    if (!h.active || document.hidden) return;
    any = true;
    const { ctx, w, R, emitters, tier } = h;
    ctx.setTransform(h.dpr, 0, 0, h.dpr, 0, 0);
    ctx.clearRect(0, 0, w, w);
    ctx.save(); ctx.translate(w / 2, w / 2);
    h.t += dt;
    if (tier >= 3) { ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(0, 0, R * 1.03, 0, 0, R * 1.68); g.addColorStop(0, h.aura + '55'); g.addColorStop(1, h.aura + '00'); ctx.globalAlpha = 0.55 + Math.sin(h.t * 2) * 0.25; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R * 1.7, 0, TAU); ctx.fill(); }
    for (const e of emitters) { ctx.globalAlpha = 1; step(e, ctx, dt, h.t, R); }
    ctx.restore(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  });
  raf = any || registry.size ? requestAnimationFrame(loop) : 0;
}
const AURA = { fire: '#f97316', phoenix: '#f97316', dragon: '#dc2626', galaxy: '#8b5cf6', void: '#a855f7', ice: '#7dd3fc', champion: '#ffb800', royal: '#f59e0b', admin: '#ff3d6e', neon: '#22d3ee', cyber: '#22d3ee', lightning: '#facc15', storm: '#60a5fa', angel: '#fff3b0', quantum: '#a78bfa', samurai: '#fb7185' };

export function attachFx(canvas, { frame, tier = 1, size }) {
  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (reduced || !canvas) return { setActive() {}, destroy() {} };
  const w = Math.round(size * 1.6667);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = w * dpr; canvas.height = w * dpr;
  const h = { ctx: canvas.getContext('2d'), w, R: size / 2, dpr, t: Math.random() * 10, tier, active: true, aura: AURA[frame] || '#f4c65d', emitters: makeEmitters(frame, tier) };
  registry.add(h);
  if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); }
  return {
    setActive(v) { h.active = v; if (v && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); } },
    destroy() { registry.delete(h); }
  };
}
export const fxFrames = Object.keys(RECIPES);
