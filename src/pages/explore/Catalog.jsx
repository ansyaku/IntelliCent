import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Empty, PageHead, useAuth } from '../../components/ui.jsx';

// Urutan tampilan topik & subtopik (yang tak terdaftar ditambahkan di belakang).
const TOPIK_ORDER = ['Transportasi', 'Perekonomian', 'Energi', 'Agrikultur', 'Lainnya'];
const SUB_ORDER = {
  Transportasi: ['Transportasi Laut', 'Transportasi Udara', 'Transportasi Darat'],
  Perekonomian: ['Moneter', 'Fiskal', 'International Trade'],
  Energi: ['Air', 'Gas', 'Minyak', 'Mineral', 'Lainnya'],
  Agrikultur: ['Kopi', 'Sawit', 'Karet', 'Kakao', 'Lainnya'],
};

const urut = (vals, order) => {
  const a = order.filter((x) => vals.includes(x));
  return [...a, ...vals.filter((x) => !a.includes(x)).sort()];
};

function Chip({ active, onClick, children }) {
  return (
    <button type="button" className="chip" aria-pressed={active} onClick={onClick}
      style={{ cursor: 'pointer', border: '1px solid var(--line)',
        background: active ? 'var(--accent)' : 'transparent',
        color: active ? '#06131d' : 'var(--ink-2)', fontWeight: active ? 700 : 500 }}>
      {children}
    </button>
  );
}

