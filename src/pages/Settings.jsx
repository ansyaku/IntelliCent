import { PALETTE, DEFAULT_BRAND } from '../lib/theme.js';
import { PageHead, Swatches, useTheme } from '../components/ui.jsx';

export default function Settings() {
  const { brand, setBrand } = useTheme();
  const name = PALETTE.find((p) => p.hex === brand)?.name;
  const cmd = `npm run set-color -- ${brand.replace('#', '')}`;
  return (
    <div className="container page">
      <PageHead title="Settings" sub="Pengaturan portal. Hanya pemilik yang bisa membuka halaman ini." />

      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div>
          <h2>Warna dasar</h2>
          <p className="small muted">Pilih warna untuk seluruh IntelliCent. Kontras teks disesuaikan otomatis.</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          <Swatches />
          <span className="small">Dipilih: <strong>{name}</strong> <code>{brand}</code></span>
          {brand !== DEFAULT_BRAND && (
            <button type="button" className="btn" onClick={() => setBrand(DEFAULT_BRAND)}>Kembali ke default situs</button>
          )}
        </div>
        <div className="note small">
          Pilihan di sini langsung terlihat di browser ini. Agar berlaku untuk semua pengunjung, jalankan di folder repo lalu commit dan push:
          <pre className="code" style={{ marginTop: 8 }}>{cmd}</pre>
          Default situs sekarang: <code>{DEFAULT_BRAND}</code>
        </div>
      </section>

      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div>
          <h2>PIN pemilik</h2>
          <p className="small muted">PIN disimpan sebagai hash di repo. Ganti dengan perintah ini, lalu commit dan push:</p>
        </div>
        <pre className="code">npm run set-pin -- &lt;PIN baru&gt;</pre>
      </section>
    </div>
  );
}
