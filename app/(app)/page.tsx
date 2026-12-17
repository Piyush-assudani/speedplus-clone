'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { dmyShort, inr, voucherPath, VTYPE_LABEL } from '@/lib/format';

export default function Dashboard() {
  const router = useRouter();
  const [d, setD] = useState<any>(null);
  const [filter, setFilter] = useState<'all' | 'sale' | 'purchase'>('all');
  const load = () => api('/reports/dashboard').then(setD).catch(() => {});
  useEffect(() => { load(); }, []);
  if (!d) return <div className="empty">Loading…</div>;

  const pct = d.last_month_sale ? Math.round((d.month_sale / d.last_month_sale) * 100) : 0;
  const vsLast = d.last_month_same_day ? Math.round(((d.month_sale - d.last_month_same_day) / d.last_month_same_day) * 100) : 0;
  const R = 74;
  const C = 2 * Math.PI * R;
  const ringPct = Math.min(1, pct / 100);
  const max = Math.max(1, ...d.days.map((x: any) => x.total));
  const best = d.days.reduce((a: any, b: any) => (b.total > a.total ? b : a), d.days[0]);
  const week = d.days.reduce((a: number, b: any) => a + b.total, 0);
  const hours = Array.from({ length: 13 }, (_, i) => i + 9);
  const hourMax = Math.max(1, ...d.hourly.map((h: any) => h.s));
  const recent = d.recent.filter((r: any) => filter === 'all' || r.vtype === filter);

  return (
    <>
      <div className="dash">
        <section className="card green">
          <h3>Business Pulse — Today <Link href="/reports/daybook">Day Book →</Link></h3>
          <div className="pulse">
            <div className="ring">
              <svg width="170" height="170">
                <circle cx="85" cy="85" r={R} fill="none" stroke="#d3ece3" strokeWidth="14" />
                <circle cx="85" cy="85" r={R} fill="none" stroke="#12806f" strokeWidth="14" strokeLinecap="round" strokeDasharray={`${C * ringPct} ${C}`} />
              </svg>
              <div className="mid">
                <small>TODAY&apos;S SALE</small>
                <b>₹ {inr(d.today_sale)}</b>
                <span>{d.today_bills} bills • yesterday ₹{inr(d.yesterday_sale)}</span>
                <em>{pct}% of last month</em>
              </div>
            </div>
            <div>
              <Link href="/reports/outstanding?type=receivable" className="kpi">
                <span className="ic" style={{ background: '#e6f4ef', color: '#12806f' }}>↑</span>
                <div><small>TO RECEIVE</small><b>₹ {inr(d.to_receive)}</b></div>
                <div className="side">{d.receive_parties} parties<br />{d.overdue_parties} overdue</div>
              </Link>
              <Link href="/reports/outstanding?type=payable" className="kpi">
                <span className="ic" style={{ background: '#fdf1df', color: '#c77700' }}>↓</span>
                <div><small>TO PAY</small><b>₹ {inr(d.to_pay)}</b></div>
                <div className="side">{d.pay_parties} suppliers</div>
              </Link>
              <Link href="/reports/register?vtype=sale" className="kpi">
                <span className="ic" style={{ background: '#e9effb', color: '#2c5bb8' }}>₹</span>
                <div><small>THIS MONTH</small><b>₹ {inr(d.month_sale)}</b></div>
                <div className="side">{vsLast >= 0 ? '▲' : '▼'} {Math.abs(vsLast)}% vs last month<br />(till same day)</div>
              </Link>
            </div>
          </div>
          <div style={{ fontSize: 10, fontWeight: 600, color: '#555', marginTop: 10, letterSpacing: '.5px' }}>TODAY&apos;S HOURLY ACTIVITY (9am – 9pm)</div>
          <div className="hourly">
            {hours.map((h) => {
              const x = d.hourly.find((y: any) => y.h === h);
              return <div key={h} title={`${h}:00 — ₹${inr(x?.s || 0)}`} style={{ background: x ? `rgba(18,128,111,${0.25 + 0.75 * (x.s / hourMax)})` : undefined }} />;
            })}
          </div>
        </section>

        <section className="card blue">
          <h3>Sale — 7 Days <Link href="/reports/register?vtype=sale">Report →</Link></h3>
          <div className="bars">
            {d.days.map((x: any, i: number) => (
              <div key={x.date} className={`b ${i === 6 ? 'today' : ''}`} title={`₹${inr(x.total)}`}>
                <span>{x.total ? inr(x.total) : ''}</span>
                <i style={{ height: `${(x.total / max) * 75}%` }} />
                <span>{x.date.slice(8)}</span>
              </div>
            ))}
          </div>
          <div className="foot"><span>Week: ₹{inr(week)}</span>•<span>Best: {dmyShort(best.date).slice(0, 5)}</span>•<span>Avg/day: ₹{inr(week / 7)}</span></div>
          <div className="foot" style={{ marginTop: 14 }}>
            <span>Cash in hand: <b>₹{inr(d.cash_in_hand)}</b></span><span>Bank: <b>₹{inr(d.bank_balance)}</b></span>
          </div>
        </section>

        <section className="card cream">
          <h3>Attention <span><Link href="/insights" style={{ marginRight: 14 }}>See all</Link><button onClick={load}>Refresh</button></span></h3>
          {d.attention.length === 0 && <div style={{ color: '#666', fontSize: 13 }}>All clear — nothing needs you right now.</div>}
          {d.attention.map((a: any, i: number) => (
            <div className="att" key={i}>
              <span className="dot" style={{ background: a.level === 'red' ? '#d32f2f' : a.level === 'amber' ? '#e08a00' : '#999' }} />
              <div style={{ minWidth: 0 }}><b>{a.title}</b><span style={{ display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{a.detail}</span></div>
              <Link href={a.link}>Open</Link>
            </div>
          ))}
        </section>

        <section className="card" style={{ gridColumn: 'span 2', background: '#f8f9fe', borderColor: '#e2e6f3', minHeight: 300 }}>
          <h3 style={{ justifyContent: 'flex-start', color: '#1d2e5a' }}>
            Recent Transactions
            <span className="seg">
              {(['all', 'sale', 'purchase'] as const).map((f) => <button key={f} className={filter === f ? 'on' : ''} onClick={() => setFilter(f)}>{f[0].toUpperCase() + f.slice(1)}</button>)}
            </span>
            <Link href="/reports/daybook" style={{ marginLeft: 'auto' }}>View All →</Link>
          </h3>
          <div className="recent">
            <table>
              <thead><tr><th>DATE</th><th>ENTRY</th><th>PARTY / BILL</th><th style={{ textAlign: 'right' }}>AMOUNT</th></tr></thead>
              <tbody>
                {recent.map((r: any) => (
                  <tr key={r.id} onClick={() => router.push(voucherPath(r))}>
                    <td>{dmyShort(r.date)}</td>
                    <td style={{ color: r.vtype === 'sale' ? '#c62828' : r.vtype === 'purchase' ? '#2c5bb8' : '#12806f', fontWeight: 600 }}>{r.is_pos ? 'POS' : VTYPE_LABEL[r.vtype]}</td>
                    <td>{r.party_name} <span style={{ color: '#666' }}>• {r.number}</span></td>
                    <td style={{ textAlign: 'right', fontWeight: 600 }}>₹ {inr(r.total, 2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card pink">
          <h3>Quick Actions</h3>
          {[
            ['New Sale Bill', '/sale', 'F2'], ['Counter POS', '/pos', 'F4'], ['New Purchase', '/purchase', 'F3'], ['Receive Money', '/receipt', 'F5'],
            ['Pay / Expense', '/payment', 'F6'], ['Party Ledger', '/reports/ledger', 'F7'], ['Stock Report', '/reports/stock', 'F8'], ['GST Reports', '/reports/gst', 'F9'],
          ].map(([l, h, k]) => (
            <Link key={h} href={h} className="att" style={{ gridTemplateColumns: '1fr auto', borderColor: '#f1d5dd' }}>
              <b>{l}</b><span style={{ background: '#fbe3ea', padding: '2px 8px', borderRadius: 4, fontWeight: 600 }}>{k}</span>
            </Link>
          ))}
        </section>
      </div>
      <div className="ticker no-print">
        <div className="live">● LIVE</div>
        <div className="track">
          {[...d.recent.slice(0, 12), ...d.recent.slice(0, 12)].map((r: any, i: number) => (
            <span key={i}>{r.number} &nbsp;{r.party_name} &nbsp;₹{inr(r.total)}</span>
          ))}
        </div>
      </div>
    </>
  );
}
