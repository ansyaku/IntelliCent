// Mengenali jenis sumber dari tautan yang ditempel pengguna.
// Pola URL BPS di bawah ini perlu dicocokkan lagi dengan dokumentasi
// WebAPI BPS saat penarik (fetcher) dibangun.
// Setiap jenis sumber membawa kolom default (`kolom`) dan saran jadwal (`jadwal`).

const k = (asal_id, header_asal, nama, peran) => ({ asal_id, header_asal, nama, peran });

// Tabel dinamis BPS (vervar, turvar, tahun, turtahun, nilai).
export const KOLOM_BPS = [
  k('vervar', 'Wilayah', 'wilayah', 'Dimensi'),
  k('turvar', 'Turunan variabel', 'kategori', 'Dimensi'),
  k('tahun+turtahun', 'Tahun · Periode', 'periode', 'Waktu'),
  k('datacontent', 'Nilai', 'nilai', 'Nilai'),
];

// BIS SDMX (CSV): kolom per dataflow. Dataflow lain memakai kolom SDMX umum.
const KOLOM_BIS = {
  WS_XRU: [
    k('CURRENCY', 'Currency', 'mata_uang', 'Dimensi'),
    k('REF_AREA', 'Reference area', 'negara', 'Dimensi'),
    k('FREQ', 'Frequency', 'frekuensi', 'Dimensi'),
    k('COLLECTION', 'Collection (A rata-rata · E akhir periode)', 'jenis', 'Dimensi'),
    k('TIME_PERIOD', 'Time period', 'periode', 'Waktu'),
    k('OBS_VALUE', 'Observation value (per USD)', 'nilai', 'Nilai'),
  ],
  WS_CBPOL: [
    k('REF_AREA', 'Reference area', 'negara', 'Dimensi'),
    k('FREQ', 'Frequency', 'frekuensi', 'Dimensi'),
    k('TIME_PERIOD', 'Time period', 'periode', 'Waktu'),
    k('OBS_VALUE', 'Observation value (%)', 'nilai', 'Nilai'),
  ],
};
const KOLOM_SDMX = [
  k('REF_AREA', 'Reference area', 'negara', 'Dimensi'),
  k('FREQ', 'Frequency', 'frekuensi', 'Dimensi'),
  k('TIME_PERIOD', 'Time period', 'periode', 'Waktu'),
  k('OBS_VALUE', 'Observation value', 'nilai', 'Nilai'),
];
// World Bank Data360 (JSON, diratakan penarik menjadi CSV).
const KOLOM_DATA360 = [
  k('INDICATOR_NAME', 'Nama indikator (dari kamus WDI)', 'indikator', 'Dimensi'),
  k('INDICATOR', 'Kode indikator WDI', 'kode_indikator', 'Dimensi'),
  k('REF_AREA', 'Reference area (ISO3)', 'negara', 'Dimensi'),
  k('UNIT_MEASURE', 'Unit of measure', 'satuan', 'Dimensi'),
  k('FREQ', 'Frequency', 'frekuensi', 'Dimensi'),
  k('TIME_PERIOD', 'Time period', 'periode', 'Waktu'),
  k('OBS_VALUE', 'Observation value', 'nilai', 'Nilai'),
];
// Hubnet Kemenhub (get-data-api, JSON array datar). Kolom mengikuti isi dataset;
// contoh di bawah untuk dataset pelabuhan. `frekuensi` ditambahkan penarik.
const KOLOM_HUBNET = [
  k('wilayah', 'Wilayah/provinsi', 'wilayah', 'Dimensi'),
  k('jenis_pelabuhan', 'Jenis pelabuhan', 'jenis_pelabuhan', 'Dimensi'),
  k('kategori_pelabuhan', 'Kategori pelabuhan', 'kategori', 'Dimensi'),
  k('tahun', 'Tahun', 'periode', 'Waktu'),
  k('jumlah', 'Nilai', 'nilai', 'Nilai'),
];
const BIS_FLOW = { WS_XRU: 'Kurs terhadap USD', WS_CBPOL: 'Suku bunga kebijakan bank sentral' };

