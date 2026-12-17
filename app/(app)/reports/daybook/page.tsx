'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, qs } from '@/lib/api';
import { dmy, fix2, todayISO, VTYPE_LABEL, voucherPath } from '@/lib/format';
import ReportWin, { DataTable, exportRows, Column } from '@/components/ReportWin';

export default function DayBook() {
  const router = useRouter();
  const [from, setFrom] = useState(todayISO());
  const [to, setTo] = useState(todayISO());
  const [rows, setRows] = useState<any[]>([]);
  const load = () => api(`/vouchers${qs({ from, to })}`).then(setRows);
  useEffect(() => { load(); }, []); // eslint-disable-line
  const cols: Column[] = [
    { key: 'date', label: 'Date', fmt: dmy }, { key: 'vtype', label: 'Type', fmt: (v, r) => (r.is_pos ? 'POS' : VTYPE_LABEL[v]) },
    { key: 'number', label: 'No.' }, { key: 'party_name', label: 'Party / Account' }, { key: 'account_name', label: 'Cash / Bank' },
    { key: 'narration', label: 'Narration' }, { key: 'created_by', label: 'User' },
    { key: 'total', label: 'Amount', r: true, fmt: fix2 },
  ];
  const sum = (t: string) => rows.filter((r) => r.vtype === t && !r.parent_id).reduce((a, r) => a + r.total, 0);
  return (
    <ReportWin title="Day Book" from={from} to={to} setFrom={setFrom} setTo={setTo} onOk={load} onExcel={() => exportRows('day-book', cols, rows)}
      footer={<div className="rpt-foot">{['sale', 'purchase', 'sale_return', 'receipt', 'payment'].map((t) => <div key={t}>{VTYPE_LABEL[t]}<b>{fix2(t === 'receipt' ? rows.filter((r) => r.vtype === t).reduce((a, r) => a + r.total, 0) : sum(t))}</b></div>)}</div>}>
      <DataTable cols={cols} rows={rows} onRow={(r) => router.push(voucherPath(r))} />
    </ReportWin>
  );
}
