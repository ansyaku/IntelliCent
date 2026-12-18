import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Empty, PageHead, useAuth } from '../../components/ui.jsx';

const FACETS = [
  { key: 'topik', name: 'Topik' },
  { key: 'sumber', name: 'Sumber' },
  { key: 'frekuensi', name: 'Frekuensi' },
  { key: 'wilayah', name: 'Tingkat wilayah' },
];

export default function Catalog() {
  const { authed } = useAuth();
  const [items, setItems] = useState(null);
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('rilis');

  useEffect(() => {
    fetch('./data/katalog.json', { cache: 'no-store' }).then((r) => r.json()).then(setItems).catch(() => setItems([]));
  }, []);

  const shown = useMemo(() => {
    const list = (items || []).filter((d) => !q || `${d.kode} ${d.judul} ${d.deskripsi}`.toLowerCase().includes(q.toLowerCase()));
    return sort === 'judul' ? [...list].sort((a, b) => a.judul.localeCompare(b.judul)) : [...list].sort((a, b) => (b.rilis || '').localeCompare(a.rilis || ''));
  }, [items, q, sort]);

  return (
    <div className="container page">
      <PageHead title="Catalog" sub="Semua dataset resmi IntelliCent, siap dijelajahi dan diunduh.">
        <input className="input" type="search" placeholder="Cari dataset, indikator, atau kode" aria-label="Cari dataset"
          value={q} onChange={(e) => setQ(e.target.value)} style={{ width: 420, maxWidth: '100%' }} />
      </PageHead>
      <div className="row">
        <aside className="side card" aria-label="Saring hasil">
          <h2>Saring hasil</h2>
          {FACETS.map((f) => (
            <div key={f.key} className="stack" style={{ gap: 6 }}>
              <span className="small" style={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--muted)' }}>{f.name}</span>
              <span className="small muted">Belum ada pilihan</span>
            </div>
          ))}
        </aside>
        <section className="main">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <span className="small muted">{items === null ? 'Memuat…' : `${shown.length} dataset`}</span>
            <label className="small muted" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>Urutkan
              <select className="input" style={{ width: 180, height: 36 }} value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="rilis">Rilis terbaru</option>
                <option value="judul">Judul A–Z</option>
              </select>
            </label>
          </div>
          {items && items.length === 0 && (
            <Empty title="Belum ada dataset" action={authed
              ? <Link className="btn primary" to="/wrangle/sources">Tambah sumber pertama</Link>
              : <span className="small">Dataset akan muncul di sini setelah pemilik menambahkan sumber.</span>}>
              Katalog dibaca dari <code>public/data/katalog.json</code>. Dataset masuk ke sini lewat modul Wrangle: tambah sumber, review, lalu merge.
            </Empty>
          )}
          {shown.map((d) => (
            <article key={d.kode} className="card" style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
              <div style={{ flex: '999 1 420px', minWidth: 0 }} className="stack">
                <div style={{ display: 'flex', gap: 8 }}><span className="chip mono">{d.kode}</span><span className="small muted">versi {d.versi}</span></div>
                <h2><Link to={`/explore/explorer?d=${d.kode}`} style={{ color: 'var(--ink)' }}>{d.judul}</Link></h2>
                <p className="small" style={{ color: 'var(--ink-2)' }}>{d.deskripsi}</p>
              </div>
              <div style={{ flex: '1 1 160px', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 10 }}>
                <span className="small muted">Rilis {d.rilis}</span>
                <Link className="btn primary" to={`/explore/explorer?d=${d.kode}`}>Jelajahi</Link>
              </div>
            </article>
          ))}
        </section>
      </div>
    </div>
  );
}
