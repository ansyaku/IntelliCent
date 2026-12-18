import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Empty, PageHead } from '../../components/ui.jsx';
import { loadDataset, qid, qstr, query } from '../../lib/duckdb.js';
import LineChart from './LineChart.jsx';

// Explorer membaca Parquet resmi (public/data/official/) langsung di browser lewat DuckDB-WASM.
// Data berformat panjang: setiap kombinasi dimensi = satu seri; waktu dari kolom `tanggal`.

const META = new Set(['pipeline', 'penerbit', 'periode']);
const MAKS_SERI = 8;
// Palet kategorikal tervalidasi (urutan tetap, tidak diputar). Warna mengikuti seri, bukan urutan.
const PALET = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];
const nf = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 4 });
const fmt = (v) => (v == null || Number.isNaN(v) ? '–' : nf.format(v));
const SUMMARY_COLS = ['Seri', 'n', 'Min', 'Q1', 'Median', 'Q3', 'Maks', 'Rerata', 'SD'];

function useWarnaSeri() {
  const map = useRef(new Map());
  return (keys) => {
    const aktif = new Set(keys);
    for (const k of [...map.current.keys()]) if (!aktif.has(k)) map.current.delete(k);
    const dipakai = new Set(map.current.values());
    for (const k of keys) {
      if (map.current.has(k)) continue;
      const slot = PALET.findIndex((_, i) => !dipakai.has(i));
      map.current.set(k, slot);
      dipakai.add(slot);
    }
    return (k) => PALET[map.current.get(k)];
  };
}

