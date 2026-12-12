import React from 'react';

const crowned = new Set(['royal', 'champion', 'admin']);
const rising = new Set(['fire', 'ocean', 'phoenix']);
const idx = [0, 1, 2, 3, 4, 5];

export function FramedAvatar({ frame = 'basic', size = 64, label = '?' }) {
  return <span className={`frame frame-${frame}`} style={{ '--s': `${size}px` }} aria-hidden="true">
    <span className="frame-fx"/><span className="frame-rays"/>
    <span className="frame-ring"/><span className="frame-ring2"/>
    <span className="frame-core">{label}</span>
    <span className={`frame-sparks ${rising.has(frame) ? 'sparks-rise' : ''}`}>{idx.map(i => <i key={i} style={{ '--i': i }}/>)}</span>
    {crowned.has(frame) && <span className="frame-crown">♛</span>}
  </span>;
}
