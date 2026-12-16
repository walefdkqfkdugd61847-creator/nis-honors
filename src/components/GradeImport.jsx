import React, { useState } from 'react';
import { Upload, Download } from 'lucide-react';
import { supabase } from '../supabase';
import { gradesFromCsv, GRADES_TEMPLATE } from '../csv';

export function GradeImport({ onDone }) {
  const [parsed, setParsed] = useState(null);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const pick = async e => {
    setResult(null); setErr('');
    const f = e.target.files?.[0]; if (!f) return setParsed(null);
    if (f.size > 1024 * 1024) { setParsed(null); return setErr('الملف كبير (الحد 1MB).'); }
    setParsed(gradesFromCsv(await f.text()));
  };
  const template = () => { const url = URL.createObjectURL(new Blob([GRADES_TEMPLATE], { type: 'text/csv;charset=utf-8' })); const a = document.createElement('a'); a.href = url; a.download = 'grades-template.csv'; a.click(); URL.revokeObjectURL(url); };
  const run = async () => {
    setBusy(true); setErr('');
    const { data, error } = await supabase.rpc('import_grades', { p_rows: parsed.rows });
    setBusy(false);
    if (error) return setErr('تعذر الاستيراد. تأكد من تشغيل supabase/v13.sql وأنك مدير.');
    setResult(data); setParsed(null); onDone?.();
  };
  return <section className="panel import-box">
    <div className="panel-title"><div><Upload size={20}/><h2>استيراد الدرجات من CSV</h2></div><span className="exam-history-count">للمدير فقط</span></div>
    <p className="auth-legal" style={{ textAlign: 'right', margin: 0 }}>الأعمدة: email, subject, term, score, max_score (البريد هو المفتاح للطالب). احفظ ملف Excel بصيغة CSV UTF-8.</p>
    <div className="exam-admin-actions"><button type="button" className="exam-secondary" onClick={template}><Download size={14}/> تحميل القالب</button><input type="file" accept=".csv,text/csv" onChange={pick}/></div>
    {err && <div className="auth-error">{err}</div>}
    {parsed && <><div className="achievement-demo-note">تم قراءة {parsed.rows.length} صف. {parsed.problems.join(' ')}</div><div className="exam-admin-actions"><button type="button" onClick={run} disabled={busy || !parsed.rows.length}>{busy ? 'جارٍ الاستيراد…' : `استيراد ${parsed.rows.length} صف`}</button></div></>}
    {result && <div className="achievement-demo-note">تم استيراد {result.inserted} درجة{result.errors.length ? ` وتعذّر ${result.errors.length} صف.` : '.'}
      {result.errors.length > 0 && <div className="import-errors">{result.errors.slice(0, 50).map((x, i) => <div key={i}>صف {x.row}: {x.reason}</div>)}</div>}</div>}
  </section>;
}
