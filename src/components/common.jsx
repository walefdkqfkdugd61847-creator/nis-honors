import React from 'react';
import { ChevronLeft, Clock3 } from 'lucide-react';

export function Stat({icon:Icon,number,label,tone}){return <div className="stat-card"><div className={`stat-icon ${tone}`}><Icon size={29}/></div><div><b>{number}</b><span>{label}</span></div></div>}

export function PanelTitle({icon:Icon,title,action,onClick}){return <div className="panel-title"><div><Icon size={23}/><h2>{title}</h2></div><button onClick={onClick}>{action}<ChevronLeft size={14}/></button></div>}

export function Achievement({icon:Icon,tone,title,detail,time}){return <div className="achievement"><div className={`achievement-icon ${tone}`}><Icon size={24}/></div><div className="achievement-copy"><b>{title}</b><span>{detail}</span></div><small><Clock3 size={11}/>{time}</small></div>}
