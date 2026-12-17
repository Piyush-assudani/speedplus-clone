'use client';
import { useState } from 'react';
import { api, setSession } from '@/lib/api';
import { APP_NAME, APP_SHORT } from '@/lib/brand';

export default function Login() {
  const [username, setU] = useState('admin');
  const [password, setP] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: any) => {
    e.preventDefault();
    setBusy(true); setErr('');
    try {
      const r = await api('/auth/login', { method: 'POST', body: { username, password } });
      setSession(r.token, r.user);
      window.location.href = '/';
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };
  return (
    <div className="login-page">
      <div className="login-art">
        <div className="logo" style={{ marginBottom: 40 }}><div className="logo-box" style={{ background: '#fff', color: '#0f6b59' }}>{APP_SHORT}</div>{APP_NAME}</div>
        <h1>Your entire business.<br /><em>One screen.</em></h1>
        <p>GST billing, POS, inventory and accounting for Indian shops and distributors.</p>
      </div>
      <div className="login-form">
        <form onSubmit={submit}>
          <h2>Log in</h2>
          <div className="fld"><label>User Name</label><input className="in" value={username} onChange={(e) => setU(e.target.value)} autoFocus /></div>
          <div className="fld"><label>Password</label><input className="in" type="password" value={password} onChange={(e) => setP(e.target.value)} /></div>
          {err && <div style={{ color: '#c62828', fontWeight: 600 }}>{err}</div>}
          <button className="cbtn primary" disabled={busy}>{busy ? 'Please wait…' : 'Log in'}</button>
          <div className="hint">Demo: <b>admin / admin123</b> (owner) &nbsp;·&nbsp; <b>cashier / cashier123</b> (staff)</div>
        </form>
      </div>
    </div>
  );
}
