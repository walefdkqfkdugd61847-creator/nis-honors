// Dev-only gallery to eyeball every frame: npm run lab  (builds dist-lab/)
import React from 'react';
import { createRoot } from 'react-dom/client';
import { FramedAvatar } from './components/FramedAvatar.jsx';
import { FRAMES } from './frames.js';
import { triggerAllSpecials } from './components/frameFx.js';
import './style.css';

const q = new URLSearchParams(window.location.search);
const size = Number(q.get('size') || 110);
const tier = Number(q.get('tier') || 1);
const only = (q.get('only') || '').split(',').filter(Boolean);
const list = FRAMES.filter(f => !only.length || only.includes(f.id));
if (q.get('special')) setTimeout(triggerAllSpecials, Number(q.get('special')));
createRoot(document.getElementById('root')).render(
  <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill,minmax(${size * 2.3}px,1fr))`, gap: 6, padding: 10, justifyItems: 'center' }}>
    {list.map(f => <div key={f.id} style={{ textAlign: 'center', color: '#cfcade', font: '12px sans-serif' }}><FramedAvatar frame={f.id} size={size} tier={tier} fx label="M"/><div>{f.id}</div></div>)}
  </div>);
