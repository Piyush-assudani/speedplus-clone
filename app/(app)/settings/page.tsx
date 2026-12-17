'use client';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { api, getToken, getUser } from '@/lib/api';
import { toast } from '@/lib/toast';
import { STATES } from '@/components/MasterModals';

function Settings() {
  const params = useSearchParams();
  const user = getUser();
  const isAdmin = user?.role === 'admin';
  const [tab, setTab] = useState(params.get('tab') || (isAdmin ? 'company' : 'password'));
  useEffect(() => { setTab(params.get('tab') || (isAdmin ? 'company' : 'password')); }, [params]); // eslint-disable-line
  const tabs = isAdmin ? [['company', 'Company'], ['users', 'Users'], ['audit', 'Audit Trail'], ['backup', 'Backup'], ['password', 'My Password']] : [['password', 'My Password']];
  return (
    <div className="page">
      <div className="tabs" style={{ padding: 0, marginBottom: 12 }}>
        {tabs.map(([k, l]) => <button key={k} className={`tab ${tab === k ? 'on' : ''}`} onClick={() => setTab(k)}>{l}</button>)}
      </div>
      {tab === 'company' && <Company />}
      {tab === 'users' && <Users />}
      {tab === 'audit' && <Audit />}
      {tab === 'backup' && <div className="panel"><h3>Backup</h3><p>Download the full data file. Keep it on a pen drive or Google Drive every day.</p>
        <button className="cbtn primary" onClick={async () => {
          const r = await fetch('/api/backup', { headers: { Authorization: `Bearer ${getToken()}` } });
          if (!r.ok) return toast('Backup failed', 'err');
          const b = await r.blob(); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `backup-${new Date().toISOString().slice(0, 10)}.db`; a.click();
        }}>Download Backup</button></div>}
      {tab === 'password' && <Password />}
    </div>
  );
}

function Company() {
  const [c, setC] = useState<any>(null);
  useEffect(() => { api('/company').then(setC); }, []);
  if (!c) return null;
  const set = (k: string) => (e: any) => setC({ ...c, [k]: e.target.value });
  const F = ({ k, l, span }: any) => <><label>{l}</label><input className={`in ${span ? 'span3' : ''}`} value={c[k] ?? ''} onChange={set(k)} /></>;
  const save = async () => { try { setC(await api('/company', { method: 'PUT', body: c })); toast('Company saved', 'ok'); } catch (e: any) { toast(e.message, 'err'); } };
  return (
    <div className="panel">
      <h3>Company Details</h3>
      <div className="form-grid">
        {F({ k: 'name', l: 'Company Name', span: true })}
        {F({ k: 'address', l: 'Address', span: true })}
        {F({ k: 'city', l: 'City' })}
        <label>State</label><select className="sel" value={c.state} onChange={set('state')}>{STATES.map((s) => <option key={s}>{s}</option>)}</select>
        {F({ k: 'gstin', l: 'GSTIN' })}{F({ k: 'phone', l: 'Phone' })}
        {F({ k: 'email', l: 'E-mail' })}
        <label>F.Y. Start</label><input type="date" className="in" value={c.fy_start} onChange={set('fy_start')} />
        {F({ k: 'sale_prefix', l: 'Sale Bill Prefix' })}{F({ k: 'pos_prefix', l: 'POS Bill Prefix' })}
        {F({ k: 'receipt_prefix', l: 'Receipt Prefix' })}{F({ k: 'payment_prefix', l: 'Payment Prefix' })}
        {F({ k: 'sale_return_prefix', l: 'Sale Return Prefix' })}{F({ k: 'purchase_return_prefix', l: 'Purch. Return Prefix' })}
        {F({ k: 'loyalty_per_100', l: 'Points per ₹100' })}{F({ k: 'point_value', l: '₹ value of 1 point' })}
        {F({ k: 'bank_details', l: 'Bank (on bill)', span: true })}
        <label>Terms (on bill)</label><textarea className="in span3" style={{ height: 60 }} value={c.terms} onChange={set('terms')} />
      </div>
      <div style={{ textAlign: 'right', marginTop: 12 }}><button className="cbtn primary" onClick={save}>Save</button></div>
    </div>
  );
}

function Users() {
  const [rows, setRows] = useState<any[]>([]);
  const [f, setF] = useState({ username: '', full_name: '', password: '', role: 'staff' });
  const load = () => api('/users').then(setRows);
  useEffect(() => { load(); }, []);
  const add = async () => { try { await api('/users', { method: 'POST', body: f }); toast('User added', 'ok'); setF({ username: '', full_name: '', password: '', role: 'staff' }); load(); } catch (e: any) { toast(e.message, 'err'); } };
  const upd = async (u: any, body: any) => { try { await api(`/users/${u.id}`, { method: 'PUT', body }); toast('Saved', 'ok'); load(); } catch (e: any) { toast(e.message, 'err'); } };
  return (
    <div className="panel">
      <h3>Users</h3>
      <table className="plain" style={{ marginBottom: 14 }}>
        <thead><tr><th>User</th><th>Name</th><th>Role</th><th>Active</th><th /></tr></thead>
        <tbody>{rows.map((u) => (
          <tr key={u.id}><td>{u.username}</td><td>{u.full_name}</td><td>{u.role}</td><td>{u.active ? 'Yes' : 'No'}</td>
            <td><button className="cbtn" style={{ height: 24 }} onClick={() => { const p = prompt(`New password for ${u.username}`); if (p) upd(u, { password: p }); }}>Reset Password</button>{' '}
              <button className="cbtn" style={{ height: 24 }} onClick={() => upd(u, { active: u.active ? 0 : 1 })}>{u.active ? 'Disable' : 'Enable'}</button></td></tr>
        ))}</tbody>
      </table>
      <div className="row">
        <input className="in" placeholder="User name" value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} />
        <input className="in" placeholder="Full name" value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} />
        <input className="in" type="password" placeholder="Password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
        <select className="sel" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}><option value="staff">Staff</option><option value="admin">Owner (admin)</option></select>
        <button className="cbtn" onClick={add}>Add User</button>
      </div>
    </div>
  );
}

function Audit() {
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => { api('/audit').then(setRows); }, []);
  return (
    <div className="panel"><h3>Audit Trail (who did what)</h3>
      <table className="plain"><thead><tr><th>When</th><th>User</th><th>Action</th><th>Entry</th><th>Detail</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.id}><td>{r.at}</td><td>{r.username}</td><td>{r.action}</td><td>{r.entity} #{r.entity_id}</td><td>{r.detail}</td></tr>)}</tbody></table>
    </div>
  );
}

function Password() {
  const [f, setF] = useState({ old_password: '', new_password: '' });
  const save = async () => { try { await api('/me/password', { method: 'PUT', body: f }); toast('Password changed', 'ok'); setF({ old_password: '', new_password: '' }); } catch (e: any) { toast(e.message, 'err'); } };
  return (
    <div className="panel" style={{ maxWidth: 420 }}><h3>Change My Password</h3>
      <div className="fld"><label>Old Password</label><input className="in" type="password" value={f.old_password} onChange={(e) => setF({ ...f, old_password: e.target.value })} /></div>
      <div className="fld" style={{ marginTop: 8 }}><label>New Password</label><input className="in" type="password" value={f.new_password} onChange={(e) => setF({ ...f, new_password: e.target.value })} /></div>
      <button className="cbtn primary" style={{ marginTop: 12 }} onClick={save}>Change</button>
    </div>
  );
}
export default function Page() { return <Suspense><Settings /></Suspense>; }
