'use client';
import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { api, qs } from '@/lib/api';
import { dmy, fix2, fyStartISO, todayISO } from '@/lib/format';
import { DataTable, exportRows, Column } from '@/components/ReportWin';

const TILES = [
  ['b2b', 'B2B', 'Invoices To Taxable Persons', '#8a2be2'], ['b2cl', 'B2C-Large', 'Invoices > 1 Lac (Interstate)', '#ff1493'],
  ['b2cs', 'B2C-Small', 'Other than B2B & B2C-L', '#000080'], ['cdnr', 'Dr./Cr. Notes', 'To Registered Dealers', '#ff4500'],
  ['cdnur', 'Dr./Cr. Notes', 'To Unregistered Dealers', '#008080'], ['hsn', 'HSN Report', 'Summary of HSN Codes', '#1e90ff'],
  ['docs', 'Docs Issued', 'Summary of Documents', '#4682b4'], ['summary', 'GST Summary', 'Rate-wise Output & Input', '#2e8b57'],
  ['3b', 'GSTR-3B', 'Monthly Return Summary', '#800080'],
];

const money = (v: any) => fix2(v);
const COLS: Record<string, Column[]> = {
  b2b: [{ key: 'gstin', label: 'GSTIN' }, { key: 'party_name', label: 'Party' }, { key: 'number', label: 'Invoice No.' }, { key: 'date', label: 'Date', fmt: dmy }, { key: 'invoice_value', label: 'Invoice Value', r: true, fmt: money }, { key: 'place_of_supply', label: 'Place Of Supply' }, { key: 'tax_rate', label: 'Rate', r: true }, { key: 'taxable', label: 'Taxable', r: true, fmt: money, total: true }, { key: 'igst', label: 'IGST', r: true, fmt: money, total: true }, { key: 'cgst', label: 'CGST', r: true, fmt: money, total: true }, { key: 'sgst', label: 'SGST', r: true, fmt: money, total: true }],
  b2cs: [{ key: 'place_of_supply', label: 'Place Of Supply' }, { key: 'tax_rate', label: 'Rate', r: true }, { key: 'bills', label: 'Bills', r: true }, { key: 'taxable', label: 'Taxable', r: true, fmt: money, total: true }, { key: 'igst', label: 'IGST', r: true, fmt: money, total: true }, { key: 'cgst', label: 'CGST', r: true, fmt: money, total: true }, { key: 'sgst', label: 'SGST', r: true, fmt: money, total: true }],
  hsn: [{ key: 'hsn', label: 'HSN' }, { key: 'items', label: 'Description' }, { key: 'unit', label: 'UQC' }, { key: 'qty', label: 'Total Qty', r: true, total: true }, { key: 'tax_rate', label: 'Rate', r: true }, { key: 'taxable', label: 'Taxable', r: true, fmt: money, total: true }, { key: 'igst', label: 'IGST', r: true, fmt: money, total: true }, { key: 'cgst', label: 'CGST', r: true, fmt: money, total: true }, { key: 'sgst', label: 'SGST', r: true, fmt: money, total: true }],
  docs: [{ key: 'vtype', label: 'Document', fmt: (v, r) => (v === 'sale' ? (r.is_pos ? 'Invoices (POS)' : 'Invoices for outward supply') : 'Credit Notes') }, { key: 'first', label: 'Sr. From' }, { key: 'last', label: 'Sr. To' }, { key: 'count', label: 'Total Number', r: true }],
  rate: [{ key: 'tax_rate', label: 'GST Rate %', r: true }, { key: 'taxable', label: 'Taxable', r: true, fmt: money, total: true }, { key: 'igst', label: 'IGST', r: true, fmt: money, total: true }, { key: 'cgst', label: 'CGST', r: true, fmt: money, total: true }, { key: 'sgst', label: 'SGST', r: true, fmt: money, total: true }, { key: 'tax', label: 'Total Tax', r: true, fmt: money, total: true }],
};
COLS.b2cl = COLS.b2b.filter((c) => c.key !== 'gstin');
COLS.cdnr = COLS.b2b; COLS.cdnur = COLS.b2cl;

