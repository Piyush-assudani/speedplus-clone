'use client';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import { toast } from '@/lib/toast';
import { fix2 } from '@/lib/format';
import ReportWin, { DataTable, exportRows, Column } from '@/components/ReportWin';
import { ItemModal } from '@/components/MasterModals';

function Items() {
  const params = useSearchParams();
  const [rows, setRows] = useState<any[]>([]);
  const [q, setQ] = useState('');
  const [modal, setModal] = useState<any>(null);
  const [sel, setSel] = useState<any>(null);
  const load = () => api('/items?with_stock=1').then((r) => { setRows(r); return r; });
  useEffect(() => { load().then((r) => { const e = Number(params.get('edit')); const it = r.find((x: any) => x.id === e); if (it) setModal({ item: it }); }); }, []); // eslint-disable-line
  const del = async (it: any) => {
    if (!confirm(`Delete item "${it.name}"?`)) return;
    try { await api(`/items/${it.id}`, { method: 'DELETE' }); toast('Item deleted', 'ok'); load(); } catch (e: any) { toast(e.message, 'err'); }
  };
  const cols: Column[] = [
    { key: 'name', label: 'Item Name' }, { key: 'barcode', label: 'Barcode' }, { key: 'category', label: 'Group' }, { key: 'hsn', label: 'HSN' },
    { key: 'unit', label: 'Unit' }, { key: 'gst_rate', label: 'GST %', r: true }, { key: 'mrp', label: 'MRP', r: true, fmt: fix2 },
    { key: 'sale_price', label: 'Sale Price', r: true, fmt: fix2 }, { key: 'purchase_price', label: 'Purch. Price', r: true, fmt: fix2 },
    { key: 'stock', label: 'Stock', r: true, fmt: (v, r) => <span style={{ color: v < r.min_qty ? '#c62828' : undefined }}>{v}</span> },
    { key: 'id', label: '', fmt: (_, r) => <span><button className="cbtn" style={{ height: 22, minWidth: 0, fontSize: 12 }} onClick={() => setModal({ item: r })}>Edit</button> <button className="cbtn" style={{ height: 22, minWidth: 0, fontSize: 12, color: '#c62828' }} onClick={() => del(r)}>Del</button></span> },
  ];
  const list = rows.filter((r) => !q || [r.name, r.barcode, r.category, r.hsn].some((x) => (x || '').toLowerCase().includes(q.toLowerCase())));
  return (
    <ReportWin title="Item Master" noDates onExcel={() => exportRows('items', cols.slice(0, -1), list)}
      extra={<div className="row" style={{ alignItems: 'center' }}>
        <input className="in" style={{ width: 280 }} placeholder="Search name / barcode / group" autoFocus value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="cbtn" onClick={() => setModal({})}>+ New Item</button>
      </div>}
      footer={<div className="rpt-foot"><div>Items<b>{list.length}</b></div><div>Stock Value (at cost)<b>{fix2(list.reduce((a, r) => a + r.stock * r.purchase_price, 0))}</b></div></div>}>
      <DataTable cols={cols} rows={list} selected={sel} onRow={(r) => { setSel(r.id); setModal({ item: r }); }} />
      {modal && <ItemModal item={modal.item} onClose={() => setModal(null)} onSaved={() => { setModal(null); load(); }} />}
    </ReportWin>
  );
}
export default function Page() { return <Suspense><Items /></Suspense>; }
