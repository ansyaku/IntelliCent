import { useState } from 'react';
import { PageHead } from '../../components/ui.jsx';
import { fmtDate, queries } from '../../lib/store.js';

const STARTER = `-- Contoh: gabungkan dua dataset per provinsi dan tahun
SELECT a.wilayah, a.tahun,
       a.nilai / b.nilai AS rasio
FROM   dataset_a a
JOIN   dataset_b b USING (wilayah, tahun);`;

export default function SqlStudio() {
  const [list, setList] = useState(queries.all);
  const [name, setName] = useState('kueri_baru');
  const [sql, setSql] = useState(STARTER);
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState('');
  const current = list.find((q) => q.name === name);

  const save = () => {
    const { changed } = queries.saveVersion(name.trim(), sql, note.trim());
    setList(queries.all());
    setNote('');
    setMsg(changed ? 'Versi baru tersimpan.' : 'Tidak ada perubahan sejak versi terakhir.');
  };
  const open = (q) => { setName(q.name); setSql(q.versions.at(-1).sql); setMsg(''); };

  return (
    <div className="container page">
      <PageHead title="SQL Studio" sub="Tulis kueri atas dataset resmi, simpan berversi, lalu jadikan dataset turunan." />
      <div className="row">
        <aside className="side">
          <div className="card stack">
            <h2>Kueri tersimpan</h2>
            {list.length === 0 && <p className="small muted">Belum ada. Simpan kueri pertama di sebelah kanan.</p>}
            {list.map((q) => (
              <button key={q.name} type="button" className="btn" style={{ justifyContent: 'space-between', borderColor: q.name === name ? 'var(--brand-line)' : undefined, background: q.name === name ? 'var(--brand-soft)' : undefined }} onClick={() => open(q)}>
                <span className="mono">{q.name}.sql</span><span className="small muted">v{q.versions.length}</span>
              </button>
            ))}
          </div>
          {current && (
            <div className="card stack">
              <h2>Riwayat versi</h2>
              {[...current.versions].reverse().map((v) => (
                <div key={v.v} className="small" style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <button type="button" className="btn" style={{ height: 30, padding: '0 8px' }} onClick={() => setSql(v.sql)}>v{v.v}</button>
                  <span style={{ flex: 1 }}>{v.note || <span className="muted">tanpa catatan</span>}</span>
                  <span className="muted">{fmtDate(v.at)}</span>
                </div>
              ))}
            </div>
          )}
        </aside>

        <section className="main">
          <div className="card stack" style={{ gap: 12 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
              <label className="label" style={{ flex: '1 1 220px' }}>Nama kueri
                <input className="input mono" value={name} onChange={(e) => setName(e.target.value.replace(/[^a-z0-9_]/gi, '_').toLowerCase())} />
              </label>
              <label className="label" style={{ flex: '2 1 320px' }}>Catatan versi
                <input className="input" value={note} placeholder="mis. tambah filter 2018–2023" onChange={(e) => setNote(e.target.value)} />
              </label>
            </div>
            <label className="label">SQL (DuckDB)
              <textarea className="input mono" rows={12} value={sql} spellCheck={false} onChange={(e) => setSql(e.target.value)} style={{ background: '#15202B', color: '#E6EBF0', borderColor: '#15202B' }} />
            </label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <button className="btn" disabled title="Mesin DuckDB-WASM dipasang di tahap berikutnya">Jalankan</button>
              <button className="btn primary" onClick={save} disabled={!name.trim() || !sql.trim()}>Simpan versi</button>
              {msg && <span role="status" className="small muted">{msg}</span>}
            </div>
          </div>
          <div className="card stack">
            <h2>Simpan hasil sebagai dataset turunan</h2>
            <p className="small muted">Hasil kueri disimpan ke sebuah collection, lengkap dengan versi setiap dataset sumber. Saat sumber punya versi baru, kueri dijalankan ulang dan selisihnya masuk Review di modul Wrangle sebelum di-push.</p>
            <button className="btn" disabled>Simpan ke collection</button>
          </div>
        </section>
      </div>
    </div>
  );
}
