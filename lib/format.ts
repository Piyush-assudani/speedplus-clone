export const r2 = (n: any) => Math.round((Number(n) || 0) * 100) / 100;
export const fix2 = (n: any) => (Number(n) || 0).toFixed(2);
export const inr = (n: any, dec = 0) =>
  (Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: dec, maximumFractionDigits: dec });
export const rupee = (n: any, dec = 0) => `₹ ${inr(n, dec)}`;

export function todayISO() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}
export function addDaysISO(iso: string, days: number) {
  const d = new Date(iso + 'T00:00:00');
  d.setDate(d.getDate() + days);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}
/** 2026-10-11 -> 11-10-2026 */
export const dmy = (iso?: string) => (iso ? iso.slice(0, 10).split('-').reverse().join('-') : '');
export const dmyShort = (iso?: string) => (iso ? `${iso.slice(8, 10)}-${iso.slice(5, 7)}-${iso.slice(2, 4)}` : '');
export const weekday = (iso: string) => (iso ? new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short' }) : '');
export const drcr = (n: number) => `${fix2(Math.abs(n))} ${n >= 0 ? 'Dr.' : 'Cr.'}`;

export function fyStartISO() {
  const d = new Date();
  const y = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1;
  return `${y}-04-01`;
}

export const VTYPE_LABEL: Record<string, string> = {
  sale: 'Sale', purchase: 'Purchase', sale_return: 'Sale Return', purchase_return: 'Purchase Return', receipt: 'Receipt', payment: 'Payment',
};
export const VTYPE_PATH: Record<string, string> = {
  sale: '/sale', purchase: '/purchase', sale_return: '/sale-return', purchase_return: '/purchase-return', receipt: '/receipt', payment: '/payment',
};
export const voucherPath = (v: { vtype: string; id: number; is_pos?: number; parent_id?: number }) =>
  v.parent_id ? `${v.vtype === 'receipt' ? '/sale' : '/purchase'}?id=${v.parent_id}`
    : `${v.vtype === 'sale' && v.is_pos ? '/pos' : VTYPE_PATH[v.vtype]}?id=${v.id}`;

/** Amount in words, Indian system */
export function amountInWords(n: number) {
  const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const two = (x: number) => (x < 20 ? a[x] : `${b[Math.floor(x / 10)]}${x % 10 ? ' ' + a[x % 10] : ''}`);
  const three = (x: number) => `${x >= 100 ? a[Math.floor(x / 100)] + ' Hundred' + (x % 100 ? ' ' : '') : ''}${two(x % 100)}`;
  let num = Math.floor(Math.abs(n));
  if (!num) return 'Zero Rupees Only';
  const parts: string[] = [];
  const crore = Math.floor(num / 10000000); num %= 10000000;
  const lakh = Math.floor(num / 100000); num %= 100000;
  const thousand = Math.floor(num / 1000); num %= 1000;
  if (crore) parts.push(`${three(crore)} Crore`);
  if (lakh) parts.push(`${two(lakh)} Lakh`);
  if (thousand) parts.push(`${two(thousand)} Thousand`);
  if (num) parts.push(three(num));
  return `Rupees ${parts.join(' ')} Only`;
}

export function downloadCSV(filename: string, rows: any[][]) {
  const csv = rows.map((r) => r.map((c) => {
    const s = c === null || c === undefined ? '' : String(c);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }).join(',')).join('\n');
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}
