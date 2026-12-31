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

const circlePath = r => `M${100 - r},100 a${r},${r} 0 1,1 ${2 * r},0 a${r},${r} 0 1,1 ${-2 * r},0`;
const Orbs = ({ r = 76, n = 2, dur = 5, color = '#fff', size = 4.2 }) => (reduced ? null : <>{R(n, i => <g key={i}>{[0, 1, 2, 3].map(t => <circle key={t} r={Math.max(1, size - t * 0.9)} fill={color} opacity={1 - t * 0.24}><animateMotion dur={`${dur}s`} begin={`${-((i * dur) / n) - t * 0.07}s`} repeatCount="indefinite" path={circlePath(r)}/></circle>)}</g>)}</>);
const Shock = ({ c = '#fff', r = 66, w = 2 }) => <>{[0, 1].map(k => <circle key={k} className="a-shock" style={{ animationDelay: `${-k * 1.4}s` }} cx="100" cy="100" r={r} fill="none" stroke={c} strokeWidth={w}/>)}</>;
const Suck = ({ n = 8, c = '#c4b5fd', dur = 3.6 }) => (reduced ? null : <>{R(n, i => { const [x, y] = pol(94, i * (360 / n) + 7); return <circle key={i} r="2.2" fill={c}><animateMotion dur={`${dur + (i % 3) * 0.5}s`} begin={`${-i * 0.5}s`} repeatCount="indefinite" path={`M${x.toFixed(1)},${y.toFixed(1)} L100,100`}/><animate attributeName="opacity" values="0;1;0" dur={`${dur + (i % 3) * 0.5}s`} begin={`${-i * 0.5}s`} repeatCount="indefinite"/></circle>; })}</>);
const Glint = ({ r = 65, w = 2.6, c = '#fff', dur = 5 }) => <g className="a-spin" style={{ '--t': `${dur}s` }}><circle cx="100" cy="100" r={r} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeDasharray={`${r * 0.55} ${r * 6}`} opacity=".75"/><circle cx="100" cy="100" r={r} fill="none" stroke={c} strokeWidth={w * 0.55} strokeLinecap="round" strokeDasharray={`${r * 0.2} ${r * 6}`} strokeDashoffset={-r * 2.4} opacity=".55"/></g>;
const ACCENT = { basic: '#f4c65d', neon: '#22d3ee', fire: '#f97316', ice: '#7dd3fc', emerald: '#34d399', galaxy: '#a78bfa', royal: '#f59e0b', rainbow: '#ec4899', lightning: '#facc15', sunset: '#fb7185', ocean: '#38bdf8', shadow: '#a78bfa', diamond: '#bfdbfe', phoenix: '#f97316', champion: '#ffd76b', admin: '#ff3d6e', dragon: '#ef4444', cyber: '#22d3ee', storm: '#60a5fa', void: '#c084fc', angel: '#fde68a', samurai: '#fb7185', quantum: '#22d3ee' };
const GLINT = new Set(['basic', 'royal', 'champion', 'diamond', 'dragon', 'phoenix', 'admin', 'sunset', 'emerald', 'galaxy', 'lightning', 'ice', 'angel', 'samurai', 'fire']);
const TierDecor = ({ tier, c }) => (tier < 2 ? null : <>
  <circle className="a-spin a-rev" style={{ '--t': '26s' }} cx="100" cy="100" r="93" fill="none" stroke={c} strokeWidth="1.4" strokeDasharray="3 9" strokeLinecap="round" opacity=".8"/>
  {tier >= 4 && <circle className="a-spin a-hue" style={{ '--t': '34s' }} cx="100" cy="100" r="98.5" fill="none" stroke="#ff3d6e" strokeWidth="1.6" strokeDasharray="22 8 4 8"/>}
  {tier >= 3 && <><circle cx="100" cy="100" r="96" fill="none" stroke={c} strokeWidth=".8" opacity=".5"/>
    <g className="a-spin" style={{ '--t': '18s' }}>{R(8, i => <path key={i} d="M100,2 L104,8 L100,14 L96,8Z" transform={`rotate(${i * 45} 100 100)`} fill={c} stroke="#fff" strokeWidth=".7"/>)}</g></>}
</>);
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
      {R(9, i => { const [x, y] = pol(78 + (i % 3) * 5, i * 40 + 12); return <Sparkle key={i} x={x} y={y} s={3.6} i={i}/>; })}<Orbs r={90} n={2} dur={9} color="#c4b5fd" size={3.4}/></>];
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
      <circle cx="100" cy="100" r="65" fill="none" stroke={g} strokeWidth="3.5"/><Shock c="#fb923c"/><Orbs r={80} n={2} dur={4} color="#fde047"/>
      {R(7, i => { const [x, y] = pol(72, 120 + i * 20); return <circle key={i} className="a-rise" style={dl(i, 0.4)} cx={x} cy={y} r="2.4" fill="#fde047"/>; })}</>];
    case 'champion': return [gold, <>
      <polygon className="a-spin" style={{ '--t': '26s' }} points={spikes(16, 70, 94)} fill="#ffd76b33"/>
      <Wings fill={g} stroke="#8a5a00" n={7}/>
      <circle cx="100" cy="100" r="65" fill="none" stroke={g} strokeWidth="4.5"/><circle cx="100" cy="100" r="72" fill="none" stroke="#fff3b0" strokeWidth="1.2" strokeDasharray="2 6" className="a-spin" style={{ '--t': '20s' }}/>
      <Shock c="#fff3b0"/><Orbs r={82} n={3} dur={5} color="#fff3b0"/><Crown id={u}/>{R(6, i => { const [x, y] = pol(84, i * 60 + 30); return <Sparkle key={i} x={x} y={y} s={5} i={i} fill="#fff3b0"/>; })}</>];
    case 'admin': return [<linearGradient id={`${u}g`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ff3d6e"/><stop offset=".5" stopColor="#8b5cf6"/><stop offset="1" stopColor="#22d3ee"/></linearGradient>, <>
      <polygon className="a-spin" style={{ '--t': '18s' }} points={spikes(8, 66, 94)} fill={g} opacity=".28" stroke={g} strokeWidth="1.2" strokeLinejoin="round"/>
      <polygon className="a-spin a-rev" style={{ '--t': '24s' }} points={poly(8, 80)} fill="none" stroke="#22d3ee" strokeWidth="1.6" strokeDasharray="10 6"/>
      <Wings fill={g} stroke="#e9d5ff" n={6}/>
      <circle cx="100" cy="100" r="66" fill="none" stroke={g} strokeWidth="4.5"/>
      <g className="a-spin" style={{ '--t': '8s' }}>{R(4, i => <path key={i} d="M100,18 L106,26 L100,34 L94,26Z" transform={`rotate(${i * 90} 100 100)`} fill="#22d3ee" stroke="#fff" strokeWidth=".8"/>)}</g>
      <Shock c="#22d3ee"/><Shock c="#ff3d6e" r={72}/><Orbs r={86} n={3} dur={4.5} color="#22d3ee"/><Crown id={u} jewel="#ff3d6e"/></>];
    case 'dragon': return [<><linearGradient id={`${u}g`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fca5a5"/><stop offset=".5" stopColor="#b91c1c"/><stop offset="1" stopColor="#450a0a"/></linearGradient><linearGradient id={`${u}f`} x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#dc2626"/><stop offset="1" stopColor="#fde047"/></linearGradient></>, <>
      <polygon className="a-spin a-rev" style={{ '--t': '60s' }} points={spikes(16, 74, 88)} fill="#7f1d1d" stroke="#fca5a5" strokeWidth=".8"/>
      <circle cx="100" cy="100" r="66" fill="none" stroke="#450a0a" strokeWidth="9"/>
      {R(30, i => { const [x, y] = pol(66, i * 12); return <ellipse key={i} cx={x} cy={y} rx="8" ry="4.4" transform={`rotate(${i * 12} ${x} ${y})`} fill={g} stroke="#f4c65d" strokeWidth=".8"/>; })}
      <g className="a-flap-h"><path d="M62,52 C42,48 30,30 36,8 C48,26 60,34 76,42Z" fill={g} stroke="#f4c65d" strokeWidth="1.2"/></g>
      <g transform="translate(200 0) scale(-1 1)" className="a-flap-h"><path d="M62,52 C42,48 30,30 36,8 C48,26 60,34 76,42Z" fill={g} stroke="#f4c65d" strokeWidth="1.2"/></g>
      {R(5, i => <g key={i} transform={`rotate(${150 + i * 15} 100 100) translate(100 36) scale(.8) translate(-100 -36)`}><path className="a-flame" style={dl(i, 0.17)} d={FLAME} fill={`url(#${u}f)`}/></g>)}
      <Shock c="#ef4444"/><Orbs r={84} n={2} dur={5} color="#fbbf24"/>
      {R(6, i => { const [x, y] = pol(72, 130 + i * 20); return <circle key={i} className="a-rise" style={dl(i, 0.45)} cx={x} cy={y} r="2.2" fill="#fde047"/>; })}</>];
    case 'cyber': return [null, <>
      {R(60, i => { const major = i % 5 === 0; const [x1, y1] = pol(70, i * 6), [x2, y2] = pol(major ? 79 : 75, i * 6); return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#22d3ee" strokeWidth={major ? 2 : 1} opacity={major ? 0.9 : 0.45}/>; })}
      <circle className="a-spin" style={{ '--t': '8s' }} cx="100" cy="100" r="66" fill="none" stroke="#22d3ee" strokeWidth="2.6" strokeDasharray="70 36" strokeLinecap="round"/>
      <circle className="a-spin a-rev" style={{ '--t': '12s' }} cx="100" cy="100" r="84" fill="none" stroke="#4ade80" strokeWidth="2" strokeDasharray="26 90" strokeLinecap="round"/>
      <path className="a-spin" style={{ '--t': '3s' }} d={`M${pol(88, 0)[0]},${pol(88, 0)[1]} A88,88 0 0 1 ${pol(88, 40)[0]},${pol(88, 40)[1]}`} fill="none" stroke="#a7f3d0" strokeWidth="4" strokeLinecap="round"/>
      {[[16, 34, 16, 16, 34, 16], [184, 34, 184, 16, 166, 16], [16, 166, 16, 184, 34, 184], [184, 166, 184, 184, 166, 184]].map((c, i) => <path key={i} className="a-pulse" d={`M${c[0]},${c[1]} L${c[2]},${c[3]} L${c[4]},${c[5]}`} fill="none" stroke="#22d3ee" strokeWidth="3" strokeLinecap="round"/>)}
      {R(5, i => <rect key={i} className={`a-flick a-f${i % 3}`} x={20 + i * 34} y={12 + (i % 2) * 176} width="14" height="3" fill={i % 2 ? '#f472b6' : '#22d3ee'}/>)}
      <Shock c="#22d3ee"/></>];
    case 'storm': return [<linearGradient id={`${u}g`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#e2e8f0"/><stop offset="1" stopColor="#64748b"/></linearGradient>, <>
      <circle className="a-spin" style={{ '--t': '9s' }} cx="100" cy="100" r="68" fill="none" stroke="#93c5fd" strokeWidth="2" strokeDasharray="40 22 10 22" strokeLinecap="round"/>
      <circle className="a-spin a-rev" style={{ '--t': '14s' }} cx="100" cy="100" r="78" fill="none" stroke="#60a5fa" strokeWidth="1.4" strokeDasharray="22 40" strokeLinecap="round"/>
      {R(16, i => { const [x, y] = pol(70, 100 + i * 10); return <line key={i} className="a-rain" style={dl(i, 0.17)} x1={x} y1={y} x2={x - 1.5} y2={y + 11} stroke="#bfdbfe" strokeWidth="1.8" strokeLinecap="round"/>; })}
      <g className="a-sway"><circle cx="66" cy="30" r="13" fill={g}/><circle cx="84" cy="22" r="18" fill={g}/><circle cx="110" cy="23" r="17" fill={g}/><circle cx="130" cy="31" r="12" fill={g}/><rect x="60" y="28" width="76" height="16" rx="8" fill={g}/></g>
      {[[38, 0], [-46, 1], [84, 2]].map(([a, k]) => <g key={a} transform={`rotate(${a} 100 100)`}><path className={`a-flick a-f${k}`} d={BOLT} fill="#fde047" stroke="#fff" strokeWidth="1" strokeLinejoin="round"/></g>)}
      <Shock c="#93c5fd"/></>];
    case 'void': return [<linearGradient id={`${u}g`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#f97316"/><stop offset=".5" stopColor="#c084fc"/><stop offset="1" stopColor="#6366f1"/></linearGradient>, <>
      <g className="a-spin a-rev" style={{ '--t': '14s' }}>{R(4, k => <path key={k} d={R(26, i => { const t = i / 25; const [x, y] = pol(66 + 26 * t, k * 90 + t * 110); return `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`; }).join('')} fill="none" stroke={g} strokeWidth={3.4 - k * 0.3} strokeLinecap="round" opacity=".85"/>)}</g>
      <g transform="rotate(-18 100 100)"><ellipse cx="100" cy="100" rx="92" ry="24" fill="none" stroke="#a855f7" strokeWidth="9" opacity=".25" style={{ filter: 'blur(3px)' }}/><ellipse className="a-dash" cx="100" cy="100" rx="92" ry="24" fill="none" stroke={g} strokeWidth="4" strokeDasharray="70 22 20 22"/><ellipse className="a-dash a-dash-r" cx="100" cy="100" rx="84" ry="19" fill="none" stroke="#fde68a" strokeWidth="1.6" strokeDasharray="6 12" opacity=".8"/></g>
      <circle cx="100" cy="100" r="64" fill="none" stroke="#000" strokeWidth="9"/><circle className="a-pulse" cx="100" cy="100" r="67" fill="none" stroke="#c084fc" strokeWidth="2.4"/>
      <Suck/><Shock c="#a855f7"/></>];
    case 'angel': return [<><linearGradient id={`${u}g`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffffff"/><stop offset=".6" stopColor="#fff7d6"/><stop offset="1" stopColor="#fde68a"/></linearGradient><linearGradient id={`${u}h`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#f4c65d"/><stop offset=".5" stopColor="#fff7d6"/><stop offset="1" stopColor="#f4c65d"/></linearGradient></>, <>
      <Wings fill={g} stroke="#e7d9a8" n={9}/>
      <circle cx="100" cy="100" r="64" fill="none" stroke={g} strokeWidth="4"/><circle cx="100" cy="100" r="70" fill="none" stroke="#fff7d6" strokeWidth="1" strokeDasharray="1 7" strokeLinecap="round"/>
      <g className="a-pulse-s"><ellipse cx="100" cy="17" rx="27" ry="7.5" fill="none" stroke="#fde68a" strokeWidth="7" opacity=".35" style={{ filter: 'blur(3px)' }}/><ellipse cx="100" cy="17" rx="27" ry="7.5" fill="none" stroke={`url(#${u}h)`} strokeWidth="3.6"/></g>
      {R(6, i => { const [x, y] = pol(84, i * 60 + 20); return <Sparkle key={i} x={x} y={y} s={5} i={i} fill="#fff7d6"/>; })}</>];
    case 'samurai': return [<><linearGradient id={`${u}g`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fecdd3"/><stop offset=".5" stopColor="#e11d48"/><stop offset="1" stopColor="#4c0519"/></linearGradient><linearGradient id={`${u}s`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#94a3b8"/><stop offset=".5" stopColor="#f8fafc"/><stop offset="1" stopColor="#94a3b8"/></linearGradient></>, <>
      {[-42, 42].map(a => <g key={a} transform={`rotate(${a} 100 100)`}><path d="M94.5,2 L105.5,2 L107,148 L93,148Z" fill={`url(#${u}s)`} stroke="#475569" strokeWidth="1"/><path d="M99.2,4 L100.8,4 L100.8,146 L99.2,146Z" fill="#fff" opacity=".7"/><rect x="92" y="146" width="16" height="5" rx="2" fill="#f4c65d"/><rect x="96.5" y="151" width="7" height="40" rx="2" fill="#450a0a" stroke="#fb7185" strokeWidth=".8"/>{R(6, i => <line key={i} x1="96.5" x2="103.5" y1={156 + i * 6} y2={160 + i * 6} stroke="#fb7185" strokeWidth="1"/>)}</g>)}
      <polygon className="a-spin a-rev" style={{ '--t': '70s' }} points={spikes(14, 70, 82)} fill="#7f1d1d" stroke="#fb7185" strokeWidth="1" strokeLinejoin="round"/>
      <circle cx="100" cy="100" r="66" fill="none" stroke="#2a0a10" strokeWidth="9"/><circle cx="100" cy="100" r="66" fill="none" stroke={g} strokeWidth="5"/>
      {R(4, i => { const [x, y] = pol(66, i * 90 + 45); return <circle key={i} cx={x} cy={y} r="3.6" fill="#f4c65d" stroke="#fff6" strokeWidth=".8"/>; })}</>];
    case 'quantum': return [<linearGradient id={`${u}g`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#22d3ee"/><stop offset=".5" stopColor="#a78bfa"/><stop offset="1" stopColor="#4ade80"/></linearGradient>, <>
      <circle cx="100" cy="100" r="65" fill="none" stroke={g} strokeWidth="3.4"/>
      <circle className="a-spin" style={{ '--t': '12s' }} cx="100" cy="100" r="72" fill="none" stroke="#22d3ee" strokeWidth="1.4" strokeDasharray="2 10" strokeLinecap="round"/>
      <circle className="a-spin a-rev" style={{ '--t': '20s' }} cx="100" cy="100" r="80" fill="none" stroke="#a78bfa" strokeWidth="1" strokeDasharray="14 8 2 8"/>
      {R(6, i => { const [x, y] = pol(65, i * 60); return <circle key={i} className="a-tw" style={dl(i, 0.3)} cx={x} cy={y} r="3" fill="#fff" stroke="#22d3ee" strokeWidth="1.2"/>; })}
      <Shock c="#a78bfa"/></>];
    default: return [null, null];
  }
}

export function FrameArt({ id, tier = 1 }) {
  const u = useId().replace(/:/g, '');
  const [defs, body] = art(id, u);
  // Crown/shared gradient uses `${u}g`; make sure it exists for frames that draw a Crown with the gold gradient.
  return <svg className="frame-art" viewBox="0 0 200 200" aria-hidden="true" focusable="false"><defs>{defs}</defs>{body}{GLINT.has(id) && <Glint r={id === 'diamond' ? 72 : 65} c={id === 'ice' || id === 'angel' ? '#fff' : '#fff'}/>}<TierDecor tier={tier} c={ACCENT[id] || '#f4c65d'}/></svg>;
}