// Halaman Bank Indonesia (bi.go.id).
const BI = [
  {
    pola: /\/statistik\/indikator\/bi-rate\.aspx/i,
    jenis: 'BI-Rate (halaman BI)', otomatis: 'Penuh', id: 'bi-rate', jadwal: 'bulanan',
    catatan: 'Seluruh riwayat sejak Apr 2016 ada di data grafik halaman (HiddenFieldChartData). Tarik dengan curl: firewall BI memutus koneksi dari Python. Riwayat 2005–2016 (BI Rate lama) ada di BIS WS_CBPOL.',
    kolom: [
      k('chart[0]', 'Tanggal rapat', 'periode', 'Waktu'),
      k('chart[1]', 'BI-Rate', 'nilai', 'Nilai'),
    ],
  },
  {
    pola: /\/informasi-kurs\/transaksi-bi/i,
    jenis: 'Kurs Transaksi BI (halaman BI)', otomatis: 'Sebagian', id: 'kurs-transaksi-bi', jadwal: 'harian',
    catatan: 'Tombol Export saat ini selalu memberi kurs hari ini untuk semua mata uang; cara menarik rentang historis belum dipastikan. Tidak ada RUB, KHR, MMK.',
    kolom: [
      k('Tanggal', 'Tanggal', 'tanggal', 'Waktu'),
      k('Mata Uang', 'Mata Uang', 'mata_uang', 'Dimensi'),
      k('Nilai', 'Nilai (satuan)', 'satuan', 'Dimensi'),
      k('Kurs Jual', 'Kurs Jual', 'kurs_jual', 'Nilai'),
      k('Kurs Beli', 'Kurs Beli', 'kurs_beli', 'Nilai'),
    ],
  },
  {
    pola: /\/informasi-kurs\/jisdor/i,
    jenis: 'JISDOR (halaman BI)', otomatis: 'Sebagian', id: 'jisdor', jadwal: 'harian',
    catatan: 'Kurs acuan USD/IDR sejak 2013. Cara menarik rentang historis belum dipastikan.',
    kolom: [
      k('Tanggal', 'Tanggal', 'tanggal', 'Waktu'),
      k('Kurs', 'Kurs', 'nilai', 'Nilai'),
    ],
  },
];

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

  if (host === 'stats.bis.org') {
    // /api/v1/data/{dataflow}/{key}/{provider}?format=csv  (juga /api/v2/...)
    const seg = path.split('/').filter(Boolean);
    const i = seg.indexOf('data');
    if (seg[0] === 'api' && i > 0) {
      const flow = decodeURIComponent(seg[i + 1] || '').split(',').find((x) => /^[A-Z]/.test(x)) || '';
      const key = decodeURIComponent(seg[i + 2] || '');
      const csv = url.searchParams.get('format') === 'csv';
      const negara = key.split('.')[1] || '';
      return {
        jenis: `BIS SDMX${BIS_FLOW[flow] ? ` · ${BIS_FLOW[flow]}` : ''}`, otomatis: 'Penuh', penerbit: 'BIS', domain: negara ? negara.split('+').join(', ') : 'semua negara',
        id: key ? `${flow}/${key}` : flow, jadwal: 'mingguan', kolom: KOLOM_BIS[flow] || KOLOM_SDMX,
        catatan: [
          csv ? null : 'Tambahkan ?format=csv di akhir tautan supaya jawabannya berupa CSV.',
          'Kunci dibaca dari tautan (bagian dipisah titik, + untuk beberapa nilai). Saat dibaca DuckDB perlu SET unsafe_disable_etag_checks = true karena ETag BIS berubah tiap permintaan.',
        ].filter(Boolean).join(' '),
      };
    }
    return { jenis: 'Halaman BIS', otomatis: 'Tidak', penerbit: 'BIS', catatan: 'Pakai tautan API: https://stats.bis.org/api/v1/data/{dataflow}/{kunci}/all?format=csv' };
  }
  if (host === 'data.bis.org') {
    return { jenis: 'Portal data BIS', otomatis: 'Tidak', penerbit: 'BIS', catatan: 'Tautan portal tidak bisa ditarik otomatis. Pakai tautan API: https://stats.bis.org/api/v1/data/{dataflow}/{kunci}/all?format=csv' };
  }
  if (host === 'data360api.worldbank.org') {
    if (path.startsWith('/data360/data')) {
      const ind = (url.searchParams.get('INDICATOR') || '').split(',').filter(Boolean);
      const area = (url.searchParams.get('REF_AREA') || '').split(',').filter(Boolean);
      return {
        jenis: `World Bank Data360 · ${url.searchParams.get('DATABASE_ID') || 'database?'}`, otomatis: 'Penuh', penerbit: 'Bank Dunia',
        domain: area.length ? (area.length > 8 ? `${area.length} negara` : area.join(', ')) : 'semua negara',
        id: ind.length === 1 ? ind[0] : `${ind.length} indikator`, jadwal: 'bulanan', kolom: KOLOM_DATA360,
        catatan: [
          ind.length ? null : 'Tambahkan INDICATOR=... (boleh beberapa, dipisah koma).',
          'Paling banyak 1.000 baris per permintaan; penarik mengambil semua halaman (skip=...). Kode WB_WDI_NY_GDP_MKTP_CD = NY.GDP.MKTP.CD.',
        ].filter(Boolean).join(' '),
      };
    }
    return { jenis: 'API Bank Dunia', otomatis: 'Tidak', penerbit: 'Bank Dunia', catatan: 'Pakai tautan: https://data360api.worldbank.org/data360/data?DATABASE_ID=WB_WDI&INDICATOR=WB_WDI_...&REF_AREA=IDN,...' };
  }
  if (host === 'data360.worldbank.org') {
    return { jenis: 'Portal Data360 Bank Dunia', otomatis: 'Tidak', penerbit: 'Bank Dunia', catatan: 'Tautan portal tidak bisa ditarik otomatis. Pakai tautan API: https://data360api.worldbank.org/data360/data?DATABASE_ID=WB_WDI&INDICATOR=WB_WDI_...&REF_AREA=IDN,...' };
  }
  if (host === 'hubnet.kemenhub.go.id') {
    const m = path.match(/\/get-data-api\/[^/]+\/([^/?]+)/);
    if (m) {
      return {
        jenis: 'Hubnet Kemenhub · API data terbuka', otomatis: 'Penuh', penerbit: 'Kemenhub',
        id: m[1], jadwal: 'bulanan', kolom: KOLOM_HUBNET,
        catatan: 'JSON array datar; tambahkan &format=json di tautan. Tidak perlu login untuk endpoint ini. Pemetaan kolom disesuaikan dengan isi tiap dataset.',
      };
    }
    return { jenis: 'Portal Hubnet Kemenhub', otomatis: 'Tidak', penerbit: 'Kemenhub', catatan: 'Pakai tautan get-data-api: https://hubnet.kemenhub.go.id/dataset/get-data-api/microstrategy/{nama_dataset}?&format=json' };
  }

  if (host === 'www.bi.go.id' || host === 'bi.go.id') {
    const b = BI.find((x) => x.pola.test(path));
    if (b) return { jenis: b.jenis, otomatis: b.otomatis, penerbit: 'Bank Indonesia', id: b.id, jadwal: b.jadwal, kolom: b.kolom, catatan: b.catatan };
    return { jenis: 'Halaman BI', otomatis: 'Tidak', penerbit: 'Bank Indonesia', catatan: 'Saat ini yang dikenali: BI-Rate, Kurs Transaksi BI, dan JISDOR.' };
  }

  if (/\.pdf$/i.test(path)) return { jenis: 'Publikasi PDF', otomatis: 'Manual', domain, catatan: 'Ekstrak tabelnya ke CSV/Excel, lalu unggah sebagai sumber manual.' };
  if (/\.(xlsx?|csv)$/i.test(path)) return { jenis: 'File tabel', otomatis: 'Sebagian', domain, catatan: 'Diunduh apa adanya; pemetaan kolom dibuat sekali di pipeline.' };

  if (host === 'webapi.bps.go.id') {
    const model = path.match(/\/model\/([a-z]+)/i)?.[1];
    const v = path.match(/\/var\/(\d+)/)?.[1];
    const d = path.match(/\/domain\/(\d+)/)?.[1];
    return {
      jenis: model === 'statictable' ? 'Tabel statis (WebAPI)' : 'Tabel dinamis (WebAPI)',
      otomatis: model === 'statictable' ? 'Sebagian' : 'Penuh',
      domain: d || domain, id: v, kolom: KOLOM_BPS,
      catatan: 'Butuh API key WebAPI BPS; simpan di variabel lingkungan, bukan di kode.',
    };
  }

  if (host.endsWith('bps.go.id')) {
    const m = path.match(/statistics-table\/(\d)\/([^/]+)/);
    if (m) {
      const kode = tryB64(m[2]);
      const jenis = { 1: 'Tabel statis', 2: 'Tabel dinamis', 3: 'Tabel (jenis 3)' }[m[1]] || 'Tabel BPS';
      return {
        jenis, otomatis: m[1] === '2' ? 'Penuh' : 'Sebagian', domain, id: m[2], kolom: KOLOM_BPS,
        catatan: kode ? `Kode tabel terbaca sebagai "${kode}"; perlu dipastikan padanannya di WebAPI.` : 'ID tabel perlu dipetakan ke WebAPI.',
      };
    }
    return { jenis: 'Halaman BPS', otomatis: 'Tidak', domain, catatan: 'Bukan tautan tabel. Buka tabelnya dulu, lalu salin tautannya.' };
  }
  return { jenis: 'Situs lain', otomatis: 'Tidak', catatan: 'Saat ini yang dikenali: BPS, BIS (stats.bis.org), Bank Dunia (Data360), Bank Indonesia, Hubnet Kemenhub, dan file tabel.' };
}

export const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40);
