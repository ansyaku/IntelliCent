import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Empty, PageHead } from '../../components/ui.jsx';

const TRANSFORMS = ['Asli', 'Log natural', 'Perubahan %', 'Selisih', 'Lag 1 periode', 'Indeks tahun dasar', 'Per kapita', 'Z-score'];

const MODELS = [
  { id: 'ols', name: 'OLS', need: 'Data potong lintang atau gabungan. Galat baku robust (HC1).' },
  { id: 'fe', name: 'Efek tetap (FE)', need: 'Data panel: unit × beberapa periode. Uji Hausman dihitung bersama RE.' },
  { id: 're', name: 'Efek acak (RE)', need: 'Data panel: unit × beberapa periode. Uji Hausman dihitung bersama FE.' },
  { id: 'arma', name: 'ARMA(p, q)', need: 'Satu deret waktu stasioner: satu wilayah, kuartalan atau bulanan.', order: ['p', 'q'] },
  { id: 'arima', name: 'ARIMA(p, d, q)', need: 'Satu deret waktu; d = jumlah differencing.', order: ['p', 'd', 'q'] },
  { id: 'anova', name: 'ANOVA (ANAVA)', need: 'Membandingkan rerata antarkelompok, misalnya antarpulau.' },
];

const CORR = ['Pearson', 'Spearman', 'PRCC'];
const TABS = ['Deskriptif', 'Tren', 'Korelasi', 'Model'];

export default function Analyze() {
  const [tab, setTab] = useState('Model');
  const [model, setModel] = useState('ols');
  const [corr, setCorr] = useState('Pearson');
  const m = MODELS.find((x) => x.id === model);

  return (
    <div className="container page">
      <PageHead title="Analyze" sub="Gabungkan variabel dari beberapa dataset, ubah bentuknya, lalu uji hubungannya." />
      <div className="row">
        <aside className="side">
          <div className="card stack">
            <h2>Variabel</h2>
            <p className="small muted">Pilih Y dan X dari dataset di Catalog. Variabel turunan (misalnya PDB per kapita) dibuat di modul Create.</p>
            <label className="label">Transformasi tersedia
              <select className="input">{TRANSFORMS.map((t) => <option key={t}>{t}</option>)}</select>
            </label>
            <button className="btn block" disabled>+ Tambah variabel</button>
          </div>
          <div className="card stack">
            <h2>Gabung data</h2>
            <p className="small muted">Kunci gabung (misalnya provinsi × tahun) dan jumlah baris lengkap tampil di sini. Baris yang tidak lengkap ditampilkan, tidak dibuang diam-diam.</p>
          </div>
        </aside>

        <section className="main">
          <div className="seg" role="group" aria-label="Jenis analisis">
            {TABS.map((t) => <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)}>{t}</button>)}
          </div>

          {tab === 'Korelasi' && (
            <div className="card stack">
              <div className="card-head" style={{ margin: 0 }}>
                <h2>Korelasi</h2>
                <div className="seg" role="group" aria-label="Jenis korelasi">
                  {CORR.map((c) => <button key={c} type="button" aria-pressed={corr === c} onClick={() => setCorr(c)}>{c}</button>)}
                </div>
              </div>
              <p className="small muted">
                {corr === 'PRCC' ? 'Partial rank correlation: korelasi peringkat antara dua variabel setelah pengaruh variabel lain dikendalikan.'
                  : corr === 'Spearman' ? 'Korelasi peringkat: tahan terhadap pencilan dan hubungan monoton tak linear.'
                  : 'Korelasi linear antara dua variabel.'}
              </p>
            </div>
          )}

          {tab === 'Model' && (
            <div className="card stack" style={{ gap: 14 }}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                <h2>Model</h2>
                <div className="seg" role="group" aria-label="Jenis model">
                  {MODELS.map((x) => <button key={x.id} type="button" aria-pressed={model === x.id} onClick={() => setModel(x.id)}>{x.name}</button>)}
                </div>
              </div>
              {m.order && (
                <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
                  {m.order.map((o) => (
                    <label key={o} className="label" style={{ width: 80 }}>{o}<input className="input" type="number" min="0" defaultValue="1" /></label>
                  ))}
                  <label className="small" style={{ display: 'flex', gap: 8, alignItems: 'center', height: 40 }}><input type="checkbox" /> Pilih ordo otomatis (AIC)</label>
                </div>
              )}
              <p className="note">{m.need}</p>
              <p className="small muted">Keluaran: koefisien, SE, p, R², dan R² adjusted{m.id === 'anova' ? ', serta tabel F' : ''}. Kode Python, R, atau SQL untuk mengulang analisis ikut disediakan.</p>
            </div>
          )}

          {(tab === 'Deskriptif' || tab === 'Tren') && (
            <div className="card"><p className="small muted">{tab === 'Deskriptif' ? 'Statistik lima serangkai, rerata, SD, dan histogram per variabel.' : 'Grafik garis per variabel dan per wilayah.'}</p></div>
          )}

          <Empty icon="analyze" title="Belum ada variabel" action={<Link className="btn" to="/explore">Lihat Catalog</Link>}>
            Analisis aktif setelah ada dataset resmi. Korelasi, ANOVA, dan OLS dihitung di browser; FE, RE, dan ARIMA menyusul dengan pustaka statistik.
          </Empty>
        </section>
      </div>
    </div>
  );
}
