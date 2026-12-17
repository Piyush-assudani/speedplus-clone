'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { downloadCSV, fyStartISO, todayISO } from '@/lib/format';

export function useCompany() {
  const [c, setC] = useState<any>(null);
  useEffect(() => { api('/company').then(setC).catch(() => {}); }, []);
  return c;
}

export type Column = { key: string; label: string; r?: boolean; w?: number; fmt?: (v: any, row: any) => any; total?: boolean };

export function DataTable({ cols, rows, onRow, selected, footer = true }: { cols: Column[]; rows: any[]; onRow?: (r: any) => void; selected?: any; footer?: boolean }) {
  const [sel, setSel] = useState<number | null>(null);
  const totals = cols.map((c) => (c.total ? rows.reduce((a, r) => a + (Number(r[c.key]) || 0), 0) : null));
  return (
    <table className="grid">
      <thead><tr>{cols.map((c) => <th key={c.key} className={c.r ? 'r' : ''} style={{ width: c.w }}>{c.label}</th>)}</tr></thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i} className={sel === i || (selected && selected === r.id) ? 'sel' : ''} onClick={() => setSel(i)} onDoubleClick={() => onRow?.(r)}>
            {cols.map((c) => <td key={c.key} className={c.r ? 'r' : ''}>{c.fmt ? c.fmt(r[c.key], r) : r[c.key]}</td>)}
          </tr>
        ))}
        {!rows.length && <tr><td colSpan={cols.length} className="empty">No entries for this period</td></tr>}
      </tbody>
      {footer && totals.some((t) => t !== null) && rows.length > 0 && (
        <tfoot><tr>{cols.map((c, i) => <td key={c.key} className={c.r ? 'r' : ''}>{i === 0 ? 'Total' : totals[i] !== null ? (Number(totals[i]) || 0).toFixed(2) : ''}</td>)}</tr></tfoot>
      )}
    </table>
  );
}

export function exportRows(name: string, cols: Column[], rows: any[]) {
  downloadCSV(`${name}.csv`, [cols.map((c) => c.label), ...rows.map((r) => cols.map((c) => {
    const v = c.fmt ? c.fmt(r[c.key], r) : r[c.key];
    return typeof v === 'object' ? r[c.key] : v;
  }))]);
}

export default function ReportWin({
  title, from, to, setFrom, setTo, onOk, onExcel, children, extra, footer, noDates,
}: {
  title: string; from?: string; to?: string; setFrom?: (s: string) => void; setTo?: (s: string) => void; onOk?: () => void; onExcel?: () => void;
  children: React.ReactNode; extra?: React.ReactNode; footer?: React.ReactNode; noDates?: boolean;
}) {
  const router = useRouter();
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('.modal-back')) router.back(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [router]);
  return (
    <div className="win">
      <div className="win-head no-print">
        <div className="win-title" style={{ minWidth: 200 }}>{title}</div>
        {extra}
        {!noDates && (
          <>
            <div className="fld"><label style={{ justifyContent: 'center' }}>From Date</label><input type="date" className="in" value={from} onChange={(e) => setFrom?.(e.target.value)} /></div>
            <div className="fld"><label style={{ justifyContent: 'center' }}>To Date</label><input type="date" className="in" value={to} onChange={(e) => setTo?.(e.target.value)} /></div>
          </>
        )}
        <div className="row" style={{ marginLeft: 'auto', gap: 4 }}>
          {onOk && <button className="cbtn" onClick={onOk}>OK</button>}
          <button className="cbtn" onClick={() => window.print()}>Print</button>
          {onExcel && <button className="cbtn" onClick={onExcel}>Excel</button>}
          <button className="cbtn" onClick={() => router.push('/')}>Close</button>
        </div>
      </div>
      <div className="print-title" style={{ display: 'none' }}>{title}</div>
      <div className="grid-wrap">{children}</div>
      {footer}
    </div>
  );
}

export function useRange() {
  const [from, setFrom] = useState(fyStartISO());
  const [to, setTo] = useState(todayISO());
  return { from, to, setFrom, setTo };
}
