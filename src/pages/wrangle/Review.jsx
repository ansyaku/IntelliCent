import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Empty, PageHead } from '../../components/ui.jsx';

// Ringkasan review dibuat oleh scripts/review.py (dijalankan kurir setelah menarik data)
// dan dibaca dari public/data/review.json. Situs statis tidak bisa menulis ke repo,
// jadi persetujuan dijalankan lewat workflow GitHub Actions "Setujui dataset".
const REPO = 'https://github.com/ansyaku/IntelliCent';
const SETUJUI_URL = `${REPO}/actions/workflows/setujui.yml`;
const TARIK_URL = `${REPO}/actions/workflows/tarik.yml`;

const LAYERS = [
  ['Raw', 'Jawaban sumber apa adanya, per tanggal tarik', 'data/raw/'],
  ['Staging', 'Hasil pipeline: Parquet format panjang, belum resmi', 'data/staging/'],
  ['Review', 'Dibandingkan dengan versi resmi per kunci dan periode', 'halaman ini'],
  ['Official', 'Parquet berversi + katalog, dipakai Explore dan Analyze', 'public/data/official/'],
];

const nf = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 6 });
const fmt = (v) => (typeof v === 'number' ? nf.format(v) : v ?? '–');

const STATUS = {
  'dataset baru': { chip: 'brand', teks: 'Dataset baru' },
  'menunggu persetujuan': { chip: 'brand', teks: 'Ada perubahan' },
  'tidak ada perubahan': { chip: '', teks: 'Sama dengan resmi' },
};

function Contoh({ judul, rows }) {
  if (!rows?.length) return null;
  const cols = Object.keys(rows[0]);
  return (
    <div className="stack" style={{ gap: 6 }}>
      <h3 className="small" style={{ margin: 0 }}>{judul}</h3>
      <div className="card flush scroll-x">
        <table className="table small">
          <thead><tr>{cols.map((c) => <th key={c} scope="col" className="mono">{c}</th>)}</tr></thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>{cols.map((c) => <td key={c} className={typeof r[c] === 'number' ? 'mono' : undefined}>{fmt(r[c])}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Angka({ label, n, tegas }) {
  return (
    <div className="card" style={{ background: 'var(--bg)', border: 0, padding: '10px 14px', minWidth: 120 }}>
      <div className="small muted">{label}</div>
      <strong style={{ fontSize: 20, color: tegas && n > 0 ? 'var(--ink)' : undefined }}>{fmt(n)}</strong>
    </div>
  );
}

function KartuDataset({ r }) {
  const st = STATUS[r.status] || { chip: '', teks: r.status };
  const perlu = r.status !== 'tidak ada perubahan';
  return (
    <article className="card stack" style={{ gap: 14, borderColor: perlu ? 'var(--brand-line)' : undefined }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <h2 className="mono" style={{ margin: 0 }}>{r.dataset}</h2>
          <span className={`chip ${st.chip}`}>{st.teks}</span>
        </div>
        {perlu && (
          <a className="btn primary" href={SETUJUI_URL} target="_blank" rel="noreferrer"
            title={`Buka workflow, klik Run workflow, isi dataset: ${r.dataset}`}>Setujui di GitHub ↗</a>
        )}
      </div>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <Angka label="Baris staging" n={r.baris_staging} />
        <Angka label="Baris resmi" n={r.baris_resmi} />
        <Angka label="Baru" n={r.baru} tegas />
        <Angka label="Nilai direvisi" n={r.direvisi} tegas />
        <Angka label="Hilang" n={r.hilang} tegas />
        {r.kunci_ganda > 0 && <Angka label="Kunci ganda" n={r.kunci_ganda} tegas />}
      </div>

      <div className="card flush scroll-x">
        <table className="table small">
          <thead><tr>
            <th scope="col">Pipeline</th><th scope="col">Penerbit</th><th scope="col">Baris</th>
            <th scope="col">Periode</th><th scope="col">Ditarik</th>
          </tr></thead>
          <tbody>
            {r.pipelines.map((p) => (
              <tr key={p.pipeline}>
                <th scope="row" className="mono">{p.pipeline}</th>
                <td>{p.penerbit}</td>
                <td className="mono">{fmt(p.baris)}</td>
                <td className="mono">{p.periode_awal ? `${p.periode_awal} – ${p.periode_akhir}` : '–'}</td>
                <td className="mono muted">{p.ditarik_pada}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <details>
        <summary className="small" style={{ cursor: 'pointer' }}>Contoh baris (terbaru dulu) · kunci: <span className="mono">{r.kunci.join(', ')}</span></summary>
        <div className="stack" style={{ gap: 12, marginTop: 12 }}>
          <Contoh judul="Baru" rows={r.contoh.baru} />
          <Contoh judul="Nilai direvisi" rows={r.contoh.direvisi} />
          <Contoh judul="Hilang dari sumber" rows={r.contoh.hilang} />
        </div>
      </details>

      {perlu && (
        <p className="small muted" style={{ margin: 0 }}>
          Menyetujui: buka tombol di atas → <b>Run workflow</b> → isi dataset <code>{r.dataset}</code> → <b>Run</b>.
          Staging disalin ke <code>public/data/official/{r.dataset}.parquet</code>, katalog diperbarui, dan situs dibangun ulang (±2 menit).
          Dari laptop: <code>python3 scripts/setujui.py {r.dataset}</code>.
        </p>
      )}
    </article>
  );
}

export default function Review() {
  const [data, setData] = useState(null);
  useEffect(() => {
    fetch('./data/review.json', { cache: 'no-store' }).then((r) => r.json()).then(setData).catch(() => setData({ dataset: [] }));
  }, []);
  const list = data?.dataset || [];
  const antre = list.filter((r) => r.status !== 'tidak ada perubahan');

  return (
    <div className="container page">
      <PageHead title="Review" sub="Delta dari setiap tarikan ditinjau di sini sebelum di-merge ke data resmi.">
        <a className="btn" href={TARIK_URL} target="_blank" rel="noreferrer">Tarik sekarang ↗</a>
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

      {data === null && <p className="small muted">Memuat…</p>}
      {data && list.length === 0 && (
        <Empty icon="wrangle" title="Antrean review kosong">
          Tarikan pertama akan muncul di sini dengan ringkasan: baris baru, nilai direvisi, dan baris hilang.
        </Empty>
      )}
      {list.length > 0 && (
        <div className="stack" style={{ gap: 16 }}>
          <p className="small muted" style={{ margin: 0 }}>
            {antre.length ? `${antre.length} dataset menunggu persetujuan` : 'Semua dataset sama dengan versi resmi'} · ringkasan dibuat {data.dibuat} WIB
          </p>
          {[...antre, ...list.filter((r) => r.status === 'tidak ada perubahan')].map((r) => <KartuDataset key={r.dataset} r={r} />)}
        </div>
      )}
    </div>
  );
}
