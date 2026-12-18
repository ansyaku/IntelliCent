import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Empty, PageHead } from '../../components/ui.jsx';

const SUMMARY_COLS = ['Variabel', 'n', 'Min', 'Q1', 'Median', 'Q3', 'Maks', 'Rerata', 'SD', 'Sebaran'];

export default function Explorer() {
  const [params] = useSearchParams();
  const kode = params.get('d');
  const [view, setView] = useState('tabel');

  if (!kode) {
    return (
      <div className="container page">
        <PageHead title="Explorer" sub="Saring dimensi sebuah dataset, lihat ringkasan, grafik, dan tabelnya." />
        <Empty icon="explore" title="Pilih dataset dulu" action={<Link className="btn primary" to="/explore">Buka Catalog</Link>}>
          Explorer membaca struktur dataset (dimensi dan codelist) dari katalog, jadi panel filternya terbentuk otomatis.
        </Empty>
      </div>
    );
  }

  return (
    <div className="container page">
      <PageHead title={kode} sub="Dataset belum tersedia di katalog.">
        <button className="btn" disabled>Salin tautan</button>
        <button className="btn primary" disabled>Unduh</button>
      </PageHead>
      <div className="row">
        <aside className="side card" aria-label="Filter dimensi">
          <h2>Filter</h2>
          <p className="small muted">Dimensi dataset tampil di sini (wilayah, indikator, periode, …).</p>
        </aside>
        <section className="main">
          <div className="seg" role="group" aria-label="Tampilan">
            {['tabel', 'peta', 'metadata'].map((v) => (
              <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}>
                {v === 'tabel' ? 'Tabel + grafik' : v[0].toUpperCase() + v.slice(1)}
              </button>
            ))}
          </div>
          <div className="card flush">
            <div className="card-head" style={{ padding: '16px 22px 0' }}>
              <h2>Ringkasan per variabel</h2>
              <span className="small muted">Statistik lima serangkai untuk pilihan filter · kuartil metode Tukey</span>
            </div>
            <div className="scroll-x">
              <table className="table" style={{ minWidth: 900 }}>
                <thead><tr>{SUMMARY_COLS.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
                <tbody><tr><td colSpan={SUMMARY_COLS.length} className="muted small">Belum ada data.</td></tr></tbody>
              </table>
            </div>
          </div>
          <Empty title="Grafik dan tabel akan tampil di sini">Setelah dataset di-merge dari modul Wrangle.</Empty>
        </section>
      </div>
    </div>
  );
}