function unduhCsv(nama, rows) {
  if (!rows.length) return;
  const cols = Object.keys(rows[0]);
  const esc = (v) => (v == null ? '' : /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  const csv = [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = `${nama}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

export default function Explorer() {
  const [params] = useSearchParams();
  const kode = params.get('d');
  const [kat, setKat] = useState(null);
  const [skema, setSkema] = useState(null); // { dims, codelist, waktu, nilai, tahun: [min, max] }
  const [sel, setSel] = useState({});
  const [tahun, setTahun] = useState([null, null]);
  const [mode, setMode] = useState('nilai');
  const [view, setView] = useState('grafik');
  const [rows, setRows] = useState([]);
  const [ringkas, setRingkas] = useState([]);
  const [status, setStatus] = useState('memuat');
  const [err, setErr] = useState('');
  const warna = useWarnaSeri();

  // 1. Katalog + skema dataset
  useEffect(() => {
    if (!kode) return;
    let batal = false;
    (async () => {
      try {
        setStatus('memuat'); setErr(''); setMode('nilai'); setSkema(null); setRows([]); setRingkas([]);
        const katalog = await fetch('./data/katalog.json', { cache: 'no-store' }).then((r) => r.json());
        const k = katalog.find((d) => d.kode === kode);
        if (!k) throw new Error(`Dataset ${kode} tidak ada di katalog.`);
        if (batal) return;
        setKat(k);
        await loadDataset(kode, k.berkas);
        const desc = await query(`DESCRIBE SELECT * FROM ${qid(kode)}`);
        const tipe = Object.fromEntries(desc.map((d) => [d.column_name, d.column_type]));
        const dimsAll = desc.filter((d) => d.column_type === 'VARCHAR' && !META.has(d.column_name)).map((d) => d.column_name);
        const nilai = desc.find((d) => ['DOUBLE', 'FLOAT', 'DECIMAL'].some((t) => d.column_type.startsWith(t)))?.column_name;
        const waktu = tipe.tanggal === 'DATE' ? 'tanggal' : null;
        if (!nilai || !waktu) throw new Error('Dataset belum punya kolom nilai (angka) dan tanggal.');
        const codelist = {};
        for (const d of dimsAll) {
          codelist[d] = (await query(`SELECT ${qid(d)} AS v, count(*) AS n FROM ${qid(kode)} GROUP BY 1 ORDER BY 1`)).map((r) => r.v);
        }
        const [{ a, b }] = await query(`SELECT year(min(${qid(waktu)})) AS a, year(max(${qid(waktu)})) AS b FROM ${qid(kode)}`);
        // Kolom kode_* (mis. kode_indikator) sepadan 1:1 dengan dimensi lain: tidak dijadikan filter.
        const dims = dimsAll.filter((d) => codelist[d].length > 1 && !d.startsWith('kode_'));
        // Pilihan awal: Indonesia bila ada (IDR/IDN/ID), lalu satu nilai di dimensi pertama; sisanya "Semua".
        const awal = {};
        for (const d of dims) {
          const id = ['IDR', 'IDN', 'ID'].find((v) => codelist[d].includes(v));
          if (id) awal[d] = [id];
          // Frekuensi campuran (mis. bulanan + total tahunan) jangan digambar bersama.
          if (d === 'frekuensi') awal[d] = [codelist[d].includes('Bulanan') ? 'Bulanan' : codelist[d][0]];
        }
        if (dims[0] && !awal[dims[0]]) awal[dims[0]] = [codelist[dims[0]][0]];
        if (batal) return;
        setSkema({ dims, codelist, waktu, nilai, tahun: [a, b] });
        setSel(awal);
        setTahun([a, b]);
        setStatus('siap');
      } catch (e) {
        if (!batal) { setErr(e.message || String(e)); setStatus('gagal'); }
      }
    })();
    return () => { batal = true; };
  }, [kode]);

  // 2. Data untuk pilihan filter
  const where = useMemo(() => {
    if (!skema) return '';
    const s = [`year(${qid(skema.waktu)}) BETWEEN ${Number(tahun[0]) || skema.tahun[0]} AND ${Number(tahun[1]) || skema.tahun[1]}`];
    for (const d of skema.dims) if (sel[d]?.length) s.push(`${qid(d)} IN (${sel[d].map(qstr).join(', ')})`);
    return 'WHERE ' + s.join(' AND ');
  }, [skema, sel, tahun]);

  useEffect(() => {
    if (!skema) return;
    let batal = false;
    const semuaDim = Object.keys(skema.codelist);
    const kunci = `concat_ws(' · ', ${semuaDim.map(qid).join(', ')})`;
    (async () => {
      try {
        const [data, stat] = await Promise.all([
          query(`SELECT ${semuaDim.map(qid).join(', ')}, ${kunci} AS seri, periode, epoch_ms(${qid(skema.waktu)}) AS t, ${qid(skema.nilai)} AS nilai
                 FROM ${qid(kode)} ${where} ORDER BY seri, t`),
          query(`SELECT ${kunci} AS seri, count(*) AS n, min(${qid(skema.nilai)}) AS min,
                   quantile_cont(${qid(skema.nilai)}, 0.25) AS q1, median(${qid(skema.nilai)}) AS med,
                   quantile_cont(${qid(skema.nilai)}, 0.75) AS q3, max(${qid(skema.nilai)}) AS max,
                   avg(${qid(skema.nilai)}) AS mean, stddev_samp(${qid(skema.nilai)}) AS sd
                 FROM ${qid(kode)} ${where} GROUP BY 1 ORDER BY 1`),
        ]);
        if (!batal) { setRows(data); setRingkas(stat); }
      } catch (e) {
        if (!batal) { setErr(e.message || String(e)); setStatus('gagal'); }
      }
    })();
    return () => { batal = true; };
  }, [skema, where, kode]);

  // 3. Susun seri; label hanya memakai dimensi yang berbeda antar seri.
  const seri = useMemo(() => {
    if (!skema) return [];
    const by = new Map();
    for (const r of rows) {
      if (!by.has(r.seri)) by.set(r.seri, { key: r.seri, dimVals: r, points: [] });
      by.get(r.seri).points.push({ t: r.t, v: r.nilai, periode: r.periode });
    }
    const list = [...by.values()].slice(0, MAKS_SERI);
    // Label: ambil dimensi yang berbeda antar seri, lewati yang tidak menambah pembeda (mis. negara ↔ mata_uang).
    const labelDim = [];
    const unik = (ds) => new Set(list.map((x) => ds.map((d) => x.dimVals[d]).join('|'))).size;
    for (const d of Object.keys(skema.codelist)) if (unik([...labelDim, d]) > unik(labelDim)) labelDim.push(d);
    if (!labelDim.length) labelDim.push(...skema.dims.slice(0, 1));
    // Indeks: basis = periode pertama ketika semua seri sudah punya data (basis bersama).
    const tBasis = Math.max(...list.map((x) => x.points.find((p) => p.v)?.t ?? -Infinity));
    for (const s of list) {
      s.label = labelDim.map((d) => s.dimVals[d]).join(' · ') || kat?.judul || kode;
      if (mode === 'indeks') {
        const bp = s.points.find((p) => p.t >= tBasis && p.v);
        s.points = s.points.filter((p) => p.t >= tBasis).map((p) => ({ ...p, v: bp ? (p.v / bp.v) * 100 : null }));
        s.basis = bp?.periode;
      }
    }
    const warnaDari = warna(list.map((s) => s.key));
    for (const s of list) s.color = warnaDari(s.key);
    return list;
  }, [rows, skema, mode, kat, kode]); // eslint-disable-line react-hooks/exhaustive-deps

  const jumlahSeri = new Set(rows.map((r) => r.seri)).size;
  const rasio = useMemo(() => {
    const maks = seri.map((s) => Math.max(...s.points.map((p) => Math.abs(p.v) || 0)));
    return maks.length > 1 ? Math.max(...maks) / Math.max(Math.min(...maks), 1e-12) : 1;
  }, [seri]);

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

  const toggle = (d, v) => setSel((s) => {
    const cur = s[d] || [];
    return { ...s, [d]: cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v] };
  });
  const labelSeri = new Map(seri.map((s) => [s.key, s.label]));
  const tabel = [...rows].reverse().slice(0, 300);

  return (
    <div className="container page">
      <PageHead title={kat?.judul || kode} sub={kat ? `${kat.kode} · versi ${kat.versi} · ${kat.sumber} · ${kat.frekuensi} · rilis ${kat.rilis}` : 'Memuat katalog…'}>
        <button className="btn" onClick={() => navigator.clipboard?.writeText(location.href)}>Salin tautan</button>
        <button className="btn primary" disabled={!rows.length}
          onClick={() => unduhCsv(`${kode}_pilihan`, rows.map(({ t, seri: _s, ...r }) => ({ ...r, tanggal: new Date(t).toISOString().slice(0, 10) })))}>Unduh CSV</button>
      </PageHead>

      {status === 'gagal' && <p className="note small" role="alert">Gagal memuat: {err}</p>}
      {status === 'memuat' && <p className="small muted">Menyiapkan DuckDB di browser dan membaca {kode}.parquet…</p>}

      {skema && (
        <div className="row">
          <aside className="side card stack" aria-label="Filter dimensi" style={{ gap: 16 }}>
            <h2>Filter</h2>
            {skema.dims.length === 0 && <p className="small muted">Dataset ini hanya punya satu seri.</p>}
            {skema.dims.map((d) => (
              <fieldset key={d} className="stack" style={{ gap: 6, border: 0, padding: 0, margin: 0 }}>
                <legend className="small" style={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--muted)', marginBottom: 6 }}>
                  {d.replace(/_/g, ' ')} <span style={{ fontWeight: 400, textTransform: 'none', letterSpacing: 0 }}>({sel[d]?.length || 'semua'})</span>
                </legend>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  <button type="button" className="chip" aria-pressed={!sel[d]?.length} onClick={() => setSel((s) => ({ ...s, [d]: [] }))}
                    style={{ cursor: 'pointer', border: 0, background: !sel[d]?.length ? 'var(--brand-soft)' : undefined, color: !sel[d]?.length ? 'var(--brand-strong)' : undefined }}>Semua</button>
                  {skema.codelist[d].map((v) => {
                    const on = sel[d]?.includes(v);
                    return (
                      <button key={v} type="button" className="chip mono" aria-pressed={on} onClick={() => toggle(d, v)}
                        style={{ cursor: 'pointer', border: 0, background: on ? 'var(--brand)' : undefined, color: on ? 'var(--brand-ink)' : undefined }}>{v}</button>
                    );
                  })}
                </div>
              </fieldset>
            ))}
            <fieldset className="stack" style={{ gap: 6, border: 0, padding: 0, margin: 0 }}>
              <legend className="small" style={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--muted)', marginBottom: 6 }}>Tahun</legend>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input className="input mono" type="number" aria-label="Tahun awal" min={skema.tahun[0]} max={skema.tahun[1]} value={tahun[0] ?? ''} onChange={(e) => setTahun([e.target.value, tahun[1]])} style={{ width: 96 }} />
                <span className="muted">–</span>
                <input className="input mono" type="number" aria-label="Tahun akhir" min={skema.tahun[0]} max={skema.tahun[1]} value={tahun[1] ?? ''} onChange={(e) => setTahun([tahun[0], e.target.value])} style={{ width: 96 }} />
              </div>
              <button type="button" className="btn" style={{ alignSelf: 'flex-start' }} onClick={() => setTahun(skema.tahun)}>Semua tahun ({skema.tahun[0]}–{skema.tahun[1]})</button>
            </fieldset>
            <fieldset className="stack" style={{ gap: 6, border: 0, padding: 0, margin: 0 }}>
              <legend className="small" style={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--muted)', marginBottom: 6 }}>Skala</legend>
              <div className="seg" role="group" aria-label="Skala">
                <button type="button" aria-pressed={mode === 'nilai'} onClick={() => setMode('nilai')}>Nilai asli</button>
                <button type="button" aria-pressed={mode === 'indeks'} onClick={() => setMode('indeks')}>Indeks (awal = 100)</button>
              </div>
            </fieldset>
          </aside>

          <section className="main stack" style={{ gap: 16 }}>
            <div className="seg" role="group" aria-label="Tampilan">
              {[['grafik', 'Grafik + tabel'], ['metadata', 'Metadata']].map(([v, t]) => (
                <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}>{t}</button>
              ))}
            </div>

            {view === 'grafik' && (
              <>
                <div className="card stack" style={{ gap: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'baseline' }}>
                    <h2 style={{ margin: 0 }}>{mode === 'indeks' ? `Indeks (${seri[0]?.basis ?? 'awal'} = 100)` : `${skema.nilai}${kode.startsWith('KURS_USD') ? ' · per 1 USD' : ''}${kat?.satuan ? ` · ${kat.satuan}` : ''}`}</h2>
                    <span className="small muted">{fmt(rows.length)} baris · {jumlahSeri} seri</span>
                  </div>
                  {jumlahSeri > MAKS_SERI && <p className="note small">Ada {jumlahSeri} seri; grafik menampilkan {MAKS_SERI} pertama. Persempit filter untuk melihat sisanya.</p>}
                  {mode === 'nilai' && rasio > 20 && <p className="note small">Skala antar seri sangat berbeda (hingga {fmt(Math.round(rasio))}×), sehingga seri kecil tampak datar. Pilih <b>Indeks (awal = 100)</b> untuk membandingkan pergerakannya.</p>}
                  {seri.length === 0 ? <p className="small muted">Tidak ada data untuk pilihan ini.</p> : <LineChart series={seri} format={fmt} />}
                </div>

                <Keterangan kat={kat} />

                <div className="card flush">
                  <div className="card-head" style={{ padding: '16px 22px 0' }}>
                    <h2>Ringkasan per seri</h2>
                    <span className="small muted">Nilai asli untuk pilihan filter · kuartil interpolasi linear</span>
                  </div>
                  <div className="scroll-x">
                    <table className="table" style={{ minWidth: 820 }}>
                      <thead><tr>{SUMMARY_COLS.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
                      <tbody>
                        {ringkas.length === 0 && <tr><td colSpan={SUMMARY_COLS.length} className="muted small">Belum ada data.</td></tr>}
                        {ringkas.map((r) => (
                          <tr key={r.seri}>
                            <th scope="row">{labelSeri.get(r.seri) || r.seri}</th>
                            {['n', 'min', 'q1', 'med', 'q3', 'max', 'mean', 'sd'].map((k) => <td key={k} className="mono">{fmt(r[k])}</td>)}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="card flush">
                  <div className="card-head" style={{ padding: '16px 22px 0' }}>
                    <h2>Tabel</h2>
                    <span className="small muted">{rows.length > 300 ? `300 baris terbaru dari ${fmt(rows.length)} · unduh CSV untuk semuanya` : `${fmt(rows.length)} baris`}</span>
                  </div>
                  <div className="scroll-x" style={{ maxHeight: 420, overflowY: 'auto' }}>
                    <table className="table small">
                      <thead><tr><th scope="col">Seri</th><th scope="col">Periode</th><th scope="col" style={{ textAlign: 'right' }}>{skema.nilai}</th></tr></thead>
                      <tbody>
                        {tabel.map((r, i) => (
                          <tr key={i}><td>{labelSeri.get(r.seri) || r.seri}</td><td className="mono">{r.periode}</td><td className="mono" style={{ textAlign: 'right' }}>{fmt(r.nilai)}</td></tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}

            {view === 'metadata' && kat && (
              <div className="card stack" style={{ gap: 10 }}>
                <h2>Metadata</h2>
                <p className="small">{kat.deskripsi}</p>
                <table className="table small">
                  <tbody>
                    {[['Kode', kat.kode], ['Versi', kat.versi], ['Rilis', kat.rilis], ['Sumber', kat.sumber], ['Frekuensi', kat.frekuensi], ...(kat.satuan ? [['Satuan', kat.satuan]] : []),
                      ['Jumlah baris', fmt(kat.baris)], ['Rentang tahun', `${skema.tahun[0]}–${skema.tahun[1]}`], ['Berkas', kat.berkas],
                      ['Kolom nilai', skema.nilai], ...Object.entries(skema.codelist).map(([d, c]) => [`Dimensi: ${d}`, `${c.length} nilai · ${c.slice(0, 24).join(', ')}${c.length > 24 ? ', …' : ''}`])]
                      .map(([k, v]) => <tr key={k}><th scope="row" style={{ width: '28%' }}>{k}</th><td className={k === 'Berkas' ? 'mono' : undefined}>{v}</td></tr>)}
                  </tbody>
                </table>
                <Keterangan kat={kat} polos />
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

// Keterangan data: catatan yang ditulis di pipeline + catatan resmi sumber (mis. BPS), per pipeline.
function Keterangan({ kat, polos }) {
  const daftar = kat?.keterangan || [];
  if (!daftar.length) return null;
  const banyak = daftar.length > 1;
  const isi = (
    <>
      <h2 style={{ margin: 0 }}>Keterangan data</h2>
      {daftar.map((x, i) => (
        <div key={i} className="stack" style={{ gap: 6 }}>
          {banyak && <p className="small" style={{ margin: 0 }}><b>{x.judul}</b></p>}
          {x.keterangan && <p className="note small" style={{ margin: 0 }}>{x.keterangan}</p>}
          {x.catatan_sumber && (
            <p className="small muted" style={{ margin: 0, whiteSpace: 'pre-line' }}>
              <span>Catatan dari sumber{x.diperbarui_sumber ? ` (diperbarui ${x.diperbarui_sumber.slice(0, 10)})` : ''}:</span>{'\n'}{x.catatan_sumber}
            </p>
          )}
        </div>
      ))}
    </>
  );
  return polos ? <div className="stack" style={{ gap: 10, marginTop: 8 }}>{isi}</div> : <div className="card stack" style={{ gap: 10 }}>{isi}</div>;
}
