'use client';
import { useState } from 'react';
import Modal from './Modal';
import { api } from '@/lib/api';
import { toast } from '@/lib/toast';

export const GST_RATES = [0, 0.25, 3, 5, 12, 18, 28];
export const UNITS = ['Pcs.', 'Kg', 'Gm', 'Ltr', 'Ml', 'Box', 'Pkt', 'Dozen', 'Mtr', 'Pair', 'Set', 'Bag', 'Nos'];
export const STATES = ['Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh',
  'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland',
  'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  'Chandigarh', 'Andaman and Nicobar Islands', 'Dadra and Nagar Haveli and Daman and Diu', 'Lakshadweep'];
export const PARTY_TYPES: [string, string][] = [['customer', 'Sundry Debtors (Customer)'], ['supplier', 'Sundry Creditors (Supplier)'], ['cash', 'Cash-in-hand'], ['bank', 'Bank Accounts'], ['expense', 'Expenses'], ['income', 'Income']];

const blankItem = { name: '', barcode: '', category: '', hsn: '', unit: 'Pcs.', gst_rate: 0, mrp: 0, sale_price: 0, purchase_price: 0, opening_qty: 0, min_qty: 0 };

export function ItemModal({ item, initialName, onClose, onSaved }: { item?: any; initialName?: string; onClose: () => void; onSaved: (it: any) => void }) {
  const [f, setF] = useState<any>(item ? { ...item } : { ...blankItem, name: initialName || '' });
  const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  const save = async (e?: any) => {
    e?.preventDefault();
    setBusy(true);
    try {
      const saved = item?.id ? await api(`/items/${item.id}`, { method: 'PUT', body: f }) : await api('/items', { method: 'POST', body: f });
      toast('Item saved', 'ok');
      onSaved(saved);
    } catch (err: any) { toast(err.message, 'err'); } finally { setBusy(false); }
  };
  return (
    <Modal title={item?.id ? 'ALTER ITEM' : 'NEW ITEM'} onClose={onClose} width={760}>
      <form onSubmit={save} className="form-grid">
        <label>Item Name</label><input className="in span3" autoFocus value={f.name} onChange={set('name')} />
        <label>Barcode</label><input className="in" value={f.barcode} onChange={set('barcode')} />
        <label>Category / Group</label><input className="in" value={f.category} onChange={set('category')} />
        <label>HSN / SAC Code</label><input className="in" value={f.hsn} onChange={set('hsn')} />
        <label>Unit</label>
        <select className="sel" value={f.unit} onChange={set('unit')}>{UNITS.map((u) => <option key={u}>{u}</option>)}</select>
        <label>GST %</label>
        <select className="sel" value={f.gst_rate} onChange={set('gst_rate')}>{GST_RATES.map((u) => <option key={u} value={u}>{u}</option>)}</select>
        <label>M.R.P.</label><input className="in num" type="number" step="0.01" value={f.mrp} onChange={set('mrp')} />
        <label>Sale Price</label><input className="in num" type="number" step="0.01" value={f.sale_price} onChange={set('sale_price')} />
        <label>Purchase Price</label><input className="in num" type="number" step="0.01" value={f.purchase_price} onChange={set('purchase_price')} />
        <label>Opening Stock</label><input className="in num" type="number" step="0.001" value={f.opening_qty} onChange={set('opening_qty')} />
        <label>Minimum Stock</label><input className="in num" type="number" step="0.001" value={f.min_qty} onChange={set('min_qty')} />
        <div className="span3" />
        <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 6 }}>
          <button type="submit" className="cbtn" disabled={busy}>Save</button>
          <button type="button" className="cbtn" onClick={onClose}>Close</button>
        </div>
      </form>
    </Modal>
  );
}

const blankParty = { name: '', type: 'customer', gstin: '', state: '', mobile: '', email: '', address: '', opening_balance: 0, credit_days: 0, credit_limit: 0 };

export function PartyModal({ party, initialName, defaultType, onClose, onSaved }: { party?: any; initialName?: string; defaultType?: string; onClose: () => void; onSaved: (p: any) => void }) {
  const [f, setF] = useState<any>(() => {
    if (party) return { ...party, ob_side: party.opening_balance < 0 ? 'Cr' : 'Dr', opening_balance: Math.abs(party.opening_balance) };
    return { ...blankParty, name: initialName || '', type: defaultType || 'customer', ob_side: defaultType === 'supplier' ? 'Cr' : 'Dr' };
  });
  const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  const save = async (e?: any) => {
    e?.preventDefault();
    setBusy(true);
    const body = { ...f, opening_balance: (Number(f.opening_balance) || 0) * (f.ob_side === 'Cr' ? -1 : 1) };
    if (body.gstin && body.gstin.length >= 2 && !body.state) {
      const code = Number(body.gstin.slice(0, 2));
      const byCode: Record<number, string> = { 1: 'Jammu and Kashmir', 2: 'Himachal Pradesh', 3: 'Punjab', 4: 'Chandigarh', 5: 'Uttarakhand', 6: 'Haryana', 7: 'Delhi', 8: 'Rajasthan', 9: 'Uttar Pradesh', 10: 'Bihar', 19: 'West Bengal', 23: 'Madhya Pradesh', 24: 'Gujarat', 27: 'Maharashtra', 29: 'Karnataka', 32: 'Kerala', 33: 'Tamil Nadu', 36: 'Telangana', 37: 'Andhra Pradesh' };
      body.state = byCode[code] || '';
    }
    try {
      const saved = party?.id ? await api(`/parties/${party.id}`, { method: 'PUT', body }) : await api('/parties', { method: 'POST', body });
      toast('Account saved', 'ok');
      onSaved(saved);
    } catch (err: any) { toast(err.message, 'err'); } finally { setBusy(false); }
  };
  return (
    <Modal title={party?.id ? 'ALTER ACCOUNT' : 'NEW ACCOUNT'} onClose={onClose} width={780}>
      <form onSubmit={save} className="form-grid">
        <label>Account Name</label><input className="in span3" autoFocus value={f.name} onChange={set('name')} />
        <label>Group</label>
        <select className="sel" value={f.type} onChange={set('type')}>{PARTY_TYPES.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <label>Mobile No.</label><input className="in" value={f.mobile} onChange={set('mobile')} />
        <label>GSTIN</label><input className="in" maxLength={15} value={f.gstin} onChange={(e) => setF({ ...f, gstin: e.target.value.toUpperCase() })} />
        <label>State</label>
        <select className="sel" value={f.state} onChange={set('state')}><option value="">--</option>{STATES.map((s) => <option key={s}>{s}</option>)}</select>
        <label>Address</label><input className="in span3" value={f.address} onChange={set('address')} />
        <label>E-mail</label><input className="in" value={f.email} onChange={set('email')} />
        <label>Credit Days</label><input className="in num" type="number" value={f.credit_days} onChange={set('credit_days')} />
        <label>Opening Balance</label>
        <div className="row">
          <input className="in num" style={{ flex: 1 }} type="number" step="0.01" value={f.opening_balance} onChange={set('opening_balance')} />
          <select className="sel" value={f.ob_side} onChange={set('ob_side')}><option>Dr</option><option>Cr</option></select>
        </div>
        <label>Credit Limit</label><input className="in num" type="number" value={f.credit_limit} onChange={set('credit_limit')} />
        <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 6 }}>
          <button type="submit" className="cbtn" disabled={busy}>Save</button>
          <button type="button" className="cbtn" onClick={onClose}>Close</button>
        </div>
      </form>
    </Modal>
  );
}
