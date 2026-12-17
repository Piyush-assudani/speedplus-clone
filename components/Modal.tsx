'use client';
import { useEffect } from 'react';

export default function Modal({ title, onClose, children, white, width }: { title: string; onClose: () => void; children: React.ReactNode; white?: boolean; width?: number }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  }, [onClose]);
  return (
    <div className="modal-back" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`modal ${white ? 'white' : ''}`} style={width ? { width } : undefined}>
        <div className="modal-head"><span>{title}</span><button onClick={onClose} title="Close (Esc)">✕</button></div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}
