import React, { useId } from 'react';

// Shape-based frame artwork (SVG, viewBox 0 0 200 200, avatar circle r=60 at centre).
const R = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const pol = (r, deg) => { const t = ((deg - 90) * Math.PI) / 180; return [100 + r * Math.cos(t), 100 + r * Math.sin(t)]; };
const pts = a => a.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ');
const poly = (n, r, off = 0) => pts(R(n, i => pol(r, off + (i * 360) / n)));
const spikes = (n, r1, r2, off = 0) => pts(R(n * 2, i => pol(i % 2 ? r1 : r2, off + (i * 180) / n)));
const star4 = (x, y, s) => `M${x},${y - s} L${x + s * 0.26},${y - s * 0.26} L${x + s},${y} L${x + s * 0.26},${y + s * 0.26} L${x},${y + s} L${x - s * 0.26},${y + s * 0.26} L${x - s},${y} L${x - s * 0.26},${y - s * 0.26}Z`;
const wave = (r, amp, k) => { let d = ''; for (let i = 0; i <= 140; i++) { const th = (i / 140) * Math.PI * 2; const rr = r + amp * Math.sin(k * th); d += `${i ? 'L' : 'M'}${(100 + rr * Math.cos(th)).toFixed(1)},${(100 + rr * Math.sin(th)).toFixed(1)}`; } return `${d}Z`; };
const reduced = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const dl = (i, step = 0.15) => ({ animationDelay: `${(-i * step).toFixed(2)}s` });

const FLAME = 'M100,36 C91,27 94,17 100,4 C106,17 109,27 100,36Z';
const BOLT = 'M100,36 L93,21 L101,21 L94,5 L109,24 L101,24 L107,36Z';
const CROWN = 'M70,40 L74,16 L87,29 L100,8 L113,29 L126,16 L130,40Z';

const Wing = ({ fill, stroke, n = 6 }) => <g className="a-flap">{R(n, i => <ellipse key={i} cx="24" cy="100" rx="24" ry={6.5 - i * 0.2} transform={`rotate(${-26 + i * 18} 46 100)`} fill={fill} stroke={stroke} strokeWidth="0.8"/>)}</g>;
const Wings = props => <><g><Wing {...props}/></g><g transform="translate(200 0) scale(-1 1)"><Wing {...props}/></g></>;
const Crown = ({ id, jewel = '#ef4444' }) => <g className="a-pulse-s"><path d={CROWN} fill={`url(#${id}g)`} stroke="#8a5a00" strokeWidth="1.2" strokeLinejoin="round"/><circle cx="100" cy="30" r="3.2" fill={jewel}/><circle cx="82" cy="34" r="2.2" fill="#38bdf8"/><circle cx="118" cy="34" r="2.2" fill="#38bdf8"/><rect x="70" y="38" width="60" height="4" rx="2" fill="#b97a00"/></g>;
const Sparkle = ({ x, y, s = 5, i = 0, fill = '#fff' }) => <path className="a-tw" style={dl(i, 0.37)} d={star4(x, y, s)} fill={fill}/>;
const Motion = ({ path, dur = '7s', begin = '0s' }) => (reduced ? null : <animateMotion dur={dur} begin={begin} repeatCount="indefinite" path={path}/>);