export default function Catalog() {
  const { authed } = useAuth();
  const [items, setItems] = useState(null);
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('rilis');
  const [sel, setSel] = useState({ topik: [], subtopik: [], sumber: [], frekuensi: [] });

  useEffect(() => {
    fetch('./data/katalog.json', { cache: 'no-store' }).then((r) => r.json()).then(setItems).catch(() => setItems([]));
  }, []);

  const toggle = (facet, val) => setSel((s) => ({
    ...s, [facet]: s[facet].includes(val) ? s[facet].filter((x) => x !== val) : [...s[facet], val],
  }));
  const reset = () => setSel({ topik: [], subtopik: [], sumber: [], frekuensi: [] });
  const adaFilter = sel.topik.length || sel.subtopik.length || sel.sumber.length || sel.frekuensi.length;

  // Pohon topik + daftar sumber/frekuensi dari katalog.
  const { pohon, sumberList, frekList } = useMemo(() => {
    const list = items || [];
    const byTopik = {};
    for (const d of list) {
      const t = d.topik || 'Lainnya';
      (byTopik[t] ||= new Set());
      if (d.subtopik) byTopik[t].add(d.subtopik);
    }
    const pohon = urut(Object.keys(byTopik), TOPIK_ORDER).map((t) => ({
      topik: t, subs: urut([...byTopik[t]], SUB_ORDER[t] || []),
    }));
    const uniq = (k) => [...new Set(list.map((d) => d[k]).filter(Boolean))].sort();
    return { pohon, sumberList: uniq('sumber'), frekList: uniq('frekuensi') };
  }, [items]);

  const shown = useMemo(() => {
    let list = (items || []).filter((d) => !q || `${d.kode} ${d.judul} ${d.deskripsi}`.toLowerCase().includes(q.toLowerCase()));
    if (sel.topik.length || sel.subtopik.length) {
      list = list.filter((d) => sel.topik.includes(d.topik) || (d.subtopik && sel.subtopik.includes(d.subtopik)));
    }
    if (sel.sumber.length) list = list.filter((d) => sel.sumber.includes(d.sumber));
    if (sel.frekuensi.length) list = list.filter((d) => sel.frekuensi.includes(d.frekuensi));
    return sort === 'judul'
      ? [...list].sort((a, b) => a.judul.localeCompare(b.judul))
      : [...list].sort((a, b) => (b.rilis || '').localeCompare(a.rilis || ''));
  }, [items, q, sort, sel]);

  const Facet = ({ name, values, facet }) => values.length > 0 && (
    <div className="stack" style={{ gap: 6 }}>
      <span className="small" style={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--muted)' }}>{name}</span>
      {values.map((v) => (
        <label key={v} className="small" style={{ display: 'flex', gap: 8, alignItems: 'center', cursor: 'pointer' }}>
          <input type="checkbox" checked={sel[facet].includes(v)} onChange={() => toggle(facet, v)} />
          {v}
        </label>
      ))}
    </div>
  );

  return (
    <div className="container page">
      <PageHead title="Catalog" sub="Semua dataset resmi IntelliCent, siap dijelajahi dan diunduh.">
        <input className="input" type="search" placeholder="Cari dataset, indikator, atau kode" aria-label="Cari dataset"
          value={q} onChange={(e) => setQ(e.target.value)} style={{ width: 420, maxWidth: '100%' }} />
      </PageHead>
      <div className="row">
        <aside className="side card stack" aria-label="Saring hasil" style={{ gap: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ margin: 0 }}>Saring hasil</h2>
            {adaFilter ? <button type="button" className="small" onClick={reset}
              style={{ background: 'none', border: 'none', color: 'var(--accent)', cursor: 'pointer' }}>Reset</button> : null}
          </div>

          {/* Topik bertingkat */}
          {pohon.length > 0 && (
            <div className="stack" style={{ gap: 10 }}>
              <span className="small" style={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--muted)' }}>Topik</span>
              {pohon.map(({ topik, subs }) => (
                <div key={topik} className="stack" style={{ gap: 4 }}>
                  <label className="small" style={{ display: 'flex', gap: 8, alignItems: 'center', cursor: 'pointer', fontWeight: 600 }}>
                    <input type="checkbox" checked={sel.topik.includes(topik)} onChange={() => toggle('topik', topik)} />
                    {topik}
                  </label>
                  {subs.map((sub) => (
                    <label key={sub} className="small" style={{ display: 'flex', gap: 8, alignItems: 'center', cursor: 'pointer', paddingLeft: 22, color: 'var(--ink-2)' }}>
                      <input type="checkbox" checked={sel.subtopik.includes(sub)} onChange={() => toggle('subtopik', sub)} />
                      {sub}
                    </label>
                  ))}
                </div>
              ))}
            </div>
          )}

          <Facet name="Sumber" values={sumberList} facet="sumber" />
          <Facet name="Frekuensi" values={frekList} facet="frekuensi" />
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
          {items && items.length > 0 && shown.length === 0 && (
            <p className="small muted">Tidak ada dataset yang cocok dengan saringan. <button type="button" onClick={reset} style={{ background: 'none', border: 'none', color: 'var(--accent)', cursor: 'pointer' }}>Reset saringan</button></p>
          )}
          {shown.map((d) => (
            <article key={d.kode} className="card" style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
              <div style={{ flex: '999 1 420px', minWidth: 0 }} className="stack">
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><span className="chip mono">{d.kode}</span><span className="small muted">versi {d.versi}</span></div>
                <h2><Link to={`/explore/explorer?d=${d.kode}`} style={{ color: 'var(--ink)' }}>{d.judul}</Link></h2>
                <p className="small" style={{ color: 'var(--ink-2)' }}>{d.deskripsi}</p>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {d.subtopik && <Chip active={sel.subtopik.includes(d.subtopik)} onClick={() => toggle('subtopik', d.subtopik)}>{d.subtopik}</Chip>}
                  {d.topik && !d.subtopik && <Chip active={sel.topik.includes(d.topik)} onClick={() => toggle('topik', d.topik)}>{d.topik}</Chip>}
                  {d.sumber && <Chip active={sel.sumber.includes(d.sumber)} onClick={() => toggle('sumber', d.sumber)}>{d.sumber}</Chip>}
                  {d.frekuensi && <Chip active={sel.frekuensi.includes(d.frekuensi)} onClick={() => toggle('frekuensi', d.frekuensi)}>{d.frekuensi}</Chip>}
                </div>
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
