'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, qs } from '@/lib/api';
import { fix2 } from '@/lib/format';
import ReportWin, { DataTable, exportRows, useRange, Column } from '@/components/ReportWin';

export default function StockReport() {
  const router = useRouter();
  const { from, to, setFrom, setTo } = useRange();
  const [rows, setRows] = useState<any[]>([]);
  const [q, setQ] = useState('');
  const [hideZero, setHideZero] = useState(false);
  const load = () => api(`/reports/stock${qs({ from, to })}`).then(setRows);
  useEffect(() => { load(); }, []); // eslint-disable-line
  const n3 = (v: any) => (v ? Number(v).toFixed(3) : '');
  const n2 = (v: any) => (v ? fix2(v) : '');
  const cols: Column[] = [
    { key: 'name', label: 'ItemName' },
    { key: 'op_qty', label: 'OpQty', r: true, fmt: n3, total: true },
    { key: 'op_val', label: 'OpVal', r: true, fmt: n2, total: true },
    { key: 'p_qty', label: 'pQty', r: true, fmt: n3, total: true },
    { key: 'p_amt', label: 'pAmt', r: true, fmt: n2, total: true },
    { key: 'pr_qty', label: 'PrQty', r: true, fmt: n3, total: true },
    { key: 's_qty', label: 'sQty', r: true, fmt: n3, total: true },
    { key: 's_amt', label: 'sAmt', r: true, fmt: n2, total: true },
    { key: 'sr_qty', label: 'SrQty', r: true, fmt: n3, total: true },
    { key: 'cl_qty', label: 'stQty', r: true, fmt: (v) => <span style={{ color: v < 0 ? '#c62828' : undefined }}>{Number(v).toFixed(3)}</span>, total: true },
    { key: 'cl_val', label: 'stAmt', r: true, fmt: n2, total: true },
  ];
  const list = rows.filter((r) => (!q || r.name.toLowerCase().includes(q.toLowerCase())) && (!hideZero || r.cl_qty));
  const sum = (k: string) => list.reduce((a, r) => a + (r[k] || 0), 0);
  return (
    <ReportWin title="Stock Report" from={from} to={to} setFrom={setFrom} setTo={setTo} onOk={load} onExcel={() => exportRows('stock-report', cols, list)}
      extra={<div className="row" style={{ alignItems: 'center' }}><input className="in" placeholder="Search item" value={q} onChange={(e) => setQ(e.target.value)} /><label className="chk"><input type="checkbox" checked={hideZero} onChange={(e) => setHideZero(e.target.checked)} /> Hide zero stock</label></div>}
      footer={<div className="rpt-foot">
        {[['Op.Stock Qty', sum('op_qty')], ['Op.Stock Value', sum('op_val')], ['Purchase Qty', sum('p_qty')], ['Purchase Value', sum('p_amt')], ['Sale Qty', sum('s_qty')], ['Sale Value', sum('s_amt')], ['Cl.Stock Qty', sum('cl_qty')], ['Cl.Stock Value', sum('cl_val')]].map(([l, v]: any) => <div key={l}>{l}<b>{fix2(v)}</b></div>)}
      </div>}>
      <DataTable cols={cols} rows={list} footer={false} onRow={(r) => router.push(`/masters/items?edit=${r.id}`)} />
    </ReportWin>
  );
}
