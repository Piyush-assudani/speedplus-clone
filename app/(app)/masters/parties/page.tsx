'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { toast } from '@/lib/toast';
import { drcr } from '@/lib/format';
import ReportWin, { DataTable, exportRows, Column } from '@/components/ReportWin';
import { PartyModal, PARTY_TYPES } from '@/components/MasterModals';

export default function Parties() {
  const router = useRouter();
  const [rows, setRows] = useState<any[]>([]);
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const [modal, setModal] = useState<any>(null);
  const load = () => api('/parties?with_balance=1').then(setRows);
  useEffect(() => { load(); }, []);
  const group = Object.fromEntries(PARTY_TYPES);
  const del = async (p: any) => {
    if (!confirm(`Delete account "${p.name}"?`)) return;
    try { await api(`/parties/${p.id}`, { method: 'DELETE' }); toast('Deleted', 'ok'); load(); } catch (e: any) { toast(e.message, 'err'); }
  };
  const cols: Column[] = [
    { key: 'name', label: 'Account Name' }, { key: 'type', label: 'Group', fmt: (v) => group[v] }, { key: 'mobile', label: 'Mobile' },
    { key: 'gstin', label: 'GSTIN' }, { key: 'state', label: 'State' }, { key: 'credit_days', label: 'Cr. Days', r: true },
    { key: 'loyalty_points', label: 'Points', r: true }, { key: 'balance', label: 'Balance', r: true, fmt: (v) => drcr(v) },
    { key: 'id', label: '', fmt: (_, r) => <span>
      <button className="cbtn" style={{ height: 22, minWidth: 0, fontSize: 12 }} onClick={() => router.push(`/reports/ledger?party_id=${r.id}`)}>Ledger</button>{' '}
      <button className="cbtn" style={{ height: 22, minWidth: 0, fontSize: 12 }} onClick={() => setModal({ party: r })}>Edit</button>{' '}
      {!r.system && <button className="cbtn" style={{ height: 22, minWidth: 0, fontSize: 12, color: '#c62828' }} onClick={() => del(r)}>Del</button>}
    </span> },
  ];
  const list = rows.filter((r) => (!type || r.type === type) && (!q || r.name.toLowerCase().includes(q.toLowerCase()) || (r.mobile || '').includes(q)));
  return (
    <ReportWin title="Account Master" noDates onExcel={() => exportRows('accounts', cols.slice(0, -1), list)}
      extra={<div className="row" style={{ alignItems: 'center' }}>
        <input className="in" style={{ width: 240 }} placeholder="Search name / mobile" autoFocus value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="sel" value={type} onChange={(e) => setType(e.target.value)}><option value="">All groups</option>{PARTY_TYPES.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <button className="cbtn" onClick={() => setModal({})}>+ New Account</button>
      </div>}>
      <DataTable cols={cols} rows={list} onRow={(r) => setModal({ party: r })} />
      {modal && <PartyModal party={modal.party} onClose={() => setModal(null)} onSaved={() => { setModal(null); load(); }} />}
    </ReportWin>
  );
}
