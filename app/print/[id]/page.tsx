'use client';
import { Suspense, useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { api, getToken } from '@/lib/api';
import { amountInWords, dmy, fix2, VTYPE_LABEL } from '@/lib/format';

const DOC_TITLE: Record<string, string> = { sale: 'TAX INVOICE', purchase: 'PURCHASE BILL', sale_return: 'CREDIT NOTE', purchase_return: 'DEBIT NOTE', receipt: 'RECEIPT VOUCHER', payment: 'PAYMENT VOUCHER' };

function PrintBill() {
  const { id } = useParams<{ id: string }>();
  const thermal = useSearchParams().get('format') === 'thermal';
  const [v, setV] = useState<any>(null);
  const [c, setC] = useState<any>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    if (!getToken()) { window.location.href = '/login'; return; }
    Promise.all([api(`/vouchers/${id}`), api('/company')]).then(([a, b]) => { setV(a); setC(b); setTimeout(() => window.print(), 400); }).catch((e) => setErr(e.message));
  }, [id]);
  if (err) return <div className="empty">{err}</div>;
  if (!v || !c) return <div className="empty">Loading…</div>;

  const cash = v.vtype === 'receipt' || v.vtype === 'payment';
  const half = (x: number) => Math.round((x / 2) * 100) / 100;
  const share = () => {
    const msg = `${DOC_TITLE[v.vtype]} ${v.number} dated ${dmy(v.date)}\nAmount: Rs. ${fix2(v.total)}\n${v.lines?.map((l: any) => `${l.item_name} x ${l.qty} = ${fix2(l.total)}`).join('\n') || ''}\nThank you - ${c.name}`;
    const m = (v.customer_mobile || v.party_mobile || '').replace(/\D/g, '');
    window.open(`https://wa.me/${m.length === 10 ? '91' + m : m}?text=${encodeURIComponent(msg)}`, '_blank');
  };
  const toolbar = (
    <div className="no-print" style={{ textAlign: 'center', padding: 10, background: '#eee' }}>
      <button className="cbtn" onClick={() => window.print()}>Print</button>{' '}
      <button className="cbtn" onClick={share}>WhatsApp</button>{' '}
      <a className="cbtn" style={{ display: 'inline-flex', alignItems: 'center' }} href={`?format=${thermal ? 'a4' : 'thermal'}`}>{thermal ? 'A4 format' : '3-inch (thermal)'}</a>{' '}
      <button className="cbtn" onClick={() => window.close()}>Close</button>
    </div>
  );

  if (thermal && !cash) {
    return (
      <>{toolbar}
        <div className="inv thermal">
          <div className="c"><b style={{ fontSize: 14 }}>{c.name}</b><br />{c.address}, {c.city}<br />Ph: {c.phone}{c.gstin && <><br />GSTIN: {c.gstin}</>}</div>
          <hr />
          <div>Bill: <b>{v.number}</b> &nbsp; Date: {dmy(v.date)}<br />{v.party_name}{v.customer_mobile ? ` (${v.customer_mobile})` : ''}</div>
          <table style={{ marginTop: 4 }}>
            <thead><tr><th style={{ textAlign: 'left' }}>Item</th><th className="r">Qty</th><th className="r">Rate</th><th className="r">Amt</th></tr></thead>
            <tbody>{v.lines.map((l: any) => <tr key={l.id}><td>{l.item_name}</td><td className="r">{l.qty}</td><td className="r">{fix2(l.rate)}</td><td className="r">{fix2(l.total)}</td></tr>)}</tbody>
          </table>
          <div className="r" style={{ marginTop: 4 }}>Taxable: {fix2(v.taxable)}<br />GST: {fix2(v.tax)}{v.add_discount ? <><br />Discount: -{fix2(v.add_discount)}</> : null}<br />R.O.: {fix2(v.round_off)}<br /><b style={{ fontSize: 15 }}>NET: ₹ {fix2(v.total)}</b></div>
          <hr />
          {v.lines.reduce((a: number, l: any) => a + l.mrp * l.qty, 0) > v.total && <div className="c"><b>You saved ₹ {fix2(v.lines.reduce((a: number, l: any) => a + l.mrp * l.qty, 0) - v.total)} on MRP</b></div>}
          <div className="c">Thank you! Visit again.</div>
        </div>
      </>
    );
  }

  return (
    <>{toolbar}
      <div className="inv">
        <div style={{ textAlign: 'center', borderBottom: '2px solid #000', paddingBottom: 6 }}>
          <div style={{ fontSize: 11 }}>{DOC_TITLE[v.vtype]}</div>
          <div style={{ fontSize: 22, fontWeight: 700 }}>{c.name}</div>
          <div>{c.address}, {c.city}, {c.state}</div>
          <div>Phone: {c.phone} {c.email && `· ${c.email}`} {c.gstin && <>· <b>GSTIN: {c.gstin}</b></>}</div>
        </div>
        <table style={{ marginTop: 8 }}>
          <tbody>
            <tr>
              <td style={{ width: '60%', verticalAlign: 'top' }}>
                <b>{cash ? (v.vtype === 'receipt' ? 'Received from' : 'Paid to') : 'Bill To'}:</b><br />
                <b style={{ fontSize: 14 }}>{v.party_name}</b><br />{v.party_address}{v.party_state && <><br />State: {v.party_state}</>}
                {v.party_gstin && <><br />GSTIN: {v.party_gstin}</>}{(v.party_mobile || v.customer_mobile) && <><br />Mobile: {v.party_mobile || v.customer_mobile}</>}
              </td>
              <td style={{ verticalAlign: 'top' }}>
                {VTYPE_LABEL[v.vtype]} No.: <b>{v.number}</b><br />Date: <b>{dmy(v.date)}</b>
                {!cash && <><br />Terms: {v.terms === 'cash' ? 'Cash' : 'Credit'}{v.terms !== 'cash' && v.due_date && <><br />Due Date: {dmy(v.due_date)}</>}<br />Place of Supply: {v.party_state || c.state}</>}
              </td>
            </tr>
          </tbody>
        </table>

        {cash ? (
          <div style={{ padding: '20px 4px', fontSize: 14, lineHeight: 2 }}>
            {v.vtype === 'receipt' ? 'Received with thanks from' : 'Paid to'} <b>{v.party_name}</b> a sum of <b>₹ {fix2(v.total)}</b> ({amountInWords(v.total)})
            {' '}by {(v.mode || 'cash').toUpperCase()}{v.ref_no && ` (Ref: ${v.ref_no})`}{v.account_name && ` — ${v.account_name}`}.
            {v.narration && <><br />Narration: {v.narration}</>}
          </div>
        ) : (
          <>
            <table style={{ marginTop: 8 }}>
              <thead><tr><th>Sr.</th><th style={{ textAlign: 'left' }}>Item</th><th>HSN</th><th className="r">Qty</th><th className="r">Rate</th><th className="r">Disc.</th><th className="r">Taxable</th><th className="r">GST%</th>
                {v.inter_state ? <th className="r">IGST</th> : <><th className="r">CGST</th><th className="r">SGST</th></>}<th className="r">Amount</th></tr></thead>
              <tbody>
                {v.lines.map((l: any, i: number) => (
                  <tr key={l.id}><td className="c">{i + 1}</td><td>{l.item_name}</td><td className="c">{l.hsn}</td><td className="r">{l.qty}{l.free ? ` + ${l.free}` : ''} {l.unit}</td><td className="r">{fix2(l.rate)}</td>
                    <td className="r">{l.disc_amt ? fix2(l.disc_amt) : ''}</td><td className="r">{fix2(l.taxable)}</td><td className="r">{l.tax_rate}</td>
                    {v.inter_state ? <td className="r">{fix2(l.tax)}</td> : <><td className="r">{fix2(half(l.tax))}</td><td className="r">{fix2(l.tax - half(l.tax))}</td></>}
                    <td className="r">{fix2(l.total)}</td></tr>
                ))}
                {Array.from({ length: Math.max(0, 10 - v.lines.length) }).map((_, i) => <tr key={`e${i}`}><td style={{ height: 20 }} colSpan={v.inter_state ? 10 : 11} /></tr>)}
              </tbody>
            </table>
            <table>
              <tbody>
                <tr>
                  <td style={{ width: '60%', verticalAlign: 'top' }}>
                    <b>{amountInWords(v.total)}</b><br /><br />
                    {c.bank_details && <>Bank: {c.bank_details}<br /></>}
                    <div style={{ whiteSpace: 'pre-line', fontSize: 11, marginTop: 6 }}>{c.terms}</div>
                    {v.narration && <div>Note: {v.narration}</div>}
                  </td>
                  <td style={{ verticalAlign: 'top' }}>
                    <table><tbody>
                      <tr><td style={{ border: 0 }}>Taxable Value</td><td className="r" style={{ border: 0 }}>{fix2(v.taxable)}</td></tr>
                      {v.inter_state ? <tr><td style={{ border: 0 }}>IGST</td><td className="r" style={{ border: 0 }}>{fix2(v.tax)}</td></tr>
                        : <><tr><td style={{ border: 0 }}>CGST</td><td className="r" style={{ border: 0 }}>{fix2(half(v.tax))}</td></tr><tr><td style={{ border: 0 }}>SGST</td><td className="r" style={{ border: 0 }}>{fix2(v.tax - half(v.tax))}</td></tr></>}
                      {v.charges ? <tr><td style={{ border: 0 }}>Charges</td><td className="r" style={{ border: 0 }}>{fix2(v.charges)}</td></tr> : null}
                      {v.add_discount ? <tr><td style={{ border: 0 }}>Discount</td><td className="r" style={{ border: 0 }}>-{fix2(v.add_discount)}</td></tr> : null}
                      <tr><td style={{ border: 0 }}>Round Off</td><td className="r" style={{ border: 0 }}>{fix2(v.round_off)}</td></tr>
                      <tr><td style={{ border: 0, borderTop: '1px solid #000' }}><b>Grand Total</b></td><td className="r" style={{ border: 0, borderTop: '1px solid #000', fontSize: 15 }}><b>₹ {fix2(v.total)}</b></td></tr>
                    </tbody></table>
                  </td>
                </tr>
              </tbody>
            </table>
          </>
        )}
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 40 }}>
          <span>Receiver&apos;s Signature</span><span>For <b>{c.name}</b><br /><br />Authorised Signatory</span>
        </div>
      </div>
    </>
  );
}
export default function Page() { return <Suspense><PrintBill /></Suspense>; }
