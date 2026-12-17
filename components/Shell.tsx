'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { api, getToken, getUser, logout, User } from '@/lib/api';
import { APP_NAME, APP_SHORT } from '@/lib/brand';
import ToastHost from './ToastHost';
import Modal from './Modal';
import { VTYPE_LABEL, voucherPath } from '@/lib/format';

type MenuItem = { label: string; href?: string; key?: string; admin?: boolean } | 'sep';
const MENUS: { title: string; items: MenuItem[] }[] = [
  { title: 'Masters', items: [
    { label: 'Item Master', href: '/masters/items' },
    { label: 'Account / Party Master', href: '/masters/parties' },
    'sep',
    { label: 'Company Settings', href: '/settings', admin: true },
  ] },
  { title: 'Transactions', items: [
    { label: 'Sale', href: '/sale', key: 'F2' },
    { label: 'POS (Counter Billing)', href: '/pos', key: 'F4' },
    { label: 'Purchase', href: '/purchase', key: 'F3' },
    'sep',
    { label: 'Sale Return (Credit Note)', href: '/sale-return' },
    { label: 'Purchase Return (Debit Note)', href: '/purchase-return' },
    'sep',
    { label: 'Receipt', href: '/receipt', key: 'F5' },
    { label: 'Payment / Expense', href: '/payment', key: 'F6' },
  ] },
  { title: 'Reports', items: [
    { label: 'Day Book', href: '/reports/daybook' },
    { label: 'Ledger', href: '/reports/ledger', key: 'F7' },
    { label: 'Stock Report', href: '/reports/stock', key: 'F8' },
    'sep',
    { label: 'Sale Register', href: '/reports/register?vtype=sale' },
    { label: 'Purchase Register', href: '/reports/register?vtype=purchase' },
    { label: 'Receipt / Payment Register', href: '/reports/register?vtype=receipt,payment' },
    'sep',
    { label: 'Outstanding - Receivable', href: '/reports/outstanding?type=receivable' },
    { label: 'Outstanding - Payable', href: '/reports/outstanding?type=payable' },
    { label: 'Account Balances (Trial)', href: '/reports/balances' },
    { label: 'Item-wise Profit', href: '/reports/profit' },
  ] },
  { title: 'GST', items: [
    { label: 'GSTR-1 / GST Reports', href: '/reports/gst', key: 'F9' },
    { label: 'GST Summary', href: '/reports/gst?view=summary' },
    { label: 'GSTR-3B', href: '/reports/gst?view=3b' },
    { label: 'HSN Summary', href: '/reports/gst?view=hsn' },
  ] },
  { title: "Owner's Desk", items: [
    { label: 'Insights - What needs you today', href: '/insights' },
    { label: 'Who To Call Today', href: '/insights?tab=call' },
    { label: 'What To Buy', href: '/insights?tab=buy' },
    { label: 'Bill Changes (Audit Trail)', href: '/insights?tab=changes' },
  ] },
  { title: 'Utilities', items: [
    { label: 'Users & Passwords', href: '/settings?tab=users', admin: true },
    { label: 'Backup Data', href: '/settings?tab=backup', admin: true },
    { label: 'Change My Password', href: '/settings?tab=password' },
    'sep',
    { label: 'Log out', key: 'logout' },
  ] },
];

const RAIL = [
  { href: '/', icon: '⌂', tip: 'Home', bg: '#e6f4ef' },
  { href: '/sale', icon: '₹', tip: 'Sale (F2)', bg: '#fdecec', color: '#c62828' },
  { href: '/purchase', icon: '⇩', tip: 'Purchase (F3)', bg: '#e9effb', color: '#2c5bb8' },
  { href: '/pos', icon: '▦', tip: 'POS (F4)', bg: '#fdf1df', color: '#c77700' },
  { href: '/receipt', icon: '≡', tip: 'Receipt (F5)', bg: '#e6f4ef', color: '#12806f' },
  { href: '/payment', icon: '⊕', tip: 'Payment (F6)', bg: '#eceefe', color: '#4848c4' },
  { href: '/masters/items', icon: '▣', tip: 'Items', bg: '#f3e9fb', color: '#7b2fb5' },
  { href: '/masters/parties', icon: '◉', tip: 'Parties', bg: '#fbe9f6', color: '#b5179e' },
  { href: '/reports/ledger', icon: '☰', tip: 'Ledger (F7)', bg: '#e6f4ef', color: '#12806f' },
  { href: '/reports/stock', icon: '⊟', tip: 'Stock (F8)', bg: '#eef0f3', color: '#444' },
  { href: '/reports/gst', icon: '▲', tip: 'GST (F9)', bg: '#e9ecf3', color: '#1f2a44' },
  { href: '/insights', icon: '✦', tip: "Owner's Desk", bg: '#fdf6e3', color: '#a06b00' },
];

const KEYS: Record<string, string> = { F2: '/sale', F3: '/purchase', F4: '/pos', F5: '/receipt', F6: '/payment', F7: '/reports/ledger', F8: '/reports/stock', F9: '/reports/gst' };