function art(id, u) {
  const g = `url(#${u}g)`;
  const gold = <linearGradient id={`${u}g`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff2b0"/><stop offset=".5" stopColor="#f4c65d"/><stop offset="1" stopColor="#b9770e"/></linearGradient>;
  switch (id) {
    case 'basic': return [gold, <>
      <circle cx="100" cy="100" r="66" fill="none" stroke={g} strokeWidth="3.5"/>
      <circle cx="100" cy="100" r="72" fill="none" stroke="#f4c65d99" strokeWidth="1"/>
      <g className="a-spin" style={{ '--t': '40s' }}>{R(8, i => <rect key={i} x="97" y="23" width="6" height="6" transform={`rotate(${i * 45} 100 100) rotate(45 100 26)`} fill={g}/>)}</g></>];
    case 'neon': return [<>
      <linearGradient id={`${u}g`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#22d3ee"/><stop offset="1" stopColor="#ec4899"/></linearGradient></>, <>
      <polygon points={poly(6, 70)} fill="none" stroke="#22d3ee" strokeWidth="6" opacity=".25" style={{ filter: 'blur(3px)' }}/>
      <polygon points={poly(6, 70)} fill="none" stroke={g} strokeWidth="2.6" strokeLinejoin="round"/>
      <polygon className="a-spin a-rev" style={{ '--t': '14s' }} points={poly(6, 80, 30)} fill="none" stroke="#ec4899" strokeWidth="1.2" strokeDasharray="8 6" opacity=".9"/>
      {R(6, i => { const [x, y] = pol(70, i * 60); return <circle key={i} className="a-tw" style={dl(i, 0.3)} cx={x} cy={y} r="3.6" fill="#fff" stroke="#22d3ee" strokeWidth="1.4"/>; })}</>];
    case 'fire': return [<linearGradient id={`${u}g`} x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#dc2626"/><stop offset=".55" stopColor="#f97316"/><stop offset="1" stopColor="#fde047"/></linearGradient>, <>
      <circle cx="100" cy="100" r="64" fill="none" stroke="#f97316" strokeWidth="3" opacity=".8"/>
      {R(14, i => <g key={i} transform={`rotate(${i * (360 / 14)} 100 100) ${i % 2 ? 'translate(100 36) scale(.72) translate(-100 -36)' : ''}`}><path className="a-flame" style={dl(i, 0.11)} d={FLAME} fill={g}/></g>)}</>];
    case 'emerald': return [gold, <>
      <linearGradient id={`${u}e`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#a7f3d0"/><stop offset="1" stopColor="#059669"/></linearGradient>
      <circle cx="100" cy="100" r="64" fill="none" stroke="#34d399" strokeWidth="2"/>
      <g className="a-sway">{R(18, i => { const [x, y] = pol(72, i * 20); return <ellipse key={i} cx={x} cy={y} rx="11" ry="4.6" transform={`rotate(${i * 20} ${x} ${y})`} fill={i % 2 ? '#10b981' : `url(#${u}e)`} stroke="#065f46" strokeWidth=".6"/>; })}</g>
      <path className="a-pulse-s" d="M100,12 L110,24 L100,38 L90,24Z" fill={`url(#${u}e)`} stroke="#fff" strokeWidth="1"/></>];
    case 'ice': return [<linearGradient id={`${u}g`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff"/><stop offset="1" stopColor="#38bdf8"/></linearGradient>, <>
      <circle cx="100" cy="100" r="64" fill="none" stroke="#bae6fd" strokeWidth="2"/>
      <g className="a-spin" style={{ '--t': '60s' }}>
        {R(6, i => <g key={i} transform={`rotate(${i * 60} 100 100)`}><path d="M100,8 L106,34 L100,46 L94,34Z" fill={g} stroke="#e0f2fe" strokeWidth=".8"/><path d="M100,22 L112,14 M100,22 L88,14 M100,30 L110,26 M100,30 L90,26" stroke="#e0f2fe" strokeWidth="1.2" strokeLinecap="round"/></g>)}
        {R(6, i => <path key={i} transform={`rotate(${i * 60 + 30} 100 100)`} d="M100,24 L104,38 L100,46 L96,38Z" fill="#7dd3fc"/>)}</g>
      {R(5, i => { const [x, y] = pol(86, i * 72 + 20); return <Sparkle key={i} x={x} y={y} s={5} i={i}/>; })}</>];
    case 'galaxy': return [<radialGradient id={`${u}g`}><stop offset="0" stopColor="#fff"/><stop offset="1" stopColor="#a855f7"/></radialGradient>, <>
      <circle cx="100" cy="100" r="64" fill="none" stroke="#8b5cf6" strokeWidth="3"/>
      <circle className="a-spin" style={{ '--t': '30s' }} cx="100" cy="100" r="71" fill="none" stroke="#c4b5fd" strokeWidth="1.4" strokeDasharray="2 7" strokeLinecap="round"/>
      {[[26, 6.5, '#c4b5fd', '#38bdf8'], [-26, 8, '#f9a8d4', '#fde047']].map(([rot, dur, c, pc], k) => <g key={k} transform={`rotate(${rot} 100 100)`}>
        <ellipse cx="100" cy="100" rx="86" ry="30" fill="none" stroke={c} strokeWidth="1.8" strokeDasharray="4 5" opacity="1"/>
        <circle cx="14" cy="100" r="7" fill={pc} stroke="#fff" strokeWidth="1.2"><Motion dur={`${dur}s`} path="M14,100 a86,30 0 1,0 172,0 a86,30 0 1,0 -172,0"/></circle></g>)}
      {R(9, i => { const [x, y] = pol(78 + (i % 3) * 5, i * 40 + 12); return <Sparkle key={i} x={x} y={y} s={3.6} i={i}/>; })}</>];
    case 'royal': return [gold, <>
      <circle cx="100" cy="100" r="65" fill="none" stroke={g} strokeWidth="4"/><circle cx="100" cy="100" r="72" fill="none" stroke="#f4c65d88" strokeWidth="1.2"/>
      {R(8, i => { const [x, y] = pol(69, i * 45 + 22); return <circle key={i} cx={x} cy={y} r="3.4" fill={['#ef4444', '#38bdf8'][i % 2]} stroke="#fff6" strokeWidth=".8"/>; })}
      {R(9, i => { const [x, y] = pol(74, 118 + i * 13); return <ellipse key={i} cx={x} cy={y} rx="9" ry="3.6" transform={`rotate(${118 + i * 13 + 90} ${x} ${y})`} fill="#f4c65d" opacity=".9"/>; })}
      {R(9, i => { const [x, y] = pol(74, 242 - i * 13); return <ellipse key={i} cx={x} cy={y} rx="9" ry="3.6" transform={`rotate(${242 - i * 13 + 90} ${x} ${y})`} fill="#f4c65d" opacity=".9"/>; })}
      <Crown id={u}/></>];
    case 'rainbow': return [null, <>
      {['#ef4444', '#f97316', '#facc15', '#22c55e', '#06b6d4', '#6366f1', '#a855f7'].map((c, i) => <circle key={c} className="a-spin" style={{ '--t': `${10 + i * 1.5}s`, animationDirection: i % 2 ? 'reverse' : 'normal' }} cx="100" cy="100" r={64 + i * 3.4} fill="none" stroke={c} strokeWidth="2.3" strokeDasharray={`${40 + i * 6} ${14 + i * 3}`} strokeLinecap="round"/>)}
      {R(8, i => { const [x, y] = pol(90, i * 45 + 10); return <Sparkle key={i} x={x} y={y} s={5.5} i={i} fill={['#facc15', '#ec4899', '#22d3ee', '#a3e635'][i % 4]}/>; })}</>];
    case 'lightning': return [<linearGradient id={`${u}g`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff"/><stop offset="1" stopColor="#facc15"/></linearGradient>, <>
      <polygon points={spikes(22, 64, 71)} fill="none" stroke="#fde047" strokeWidth="1.8" strokeLinejoin="round"/>
      {R(8, i => <g key={i} transform={`rotate(${i * 45} 100 100)`}><path className={`a-flick a-f${i % 3}`} d={BOLT} fill={g} stroke="#60a5fa" strokeWidth="1.2" strokeLinejoin="round"/></g>)}</>];
    case 'sunset': return [<linearGradient id={`${u}g`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fde047"/><stop offset=".5" stopColor="#fb7185"/><stop offset="1" stopColor="#a855f7"/></linearGradient>, <>
      <polygon className="a-spin" style={{ '--t': '50s' }} points={spikes(18, 70, 92)} fill={g} opacity=".85"/>
      <polygon className="a-spin a-rev" style={{ '--t': '36s' }} points={spikes(12, 68, 80, 15)} fill="#fb923c" opacity=".6"/>
      <circle cx="100" cy="100" r="66" fill="none" stroke={g} strokeWidth="4"/></>];
    case 'ocean': return [<linearGradient id={`${u}g`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#67e8f9"/><stop offset="1" stopColor="#2563eb"/></linearGradient>, <>
      <path className="a-spin" style={{ '--t': '16s' }} d={wave(72, 4.5, 10)} fill="none" stroke={g} strokeWidth="3"/>
      <path className="a-spin a-rev" style={{ '--t': '22s' }} d={wave(80, 3.5, 8)} fill="none" stroke="#38bdf8" strokeWidth="1.6" opacity=".7"/>
      {R(8, i => { const [x, y] = pol(88, 130 + i * 12.5); return <circle key={i} className="a-rise" style={dl(i, 0.45)} cx={x} cy={y} r={2 + (i % 3)} fill="#e0f2fe" opacity=".85"/>; })}</>];
    case 'shadow': return [<linearGradient id={`${u}g`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#a78bfa"/><stop offset="1" stopColor="#1e1b4b"/></linearGradient>, <>
      <polygon className="a-spin a-rev" style={{ '--t': '30s' }} points={spikes(16, 66, 90)} fill={g} stroke="#c4b5fd" strokeWidth="1" strokeLinejoin="round"/>
      <polygon className="a-spin" style={{ '--t': '24s' }} points={spikes(10, 64, 80, 18)} fill="#4c1d95" opacity=".85" stroke="#7c3aed" strokeWidth="1"/>
      <circle className="a-pulse" cx="100" cy="100" r="65" fill="none" stroke="#a78bfa" strokeWidth="3"/></>];
    case 'diamond': return [<linearGradient id={`${u}g`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff"/><stop offset=".5" stopColor="#bfdbfe"/><stop offset="1" stopColor="#60a5fa"/></linearGradient>, <>
      <polygon points={poly(8, 72, 22.5)} fill="none" stroke={g} strokeWidth="4" strokeLinejoin="round"/>
      <polygon points={poly(8, 64, 22.5)} fill="none" stroke="#e0f2fe" strokeWidth="1.4" strokeLinejoin="round"/>
      {R(8, i => { const a = pol(72, i * 45 + 22.5), b = pol(72, ((i + 3) % 8) * 45 + 22.5); return <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#bfdbfe" strokeWidth=".7" opacity=".5"/>; })}
      {R(8, i => { const [x, y] = pol(72, i * 45 + 22.5); return <Sparkle key={i} x={x} y={y} s={i % 2 ? 6 : 9} i={i}/>; })}</>];
    case 'phoenix': return [<linearGradient id={`${u}g`} x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#b91c1c"/><stop offset=".5" stopColor="#f97316"/><stop offset="1" stopColor="#fde047"/></linearGradient>, <>
      <polygon className="a-spin" style={{ '--t': '40s' }} points={spikes(14, 72, 92)} fill="#f9731633"/>
      <Wings fill={g} stroke="#7f1d1d" n={7}/>
      {R(3, i => <g key={i} transform={`translate(${(i - 1) * 16} ${i === 1 ? -4 : 2}) rotate(${(i - 1) * 18} 100 36)`}><path className="a-flame" style={dl(i, 0.2)} d={FLAME} fill={g}/></g>)}
      <circle cx="100" cy="100" r="65" fill="none" stroke={g} strokeWidth="3.5"/>
      {R(7, i => { const [x, y] = pol(72, 120 + i * 20); return <circle key={i} className="a-rise" style={dl(i, 0.4)} cx={x} cy={y} r="2.4" fill="#fde047"/>; })}</>];
    case 'champion': return [gold, <>
      <polygon className="a-spin" style={{ '--t': '26s' }} points={spikes(16, 70, 94)} fill="#ffd76b33"/>
      <Wings fill={g} stroke="#8a5a00" n={7}/>
      <circle cx="100" cy="100" r="65" fill="none" stroke={g} strokeWidth="4.5"/><circle cx="100" cy="100" r="72" fill="none" stroke="#fff3b0" strokeWidth="1.2" strokeDasharray="2 6" className="a-spin" style={{ '--t': '20s' }}/>
      <Crown id={u}/>{R(6, i => { const [x, y] = pol(84, i * 60 + 30); return <Sparkle key={i} x={x} y={y} s={5} i={i} fill="#fff3b0"/>; })}</>];
    case 'admin': return [<linearGradient id={`${u}g`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ff3d6e"/><stop offset=".5" stopColor="#8b5cf6"/><stop offset="1" stopColor="#22d3ee"/></linearGradient>, <>
      <polygon className="a-spin" style={{ '--t': '18s' }} points={spikes(8, 66, 94)} fill={g} opacity=".28" stroke={g} strokeWidth="1.2" strokeLinejoin="round"/>
      <polygon className="a-spin a-rev" style={{ '--t': '24s' }} points={poly(8, 80)} fill="none" stroke="#22d3ee" strokeWidth="1.6" strokeDasharray="10 6"/>
      <Wings fill={g} stroke="#e9d5ff" n={6}/>
      <circle cx="100" cy="100" r="66" fill="none" stroke={g} strokeWidth="4.5"/>
      <g className="a-spin" style={{ '--t': '8s' }}>{R(4, i => <path key={i} d="M100,18 L106,26 L100,34 L94,26Z" transform={`rotate(${i * 90} 100 100)`} fill="#22d3ee" stroke="#fff" strokeWidth=".8"/>)}</g>
      <Crown id={u} jewel="#ff3d6e"/></>];
    default: return [null, null];
  }
}

export function FrameArt({ id }) {
  const u = useId().replace(/:/g, '');
  const [defs, body] = art(id, u);
  // Crown/shared gradient uses `${u}g`; make sure it exists for frames that draw a Crown with the gold gradient.
  return <svg className="frame-art" viewBox="0 0 200 200" aria-hidden="true" focusable="false"><defs>{defs}</defs>{body}</svg>;
}
