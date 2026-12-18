import { Link } from 'react-router-dom';
import { MODULES } from '../modules.js';
import { Icon, Swatches, useAuth } from '../components/ui.jsx';

export default function Home() {
  const { authed } = useAuth();
  return (
    <>
      <section className="hero">
        <div className="container">
          <span className="small" style={{ fontWeight: 600, opacity: 0.85 }}>Portal data ekonomi dan kesehatan Indonesia</span>
          <h1>IntelliCent</h1>
          <p>Satu tempat untuk menjelajah seri BPS, menganalisis hubungan antarvariabel, meracik dataset turunan, dan merapikan data sebelum resmi dipakai.</p>
        </div>
      </section>
      <div className="container page">
        <div className="grid">
          {MODULES.map((m) => (
            <Link key={m.id} to={'/' + m.id} className="card module-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="tag"><Icon name={m.id} size={20} /></span>
                {m.locked && <span className="chip">{authed ? 'Pemilik' : <><Icon name="lock" size={12} /> PIN</>}</span>}
              </div>
              <h2>{m.name}</h2>
              <p style={{ fontWeight: 500 }}>{m.tagline}</p>
              <p className="small muted">{m.desc}</p>
            </Link>
          ))}
        </div>
        <div className="card" style={{ display: 'flex', gap: 24, alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ flex: '1 1 320px' }}>
            <h2>Warna dasar</h2>
            <p className="small muted">Pilih warna yang dipakai di seluruh IntelliCent. Kontras teks disesuaikan otomatis.</p>
          </div>
          <Swatches />
        </div>
      </div>
    </>
  );
}
