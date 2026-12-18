import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Empty, PageHead } from '../../components/ui.jsx';
import { fmtDate, pipelines } from '../../lib/store.js';
import { downloadYaml } from '../../lib/pipelineYaml.js';

// Ganti nama kolom: header asli sumber tidak pernah berubah; setiap perubahan
// nama dicatat di riwayat kolom dan log pipeline, dan versi pipeline naik.
function rename(pipeline, asalId, baru) {
  const kolom = pipeline.kolom.map((c) => {
    if (c.asal_id !== asalId || c.nama === baru) return c;
    return { ...c, nama: baru, riwayat: [...c.riwayat, { dari: c.nama, ke: baru, at: new Date().toISOString() }] };
  });
  const k = pipeline.kolom.find((c) => c.asal_id === asalId);
  return {
    ...pipeline, kolom, versi: pipeline.versi + 1,
    log: [...pipeline.log, { at: new Date().toISOString(), oleh: 'pemilik', isi: `Ganti nama ${k.nama} → ${baru}` }],
  };
}

export default function Pipelines() {
  const [list, setList] = useState(pipelines.all);
  const [sel, setSel] = useState(list[0]?.id);
  const [draft, setDraft] = useState({});
  const r = list.find((x) => x.id === sel);

  const commit = (asalId) => {
    const baru = (draft[asalId] || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
    if (!baru) return;
    const next = rename(r, asalId, baru);
    pipelines.save(next);
    setList(pipelines.all());
    setDraft({ ...draft, [asalId]: undefined });
  };

  if (list.length === 0) {
    return (
      <div className="container page">
        <PageHead title="Pipelines" sub="Aturan mengubah data sumber ke format IntelliCent, lengkap dengan riwayatnya." />
        <Empty icon="wrangle" title="Belum ada pipeline" action={<Link className="btn primary" to="/wrangle/sources">Tambah sumber</Link>}>
          Pipeline dibuat saat kamu menambahkan sumber pertama kali.
        </Empty>
      </div>
    );
  }

  return (
    <div className="container page">
      <PageHead title="Pipelines" sub="Pemetaan memakai ID kolom dari sumber. Nama kolom boleh diubah; header asli dan riwayat namanya tetap tersimpan." />
      <div className="row">
        <aside className="side card stack">
          <h2>Pipeline ({list.length})</h2>
          {list.map((x) => (
            <button key={x.id} type="button" className="btn" onClick={() => setSel(x.id)}
              style={{ justifyContent: 'space-between', background: x.id === sel ? 'var(--brand-soft)' : undefined }}>
              <span className="mono" style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{x.id}</span><span className="small muted">v{x.versi}</span>
            </button>
          ))}
        </aside>
        {r && (
          <section className="main">
            <div className="card stack">
              <h2>{r.judul}</h2>
              <div className="small muted" style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                <span>{r.info?.jenis}</span><span>→ {r.dataset}</span><span className="chip brand">pipeline v{r.versi}</span>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <button className="btn" onClick={() => downloadYaml(r)}>Unduh YAML</button>
                <span className="small muted">Simpan sebagai <code>pipelines/{r.id}.yaml</code> di repo. Penarik (<code>npm run tarik</code> atau jadwal GitHub Actions) membaca folder itu.</span>
              </div>
            </div>
            <div className="card flush scroll-x">
              <table className="table" style={{ minWidth: 820 }}>
                <thead><tr>
                  <th scope="col" style={{ width: '14%' }}>ID di sumber</th>
                  <th scope="col" style={{ width: '22%' }}>Header asli</th>
                  <th scope="col" style={{ width: '30%' }}>Nama di dataset</th>
                  <th scope="col" style={{ width: '34%' }}>Riwayat nama</th>
                </tr></thead>
                <tbody>
                  {r.kolom.map((c) => (
                    <tr key={c.asal_id}>
                      <th scope="row" className="mono small">{c.asal_id}</th>
                      <td className="muted">{c.header_asal ?? c.header_bps}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <input className="input mono" aria-label={`Nama kolom ${c.asal_id}`} value={draft[c.asal_id] ?? c.nama}
                            onChange={(e) => setDraft({ ...draft, [c.asal_id]: e.target.value })}
                            onKeyDown={(e) => e.key === 'Enter' && commit(c.asal_id)} />
                          {draft[c.asal_id] !== undefined && draft[c.asal_id] !== c.nama && (
                            <button className="btn primary" onClick={() => commit(c.asal_id)}>Simpan</button>
                          )}
                        </div>
                      </td>
                      <td className="small">
                        {c.riwayat.length === 0 ? <span className="muted">belum pernah diubah</span>
                          : c.riwayat.map((h, i) => <div key={i}>{h.dari} → <b>{h.ke}</b> · <span className="muted">{fmtDate(h.at)}</span></div>)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="card stack">
              <h2>Riwayat pipeline</h2>
              {[...r.log].reverse().map((l, i) => (
                <div key={i} className="small" style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                  <span className="muted" style={{ width: 160 }}>{fmtDate(l.at)}</span><span>{l.isi}</span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