function Gst() {
  const router = useRouter();
  const params = useSearchParams();
  const view = params.get('view');
  const [from, setFrom] = useState(fyStartISO());
  const [to, setTo] = useState(todayISO());
  const [data, setData] = useState<any>(null);
  const load = () => view && api(`/reports/gst/${view}${qs({ from, to })}`).then(setData);
  useEffect(() => { setData(null); load(); }, [view]); // eslint-disable-line
  const go = (v: string | null) => router.push(v ? `/reports/gst?view=${v}` : '/reports/gst');
  const tile = TILES.find((t) => t[0] === view);
  const dates = (
    <>
      <div className="fld"><label>From</label><input type="date" className="in" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
      <div className="fld"><label>To</label><input type="date" className="in" value={to} onChange={(e) => setTo(e.target.value)} /></div>
    </>
  );

  if (!view) {
    return (
      <div className="win" style={{ borderTop: '18px solid #0aa3e0', borderBottom: '18px solid #0aa3e0' }}>
        <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '16px 40px 0' }}>
          <button className="tbtn" style={{ background: '#800080', width: 600 }} onClick={() => go('b2b')}>Create Excel File for E-Filing (open a section, then Excel)</button>
        </div>
        <div className="tiles">
          {TILES.map(([k, t, s, c]) => <button key={k} className="tile" style={{ background: c }} onClick={() => go(k)}><b>{t}</b><small>{s}</small></button>)}
        </div>
        <div className="tbtns">
          <button className="tbtn" onClick={() => go('summary')}>GST Summary</button>
          <button className="tbtn" onClick={() => router.push('/reports/register?vtype=sale')}>GST Register (Bill Wise)</button>
          <button className="tbtn" onClick={() => router.push('/reports/register?vtype=purchase')}>Purchase Register (ITC)</button>
          <button className="tbtn" onClick={() => go('hsn')}>GST Register (HSN Wise)</button>
          <button className="tbtn" onClick={() => go('3b')}>Make GSTR 3B Return</button>
          <button className="tbtn" onClick={() => router.push('/reports/register?vtype=sale')}>Sale Report</button>
          <button className="tbtn" onClick={() => router.push('/reports/profit')}>Item Wise Sale Report</button>
          <button className="tbtn" style={{ background: '#444' }} onClick={() => router.push('/')}>Close</button>
        </div>
      </div>
    );
  }

  const isSummary = view === 'summary' || view === '3b';
  return (
    <div className="win">
      <div className="win-head no-print">
        <div className="win-title" style={{ minWidth: 220 }}>{tile ? `${tile[1]}` : view}</div>
        {dates}
        <div className="row" style={{ marginLeft: 'auto', gap: 4 }}>
          <button className="cbtn" onClick={load}>OK</button>
          <button className="cbtn" onClick={() => window.print()}>Print</button>
          {!isSummary && <button className="cbtn" onClick={() => data && exportRows(`gstr1-${view}`, COLS[view], data)}>Excel</button>}
          <button className="cbtn" onClick={() => go(null)}>Back</button>
        </div>
      </div>
      <div className="grid-wrap" style={{ padding: isSummary ? 16 : 0 }}>
        {!data ? <div className="empty">Loading…</div> : isSummary ? (
          view === 'summary' ? (
            <>
              <h3>Output Tax (Sales − Returns)</h3><DataTable cols={COLS.rate} rows={data.outward} />
              <h3>Input Tax Credit (Purchases − Returns)</h3><DataTable cols={COLS.rate} rows={data.inward} />
            </>
          ) : (
            <table className="plain" style={{ maxWidth: 900 }}>
              <thead><tr><th>GSTR-3B</th><th className="r">Taxable</th><th className="r">IGST</th><th className="r">CGST</th><th className="r">SGST</th><th className="r">Total Tax</th></tr></thead>
              <tbody>
                <tr><td>3.1 (a) Outward taxable supplies</td><td className="r">{fix2(data.outward_total.taxable)}</td><td className="r">{fix2(data.outward_total.igst)}</td><td className="r">{fix2(data.outward_total.cgst)}</td><td className="r">{fix2(data.outward_total.sgst)}</td><td className="r">{fix2(data.outward_total.tax)}</td></tr>
                <tr><td>4 (A)(5) All other ITC (purchases)</td><td className="r">{fix2(data.inward_total.taxable)}</td><td className="r">{fix2(data.inward_total.igst)}</td><td className="r">{fix2(data.inward_total.cgst)}</td><td className="r">{fix2(data.inward_total.sgst)}</td><td className="r">{fix2(data.inward_total.tax)}</td></tr>
                <tr style={{ fontWeight: 700, background: '#fff6d6' }}><td>Net tax payable (Output − ITC)</td><td /><td className="r">{fix2(data.payable.igst)}</td><td className="r">{fix2(data.payable.cgst)}</td><td className="r">{fix2(data.payable.sgst)}</td><td className="r">{fix2(data.payable.tax)}</td></tr>
              </tbody>
            </table>
          )
        ) : <DataTable cols={COLS[view] || COLS.b2b} rows={data} onRow={(r) => r.id && router.push(`/sale?id=${r.id}`)} />}
      </div>
    </div>
  );
}
export default function Page() { return <Suspense><Gst /></Suspense>; }
