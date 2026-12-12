import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export function CertQR({ value, size = 120 }) {
  const [src, setSrc] = useState('');
  useEffect(() => { let on = true; QRCode.toDataURL(value, { margin: 1, width: size * 2, color: { dark: '#1a1530', light: '#ffffff' } }).then(u => on && setSrc(u)).catch(() => {}); return () => { on = false; }; }, [value, size]);
  return src ? <img className="cert-qr" src={src} width={size} height={size} alt="رمز QR للتحقق من الشهادة"/> : <span className="cert-qr" style={{ width: size, height: size }}/>;
}
