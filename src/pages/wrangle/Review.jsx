import { Link } from 'react-router-dom';
import { Empty, PageHead } from '../../components/ui.jsx';

const LAYERS = [
  ['Raw', 'Jawaban sumber apa adanya, per tanggal tarik', 'data/raw/'],
  ['Staging', 'Hasil pipeline: Parquet format panjang, belum resmi', 'data/staging/'],
  ['Review', 'Dibandingkan dengan versi aktif per kunci dan periode', 'halaman ini'],
  ['Official', 'Parquet berversi + katalog, dipakai Explore dan Analyze', 'data/official/'],
];

export default function Review() {
  return (
    <div className="container page">
      <PageHead title="Review" sub="Delta dari setiap tarikan ditinjau di sini sebelum di-merge ke data resmi.">
        <Link className="btn primary" to="/wrangle/sources">+ Sumber</Link>
      </PageHead>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
        {LAYERS.map(([n, d, p], i) => (
          <div key={n} className="card stack" style={{ gap: 6, borderColor: n === 'Review' ? 'var(--brand-line)' : undefined }}>
            <span className="small muted">Lapis {i + 1}</span>
            <h2>{n}</h2>
            <p className="small">{d}</p>
            <span className="small mono muted">{p}</span>
          </div>
        ))}
      </div>
      <Empty icon="wrangle" title="Antrean review kosong">
        Tarikan pertama akan muncul di sini dengan ringkasan: baris baru, nilai direvisi, status berubah, baris hilang, dan baris yang ditandai validasi.
      </Empty>
    </div>
  );
}
