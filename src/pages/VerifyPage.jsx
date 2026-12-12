import React, { useEffect, useState } from 'react';
import { BadgeCheck, ShieldX, Award } from 'lucide-react';
import { supabase } from '../supabase';

export function VerifyPage({ code }) {
  const [state, setState] = useState({ loading: true, data: null, failed: false });
  useEffect(() => {
    let alive = true;
    supabase.rpc('verify_certificate', { p_code: code }).then(({ data, error }) => { if (alive) setState({ loading: false, data, failed: !!error }); });
    return () => { alive = false; };
  }, [code]);
  const { loading, data, failed } = state;
  return <div className="verify-page"><div className="verify-card">
    <span className="print-cert-brand">NIS HONORS</span>
    {loading ? <p>جارٍ التحقق…</p> : data ? <>
      <BadgeCheck size={54} className="verify-ok"/><h1>شهادة موثّقة</h1>
      <p>هذه الشهادة صادرة فعلًا عن منصة NIS HONORS.</p>
      <dl><dt>الطالب</dt><dd>{data.student}</dd><dt>الإنجاز</dt><dd>{data.achievement}</dd><dt>التصنيف</dt><dd>{data.category}</dd><dt>تاريخ الاعتماد</dt><dd>{new Date(data.date).toLocaleDateString('ar-EG', { dateStyle: 'long' })}</dd><dt>رمز التحقق</dt><dd dir="ltr">{code.toUpperCase()}</dd></dl>
    </> : <>
      <ShieldX size={54} className="verify-bad"/><h1>{failed ? 'تعذر التحقق' : 'شهادة غير موجودة'}</h1>
      <p>{failed ? 'حدث خطأ أثناء الاتصال. حاول مرة أخرى.' : 'لا توجد شهادة معتمدة بهذا الرمز. تأكد من الرمز أو الرابط.'}</p>
    </>}
    <a className="verify-home" href="/"><Award size={15}/> الذهاب إلى المنصة</a>
  </div></div>;
}
