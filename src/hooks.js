import { useEffect, useState } from 'react';
import { supabase } from './supabase';

export const SETUP_ERROR = 'تعذر تنفيذ العملية. تأكد من تشغيل supabase/sections.sql وأن صلاحياتك تسمح بذلك.';

export function useRows(table, orderCol = 'created_at', ascending = false, select = '*') {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const reload = async () => {
    const { data, error } = await supabase.from(table).select(select).order(orderCol, { ascending }).limit(500);
    setFailed(!!error); setRows(error ? [] : data); setLoading(false);
  };
  useEffect(() => {
    reload();
    const on = () => reload();
    window.addEventListener('nis-live', on);
    return () => window.removeEventListener('nis-live', on);
  }, []);
  return { rows, loading, failed, reload };
}
export async function insertRow(table, row) {
  const { error } = await supabase.from(table).insert(row); return error ? { error: SETUP_ERROR } : {};
}
export async function deleteRow(table, id) {
  if (!window.confirm('هل أنت متأكد من الحذف؟')) return false;
  const { error } = await supabase.from(table).delete().eq('id', id); return !error;
}
export const dayFmt = d => (d ? new Date(d).toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' }) : '');

export function useClasses(user) {
  const [classes, setClasses] = useState([]);
  const teacher = user?.role === 'teacher';
  useEffect(() => {
    if (teacher) supabase.from('teacher_classes').select('classes(id,name)').then(({ data }) => setClasses((data || []).map(r => r.classes).filter(Boolean)));
    else supabase.from('classes').select('id,name').order('name').then(({ data }) => setClasses(data || []));
  }, [teacher]);
  const options = [...(teacher ? [] : [{ value: '', label: 'كل الفصول' }]), ...classes.map(c => ({ value: String(c.id), label: c.name }))];
  const nameOf = id => classes.find(c => c.id === id)?.name;
  return { classes, options, nameOf };
}
