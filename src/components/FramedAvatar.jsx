import React from 'react';

const crowned = new Set(['royal', 'champion', 'admin']);

export function FramedAvatar({ frame = 'basic', size = 64, label = '?' }) {
  return <span className={`frame frame-${frame}`} style={{ '--s': `${size}px` }} aria-hidden="true">
    <span className="frame-fx"/><span className="frame-ring"/><span className="frame-ring2"/>
    <span className="frame-core">{label}</span>
    {crowned.has(frame) && <span className="frame-crown">♛</span>}
  </span>;
}
