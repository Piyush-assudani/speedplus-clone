'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { api, qs } from '@/lib/api';
import { toast } from '@/lib/toast';
import { addDaysISO, dmy, fix2, inr, r2, todayISO, weekday } from '@/lib/format';
import Picker from './Picker';
import Modal from './Modal';
import { ItemModal, PartyModal } from './MasterModals';

type VType = 'sale' | 'purchase' | 'sale_return' | 'purchase_return';
type Line = { item_id: number; item_name: string; unit: string; hsn: string; qty: number; free: number; rate: number; disc_pct: number; disc_amt: number; tax_rate: number; mrp: number };

const TITLES: Record<VType, string> = { sale: 'Sale', purchase: 'Purchase', sale_return: 'Sale Return', purchase_return: 'Purchase Return' };
const isSaleSide = (v: VType) => v === 'sale' || v === 'sale_return';

function calcLine(l: Line) {
  const basic = r2(l.qty * l.rate);
  const disc = l.disc_pct ? r2((basic * l.disc_pct) / 100) : r2(l.disc_amt);
  const taxable = r2(basic - disc);
  const tax = r2((taxable * l.tax_rate) / 100);
  return { basic, disc, taxable, tax, total: r2(taxable + tax) };
}

const emptyEntry = { item: null as any, qty: '', free: '', rate: '', disc_pct: '', disc_amt: '' };

