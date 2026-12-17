'use client';
import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { api, qs } from '@/lib/api';
import { drcr, dmy, fix2, VTYPE_LABEL, voucherPath } from '@/lib/format';
import ReportWin, { DataTable, exportRows, useRange, useCompany, Column } from '@/components/ReportWin';
import Picker from '@/components/Picker';

function Ledger() {
  const router = useRouter();
  const params = useSearchParams();
  const company = useCompany();
  const { from, to, setFrom, setTo } = useRange();
  const [parties, setParties] = useState<any[]>([]);
  const [party, setParty] = useState<any>(null);
  const [data, setData] = useState<any>(null);
  const [narr, setNarr] = useState(true);
  const load = (p = party) => p && api(`/reports/ledger${qs({ party_id: p.id, from, to })}`).then(setData);
  useEffect(() => {
    api('/parties').then((ps) => {
      setParties(ps);
      const pid = Number(params.get('party_id'));
      const p = ps.find((x: any) => x.id === pid);
      if (p) { setParty(p); load(p); }
    });
  }, []); // eslint-disable-line
  const cols: Column[] = [
    { key: 'date', label: 'Date', fmt: dmy },
    { key: 'vtype', label: 'Type', fmt: (v) => VTYPE_LABEL[v] },
    { key: 'other', label: 'Name' },
    ...(narr ? [{ key: 'narration', label: 'Narration', fmt: (v: any, r: any) => v || `Bill No. ${r.number}${r.mode ? ' · ' + r.mode.toUpperCase() : ''}` }] : [{ key: 'number', label: 'No.' }]),
    { key: 'debit', label: 'Debit', r: true, fmt: (v) => (v ? fix2(v) : ''), total: true },
    { key: 'credit', label: 'Credit', r: true, fmt: (v) => (v ? fix2(v) : ''), total: true },
    { key: 'balance', label: 'Balance', r: true, fmt: (v) => drcr(v) },
  ];
  const whatsapp = () => {
    if (!data) return;
    const msg = `Dear ${data.party.name},\nYour account balance with ${company?.name || 'us'} as on ${dmy(to)} is Rs. ${drcr(data.closing)}.\nKindly arrange payment. Thank you.`;
    const m = (data.party.mobile || '').replace(/\D/g, '');
    window.open(`https://wa.me/${m ? (m.length === 10 ? '91' + m : m) : ''}?text=${encodeURIComponent(msg)}`, '_blank');
  };
  return (
    <ReportWin title="Ledger" from={from} to={to} setFrom={setFrom} setTo={setTo} onOk={() => load()} onExcel={() => data && exportRows(`ledger-${data.party.name}`, cols, data.entries)}
      extra={<div className="fld"><label style={{ justifyContent: 'center' }}>Account</label>
        <Picker width={380} options={parties} value={party} label={(p: any) => p.name} cols={[{ key: 'name', label: 'Account' }, { key: 'type', label: 'Group' }]} onPick={(p) => { setParty(p); load(p); }} autoFocus={!party} />
      </div>}
      footer={<>
        <div className="actions" style={{ padding: '4px 10px' }}>
          <button className="cbtn" onClick={whatsapp}>Whatsapp</button>
          <button className="cbtn" onClick={() => window.print()}>PDF</button>
          {data && ['customer', 'supplier'].includes(data.party.type) && <button className="cbtn" onClick={() => router.push(`/${data.party.type === 'customer' ? 'receipt' : 'payment'}?party_id=${data.party.id}`)}>{data.party.type === 'customer' ? 'Receive Money' : 'Pay Money'}</button>}
          <label className="chk" style={{ color: '#fff' }}><input type="checkbox" checked={narr} onChange={(e) => setNarr(e.target.checked)} /> Show Narration</label>
        </div>
        <div className="rpt-foot">
          <div>Opening Balance<b>{data ? drcr(data.opening) : ''}</b></div>
          <div>Total Dr. Amt.<b>{data ? fix2(data.total_debit) : ''}</b></div>
          <div>Total Cr. Amt.<b>{data ? fix2(data.total_credit) : ''}</b></div>
          <div>Balance Amt.<b>{data ? drcr(data.closing) : ''}</b></div>
        </div>
      </>}>
      {data ? <DataTable cols={cols} rows={data.entries} footer={false} onRow={(r) => router.push(voucherPath(r))} /> : <div className="empty">Select an account to see its ledger</div>}
    </ReportWin>
  );
}
export default function Page() { return <Suspense><Ledger /></Suspense>; }
