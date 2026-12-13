import React, { useEffect, useRef, useState } from 'react';
import { FrameArt } from './frameArt';

// Animations only run while the avatar is on screen (keeps phones smooth).
export function FramedAvatar({ frame = 'basic', size = 64, label = '?' }) {
  const ref = useRef(null);
  const [live, setLive] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(([e]) => setLive(e.isIntersecting), { rootMargin: '80px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <span ref={ref} className={`frame frame-${frame}`} data-live={live ? '1' : '0'} style={{ '--s': `${size}px` }} aria-hidden="true">
    <FrameArt id={frame}/>
    <span className="frame-core">{label}</span>
  </span>;
}
