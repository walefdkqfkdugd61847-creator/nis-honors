import React, { useEffect, useRef, useState } from 'react';
import { FrameArt } from './frameArt';
import { attachFx } from './frameFx';

// Animations only run while the avatar is on screen (keeps phones smooth).
export function FramedAvatar({ frame = 'basic', size = 64, label = '?', tier = 1, fx }) {
  const ref = useRef(null);
  const canvas = useRef(null);
  const handle = useRef(null);
  const wantFx = fx ?? size >= 64;
  const [live, setLive] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(([e]) => setLive(e.isIntersecting), { rootMargin: '80px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!wantFx || !canvas.current) return undefined;
    handle.current = attachFx(canvas.current, { frame, tier, size });
    return () => { handle.current?.destroy(); handle.current = null; };
  }, [frame, tier, size, wantFx]);
  useEffect(() => { handle.current?.setActive(live); }, [live]);
  const frac = e => { const r = canvas.current?.getBoundingClientRect(); return r ? [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height] : null; };
  const onDown = e => { const f = frac(e); if (f) handle.current?.poke(f[0], f[1]); };
  const onMove = e => { if (e.pointerType === 'mouse' || e.buttons) { const f = frac(e); if (f) handle.current?.hover(f[0], f[1]); } };
  return <span ref={ref} onPointerDown={wantFx ? onDown : undefined} onPointerMove={wantFx ? onMove : undefined} onPointerLeave={wantFx ? () => handle.current?.hover(null) : undefined} className={`frame frame-${frame}`} data-live={live ? '1' : '0'} data-tier={tier} style={{ '--s': `${size}px` }} aria-hidden="true">
    <FrameArt id={frame} tier={tier}/>
    {wantFx && <canvas ref={canvas} className="frame-fx-canvas"/>}
    <span className="frame-core">{label}</span>
  </span>;
}

export function Tilt({ children, max = 16 }) {
  const [t, setT] = useState({ x: 0, y: 0 });
  const move = e => { const r = e.currentTarget.getBoundingClientRect(); const px = (e.clientX - r.left) / r.width - 0.5; const py = (e.clientY - r.top) / r.height - 0.5; setT({ x: py * -max, y: px * max }); };
  return <div className="tilt" onPointerMove={move} onPointerLeave={() => setT({ x: 0, y: 0 })} style={{ transform: `perspective(520px) rotateX(${t.x}deg) rotateY(${t.y}deg)` }}>{children}</div>;
}

export function Burst({ show }) {
  if (!show) return null;
  return <span className="burst" aria-hidden="true">{Array.from({ length: 20 }, (_, i) => <i key={i} style={{ '--a': `${i * 18}deg`, '--d': `${0.55 + (i % 4) * 0.12}s`, '--c': ['#fde047', '#f472b6', '#22d3ee', '#fff'][i % 4] }}/>)}</span>;
}
