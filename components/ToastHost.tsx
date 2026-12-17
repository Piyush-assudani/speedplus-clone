'use client';
import { useEffect, useState } from 'react';

export default function ToastHost() {
  const [t, setT] = useState<{ message: string; kind: string } | null>(null);
  useEffect(() => {
    let timer: any;
    const on = (e: any) => {
      setT(e.detail);
      clearTimeout(timer);
      timer = setTimeout(() => setT(null), e.detail.kind === 'err' ? 4000 : 2200);
    };
    window.addEventListener('app-toast', on);
    return () => window.removeEventListener('app-toast', on);
  }, []);
  if (!t) return null;
  return <div className={`toast ${t.kind}`}>{t.message}</div>;
}
