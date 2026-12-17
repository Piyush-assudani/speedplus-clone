'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { api, qs } from '@/lib/api';
import { toast } from '@/lib/toast';
import { amountInWords, dmy, fix2, todayISO, weekday } from '@/lib/format';
import Picker from './Picker';
import { PartyModal } from './MasterModals';

export default function CashVoucher({ vtype }: { vtype: 'receipt' | 'payment' }) {
  const router = useRouter();
  const params = useSearchParams();
  const [parties, setParties] = useState<any[]>([]);
  const [accounts, setAccounts] = useState<any[]>([]);
  const [list, setList] = useState<any[]>([]);
  const [id, setId] = useState<number | null>(null);
  const [parentId, setParentId] = useState<number | null>(null);
  const [f, setF] = useState<any>({ date: todayISO(), number: '', party: null, account_id: '', mode: 'cash', amount: '', ref_no: '', narration: '' });
  const [modal, setModal] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const partyRef = useRef<any>(null);
  const amtRef = useRef<HTMLInputElement>(null);
  const title = vtype === 'receipt' ? 'Receipt' : 'Payment';

  const load = async () => {
    const [p, l] = await Promise.all([api('/parties?with_balance=1'), api(`/vouchers${qs({ vtype })}`)]);
    setParties(p);
    setAccounts(p.filter((x: any) => x.type === 'cash' || x.type === 'bank'));
    setList(l.reverse());
    return p;
  };
  const fresh = async (plist?: any[]) => {
    const pl = plist || accounts;
    const n = await api(`/vouchers/next-number${qs({ vtype })}`);
    const cash = (pl || []).find((a: any) => a.type === 'cash');
    setId(null); setParentId(null);
    setF({ date: todayISO(), number: n.number, party: null, account_id: cash?.id || '', mode: 'cash', amount: '', ref_no: '', narration: '' });
    setTimeout(() => partyRef.current?.focus(), 30);
  };
  const open = async (vid: number, plist?: any[]) => {
    const v = await api(`/vouchers/${vid}`);
    const pl = plist || parties;
    setId(v.id); setParentId(v.parent_id);
    setF({ date: v.date, number: v.number, party: pl.find((p: any) => p.id === v.party_id), account_id: v.account_id, mode: v.mode || 'cash', amount: String(v.total), ref_no: v.ref_no, narration: v.narration });
    router.replace(`${window.location.pathname}?id=${v.id}`, { scroll: false });
  };
  useEffect(() => {
    (async () => {
      const p = await load();
      const accs = p.filter((x: any) => x.type === 'cash' || x.type === 'bank');
      const pid = params.get('party_id');
      if (params.get('id')) await open(Number(params.get('id')), p);
      else {
        await fresh(accs);
        if (pid) setF((x: any) => ({ ...x, party: p.find((q: any) => q.id === Number(pid)) }));
      }
    })();
  }, []); // eslint-disable-line

  const save = async (print = false) => {
    if (parentId) { toast('This entry was made by a POS bill. Change the bill instead.', 'err'); return; }
    if (!f.party) { toast('Select account name', 'err'); return; }
    setBusy(true);
    try {
      const body = { vtype, date: f.date, number: f.number, party_id: f.party.id, account_id: Number(f.account_id), mode: f.mode, amount: Number(f.amount), ref_no: f.ref_no, narration: f.narration };
      const v = id ? await api(`/vouchers/${id}`, { method: 'PUT', body }) : await api('/vouchers', { method: 'POST', body });
      toast(`${title} ${v.number} saved`, 'ok');
      if (print) window.open(`/print/${v.id}`, '_blank');
      const p = await load();
      router.replace(window.location.pathname);
      await fresh(p.filter((x: any) => x.type === 'cash' || x.type === 'bank'));
    } catch (e: any) { toast(e.message, 'err'); } finally { setBusy(false); }
  };
  const del = async () => {
    if (!id) return fresh();
    if (!confirm(`Delete ${title} ${f.number}?`)) return;
    try { await api(`/vouchers/${id}`, { method: 'DELETE' }); toast('Deleted', 'ok'); await load(); router.replace(window.location.pathname); fresh(); } catch (e: any) { toast(e.message, 'err'); }
  };
  const nav = async (dir: string) => {
    const r = await api(`/vouchers/nav${qs({ vtype, dir, id: id || '' })}`);
    if (r.id) open(r.id); else if (dir === 'next') fresh(); else toast('No more entries');
  };
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (modal) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); }
      if (e.key === 'Escape') router.push('/');
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  const bal = f.party?.balance;
  const partyOpts = parties.filter((p) => p.id !== Number(f.account_id));

  return (
    <div className="win">
      <div className="win-head">
        <div className="win-title">{title}</div>
        <div className="fld"><label>Date <small>({weekday(f.date)})</small></label><input type="date" className="in" value={f.date} onChange={set('date')} /></div>
        <div className="fld"><label>No.</label><input className="in" style={{ width: 130 }} value={f.number} onChange={set('number')} /></div>
        <div className="navbtns" style={{ marginLeft: 'auto' }}>
          {['first', 'prev', 'next', 'last'].map((d, i) => <button key={d} className="cbtn" onClick={() => nav(d)}>{['<<', '<', '>', '>>'][i]}</button>)}
        </div>
      </div>
      <div style={{ padding: '18px 24px', display: 'grid', gridTemplateColumns: '190px 520px 1fr', gap: '12px 14px', alignItems: 'center', background: '#f2f2f2', borderBottom: '1px solid #ccc' }}>
        <b>{vtype === 'receipt' ? 'Received From' : 'Paid To'}</b>
        <div className="row">
          <Picker ref={partyRef} width={460} listWidth={560} options={partyOpts} value={f.party} label={(p: any) => p.name}
            cols={[{ key: 'name', label: 'Account' }, { key: 'type', label: 'Group' }, { key: 'balance', label: 'Balance', r: true, render: (p: any) => `${fix2(Math.abs(p.balance))} ${p.balance >= 0 ? 'Dr' : 'Cr'}` }]}
            onPick={(p) => { setF({ ...f, party: p }); setTimeout(() => amtRef.current?.focus(), 10); }}
            onAddNew={(t) => setModal({ name: t })} />
          <button className="ibtn" onClick={() => setModal({})}>+</button>
        </div>
        <span style={{ fontWeight: 600 }}>{f.party && <>Balance: <span style={{ color: bal >= 0 ? '#c62828' : '#138a2f' }}>{fix2(Math.abs(bal))} {bal >= 0 ? 'Dr' : 'Cr'}</span> {f.party.type && <small style={{ color: '#666' }}>({f.party.type})</small>}</>}</span>

        <b>Amount (₹)</b>
        <input ref={amtRef} className="in num" style={{ width: 200, height: 32, fontSize: 18 }} value={f.amount} onChange={set('amount')} onKeyDown={(e) => e.key === 'Enter' && (document.getElementById('nar') as HTMLInputElement)?.focus()} />
        <span style={{ color: '#555', fontStyle: 'italic' }}>{Number(f.amount) > 0 ? amountInWords(Number(f.amount)) : ''}</span>

        <b>{vtype === 'receipt' ? 'Deposited In' : 'Paid From'}</b>
        <div className="row">
          <select className="sel" style={{ width: 280 }} value={f.account_id} onChange={(e) => setF({ ...f, account_id: e.target.value, mode: accounts.find((a) => a.id === Number(e.target.value))?.type === 'cash' ? 'cash' : f.mode === 'cash' ? 'upi' : f.mode })}>
            {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
          <select className="sel" value={f.mode} onChange={set('mode')}>
            {['cash', 'upi', 'neft', 'imps', 'cheque', 'card'].map((m) => <option key={m} value={m}>{m.toUpperCase()}</option>)}
          </select>
        </div>
        <span />

        <b>Ref. / Cheque No.</b><input className="in" style={{ width: 280 }} value={f.ref_no} onChange={set('ref_no')} /><span />
        <b>Narration</b><input id="nar" className="in" value={f.narration} onChange={set('narration')} onKeyDown={(e) => e.key === 'Enter' && save()} /><span />
      </div>
      {parentId && <div className="info-strip">This entry was made by a POS bill (payment options). Open the bill to change it.</div>}
      <div className="grid-wrap">
        <table className="grid">
          <thead><tr><th>Date</th><th>No.</th><th>Account</th><th>{vtype === 'receipt' ? 'Deposited In' : 'Paid From'}</th><th>Mode</th><th>Narration</th><th className="r">Amount</th></tr></thead>
          <tbody>
            {list.map((v) => (
              <tr key={v.id} className={v.id === id ? 'sel' : ''} onClick={() => open(v.id)}>
                <td>{dmy(v.date)}</td><td>{v.number}</td><td>{v.party_name}</td><td>{v.account_name}</td><td>{(v.mode || '').toUpperCase()}</td><td>{v.narration}</td><td className="r">{fix2(v.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="actions">
        <button className="cbtn" onClick={del} style={{ color: id ? '#c62828' : undefined }}>{id ? 'Delete' : 'Clear'}</button>
        <button className="cbtn" onClick={() => { router.replace(window.location.pathname); fresh(); }}>New</button>
        <div className="spacer" />
        <button className="cbtn" disabled={busy} onClick={() => save()}>Save</button>
        <button className="cbtn" disabled={busy} onClick={() => (id ? window.open(`/print/${id}`, '_blank') : save(true))}>Print</button>
        <button className="cbtn" onClick={() => router.push('/')}>Close</button>
      </div>
      {modal && <PartyModal initialName={modal.name} defaultType={vtype === 'payment' ? 'supplier' : 'customer'} onClose={() => setModal(null)}
        onSaved={async (p) => { setModal(null); const pl = await load(); setF({ ...f, party: pl.find((x: any) => x.id === p.id) }); }} />}
    </div>
  );
}
