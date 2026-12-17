'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, qs } from '@/lib/api';
import { fix2, todayISO } from '@/lib/format';
import ReportWin, { DataTable, exportRows, Column } from '@/components/ReportWin';
import { PARTY_TYPES } from '@/components/MasterModals';

export default function Balances() {
  const router = useRouter();
  const [to, setTo] = useState(todayISO());
  const [rows, setRows] = useState<any[]>([]);
  const load = () => api(`/reports/balances${qs({ to })}`).then((r) => setRows(r.filter((x: any) => Math.abs(x.balance) > 0.005)));
  useEffect(() => { load(); }, []); // eslint-disable-line
  const group = Object.fromEntries(PARTY_TYPES);
  const cols: Column[] = [
    { key: 'name', label: 'Account' }, { key: 'type', label: 'Group', fmt: (v) => group[v] },
    { key: 'dr', label: 'Debit', r: true, fmt: (v) => (v ? fix2(v) : ''), total: true },
    { key: 'cr', label: 'Credit', r: true, fmt: (v) => (v ? fix2(v) : ''), total: true },
  ];
  const list = rows.map((r) => ({ ...r, dr: r.balance > 0 ? r.balance : 0, cr: r.balance < 0 ? -r.balance : 0 })).sort((a, b) => a.type.localeCompare(b.type));
  return (
    <ReportWin title="Account Balances" noDates onOk={load} onExcel={() => exportRows('balances', cols, list)}
      extra={<div className="fld"><label>As On</label><input type="date" className="in" value={to} onChange={(e) => setTo(e.target.value)} /></div>}>
      <DataTable cols={cols} rows={list} onRow={(r) => router.push(`/reports/ledger?party_id=${r.id}`)} />
    </ReportWin>
  );
}
