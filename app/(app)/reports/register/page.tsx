'use client';
import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { api, qs } from '@/lib/api';
import { dmy, fix2, VTYPE_LABEL, voucherPath } from '@/lib/format';
import ReportWin, { DataTable, exportRows, useRange, Column } from '@/components/ReportWin';

function Register() {
  const router = useRouter();
  const vtype = useSearchParams().get('vtype') || 'sale';
  const { from, to, setFrom, setTo } = useRange();
  const [rows, setRows] = useState<any[]>([]);
  const [q, setQ] = useState('');
  const load = () => api(`/vouchers${qs({ vtype, from, to, q })}`).then(setRows);
  useEffect(() => { load(); }, [vtype]); // eslint-disable-line
  const cash = vtype.includes('receipt') || vtype.includes('payment');
  const cols: Column[] = cash ? [
    { key: 'date', label: 'Date', fmt: dmy }, { key: 'vtype', label: 'Type', fmt: (v) => VTYPE_LABEL[v] }, { key: 'number', label: 'No.' },
    { key: 'party_name', label: 'Account' }, { key: 'account_name', label: 'Cash / Bank' }, { key: 'mode', label: 'Mode', fmt: (v) => (v || '').toUpperCase() },
    { key: 'narration', label: 'Narration' }, { key: 'total', label: 'Amount', r: true, fmt: fix2, total: true },
  ] : [
    { key: 'date', label: 'Date', fmt: dmy }, { key: 'number', label: 'Bill No.' }, { key: 'party_name', label: 'Party Name' }, { key: 'party_gstin', label: 'GSTIN' },
    { key: 'terms', label: 'Terms', fmt: (v, r) => (r.is_pos ? 'POS' : v) }, { key: 'qty', label: 'Qty', r: true, total: true },
    { key: 'taxable', label: 'Taxable', r: true, fmt: fix2, total: true }, { key: 'tax', label: 'Tax', r: true, fmt: fix2, total: true },
    { key: 'charges', label: 'Charges', r: true, fmt: fix2, total: true }, { key: 'total', label: 'Bill Amount', r: true, fmt: fix2, total: true },
  ];
  const title = cash ? 'Receipt / Payment Register' : `${VTYPE_LABEL[vtype]} Register`;
  return (
    <ReportWin title={title} from={from} to={to} setFrom={setFrom} setTo={setTo} onOk={load} onExcel={() => exportRows(title, cols, rows)}
      extra={<input className="in" placeholder="Bill no. / party" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && load()} />}>
      <DataTable cols={cols} rows={rows} onRow={(r) => router.push(voucherPath(r))} />
    </ReportWin>
  );
}
export default function Page() { return <Suspense><Register /></Suspense>; }
