import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { pinConfigured } from '../lib/auth.js';
import { Icon, useAuth } from '../components/ui.jsx';

export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const from = useLocation().state?.from || '/wrangle';
  const [pin, setPin] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    const ok = await login(pin);
    setBusy(false);
    if (ok) nav(from, { replace: true });
    else { setErr('PIN salah. Coba lagi.'); setPin(''); }
  };

  return (
    <div className="container">
      <form className="card pin-wrap stack" onSubmit={submit} style={{ gap: 16 }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <Icon name="lock" size={22} />
          <h1 style={{ fontSize: 22 }}>Masuk sebagai pemilik</h1>
        </div>
        <p className="small muted">Modul Create dan Wrangle hanya untuk pemilik IntelliCent.</p>
        {!pinConfigured() ? (
          <p className="note">PIN belum diatur. Jalankan <code>npm run set-pin -- 123456</code> di folder proyek.</p>
        ) : (
          <>
            <label className="label" htmlFor="pin">PIN
              <input id="pin" className="input pin-input" type="password" inputMode="numeric" autoComplete="current-password"
                maxLength={8} value={pin} autoFocus onChange={(e) => { setPin(e.target.value.replace(/\D/g, '')); setErr(''); }} />
            </label>
            {err && <p role="alert" className="small" style={{ color: 'var(--err)' }}>{err}</p>}
            <button className="btn primary block" disabled={pin.length < 4 || busy}>Masuk</button>
          </>
        )}
      </form>
    </div>
  );
}
