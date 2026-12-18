import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Empty, PageHead, useAuth } from '../../components/ui.jsx';

export default function Collections() {
  const { authed } = useAuth();
  const [cols, setCols] = useState(null);
  useEffect(() => {
    fetch('./data/collections.json', { cache: 'no-store' }).then((r) => r.json()).then(setCols).catch(() => setCols([]));
  }, []);

  return (
    <div className="container page">
      <PageHead title="Collections" sub="Kumpulan dataset dan tampilan tersimpan. Satu dataset bisa masuk ke banyak collection." />
      {cols && cols.length === 0 && (
        <Empty title="Belum ada collection" action={authed && <Link className="btn primary" to="/create">Buat lewat SQL Studio</Link>}>
          Collection dibuat oleh pemilik di modul Create, lalu tampil di sini untuk semua pengunjung.
        </Empty>
      )}
      <div className="grid">
        {(cols || []).map((c) => (
          <article key={c.id} className="card stack">
            <h2>{c.nama}</h2>
            <p className="small muted">{c.deskripsi}</p>
            <span className="small">{c.items?.length || 0} item</span>
          </article>
        ))}
      </div>
    </div>
  );
}
