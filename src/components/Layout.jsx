import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { MODULES, moduleOf } from '../modules.js';
import { Icon, Logo, useAuth } from './ui.jsx';

export default function Layout() {
  const { pathname } = useLocation();
  const { authed, logout } = useAuth();
  const nav = useNavigate();
  const mod = moduleOf(pathname);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <header className="topbar">
        <div className="container">
          <Link to="/" className="logo"><Logo /> IntelliCent</Link>
          <nav className="modnav" aria-label="Modul">
            {MODULES.map((m) => (
              <NavLink key={m.id} to={'/' + m.id} className={mod?.id === m.id ? 'active' : ''}>
                {m.name}
                {m.locked && !authed && <Icon name="lock" size={14} />}
              </NavLink>
            ))}
          </nav>
          <div className="spacer" />
          {authed && (
            <NavLink to="/settings" className="btn on-brand"><Icon name="gear" /> Settings</NavLink>
          )}
          {authed ? (
            <button type="button" className="btn on-brand" onClick={() => { logout(); nav('/'); }}>Keluar</button>
          ) : (
            <Link to="/login" className="btn on-brand">Masuk</Link>
          )}
        </div>
      </header>

      {mod && mod.pages.length > 1 && (
        <div className="subbar">
          <div className="container" role="navigation" aria-label={`Menu ${mod.name}`}>
            {mod.pages.map((p) => (
              <NavLink key={p.path} to={p.path} end className={({ isActive }) => (isActive ? 'active' : '')}>{p.name}</NavLink>
            ))}
          </div>
        </div>
      )}

      <main style={{ flex: 1 }}>
        <Outlet />
      </main>

      <footer className="footer">
        <div className="container">
          <span>IntelliCent © @ansyaku 2026</span>
          <span>Data dari berbagai sumber · versi 0.1 (kerangka)</span>
        </div>
      </footer>
    </div>
  );
}
