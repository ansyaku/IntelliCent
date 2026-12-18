// Empat modul utama IntelliCent dan sub-menunya.
// locked: true = butuh login PIN pemilik.

export const MODULES = [
  {
    id: 'explore',
    name: 'Explore',
    tagline: 'Cari, saring, dan unduh dataset.',
    desc: 'Katalog dataset, explorer per dimensi dengan ringkasan statistik, dan collection.',
    locked: false,
    pages: [
      { path: '/explore', name: 'Catalog' },
      { path: '/explore/explorer', name: 'Explorer' },
      { path: '/explore/collections', name: 'Collections' },
    ],
  },
  {
    id: 'analyze',
    name: 'Analyze',
    tagline: 'Gabung variabel, transformasi, dan uji hubungan.',
    desc: 'Deskriptif, korelasi (Pearson, Spearman, PRCC), ANOVA, OLS, FE/RE, ARMA/ARIMA.',
    locked: false,
    pages: [{ path: '/analyze', name: 'Workspace' }],
  },
  {
    id: 'create',
    name: 'Create',
    tagline: 'Racik dataset turunan dan insight dengan SQL.',
    desc: 'SQL Studio, kueri berversi, dataset turunan yang ikut diperbarui saat sumber berubah.',
    locked: true,
    pages: [
      { path: '/create', name: 'SQL Studio' },
      { path: '/create/derived', name: 'Derived datasets' },
    ],
  },
  {
    id: 'wrangle',
    name: 'Wrangle',
    tagline: 'Tarik, rapikan, dan review data sebelum resmi.',
    desc: 'Tambah sumber data, pipeline transformasi dengan riwayat header, dan review delta.',
    locked: true,
    pages: [
      { path: '/wrangle', name: 'Review' },
      { path: '/wrangle/sources', name: 'Sources' },
      { path: '/wrangle/pipelines', name: 'Pipelines' },
    ],
  },
];

export const moduleOf = (pathname) =>
  MODULES.find((m) => pathname === '/' + m.id || pathname.startsWith('/' + m.id + '/'));
