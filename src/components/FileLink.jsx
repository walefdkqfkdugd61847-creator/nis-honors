import React, { useState } from 'react';
import { Paperclip, Download } from 'lucide-react';
import { signedUrl } from '../api';

export function FileLink({ bucket, path, name, icon = 'clip', className = 'section-link' }) {
  const [busy, setBusy] = useState(false);
  if (!path) return null;
  const open = async () => {
    setBusy(true);
    const url = await signedUrl(bucket, path);
    setBusy(false);
    if (!url) { window.alert('تعذر فتح الملف. تأكد من تشغيل supabase/storage.sql.'); return; }
    window.open(url, '_blank', 'noopener,noreferrer');
  };
  return <button type="button" className={className} onClick={open} disabled={busy}>{icon === 'down' ? <Download size={14}/> : <Paperclip size={14}/>} {busy ? 'جارٍ الفتح…' : (name || 'فتح المرفق')}</button>;
}
