import React, { useState } from 'react';
import { Plus } from 'lucide-react';

// Small reusable admin form. fields: [{ name, label, type?, options?, required?, placeholder? }]
export function AdminForm({ title, fields, submitLabel = 'إضافة', onSubmit }) {
  const init = () => Object.fromEntries(fields.map(f => [f.name, f.type === 'checkbox' ? false : f.type === 'file' ? null : (f.options ? (typeof f.options[0] === 'object' ? f.options[0].value : f.options[0]) : '')]));
  const [values, setValues] = useState(init);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async e => {
    e.preventDefault(); setMsg('');
    for (const f of fields) if (f.required && !String(values[f.name] ?? '').trim()) { setMsg(`املأ حقل «${f.label}».`); return; }
    setBusy(true);
    const res = await onSubmit(values);
    setBusy(false);
    if (res?.error) { setMsg(res.error); return; }
    setValues(init()); setMsg('تمت الإضافة.');
  };
  return <form className="panel exam-admin" onSubmit={submit}>
    <div className="panel-title"><div><Plus size={20}/><h2>{title}</h2></div><span className="exam-history-count">للمدير فقط</span></div>
    <div className="exam-admin-grid">{fields.map(f => <label key={f.name} style={f.wide ? { gridColumn: '1 / -1' } : undefined}>{f.label}
      {f.type === 'textarea' ? <textarea rows={3} value={values[f.name]} onChange={e => setValues(v => ({ ...v, [f.name]: e.target.value }))} placeholder={f.placeholder}/>
        : f.options ? <select value={values[f.name]} onChange={e => setValues(v => ({ ...v, [f.name]: e.target.value }))}>{f.options.map(o => typeof o === 'object' ? <option key={o.value} value={o.value}>{o.label}</option> : <option key={o}>{o}</option>)}</select>
        : f.type === 'file' ? <input type="file" accept={f.accept} key={String(values[f.name] ? 'f' : 'n')} onChange={e => setValues(v => ({ ...v, [f.name]: e.target.files?.[0] || null }))}/>
        : f.type === 'checkbox' ? <input type="checkbox" checked={values[f.name]} onChange={e => setValues(v => ({ ...v, [f.name]: e.target.checked }))} style={{ width: 22, minHeight: 22 }}/>
        : <input type={f.type || 'text'} value={values[f.name]} onChange={e => setValues(v => ({ ...v, [f.name]: e.target.value }))} placeholder={f.placeholder} dir={f.type === 'url' ? 'ltr' : undefined}/>}
    </label>)}</div>
    {msg && <div className={msg === 'تمت الإضافة.' ? 'achievement-demo-note' : 'auth-error'} role="status">{msg}</div>}
    <div className="exam-admin-actions"><button type="submit" disabled={busy}>{busy ? 'جارٍ الحفظ…' : submitLabel}</button></div>
  </form>;
}
