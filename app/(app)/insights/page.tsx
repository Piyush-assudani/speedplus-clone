'use client';
import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { api, qs } from '@/lib/api';
import { dmy, fix2, fyStartISO, inr, todayISO } from '@/lib/format';
import { downloadCSV } from '@/lib/format';

const TABS: [string, string, string][] = [
  ['today', 'Today', 'What needs you today, the most urgent first.'],
  ['call', 'Who To Call Today', 'The parties to phone today, in the order that gets you paid.'],
  ['buy', 'What To Buy', 'What to order and how much, by how fast each item sells.'],
  ['margin', 'Margin Leak', 'Bills sold at or below cost, or with too much discount.'],
  ['changes', 'Bill Changes', 'Bills that were changed or deleted, and by whom.'],
  ['stuck', 'Money Stuck', 'Stock on your shelf that has not sold for months.'],
  ['lapse', 'Customer Lapse', 'Regular customers who stopped buying.'],
];

const COLS: Record<string, [string, string, boolean?][]> = {
  call: [['name', 'Party'], ['mobile', 'Mobile'], ['oldest_bill', 'Oldest Unpaid Bill'], ['credit_days', 'Credit Days', true], ['overdue_by', 'Overdue Days', true], ['balance', 'Amount', true]],
  buy: [['name', 'Item'], ['closing', 'In Stock', true], ['min_qty', 'Min. Qty', true], ['per_day', 'Sells / Day', true], ['days_left', 'Days Left', true], ['order', 'Order Qty', true]],
  margin: [['date', 'Date'], ['number', 'Bill'], ['party_name', 'Party'], ['item_name', 'Item'], ['qty', 'Qty', true], ['net_rate', 'Net Rate', true], ['purchase_price', 'Cost', true], ['disc_pct', 'Disc %', true]],
  changes: [['at', 'When'], ['username', 'User'], ['action', 'Action'], ['entity', 'Entry'], ['detail', 'Detail']],
  stuck: [['name', 'Item'], ['closing', 'In Stock', true], ['value', 'Value', true], ['last_sale', 'Last Sold'], ['days', 'Days', true]],
  lapse: [['name', 'Customer'], ['mobile', 'Mobile'], ['last_bill', 'Last Bill'], ['bills', 'Bills', true], ['total', 'Total Bought', true]],
};

function Insights() {
  const router = useRouter();
  const params = useSearchParams();
  const [tab, setTab] = useState(params.get('tab') || 'today');
  const [from, setFrom] = useState(fyStartISO());
  const [to, setTo] = useState(todayISO());
  const [data, setData] = useState<any>(null);
  const [at, setAt] = useState('');
  const load = () => { const t = Date.now(); api(`/reports/insights${qs({ from, to })}`).then((d) => { setData(d); setAt(`${new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })} · ${Date.now() - t} ms`); }); };
  useEffect(() => { load(); }, []); // eslint-disable-line
  const rows = data ? (tab === 'today' ? [] : data[tab]) : [];
  const cols = COLS[tab];
  const fmt = (k: string, v: any) => (v === null || v === undefined ? '' : ['balance', 'value', 'total'].includes(k) ? `₹ ${inr(v, 2)}` : ['date', 'oldest_bill', 'last_sale', 'last_bill'].includes(k) ? dmy(v) : v);
  const open = (r: any) => {
    if (tab === 'call' || tab === 'lapse') router.push(`/reports/ledger?party_id=${r.id}`);
    else if (tab === 'margin') router.push(`/sale?id=${r.id}`);
    else if (tab === 'buy' || tab === 'stuck') router.push(`/masters/items?edit=${r.id}`);
  };
  const whatsapp = () => {
    if (!data) return;
    const text = data.today.map((s: any) => `*${s.section}*\n${s.rows.map((r: any) => `- ${r.what}: ${r.detail}`).join('\n')}`).join('\n\n') || 'Nothing needs you today.';
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  };
  const headline = data ? (data.today.length === 0 ? 'Nothing needs you today.' : `${data.today.length} thing${data.today.length > 1 ? 's' : ''} need${data.today.length > 1 ? '' : 's'} you today.`) : 'Working it out…';
  return (
    <div className="win">
      <div className="subbar" style={{ alignItems: 'center', background: '#f5f6f8' }}>
        <b style={{ fontSize: 16 }}>Insights</b>
        <span>From</span><input type="date" className="in" value={from} onChange={(e) => setFrom(e.target.value)} />
        <span>To</span><input type="date" className="in" value={to} onChange={(e) => setTo(e.target.value)} />
        <button className="cbtn" onClick={load}>Refresh</button>
        <button className="cbtn" onClick={() => cols && downloadCSV(`insights-${tab}.csv`, [cols.map((c) => c[1]), ...rows.map((r: any) => cols.map((c) => r[c[0]]))])}>Export to Excel</button>
        <button className="cbtn" onClick={() => window.print()}>Print</button>
        <button className="cbtn" onClick={whatsapp}>Send on WhatsApp</button>
        <span style={{ color: '#777', fontSize: 12 }}>{tab === 'today' ? '' : `${rows.length} rows`} {at && `- ${at}`}</span>
      </div>
      <div className="ins" style={{ flex: 1, minHeight: 0 }}>
        <div className="ins-nav">
          {TABS.map(([k, t, s]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}><b>{t}</b><span>{s}</span></button>)}
        </div>
        <div className="ins-main">
          <h2>{tab === 'today' ? headline : TABS.find((t) => t[0] === tab)?.[1]}</h2>
          <p className="sub">Worked out at {at.split(' ·')[0]}. Refresh works it out again. Double-click a row to open the place where it is fixed.</p>
          {tab === 'today' ? (
            <table className="plain">
              <thead><tr><th>Section</th><th>What</th><th>Detail</th><th className="r">Amount</th></tr></thead>
              <tbody>
                {data?.today.flatMap((s: any) => s.rows.map((r: any, i: number) => (
                  <tr key={s.section + i}><td>{i === 0 ? s.section : ''}</td><td>{r.what}</td><td>{r.detail}</td><td className="r">{r.amount ? `₹ ${inr(r.amount)}` : ''}</td></tr>
                )))}
              </tbody>
            </table>
          ) : (
            <table className="plain">
              <thead><tr>{cols.map((c) => <th key={c[0]} className={c[2] ? 'r' : ''}>{c[1]}</th>)}</tr></thead>
              <tbody>
                {rows.map((r: any, i: number) => <tr key={i} onDoubleClick={() => open(r)} style={{ cursor: 'pointer' }}>{cols.map((c) => <td key={c[0]} className={c[2] ? 'r' : ''}>{fmt(c[0], r[c[0]])}</td>)}</tr>)}
                {!rows.length && <tr><td colSpan={cols.length} className="empty">Nothing here — all good.</td></tr>}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
export default function Page() { return <Suspense><Insights /></Suspense>; }
