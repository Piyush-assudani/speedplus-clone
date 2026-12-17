'use client';
import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { api, qs } from '@/lib/api';
import { dmy, fix2, todayISO } from '@/lib/format';
import ReportWin, { DataTable, exportRows, Column, useCompany } from '@/components/ReportWin';

function Outstanding() {
  const router = useRouter();
  const type = useSearchParams().get('type') === 'payable' ? 'payable' : 'receivable';
  const company = useCompany();
  const [to, setTo] = useState(todayISO());
  const [rows, setRows] = useState<any[]>([]);
  const load = () => api(`/reports/outstanding${qs({ type, to })}`).then(setRows);
  useEffect(() => { load(); }, [type]); // eslint-disable-line
  const remind = (r: any) => {
    const msg = `Dear ${r.name},\nA balance of Rs. ${fix2(Math.abs(r.balance))} is due to ${company?.name || 'us'} as on ${dmy(to)}. Kindly pay at the earliest. Thank you.`;
    const m = (r.mobile || '').replace(/\D/g, '');
    window.open(`https://wa.me/${m.length === 10 ? '91' + m : m}?text=${encodeURIComponent(msg)}`, '_blank');
  };
  const cols: Column[] = [
    { key: 'name', label: 'Party Name' }, { key: 'mobile', label: 'Mobile' }, { key: 'credit_days', label: 'Cr. Days', r: true },
    ...(type === 'receivable' ? [
      { key: 'oldest_bill', label: 'Oldest Unpaid Bill', fmt: dmy },
      { key: 'overdue_by', label: 'Overdue Days', r: true, fmt: (v: any) => (v ? <span style={{ color: '#c62828' }}>{v}</span> : '') },
    ] : []),
    { key: 'balance', label: 'Balance', r: true, fmt: (v) => fix2(Math.abs(v)), total: true },
    ...(type === 'receivable' ? [{ key: 'id', label: 'Reminder', fmt: (_: any, r: any) => <button className="cbtn" style={{ height: 22, fontSize: 12 }} onClick={() => remind(r)}>WhatsApp</button> }] : []),
  ];
  const total = rows.reduce((a, r) => a + Math.abs(r.balance), 0);
  return (
    <ReportWin title={`Outstanding - ${type === 'payable' ? 'Payable' : 'Receivable'}`} noDates onOk={load} onExcel={() => exportRows('outstanding', cols, rows)}
      extra={<div className="fld"><label>As On</label><input type="date" className="in" value={to} onChange={(e) => setTo(e.target.value)} /></div>}
      footer={<div className="rpt-foot"><div>Parties<b>{rows.length}</b></div><div>Total {type === 'payable' ? 'Payable' : 'Receivable'}<b>{fix2(total)}</b></div></div>}>
      <DataTable cols={cols} rows={rows} footer={false} onRow={(r) => router.push(`/reports/ledger?party_id=${r.id}`)} />
    </ReportWin>
  );
}
export default function Page() { return <Suspense><Outstanding /></Suspense>; }
