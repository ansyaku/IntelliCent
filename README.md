# IntelliCent

One-stop place for evidence-based policy data, dihimpun dari berbagai sumber.

IntelliCent © @ansyaku 2026

## Modul

| Modul | Isi | Akses |
| --- | --- | --- |
| **Explore** | Catalog, Explorer (filter dimensi, ringkasan lima serangkai, grafik, tabel), Collections | Publik |
| **Analyze** | Gabung variabel, transformasi, korelasi (Pearson, Spearman, PRCC), ANOVA, OLS, FE/RE, ARMA/ARIMA | Publik |
| **Create** | SQL Studio dengan kueri berversi, dataset turunan yang diperbarui otomatis | PIN pemilik |
| **Wrangle** | Sources (tempel tautan sumber → pipeline), Pipelines (ganti nama header dengan riwayat), Review delta | PIN pemilik |

## Menjalankan

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # hasil di dist/
```

## PIN pemilik

```bash
npm run set-pin -- 123456
```

Perintah ini menulis *hash* PIN (bukan PIN-nya) ke `src/config.js`.

Warna dasar default situs diatur di Settings (pratinjau), lalu diterapkan untuk semua pengunjung dengan:

```bash
npm run set-color -- 1A4C59
```

> Di situs statis (GitHub Pages) PIN hanya gerbang tampilan, bukan pengaman data. Karena itu data privat tidak pernah ikut dibangun ke situs, dan penulisan data (pipeline, kueri, merge) nanti dilakukan lewat server lokal di laptop.

## Alur data

```
Sumber (API, tabel web, PDF, file, agregat data terbatas)
  → Pipeline → data/raw/ → data/staging/ → Review (Wrangle) → data/official/ + public/data/katalog.json
  → Explore · Analyze · Create
```

| Folder | Isi | Masuk git |
| --- | --- | --- |
| `data/raw/` | Jawaban sumber apa adanya, per tanggal tarik | Tidak |
| `data/staging/` | Hasil pipeline, Parquet format panjang | Tidak |
| `data/official/` | Parquet berversi yang sudah di-merge | Ya |
| `pipelines/` | Pipeline per sumber (YAML), berversi | Ya |
| `queries/` | Kueri SQL tersimpan, berversi | Ya |
| `public/data/` | Katalog dan collections yang dibaca situs | Ya |
| `private/` | Data terbatas (mis. data level individu) | **Tidak pernah** |

## Status 0.1 (kerangka)

Sudah berfungsi:
- Navigasi empat modul, login PIN, halaman Settings khusus pemilik (warna dasar, PIN).
- Wrangle › Sources: mengenali jenis tautan sumber dan membuat pipeline.
- Wrangle › Pipelines: ganti nama kolom; header asli dan riwayat nama tetap tersimpan.
- Create › SQL Studio: menyimpan kueri berversi beserta catatannya.

Pipeline dan kueri sementara disimpan di browser (localStorage).

Berikutnya:
1. Server lokal kecil (Python) untuk menarik data dari API sumber dan menulis `raw/`, `staging/`, `pipelines/`, `queries/`.
2. DuckDB-WASM untuk Explorer, ringkasan statistik, dan SQL Studio.
3. Diff staging vs resmi untuk halaman Review.
4. Deploy ke GitHub Pages (`.github/workflows/deploy.yml`).
