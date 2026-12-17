'use client';
import { useEffect, useState } from 'react';
import { api, qs } from '@/lib/api';
import { fix2 } from '@/lib/format';
import ReportWin, { DataTable, exportRows, useRange, Column } from '@/components/ReportWin';

export default function Profit() {
  const { from, to, setFrom, setTo } = useRange();
  const [rows, setRows] = useState<any[]>([]);
  const load = () => api(`/reports/profit${qs({ from, to })}`).then(setRows);
  useEffect(() => { load(); }, []); // eslint-disable-line
  const cols: Column[] = [
    { key: 'name', label: 'Item Name' }, { key: 'qty', label: 'Sold Qty', r: true, total: true },
    { key: 'sale_amt', label: 'Sale Value (Taxable)', r: true, fmt: fix2, total: true }, { key: 'cost_rate', label: 'Avg. Cost', r: true, fmt: fix2 },
    { key: 'cost_amt', label: 'Cost Value', r: true, fmt: fix2, total: true },
    { key: 'profit', label: 'Profit', r: true, fmt: (v) => <span style={{ color: v < 0 ? '#c62828' : '#138a2f' }}>{fix2(v)}</span>, total: true },
    { key: 'margin', label: 'Margin %', r: true, fmt: fix2 },
  ];
  const s = (k: string) => rows.reduce((a, r) => a + r[k], 0);
  return (
    <ReportWin title="Item-wise Profit" from={from} to={to} setFrom={setFrom} setTo={setTo} onOk={load} onExcel={() => exportRows('profit', cols, rows)}
      footer={<div className="rpt-foot"><div>Sale Value<b>{fix2(s('sale_amt'))}</b></div><div>Cost<b>{fix2(s('cost_amt'))}</b></div><div>Gross Profit<b>{fix2(s('profit'))}</b></div><div>Margin<b>{s('sale_amt') ? fix2((s('profit') / s('sale_amt')) * 100) : '0.00'} %</b></div></div>}>
      <DataTable cols={cols} rows={rows} />
    </ReportWin>
  );
}