export default function Shell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [company, setCompany] = useState<any>(null);
  const [now, setNow] = useState<Date | null>(null);
  const [search, setSearch] = useState(false);

  useEffect(() => {
    if (!getToken()) { router.replace('/login'); return; }
    setUser(getUser());
    api('/company').then(setCompany).catch(() => {});
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(t);
  }, [router]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearch(true); return; }
      if (KEYS[e.key] && !e.ctrlKey && !e.altKey) { e.preventDefault(); router.push(KEYS[e.key]); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [router]);

  if (!user) return <ToastHost />;
  const fyYear = company?.fy_start ? Number(company.fy_start.slice(0, 4)) : null;

  return (
    <div className="shell">
      <header className="topbar no-print">
        <Link href="/" className="logo"><div className="logo-box">{APP_SHORT}</div>{APP_NAME}</Link>
        <div className="company-chip">{company?.name || '…'} {fyYear ? `• FY ${fyYear}-${String(fyYear + 1).slice(2)}` : ''}</div>
        <div className="search-box" onClick={() => setSearch(true)}>⌕ Search party, item, bill or action… <kbd>Ctrl+K</kbd></div>
        <div className="clock">
          <b>{now?.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</b><br />
          <small>{now?.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}</small>
        </div>
        <button className="user-btn" onClick={logout} title="Log out">{user.full_name || user.username} ({user.role}) ⎋</button>
      </header>
      <nav className="menubar no-print">
        {MENUS.map((m) => (
          <div className="menu" key={m.title}>
            <span>{m.title}</span>
            <div className="menu-drop">
              {m.items.filter((i) => i === 'sep' || !i.admin || user.role === 'admin').map((i, k) => (i === 'sep' ? <hr key={k} />
                : i.key === 'logout' ? <button key={k} onClick={logout}>{i.label}</button>
                  : <Link key={k} href={i.href!} onClick={(e) => (e.currentTarget.closest('.menu-drop') as HTMLElement)?.blur()}>{i.label}{i.key && <small>{i.key}</small>}</Link>))}
            </div>
          </div>
        ))}
      </nav>
      <aside className="rail no-print">
        {RAIL.map((r) => (
          <Link key={r.href} href={r.href} className={path === r.href ? 'active' : ''} style={{ background: r.bg, color: r.color || '#12806f' }}>
            {r.icon}<span className="tip">{r.tip}</span>
          </Link>
        ))}
        <Link href="/sale" className="plus">＋<span className="tip">New Sale</span></Link>
      </aside>
      <main className="content">{children}</main>
      {search && <SearchPalette onClose={() => setSearch(false)} />}
      <ToastHost />
    </div>
  );
}

function SearchPalette({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [data, setData] = useState<{ parties: any[]; items: any[]; bills: any[] }>({ parties: [], items: [], bills: [] });
  const [hi, setHi] = useState(0);

  useEffect(() => {
    Promise.all([api('/parties'), api('/items'), api('/vouchers?vtype=sale,purchase,sale_return,purchase_return,receipt,payment')])
      .then(([parties, items, bills]) => setData({ parties, items, bills: bills.filter((b: any) => !b.parent_id).reverse() }));
  }, []);

  const actions = MENUS.flatMap((m) => m.items).filter((i): i is { label: string; href: string } => i !== 'sep' && !!i.href);
  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    const out: { label: string; sub: string; href: string }[] = [];
    const has = (x: string) => !s || (x || '').toLowerCase().includes(s);
    actions.filter((a) => has(a.label)).slice(0, 6).forEach((a) => out.push({ label: a.label, sub: 'Open screen', href: a.href }));
    if (s) {
      data.parties.filter((p) => has(p.name) || has(p.mobile)).slice(0, 6).forEach((p) => out.push({ label: p.name, sub: 'Ledger', href: `/reports/ledger?party_id=${p.id}` }));
      data.items.filter((i) => has(i.name) || i.barcode === q.trim()).slice(0, 6).forEach((i) => out.push({ label: i.name, sub: `Item · Sale ₹${i.sale_price}`, href: `/masters/items?edit=${i.id}` }));
      data.bills.filter((b) => has(b.number) || has(b.party_name)).slice(0, 8).forEach((b) => out.push({ label: `${b.number} · ${b.party_name}`, sub: `${VTYPE_LABEL[b.vtype]} · ₹${b.total}`, href: voucherPath(b) }));
    }
    return out;
  }, [q, data]); // eslint-disable-line

  const go = (h: string) => { onClose(); router.push(h); };
  return (
    <Modal title="SEARCH" onClose={onClose} white width={640}>
      <input className="in" style={{ width: '100%', height: 36 }} autoFocus placeholder="Type party, item, bill no. or screen name…" value={q}
        onChange={(e) => { setQ(e.target.value); setHi(0); }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setHi((h) => Math.min(h + 1, results.length - 1)); }
          if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)); }
          if (e.key === 'Enter' && results[hi]) go(results[hi].href);
        }} />
      <div style={{ maxHeight: 380, overflow: 'auto', marginTop: 8 }}>
        {results.map((r, i) => (
          <div key={i} onMouseDown={() => go(r.href)} onMouseEnter={() => setHi(i)}
            style={{ padding: '8px 10px', display: 'flex', justifyContent: 'space-between', background: i === hi ? '#0b78d6' : undefined, color: i === hi ? '#fff' : undefined, cursor: 'pointer' }}>
            <b>{r.label}</b><small>{r.sub}</small>
          </div>
        ))}
        {!results.length && <div className="empty">Nothing found</div>}
      </div>
    </Modal>
  );
}
