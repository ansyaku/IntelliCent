import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { PALETTE, applyTheme, loadBrand, saveBrand } from '../lib/theme.js';
import { isLoggedIn, login as doLogin, logout as doLogout } from '../lib/auth.js';

/* ---------- Ikon (garis, tanpa emoji) ---------- */
export const Icon = ({ name, size = 18 }) => {
  const p = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
  const paths = {
    lock: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
    explore: <><circle cx="11" cy="11" r="6" /><path d="m20 20-4.5-4.5" /></>,
    analyze: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>,
    create: <><path d="M12 3v18M3 12h18" /></>,
    wrangle: <><path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z" /></>,
    palette: <><circle cx="12" cy="12" r="9" /><circle cx="8" cy="10" r="1.2" /><circle cx="12" cy="7.5" r="1.2" /><circle cx="16" cy="10" r="1.2" /><path d="M12 21a3 3 0 0 1 0-6h2" /></>,
    database: <><ellipse cx="12" cy="6" rx="7" ry="3" /><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3" /></>,
  };
  return <svg {...p}>{paths[name]}</svg>;
};

export const Logo = ({ size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden="true">
    <rect width="28" height="28" rx="7" fill="currentColor" opacity="0.18" />
    {/* Profesor: topi toga, wajah, kacamata bulat */}
    <path d="M14 3.2 24.5 7.4 14 11.6 3.5 7.4Z" fill="currentColor" />
    <path d="M24.5 7.4v4.6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    <circle cx="24.5" cy="12.6" r="1" fill="currentColor" />
    <path d="M8.6 9.4v2.8c3.6 1.6 7.2 1.6 10.8 0V9.4" fill="currentColor" />
    <circle cx="14" cy="18.4" r="5.8" fill="none" stroke="currentColor" strokeWidth="1.8" />
    <g fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round">
      <circle cx="11.6" cy="17.8" r="1.7" />
      <circle cx="16.4" cy="17.8" r="1.7" />
      <path d="M13.3 17.8h1.4M12.6 21.2c.9.7 1.9.7 2.8 0" />
    </g>
  </svg>
);

export const Empty = ({ icon = 'database', title, children, action }) => (
  <div className="empty">
    <Icon name={icon} size={28} />
    <h3>{title}</h3>
    {children && <p style={{ maxWidth: 520 }}>{children}</p>}
    {action}
  </div>
);

export const PageHead = ({ title, sub, children }) => (
  <div className="page-head">
    <div>
      <h1>{title}</h1>
      {sub && <p>{sub}</p>}
    </div>
    {children && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{children}</div>}
  </div>
);

/* ---------- Tema ---------- */
const ThemeCtx = createContext(null);
export function ThemeProvider({ children }) {
  const [brand, setBrand] = useState(loadBrand);
  useEffect(() => { applyTheme(brand); saveBrand(brand); }, [brand]);
  return <ThemeCtx.Provider value={{ brand, setBrand }}>{children}</ThemeCtx.Provider>;
}
export const useTheme = () => useContext(ThemeCtx);

export function Swatches() {
  const { brand, setBrand } = useTheme();
  return (
    <div className="swatches" role="group" aria-label="Warna dasar">
      {PALETTE.map((p) => (
        <button key={p.hex} type="button" className="swatch" style={{ background: p.hex }}
          aria-pressed={brand === p.hex} aria-label={`${p.name} ${p.hex}`} title={`${p.name} ${p.hex}`}
          onClick={() => setBrand(p.hex)} />
      ))}
    </div>
  );
}

export function ThemeButton() {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button type="button" className="btn on-brand" aria-expanded={open} aria-label="Pilih warna dasar" onClick={() => setOpen(!open)}>
        <Icon name="palette" /> Warna
      </button>
      {open && (
        <div className="popover">
          <h3 style={{ marginBottom: 10 }}>Warna dasar</h3>
          <Swatches />
          <p className="small muted" style={{ marginTop: 10 }}>Tersimpan di browser ini.</p>
        </div>
      )}
    </div>
  );
}

/* ---------- Auth (PIN) ---------- */
const AuthCtx = createContext(null);
export function AuthProvider({ children }) {
  const [authed, setAuthed] = useState(isLoggedIn);
  const login = async (pin) => { const ok = await doLogin(pin); setAuthed(ok); return ok; };
  const logout = () => { doLogout(); setAuthed(false); };
  return <AuthCtx.Provider value={{ authed, login, logout }}>{children}</AuthCtx.Provider>;
}
export const useAuth = () => useContext(AuthCtx);

export function RequirePin({ children }) {
  const { authed } = useAuth();
  const loc = useLocation();
  if (!authed) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  return children;
}
