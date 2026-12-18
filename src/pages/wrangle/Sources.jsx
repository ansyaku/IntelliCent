import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageHead } from '../../components/ui.jsx';
import { detectSource, slug } from '../../lib/sources.js';
import { pipelines } from '../../lib/store.js';

// Kolom default datang dari jenis sumber (lib/sources.js). Untuk sumber tanpa
// kolom default (file tabel, PDF), kolom diisi setelah pratinjau raw tersedia.
const JADWAL = { kalender_rilis_bps: 'Ikuti kalender rilis sumber', harian: 'Harian', mingguan: 'Mingguan', bulanan: 'Bulanan', manual: 'Manual saja' };

export default function Sources() {
  const [url, setUrl] = useState('');
  const [judul, setJudul] = useState('');
  const [dataset, setDataset] = useState('');
  const [jadwal, setJadwal] = useState('kalender_rilis_bps');
  const [saved, setSaved] = useState(null);
  const info = useMemo(() => detectSource(url), [url]);
  const kolom = info?.kolom || [];
  const id = slug(judul || dataset || 'pipeline_baru');
  const ubahUrl = (v) => {
    setUrl(v); setSaved(null);
    const j = detectSource(v)?.jadwal;
    if (j) setJadwal(j);
  };

  const yaml = `id: ${id}
sumber:
  jenis: ${info ? slug(info.jenis) : '…'}${info?.penerbit ? `\n  penerbit: ${info.penerbit}` : ''}
  url: "${url || '…'}"${info?.domain ? `\n  domain: ${info.domain}` : ''}
target:
  dataset: ${dataset || '…'}
kolom:${kolom.length ? '\n' + kolom.map((c) => `  ${c.asal_id}: ${c.nama}`).join('\n') : ' []  # diisi setelah pratinjau raw'}
jadwal: ${jadwal}`;

  const save = () => {
    pipelines.save({
      id, judul: judul || id, url, dataset, jadwal, info, versi: 1,
      kolom: kolom.map((c) => ({ ...c, riwayat: [] })),
      log: [{ at: new Date().toISOString(), oleh: 'pemilik', isi: 'Pipeline dibuat' }],
    });
    setSaved(id);
  };

  return (
    <div className="container page">
      <PageHead title="Sources" sub="Tempel tautan sumber data sekali. Hasilnya disimpan sebagai pipeline, dan tarikan berikutnya berjalan otomatis." />
      <div className="card stack" style={{ gap: 14 }}>
        <label className="label" htmlFor="src" style={{ fontSize: 15, color: 'var(--ink)', fontWeight: 700 }}>Tautan sumber</label>
        <input id="src" className="input mono" style={{ height: 48 }} placeholder="https://www.bps.go.id/id/statistics-table/2/…  ·  https://stats.bis.org/api/v1/data/…  ·  https://www.bi.go.id/…"
          value={url} onChange={(e) => ubahUrl(e.target.value)} />
        {info && (
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
            <div className="card" style={{ background: 'var(--bg)', border: 0, padding: '12px 14px' }}><div className="small muted">Jenis</div><strong>{info.jenis}</strong></div>
            <div className="card" style={{ background: 'var(--bg)', border: 0, padding: '12px 14px' }}><div className="small muted">Bisa otomatis</div><strong>{info.otomatis}</strong></div>
            <div className="card" style={{ background: 'var(--bg)', border: 0, padding: '12px 14px' }}><div className="small muted">{info.penerbit ? 'Penerbit · cakupan' : 'Domain'}</div><strong>{info.penerbit ? [info.penerbit, info.domain].filter(Boolean).join(' · ') : (info.domain || '–')}</strong></div>
            <div className="card" style={{ background: 'var(--bg)', border: 0, padding: '12px 14px' }}><div className="small muted">ID</div><strong className="mono">{info.id || '–'}</strong></div>
          </div>
        )}
        {info?.catatan && <p className="note small">{info.catatan}</p>}
      </div>

      <div className="row">
        <section className="main card stack" style={{ gap: 12 }}>
          <h2>Pipeline</h2>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <label className="label" style={{ flex: '2 1 300px' }}>Judul sumber
              <input className="input" value={judul} placeholder="mis. Laju pertumbuhan PDB menurut lapangan usaha" onChange={(e) => setJudul(e.target.value)} />
            </label>
            <label className="label" style={{ flex: '1 1 180px' }}>Masuk ke dataset
              <input className="input mono" value={dataset} placeholder="PDB_LU" onChange={(e) => setDataset(e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, ''))} />
            </label>
            <label className="label" style={{ flex: '1 1 200px' }}>Jadwal tarik ulang
              <select className="input" value={jadwal} onChange={(e) => setJadwal(e.target.value)}>
                {Object.entries(JADWAL).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
              </select>
            </label>
          </div>
          <p className="small muted">Pemetaan kolom memakai ID kolom dari sumber, bukan teks header. Nama kolom bisa diubah nanti di Pipelines tanpa memutus tarikan berikutnya.</p>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <button className="btn primary" onClick={save} disabled={!info || !dataset}>Simpan pipeline</button>
            {saved && <span role="status" className="small">Pipeline <code>{saved}</code> tersimpan. <Link to="/wrangle/pipelines">Buka Pipelines</Link></span>}
          </div>
        </section>
        <aside className="side" style={{ maxWidth: 440, flexBasis: 360 }}>
          <pre className="code" aria-label="Pratinjau pipeline">{yaml}</pre>
        </aside>
      </div>
    </div>
  );
}
