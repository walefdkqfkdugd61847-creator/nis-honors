import React from 'react';
import { createRoot } from 'react-dom/client';
import { AIPage } from '../pages/AIPage.jsx';
import { HomeworkPage } from '../pages/HomeworkPage.jsx';
import { ShopPage } from '../pages/ShopPage.jsx';
import { HallOfFamePage } from '../pages/HallOfFamePage.jsx';
import { App } from '../App.jsx';
import { ErrorBoundary } from '../components/ErrorBoundary.jsx';
import '../style.css';
const Bomb = () => { throw new Error('Cannot read properties of undefined (reading \'map\')'); };

const q = new URLSearchParams(window.location.search);
const page = q.get('page') || 'ai';
const student = { id: 'u1', name: 'محمد', role: 'student', email: 'm@x.com', title: 'المجتهد' };
const teacher = { id: 'u1', name: 'أ. هبة', role: 'teacher', email: 't@x.com' };
const wallet = { balance: 1240, streak: 3, checked_today: false, purchased: ['frame-neon'] };
const ranking = [{ id: 'a', rank: 1, name: 'سارة أحمد', score: '96.5%', points: 4, avatar: 'S', color: 'violet', frame: 'phoenix' }, { id: 'b', rank: 2, name: 'عمر خالد', score: '91.0%', points: 3, avatar: 'O', color: 'blue', frame: 'neon' }, { id: 'c', rank: 3, name: 'منى علي', score: '88.2%', points: 2, avatar: 'M', color: 'pink', frame: 'basic' }];
const pages = {
  ai: <AIPage user={student}/>, 'hw-student': <HomeworkPage user={student}/>, 'hw-staff': <HomeworkPage user={teacher}/>,
  shop: <ShopPage user={student} wallet={wallet} ownedFrames={['neon']} onChanged={() => {}} label="M"/>, hall: <HallOfFamePage ranking={ranking}/>,
};
createRoot(document.getElementById('root')).render(page === 'boom' ? <ErrorBoundary><Bomb/></ErrorBoundary> : page === 'app' ? <App/> : <div style={{ maxWidth: 720, margin: '0 auto', padding: 12 }}>{pages[page]}</div>);
