import React, { useEffect, useState } from 'react';
import { signedUrl } from '../api';

export function SignedImage({ bucket = 'exam-images', path, alt = 'صورة السؤال' }) {
  const [url, setUrl] = useState('');
  useEffect(() => { let on = true; if (path) signedUrl(bucket, path).then(u => on && setUrl(u || '')); return () => { on = false; }; }, [bucket, path]);
  return url ? <img className="q-image" src={url} alt={alt} loading="lazy"/> : null;
}