export default function InvoiceForm({ vtype, pos = false }: { vtype: VType; pos?: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const urlId = params.get('id');
  const saleSide = isSaleSide(vtype);

  const [items, setItems] = useState<any[]>([]);
  const [parties, setParties] = useState<any[]>([]);
  const [banks, setBanks] = useState<any[]>([]);
  const [company, setCompany] = useState<any>(null);

  const [id, setId] = useState<number | null>(null);
  const [date, setDate] = useState(todayISO());
  const [terms, setTerms] = useState(pos ? 'cash' : 'credit');
  const [party, setParty] = useState<any>(null);
  const [number, setNumber] = useState('');
  const [dueDate, setDueDate] = useState(todayISO());
  const [mobile, setMobile] = useState('');
  const [lines, setLines] = useState<Line[]>([]);
  const [entry, setEntry] = useState<any>(emptyEntry);
  const [editIdx, setEditIdx] = useState<number | null>(null);
  const [sel, setSel] = useState<number | null>(null);
  const [charges, setCharges] = useState('');
  const [addDisc, setAddDisc] = useState('');
  const [narration, setNarration] = useState('');
  const [tab, setTab] = useState<'items' | 'charges'>('items');
  const [tendered, setTendered] = useState('');
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [modal, setModal] = useState<null | { kind: 'item' | 'party' | 'pay' | 'history' | 'hold'; data?: any }>(null);
  const [savedPayment, setSavedPayment] = useState<any>(null);
  const [heldList, setHeldList] = useState<any[]>([]);

  const itemRef = useRef<any>(null);
  const partyRef = useRef<any>(null);
  const qtyRef = useRef<HTMLInputElement>(null);
  const entryRefs = useRef<(HTMLInputElement | null)[]>([]);

  const loadMasters = useCallback(async () => {
    const types = saleSide ? 'customer,cash' : 'supplier,cash';
    const [it, pa, bk, co] = await Promise.all([
      api('/items?with_stock=1'), api(`/parties${qs({ type: types, with_balance: 1 })}`), api('/parties?type=bank,cash'), api('/company'),
    ]);
    setItems(it); setParties(pa); setBanks(bk); setCompany(co);
    return { it, pa };
  }, [saleSide]);

  const resetNew = useCallback(async (pa?: any[]) => {
    setId(null); setLines([]); setEntry(emptyEntry); setEditIdx(null); setSel(null); setCharges(''); setAddDisc(''); setNarration('');
    setTendered(''); setMobile(''); setDate(todayISO()); setDirty(false); setSavedPayment(null); setTab('items');
    const plist = pa || parties;
    const cash = plist.find((p) => p.type === 'cash');
    if (pos) { setParty(cash || null); setTerms('cash'); } else { setParty(null); setTerms('credit'); }
    setDueDate(todayISO());
    if (vtype === 'purchase') setNumber('');
    else {
      const n = await api(`/vouchers/next-number${qs({ vtype, is_pos: pos ? 1 : 0 })}`);
      setNumber(n.number);
    }
    setTimeout(() => (pos ? itemRef.current?.focus() : partyRef.current?.focus()), 50);
  }, [parties, pos, vtype]);

  const loadVoucher = useCallback(async (vid: number, plist?: any[]) => {
    try {
      const v = await api(`/vouchers/${vid}`);
      if (v.vtype !== vtype) { toast('That entry is of a different type', 'err'); return; }
      setId(v.id); setDate(v.date); setTerms(v.terms || 'credit'); setNumber(v.number); setDueDate(v.due_date || v.date);
      setMobile(v.customer_mobile || ''); setNarration(v.narration || ''); setCharges(v.charges ? String(v.charges) : '');
      setAddDisc(v.add_discount ? String(r2(v.add_discount - (v.points_redeemed || 0) * (company?.point_value || 1))) : '');
      const pl = plist || parties;
      setParty(pl.find((p) => p.id === v.party_id) || { id: v.party_id, name: v.party_name, type: v.party_type });
      setLines(v.lines.map((l: any) => ({ item_id: l.item_id, item_name: l.item_name, unit: l.unit, hsn: l.hsn, qty: l.qty, free: l.free, rate: l.rate, disc_pct: l.disc_pct, disc_amt: l.disc_amt, tax_rate: l.tax_rate, mrp: l.mrp })));
      setSavedPayment(v.payment);
      setEntry(emptyEntry); setEditIdx(null); setSel(null); setDirty(false); setTendered('');
      router.replace(`${window.location.pathname}?id=${v.id}`, { scroll: false });
    } catch (e: any) { toast(e.message, 'err'); }
  }, [vtype, parties, router, company]);

  const loadHeld = useCallback(async () => {
    if (!pos) return [];
    const list = await api<any[]>(`/held-bills${qs({ vtype, is_pos: 1 })}`);
    setHeldList(list);
    return list;
  }, [pos, vtype]);

  useEffect(() => {
    (async () => {
      const { pa } = await loadMasters();
      if (pos) loadHeld().catch(() => {});
      if (urlId) await loadVoucher(Number(urlId), pa);
      else await resetNew(pa);
    })();
  }, []); // eslint-disable-line

  // ---------- derived ----------
  const calc = useMemo(() => lines.map(calcLine), [lines]);
  const totals = useMemo(() => {
    const t = calc.reduce((a, c, i) => ({
      qty: a.qty + lines[i].qty, free: a.free + lines[i].free, basic: a.basic + c.basic, disc: a.disc + c.disc,
      taxable: a.taxable + c.taxable, tax: a.tax + c.tax, mrp: a.mrp + lines[i].mrp * lines[i].qty,
    }), { qty: 0, free: 0, basic: 0, disc: 0, taxable: 0, tax: 0, mrp: 0 });
    const netValue = r2(t.taxable + t.tax);
    const net = netValue + (Number(charges) || 0) - (Number(addDisc) || 0);
    const total = Math.round(net);
    return { ...t, netValue, roundOff: r2(total - net), total };
  }, [calc, lines, charges, addDisc]);

  const entryCalc = useMemo(() => {
    if (!entry.item) return null;
    return calcLine({ ...entry, qty: Number(entry.qty) || (pos ? 1 : 0), rate: Number(entry.rate) || 0, disc_pct: Number(entry.disc_pct) || 0, disc_amt: Number(entry.disc_amt) || 0, tax_rate: entry.item.gst_rate } as any);
  }, [entry]);

  const stockOf = (itemId: number) => {
    const it = items.find((i) => i.id === itemId);
    if (!it) return 0;
    // stock shown already includes this saved bill; adjust for lines in the screen when it's a new bill
    return it.stock;
  };

  // ---------- entry row ----------
  const pickItem = (it: any) => {
    if (!it) return;
    const rate = saleSide ? it.sale_price : it.purchase_price;
    if (pos) {
      // POS: scanning the same item again adds to its qty
      const idx = lines.findIndex((l) => l.item_id === it.id && editIdx === null);
      if (idx >= 0 && !entry.item) {
        const nl = [...lines];
        nl[idx] = { ...nl[idx], qty: nl[idx].qty + 1 };
        setLines(nl); setSel(idx); setDirty(true);
        setTimeout(() => itemRef.current?.focus(), 10);
        return;
      }
    }
    setEntry({ item: it, qty: '', free: '', rate: String(rate), disc_pct: '', disc_amt: '' });
    qtyRef.current?.focus();
    setTimeout(() => { qtyRef.current?.focus(); qtyRef.current?.select(); }, 0);
  };

  const commitEntry = () => {
    if (!entry.item) { itemRef.current?.focus(); return; }
    const free = Number(entry.free) || 0;
    const qty = Number(entry.qty) || (pos && !free ? 1 : 0); // POS: blank qty means 1
    if (!qty && !free) { toast('Enter quantity', 'err'); qtyRef.current?.focus(); return; }
    const l: Line = {
      item_id: entry.item.id, item_name: entry.item.name, unit: entry.item.unit, hsn: entry.item.hsn, qty, free,
      rate: Number(entry.rate) || 0, disc_pct: Number(entry.disc_pct) || 0, disc_amt: Number(entry.disc_amt) || 0,
      tax_rate: Number(entry.item.gst_rate) || 0, mrp: Number(entry.item.mrp) || 0,
    };
    if (saleSide && vtype === 'sale' && qty > stockOf(l.item_id) && editIdx === null) toast(`Stock is only ${stockOf(l.item_id)} — bill saved anyway`, 'info');
    const nl = [...lines];
    if (editIdx !== null) nl.splice(editIdx, 0, l); else nl.push(l);
    setLines(nl); setEditIdx(null); setEntry(emptyEntry); setSel(null); setDirty(true);
    itemRef.current?.clear?.();
    itemRef.current?.focus();
    setTimeout(() => itemRef.current?.focus(), 0);
  };

  const editLine = (i: number) => {
    const l = lines[i];
    const it = items.find((x) => x.id === l.item_id) || { id: l.item_id, name: l.item_name, unit: l.unit, gst_rate: l.tax_rate, mrp: l.mrp };
    setEntry({ item: { ...it, gst_rate: l.tax_rate }, qty: String(l.qty), free: l.free ? String(l.free) : '', rate: String(l.rate), disc_pct: l.disc_pct ? String(l.disc_pct) : '', disc_amt: !l.disc_pct && l.disc_amt ? String(l.disc_amt) : '' });
    setLines(lines.filter((_, k) => k !== i)); setEditIdx(i); setSel(null); setDirty(true);
    setTimeout(() => { qtyRef.current?.focus(); qtyRef.current?.select(); }, 10);
  };
  const removeLine = (i: number) => { setLines(lines.filter((_, k) => k !== i)); setSel(null); setDirty(true); };

  const entryKey = (idx: number) => (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const next = entryRefs.current.slice(idx + 1).find((x) => x && !x.readOnly);
    if (next && !(pos && idx === 0)) { next.focus(); next.select(); } else commitEntry();
  };
  const setE = (k: string) => (e: any) => setEntry({ ...entry, [k]: e.target.value, ...(k === 'disc_pct' ? { disc_amt: '' } : k === 'disc_amt' ? { disc_pct: '' } : {}) });

  // ---------- save / delete / nav ----------
  const buildBody = (payment?: any) => ({
    vtype, is_pos: pos ? 1 : 0, date, party_id: party?.id, terms, due_date: dueDate, number, customer_mobile: mobile, narration,
    charges: Number(charges) || 0, add_discount: Number(addDisc) || 0, payment: payment ?? undefined,
    points_redeemed: payment?.points ? Number(payment.points) : 0,
    lines: lines.map((l) => ({ item_id: l.item_id, qty: l.qty, free: l.free, rate: l.rate, disc_pct: l.disc_pct, disc_amt: l.disc_amt, tax_rate: l.tax_rate, mrp: l.mrp })),
  });

  const doSave = async (payment?: any, andPrint = false) => {
    if (!party) { toast('Select party name', 'err'); partyRef.current?.focus(); return; }
    if (entry.item) { toast('Press Enter to add the item in the entry row first', 'err'); return; }
    if (!lines.length) { toast('Add at least one item', 'err'); itemRef.current?.focus(); return; }
    setBusy(true);
    try {
      const body = buildBody(payment);
      const v = id ? await api(`/vouchers/${id}`, { method: 'PUT', body }) : await api('/vouchers', { method: 'POST', body });
      toast(`${TITLES[vtype]} ${v.number} saved — ₹${inr(v.total, 2)}`, 'ok');
      if (andPrint) window.open(`/print/${v.id}${pos ? '?format=thermal' : ''}`, '_blank');
      setModal(null);
      const { pa } = await loadMasters();
      if (id) await loadVoucher(v.id, pa); else { router.replace(window.location.pathname, { scroll: false }); await resetNew(pa); }
    } catch (e: any) { toast(e.message, 'err'); } finally { setBusy(false); }
  };

  const save = (andPrint = false) => {
    if (pos && vtype === 'sale') {
      if (!lines.length) { toast('Add at least one item', 'err'); return; }
      setModal({ kind: 'pay', data: { andPrint } });
      return;
    }
    doSave(undefined, andPrint);
  };

  const del = async () => {
    if (!id) { resetNew(); return; }
    if (!confirm(`Delete ${TITLES[vtype]} ${number}? This cannot be undone.`)) return;
    try {
      await api(`/vouchers/${id}`, { method: 'DELETE' });
      toast('Deleted', 'ok');
      router.replace(window.location.pathname);
      const { pa } = await loadMasters();
      resetNew(pa);
    } catch (e: any) { toast(e.message, 'err'); }
  };

  const nav = async (dir: 'first' | 'prev' | 'next' | 'last') => {
    if (dirty && lines.length && !confirm('Leave this bill without saving?')) return;
    const r = await api(`/vouchers/nav${qs({ vtype, dir, id: id || '', is_pos: pos ? 1 : 0 })}`);
    if (r.id) loadVoucher(r.id);
    else if (dir === 'next') { router.replace(window.location.pathname); resetNew(); }
    else toast('No more bills', 'info');
  };

  const close = () => {
    if (dirty && lines.length && !confirm('Close without saving?')) return;
    router.push('/');
  };

  // keyboard
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (modal) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(false); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') { e.preventDefault(); save(true); }
      else if (e.key === 'F10') { e.preventDefault(); save(false); }
      else if (e.key === 'Escape') { e.preventDefault(); if (entry.item) { setEntry(emptyEntry); itemRef.current?.focus(); } else close(); }
      else if (e.key === 'Delete' && sel !== null && (document.activeElement as HTMLElement)?.tagName !== 'INPUT') { e.preventDefault(); removeLine(sel); }
      else if (e.key === 'PageUp' && e.altKey) { e.preventDefault(); nav('prev'); }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  // ---------- hold (POS, stored on server) ----------
  const hold = async () => {
    if (!lines.length) {
      try { await loadHeld(); } catch (e: any) { toast(e.message, 'err'); }
      setModal({ kind: 'hold' });
      return;
    }
    try {
      await api('/held-bills', { method: 'POST', body: { vtype, is_pos: pos ? 1 : 0, party, lines, mobile, total: totals.total } });
      const list = await loadHeld();
      toast(`Bill on hold (${list.length} held)`, 'ok');
      resetNew();
    } catch (e: any) { toast(e.message, 'err'); }
  };
  const recall = async (h: any) => {
    try {
      await api(`/held-bills/${h.id}`, { method: 'DELETE' });
      await loadHeld();
      setParty(h.party); setLines(h.lines); setMobile(h.mobile || ''); setDirty(true); setModal(null);
    } catch (e: any) { toast(e.message, 'err'); }
  };

  const partyCols = [
    { key: 'name', label: 'Party Name' },
    { key: 'mobile', label: 'Mobile' },
    { key: 'balance', label: 'Balance', r: true, render: (p: any) => (p.balance ? `${fix2(Math.abs(p.balance))} ${p.balance >= 0 ? 'Dr' : 'Cr'}` : '') },
  ];
  const itemCols = [
    { key: 'name', label: 'Item Name' },
    { key: 'stock', label: 'Stock', r: true, render: (i: any) => <span style={{ color: i.stock <= 0 ? '#c62828' : undefined }}>{i.stock}</span> },
    { key: 'mrp', label: 'MRP', r: true },
    { key: 'sale_price', label: saleSide ? 'S.P.' : 'P.P.', r: true, render: (i: any) => (saleSide ? i.sale_price : i.purchase_price) },
    { key: 'gst_rate', label: 'GST%', r: true },
  ];

  const ent = entry.item;
  const title = pos ? 'POS' : TITLES[vtype];
  let ri = 0;
  const reg = () => { const i = ri++; return (el: HTMLInputElement | null) => { entryRefs.current[i] = el; }; };
  const qtyReg = reg();

  return (
    <div className="win">
      {/* ---------- header ---------- */}
      <div className="win-head">
        <div className="win-title">{title}</div>
        <div className="fld"><label>Date <small>({weekday(date)})</small></label>
          <input type="date" className="in" style={{ width: 150 }} value={date} onChange={(e) => { setDate(e.target.value); setDirty(true); if (party?.credit_days) setDueDate(addDaysISO(e.target.value, party.credit_days)); }} />
        </div>
        {pos ? (
          <>
            <div className="fld"><label>Customer&apos;s Name</label>
              <div className="row">
                <Picker ref={partyRef} width={340} listWidth={480} options={parties} value={party} label={(p: any) => p.name} cols={partyCols}
                  onPick={(p) => { setParty(p); setDirty(true); if (p?.mobile) setMobile(p.mobile); itemRef.current?.focus(); }}
                  onAddNew={(t) => setModal({ kind: 'party', data: { name: t } })} />
                <button className="ibtn" title="New customer" onClick={() => setModal({ kind: 'party', data: {} })}>+</button>
                <button className="ibtn edit" title="Edit customer" onClick={() => party && setModal({ kind: 'party', data: { party } })}>✎</button>
              </div>
            </div>
            <div className="fld"><label>Sale Type</label>
              <select className="sel" style={{ width: 120 }} value={terms} onChange={(e) => setTerms(e.target.value)}><option value="cash">Sales</option><option value="credit">Credit Sales</option></select>
            </div>
            <div className="fld"><label>Bill No.</label><input className="in" style={{ width: 120 }} value={number} onChange={(e) => setNumber(e.target.value)} /></div>
            <div className="fld"><label>Customer&apos;s Mobile No.</label><input className="in" style={{ width: 170 }} value={mobile} onChange={(e) => setMobile(e.target.value)} /></div>
          </>
        ) : (
          <div className="fld"><label>Terms</label>
            <select className="sel" style={{ width: 140 }} value={terms} onChange={(e) => { setTerms(e.target.value); setDirty(true); }}><option value="credit">Credit</option><option value="cash">Cash</option></select>
          </div>
        )}
      </div>

      {!pos && (
        <div className="subbar">
          <div className="fld"><label>Party Name</label>
            <div className="row">
              <Picker ref={partyRef} width={520} listWidth={600} options={parties} value={party} label={(p: any) => p.name} cols={partyCols} autoFocus={!urlId}
                onPick={(p) => {
                  setParty(p); setDirty(true);
                  if (p) { setTerms(p.type === 'cash' ? 'cash' : 'credit'); setDueDate(addDaysISO(date, p.credit_days || 0)); }
                  if (vtype === 'purchase') (document.getElementById('billno') as HTMLInputElement)?.focus(); else itemRef.current?.focus();
                }}
                onAddNew={(t) => setModal({ kind: 'party', data: { name: t } })} />
              <button className="ibtn" title="New party" onClick={() => setModal({ kind: 'party', data: {} })}>+</button>
              <button className="ibtn edit" title="Edit party" onClick={() => party && setModal({ kind: 'party', data: { party } })}>✎</button>
            </div>
          </div>
          <div style={{ fontSize: 12, color: '#555', fontWeight: 600, paddingBottom: 4, minWidth: 150 }}>
            {party && party.balance !== undefined && <>Bal: <span style={{ color: party.balance >= 0 ? '#c62828' : '#138a2f' }}>{fix2(Math.abs(party.balance))} {party.balance >= 0 ? 'Dr' : 'Cr'}</span><br /></>}
            {party?.gstin && <>GSTIN: {party.gstin}</>}
          </div>
          <div className="fld" style={{ marginLeft: 'auto' }}><label style={{ justifyContent: 'center' }}>{vtype === 'purchase' ? 'Supplier Bill No.' : 'No.'}</label>
            <input id="billno" className="in" style={{ width: 190 }} value={number} onChange={(e) => { setNumber(e.target.value); setDirty(true); }}
              onKeyDown={(e) => { if (e.key === 'Enter') itemRef.current?.focus(); }} />
          </div>
          <div className="fld"><label>Due Date</label><input type="date" className="in" style={{ width: 150 }} value={dueDate} onChange={(e) => setDueDate(e.target.value)} /></div>
        </div>
      )}

      {!pos && (
        <div className="tabs">
          <button className={`tab ${tab === 'items' ? 'on' : ''}`} onClick={() => setTab('items')}>Items</button>
          <button className={`tab ${tab === 'charges' ? 'on' : ''}`} onClick={() => setTab('charges')}>Charges</button>
          <div className="navbtns">
            <button className="cbtn" title="First" onClick={() => nav('first')}>{'<<'}</button>
            <button className="cbtn" title="Previous" onClick={() => nav('prev')}>{'<'}</button>
            <button className="cbtn" title="Next" onClick={() => nav('next')}>{'>'}</button>
            <button className="cbtn" title="Last" onClick={() => nav('last')}>{'>>'}</button>
          </div>
        </div>
      )}

      {/* ---------- info strip ---------- */}
      <div className="info-strip">
        {ent ? (
          <>
            <span>{ent.gst_rate}%</span>
            <span>Stock = {fix2(ent.stock ?? 0)}</span>
            <span>MRP = {fix2(ent.mrp)}</span>
            <span>S.P. = {fix2(ent.sale_price)}</span>
            <span>P.P. = {fix2(ent.purchase_price)}</span>
            <span>Min = {fix2(ent.min_qty)}</span>
            <span>HSN {ent.hsn || 'N.A.'}</span>
          </>
        ) : <span style={{ color: '#888' }}>{editIdx !== null ? 'Editing line — press Enter to put it back' : 'Type item name or scan barcode. Enter = next box. Ctrl+S = Save, Ctrl+P = Save & Print, Esc = Close. Click a row to edit, Delete to remove.'}</span>}
      </div>

      {/* ---------- entry row / charges tab ---------- */}
      {tab === 'items' || pos ? (
        <div className="entry" style={{ gridTemplateColumns: pos ? '3fr 64px 1fr 1fr 1.2fr 1fr 1.2fr 1.1fr 1.2fr' : '3fr 64px 1fr 0.8fr 1fr 0.8fr 1.2fr 0.8fr 1.1fr 1fr 1.2fr' }}>
          <label>{pos ? 'Item / Barcode' : 'Item Name'}</label><label />
          <label>Qty</label>
          {!pos && <label>Free</label>}
          <label>{pos ? 'Price' : 'Rate'}</label>
          {!pos && <label>Per</label>}
          <label>Basic Amt</label>
          <label>{pos ? 'Discount(%)' : 'Dis. %'}</label>
          <label>Discount Amt</label>
          <label>Tax Amt.</label>
          <label>{pos ? 'Amount' : 'Net Value'}</label>

          <Picker ref={itemRef} options={items} value={null} label={(i: any) => i.name} cols={itemCols} listWidth={620}
            match={(i: any, q) => i.name.toLowerCase().includes(q) || (i.barcode && i.barcode.includes(q)) || (i.hsn || '').startsWith(q)}
            exact={(i: any, q) => !!i.barcode && i.barcode === q}
            onPick={pickItem}
            onEnterEmpty={() => (lines.length ? save(false) : undefined)}
            onAddNew={(t) => setModal({ kind: 'item', data: { name: t } })} />
          <div className="row" style={{ gap: 2 }}>
            <button className="ibtn" title="New item" onClick={() => setModal({ kind: 'item', data: {} })}>+</button>
            <button className="ibtn edit" title="Edit item" onClick={() => ent && setModal({ kind: 'item', data: { item: ent } })}>✎</button>
          </div>
          <input ref={(el) => { qtyRef.current = el; qtyReg(el); }} className="in num" placeholder={pos && ent ? '1' : ''} value={entry.qty} onChange={setE('qty')} onKeyDown={entryKey(0)} />
          {!pos && <input ref={reg()} className="in num" value={entry.free} onChange={setE('free')} onKeyDown={entryKey(1)} />}
          <input ref={reg()} className="in num" value={entry.rate} onChange={setE('rate')} onKeyDown={entryKey(pos ? 1 : 2)} />
          {!pos && <input className="in ro" readOnly tabIndex={-1} value={ent?.unit || ''} />}
          <input className="in num ro" readOnly tabIndex={-1} value={entryCalc ? fix2(entryCalc.basic) : ''} />
          <input ref={reg()} className="in num" value={entry.disc_pct} onChange={setE('disc_pct')} onKeyDown={entryKey(pos ? 2 : 3)} />
          <input ref={reg()} className="in num" value={entry.disc_amt || (entryCalc && entry.disc_pct ? fix2(entryCalc.disc) : '')} onChange={setE('disc_amt')} onKeyDown={entryKey(pos ? 3 : 4)} />
          <input className="in num ro" readOnly tabIndex={-1} value={entryCalc ? fix2(entryCalc.tax) : ''} />
          <input className="in num ro" readOnly tabIndex={-1} value={entryCalc ? fix2(entryCalc.total) : ''} />
        </div>
      ) : (
        <div className="subbar" style={{ background: '#fff', borderBottom: 0, padding: '8px 10px' }}>
          <div className="fld"><label>Freight / Other Charges (+)</label><input className="in num" style={{ width: 160 }} value={charges} onChange={(e) => { setCharges(e.target.value); setDirty(true); }} /></div>
          <div className="fld"><label>Additional Discount (-)</label><input className="in num" style={{ width: 160 }} value={addDisc} onChange={(e) => { setAddDisc(e.target.value); setDirty(true); }} /></div>
          <div className="fld" style={{ flex: 1 }}><label>Narration</label><input className="in" style={{ width: '100%' }} value={narration} onChange={(e) => { setNarration(e.target.value); setDirty(true); }} /></div>
        </div>
      )}

      {/* ---------- grid ---------- */}
      <div className="grid-wrap">
        <table className="grid">
          <thead>
            <tr>
              <th style={{ width: 40 }}>Sr.</th><th>{pos ? 'Item' : 'Item Name'}</th>{!pos && <th>HSN</th>}<th className="r">Qty</th>{!pos && <th className="r">Free</th>}
              <th className="r">{pos ? 'Price' : 'Price'}</th>{!pos && <th>Per</th>}<th className="r">Basic Amt.</th><th className="r">Dis.(%)</th><th className="r">Discount</th>
              <th className="r">Taxable</th><th className="r">Tax(%)</th><th className="r">Tax</th><th className="r">Net Value</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l, i) => (
              <tr key={i} className={sel === i ? 'sel' : ''} onClick={() => setSel(i)} onDoubleClick={() => editLine(i)}>
                <td>{i + 1}</td><td>{l.item_name}</td>{!pos && <td>{l.hsn}</td>}<td className="r">{l.qty}</td>{!pos && <td className="r">{l.free}</td>}
                <td className="r">{fix2(l.rate)}</td>{!pos && <td>{l.unit}</td>}<td className="r">{fix2(calc[i].basic)}</td><td className="r">{fix2(l.disc_pct)}</td>
                <td className="r">{fix2(calc[i].disc)}</td><td className="r">{fix2(calc[i].taxable)}</td><td className="r">{l.tax_rate}</td><td className="r">{fix2(calc[i].tax)}</td>
                <td className="r">{fix2(calc[i].total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {sel !== null && (
          <div style={{ position: 'absolute', right: 10, bottom: 8, display: 'flex', gap: 6 }}>
            <button className="cbtn" onClick={() => editLine(sel)}>Edit Line</button>
            <button className="cbtn" style={{ color: '#c62828' }} onClick={() => removeLine(sel)}>Remove Line</button>
          </div>
        )}
      </div>

      {/* ---------- totals ---------- */}
      {pos ? (
        <div className="totals">
          <div><small>Items</small><b>{lines.length}</b></div>
          <div><small>Qty</small><b>{r2(totals.qty)}</b></div>
          <div><small>Basic Amt.</small><b>{fix2(totals.basic)}</b></div>
          <div><small>Discount</small><b>{fix2(totals.disc)}</b></div>
          <div><small>Tax Amt</small><b>{fix2(totals.tax)}</b></div>
          <div><small>Total Amt.</small><b>{fix2(totals.netValue)}</b></div>
          <div><small>C.D. Amt.</small><input className="in" value={addDisc} onChange={(e) => { setAddDisc(e.target.value); setDirty(true); }} /></div>
          <div className="big"><small>Net Bill Amt.</small><b>{fix2(totals.total)}</b></div>
          <div><small>Cash Tendered</small><input className="in" value={tendered} onChange={(e) => setTendered(e.target.value)} /></div>
          <div className="big"><small>Change</small><b>{fix2(tendered ? Number(tendered) - totals.total : 0)}</b></div>
        </div>
      ) : (
        <div className="totals">
          <div><small>#</small><b>{lines.length}</b></div>
          <div><small>Qty</small><b>{r2(totals.qty)}</b></div>
          <div><small>Free</small><b>{r2(totals.free)}</b></div>
          <div><small>Basic Amt</small><b>{fix2(totals.basic)}</b></div>
          <div><small>Discount</small><b>{fix2(totals.disc)}</b></div>
          <div><small>Ad. Disc.</small><b>{fix2(Number(addDisc) || 0)}</b></div>
          <div><small>Taxable</small><b>{fix2(totals.taxable)}</b></div>
          <div><small>Tax Amt.</small><b>{fix2(totals.tax)}</b></div>
          <div><small>Net Value</small><b>{fix2(totals.netValue)}</b></div>
          <div><small>Charges</small><b>{fix2(Number(charges) || 0)}</b></div>
          <div><small>R.O.</small><b>{fix2(totals.roundOff)}</b></div>
          <div className="big"><small>Net Bill Amt.</small><b>{fix2(totals.total)}</b></div>
          <div><small>Cash Tendered</small><input className="in" value={tendered} onChange={(e) => setTendered(e.target.value)} /></div>
          <div className="big"><small>Change</small><b>{fix2(tendered ? Number(tendered) - totals.total : 0)}</b></div>
        </div>
      )}

      <div className="actions">
        <button className="cbtn" onClick={del} style={{ color: id ? '#c62828' : undefined }}>{id ? 'Delete' : 'Clear'}</button>
        {pos && <>
          <button className="cbtn" onClick={() => nav('first')}>|&lt;&lt;</button>
          <button className="cbtn" onClick={() => nav('prev')}>&lt;&lt;</button>
          <button className="cbtn" onClick={() => nav('next')}>&gt;&gt;</button>
          <button className="cbtn" onClick={() => nav('last')}>&gt;&gt;|</button>
        </>}
        <button className="cbtn green" onClick={() => setModal({ kind: 'history' })}>History</button>
        {pos && <button className="cbtn" onClick={hold}>{lines.length ? 'Hold' : `Recall (${heldList.length})`}</button>}
        <button className="cbtn" onClick={() => resetNew()}>New</button>
        {pos && <div className="stat"><small>MRP Value</small><b>{fix2(totals.mrp)}</b></div>}
        {pos && <div className="stat"><small>Customer Benefit</small><b>{fix2(Math.max(0, totals.mrp - totals.total))}</b></div>}
        <div className="spacer" />
        {id && <span style={{ color: '#fff', fontWeight: 600 }}>Saved bill {number}{dirty ? ' • changed' : ''}</span>}
        <button className="cbtn" disabled={busy} onClick={() => save(false)}>Save</button>
        <button className="cbtn" disabled={busy} onClick={() => (id && !dirty ? window.open(`/print/${id}${pos ? '?format=thermal' : ''}`, '_blank') : save(true))}>Print</button>
        <button className="cbtn" onClick={close}>Close</button>
      </div>

      {/* ---------- modals ---------- */}
      {modal?.kind === 'item' && (
        <ItemModal item={modal.data?.item} initialName={modal.data?.name} onClose={() => setModal(null)}
          onSaved={async (it) => { setModal(null); const r = await api('/items?with_stock=1'); setItems(r); pickItem(r.find((x: any) => x.id === it.id)); }} />
      )}
      {modal?.kind === 'party' && (
        <PartyModal party={modal.data?.party} initialName={modal.data?.name} defaultType={saleSide ? 'customer' : 'supplier'} onClose={() => setModal(null)}
          onSaved={async (p) => { setModal(null); const r = await api(`/parties${qs({ type: saleSide ? 'customer,cash' : 'supplier,cash', with_balance: 1 })}`); setParties(r); setParty(r.find((x: any) => x.id === p.id)); }} />
      )}
      {modal?.kind === 'pay' && (
        <PaymentModal total={totals.total} party={party} banks={banks} company={company} initial={savedPayment}
          onClose={() => setModal(null)} onOk={(p) => doSave(p, modal.data?.andPrint)} busy={busy} />
      )}
      {modal?.kind === 'history' && <HistoryModal vtype={vtype} pos={pos} onClose={() => setModal(null)} onPick={(vid) => { setModal(null); loadVoucher(vid); }} />}
      {modal?.kind === 'hold' && (
        <Modal title="HELD BILLS" onClose={() => setModal(null)} white width={560}>
          {heldList.length === 0 && <div className="empty">No bill on hold</div>}
          {heldList.map((h: any) => (
            <div key={h.id} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: 6, borderBottom: '1px solid #eee' }}>
              <b style={{ flex: 1 }}>{h.party?.name || 'Walk-in'} · {h.lines.length} items · ₹{inr(h.total)}</b>
              <small>{h.at ? new Date(h.at.replace(' ', 'T')).toLocaleTimeString('en-IN') : ''}</small>
              <button className="cbtn" onClick={() => recall(h)}>Recall</button>
            </div>
          ))}
        </Modal>
      )}
    </div>
  );
}

function PaymentModal({ total, party, banks, company, initial, onClose, onOk, busy }: any) {
  const bankList = banks.filter((b: any) => b.type === 'bank').sort((a: any, b: any) => (b.system - a.system) || (a.id - b.id));
  const defBank = bankList[0]?.id || '';
  const [p, setP] = useState<any>(() => initial ? {
    cash: initial.cash || '', points: initial.points || '',
    card1: { account_id: defBank, ref: '', ...(initial.card1 || {}) }, card2: { account_id: defBank, ref: '', ...(initial.card2 || {}) },
    ewallet: { account_id: defBank, ref: '', ...(initial.ewallet || {}) }, cheque: { account_id: defBank, cheque_no: '', bank_name: '', date: todayISO(), ...(initial.cheque || {}) },
  } : {
    cash: String(total), points: '',
    card1: { amount: '', account_id: defBank, ref: '' }, card2: { amount: '', account_id: defBank, ref: '' },
    ewallet: { amount: '', account_id: defBank, ref: '' }, cheque: { amount: '', account_id: defBank, cheque_no: '', bank_name: '', date: todayISO() },
  });
  const pointValue = Number(company?.point_value) || 1;
  const pointsAmt = (Number(p.points) || 0) * pointValue;
  const due = total - pointsAmt;
  const paid = (Number(p.cash) || 0) + ['card1', 'card2', 'ewallet', 'cheque'].reduce((a, k) => a + (Number(p[k].amount) || 0), 0);
  const credit = r2(due - paid);
  const allTo = (mode: string) => {
    const z = { cash: '', card1: { ...p.card1, amount: '' }, card2: { ...p.card2, amount: '' }, ewallet: { ...p.ewallet, amount: '' }, cheque: { ...p.cheque, amount: '' } };
    if (mode === 'cash') z.cash = String(due);
    else if (mode !== 'credit') (z as any)[mode] = { ...p[mode], amount: String(due) };
    setP({ ...p, ...z });
  };
  const setSub = (k: string, f: string) => (e: any) => setP({ ...p, [k]: { ...p[k], [f]: e.target.value } });
  const ok = () => {
    if (credit < -0.01) { toast('Payment is more than the bill amount', 'err'); return; }
    if (credit > 0.01 && party?.type === 'cash') { toast(`₹${fix2(credit)} is unpaid. Select a customer name for a credit bill.`, 'err'); return; }
    if ((Number(p.points) || 0) > (party?.loyalty_points || 0) + (initial?.points || 0)) { toast('Not enough loyalty points', 'err'); return; }
    const out: any = { cash: Number(p.cash) || 0, points: Number(p.points) || 0 };
    for (const k of ['card1', 'card2', 'ewallet', 'cheque']) if (Number(p[k].amount) > 0) out[k] = { ...p[k], amount: Number(p[k].amount) };
    onOk(out);
  };
  const Acc = ({ k, label }: { k: string; label: string }) => (
    <div className="fld"><label style={{ justifyContent: 'center' }}>{label}</label>
      <select className="sel" style={{ width: 240 }} value={p[k].account_id} onChange={setSub(k, 'account_id')}>
        {bankList.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
      </select>
    </div>
  );
  return (
    <Modal title="PAYMENT OPTIONS" onClose={onClose} width={900}>
      <div style={{ display: 'grid', gridTemplateColumns: '110px 150px 1fr', gap: '10px 14px', alignItems: 'end', fontWeight: 600 }}>
        <span>Bill Amount</span><b style={{ fontSize: 20 }}>₹ {fix2(total)}</b>
        <div className="row" style={{ gap: 12 }}>
          {[['cash', 'Cash'], ['card1', 'Card'], ['ewallet', 'e-Wallet / UPI'], ['cheque', 'Cheque'], ['credit', 'Credit']].map(([k, l]) => (
            <label key={k} className="chk" style={{ background: '#fff', padding: '2px 6px' }}><input type="radio" name="pm" onChange={() => allTo(k)} /> {l}</label>
          ))}
        </div>
        <span>Cash Amt.</span><input className="in num" autoFocus style={{ background: '#fffde7' }} value={p.cash} onChange={(e) => setP({ ...p, cash: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && ok()} /><span />
        <span>Card Amt.1</span><input className="in num" value={p.card1.amount} onChange={setSub('card1', 'amount')} />
        <div className="row"><Acc k="card1" label="Card Account" /><div className="fld"><label>Transaction Ref. No.</label><input className="in" value={p.card1.ref} onChange={setSub('card1', 'ref')} /></div></div>
        <span>Card Amt.2</span><input className="in num" value={p.card2.amount} onChange={setSub('card2', 'amount')} />
        <div className="row"><Acc k="card2" label="Card Account" /><div className="fld"><label>Transaction Ref. No.</label><input className="in" value={p.card2.ref} onChange={setSub('card2', 'ref')} /></div></div>
        <span>eWallet Amt</span><input className="in num" value={p.ewallet.amount} onChange={setSub('ewallet', 'amount')} />
        <div className="row"><Acc k="ewallet" label="eWallet Account Name" /><div className="fld"><label>Transaction Ref. No.</label><input className="in" value={p.ewallet.ref} onChange={setSub('ewallet', 'ref')} /></div></div>
        <span>Cheque Amt</span><input className="in num" value={p.cheque.amount} onChange={setSub('cheque', 'amount')} />
        <div className="row"><Acc k="cheque" label="Bank Account" />
          <div className="fld"><label>Cheque No.</label><input className="in" style={{ width: 100 }} value={p.cheque.cheque_no} onChange={setSub('cheque', 'cheque_no')} /></div>
          <div className="fld"><label>Bank Name</label><input className="in" style={{ width: 110 }} value={p.cheque.bank_name} onChange={setSub('cheque', 'bank_name')} /></div>
        </div>
        <span>Redeem Points</span><input className="in num" value={p.points} onChange={(e) => setP({ ...p, points: e.target.value })} />
        <span>Available Points: {fix2(party?.loyalty_points || 0)} {pointsAmt ? `(− ₹${fix2(pointsAmt)})` : ''}</span>
        <span>Credit (unpaid)</span><b style={{ color: credit > 0.01 ? '#c62828' : '#138a2f', fontSize: 17 }}>₹ {fix2(credit)}</b>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button className="cbtn" disabled={busy} onClick={ok}>OK</button>
          <button className="cbtn" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </Modal>
  );
}

function HistoryModal({ vtype, pos, onClose, onPick }: { vtype: string; pos: boolean; onClose: () => void; onPick: (id: number) => void }) {
  const [rows, setRows] = useState<any[]>([]);
  const [q, setQ] = useState('');
  useEffect(() => { api(`/vouchers${qs({ vtype, is_pos: pos ? 1 : 0 })}`).then((r) => setRows(r.filter((x: any) => !x.parent_id).reverse())); }, [vtype, pos]);
  const list = rows.filter((r) => !q || r.number.toLowerCase().includes(q.toLowerCase()) || r.party_name.toLowerCase().includes(q.toLowerCase()));
  return (
    <Modal title="BILL HISTORY" onClose={onClose} white width={820}>
      <input className="in" style={{ width: '100%', marginBottom: 8 }} autoFocus placeholder="Search bill no. or party" value={q} onChange={(e) => setQ(e.target.value)} />
      <div style={{ maxHeight: 420, overflow: 'auto' }}>
        <table className="grid">
          <thead><tr><th>Date</th><th>Bill No.</th><th>Party</th><th className="r">Items Qty</th><th className="r">Amount</th></tr></thead>
          <tbody>
            {list.map((r) => (
              <tr key={r.id} onDoubleClick={() => onPick(r.id)} onClick={() => onPick(r.id)} style={{ cursor: 'pointer' }}>
                <td>{dmy(r.date)}</td><td>{r.number}</td><td>{r.party_name}</td><td className="r">{r.qty}</td><td className="r">{fix2(r.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Modal>
  );
}
