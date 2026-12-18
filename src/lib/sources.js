// Mengenali jenis sumber dari tautan yang ditempel pengguna.
// Pola URL BPS di bawah ini perlu dicocokkan lagi dengan dokumentasi
// WebAPI BPS saat penarik (fetcher) dibangun.

const tryB64 = (s) => {
  try { const t = atob(decodeURIComponent(s)); return /^[\x20-\x7E]+$/.test(t) ? t : null; } catch { return null; }
};

export function detectSource(input) {
  const raw = input.trim();
  if (!raw) return null;
  let url;
  try { url = new URL(raw); } catch {
    return { jenis: 'tidak dikenal', otomatis: 'Tidak', catatan: 'Bukan URL. Tempel tautan lengkap yang diawali https://' };
  }
  const host = url.hostname;
  const path = url.pathname;
  const domain = host.endsWith('.bps.go.id') && host !== 'www.bps.go.id' && host !== 'webapi.bps.go.id' ? host.split('.')[0] : 'nasional';

  if (/\.pdf$/i.test(path)) return { jenis: 'Publikasi PDF', otomatis: 'Manual', domain, catatan: 'Ekstrak tabelnya ke CSV/Excel, lalu unggah sebagai sumber manual.' };
  if (/\.(xlsx?|csv)$/i.test(path)) return { jenis: 'File tabel', otomatis: 'Sebagian', domain, catatan: 'Diunduh apa adanya; pemetaan kolom dibuat sekali di pipeline.' };

  if (host === 'webapi.bps.go.id') {
    const model = path.match(/\/model\/([a-z]+)/i)?.[1];
    const v = path.match(/\/var\/(\d+)/)?.[1];
    const d = path.match(/\/domain\/(\d+)/)?.[1];
    return {
      jenis: model === 'statictable' ? 'Tabel statis (WebAPI)' : 'Tabel dinamis (WebAPI)',
      otomatis: model === 'statictable' ? 'Sebagian' : 'Penuh',
      domain: d || domain, id: v,
      catatan: 'Butuh API key WebAPI BPS; simpan di variabel lingkungan, bukan di kode.',
    };
  }

  if (host.endsWith('bps.go.id')) {
    const m = path.match(/statistics-table\/(\d)\/([^/]+)/);
    if (m) {
      const kode = tryB64(m[2]);
      const jenis = { 1: 'Tabel statis', 2: 'Tabel dinamis', 3: 'Tabel (jenis 3)' }[m[1]] || 'Tabel BPS';
      return {
        jenis, otomatis: m[1] === '2' ? 'Penuh' : 'Sebagian', domain, id: m[2],
        catatan: kode ? `Kode tabel terbaca sebagai "${kode}"; perlu dipastikan padanannya di WebAPI.` : 'ID tabel perlu dipetakan ke WebAPI.',
      };
    }
    return { jenis: 'Halaman BPS', otomatis: 'Tidak', domain, catatan: 'Bukan tautan tabel. Buka tabelnya dulu, lalu salin tautannya.' };
  }
  return { jenis: 'Situs lain', otomatis: 'Tidak', catatan: 'Saat ini hanya sumber BPS dan file tabel yang dikenali.' };
}

export const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40);
