#!/usr/bin/env python3
"""Penarik IntelliCent: baca pipelines/*.yaml, tarik sumbernya, tulis Parquet.

  data/raw/<pipeline>/<tanggal>.<ext>          jawaban sumber apa adanya (tidak masuk git)
  data/staging/<DATASET>/<pipeline>.parquet    hasil pemetaan kolom, format panjang (masuk git)

Pemakaian:
  python3 scripts/tarik.py                 # semua pipeline kecuali jadwal: manual
  python3 scripts/tarik.py kurs_eropa ...  # pipeline tertentu (termasuk yang manual)
  python3 scripts/tarik.py --semua         # semua pipeline, termasuk manual

Butuh: curl, dan DuckDB (modul Python `duckdb` atau CLI `duckdb`).
Unduhan memakai curl, bukan Python: firewall bi.go.id memutus koneksi dari urllib/requests.
"""
import datetime as dt
import glob
import html
import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120 Safari/537.36'
WIB = dt.timezone(dt.timedelta(hours=7))


# ---------- YAML pipeline (format sederhana dari src/lib/pipelineYaml.js) ----------

def _scalar(v):
    v = v.strip()
    if len(v) >= 2 and v[0] == v[-1] == '"':
        return v[1:-1].replace('\\"', '"').replace('\\\\', '\\')
    return v


def baca_pipeline(path):
    data, bagian = {}, None
    for baris in open(path, encoding='utf-8'):
        if not baris.strip() or baris.lstrip().startswith('#'):
            continue
        menjorok = baris.startswith(' ')
        m = re.match(r'\s*("(?:[^"\\]|\\.)*"|[^:]+):\s*(.*)$', baris.rstrip('\n'))
        if not m:
            continue
        kunci, nilai = _scalar(m.group(1)), m.group(2)
        if not menjorok:
            if nilai.strip() == '':
                bagian = kunci
                data[kunci] = {}
            else:
                bagian = None
                data[kunci] = _scalar(nilai)
        elif bagian is not None:
            data[bagian][kunci] = _scalar(nilai)
    return data


# ---------- DuckDB ----------

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import duck  # noqa: E402

jalankan_sql, sql_str, sql_id = duck.run, duck.s, duck.ident


# ---------- Unduh ----------

def sensor(teks):
    """Sembunyikan API key di URL/pesan sebelum dicetak."""
    return re.sub(r'(/key/)[^/?&\s\']+', r'\1***', str(teks))


def curl(url, tujuan):
    r = subprocess.run(['curl', '-sSL', '--fail', '--retry', '4', '--retry-delay', '2',
                        '--retry-all-errors', '--connect-timeout', '30', '--max-time', '300',
                        '-A', UA, '-o', tujuan, url], capture_output=True, text=True)
    if r.returncode:
        raise RuntimeError(f'Unduhan gagal (curl {r.returncode}: {r.stderr.strip()}) untuk {sensor(url)}')


def tarik_bis(p, raw_dir, stamp):
    url = p['sumber']['url']
    if 'format=csv' not in url:
        url += ('&' if '?' in url else '?') + 'format=csv'
    raw = os.path.join(raw_dir, f'{stamp}.csv')
    curl(url, raw)
    return raw


def tarik_bi_rate(p, raw_dir, stamp):
    halaman = os.path.join(raw_dir, f'{stamp}.html')
    curl(p['sumber']['url'], halaman)
    t = open(halaman, encoding='utf-8', errors='ignore').read()
    m = (re.search(r'name="[^"]*HiddenFieldChartData"[^>]*value="([^"]*)"', t)
         or re.search(r'value="([^"]*)"[^>]*name="[^"]*HiddenFieldChartData"', t))
    if not m:
        raise RuntimeError('HiddenFieldChartData tidak ditemukan; tata letak halaman BI mungkin berubah.')
    rows = json.loads(html.unescape(m.group(1)))
    raw = os.path.join(raw_dir, f'{stamp}.csv')
    with open(raw, 'w', encoding='utf-8') as f:
        f.write('chart[0],chart[1]\n')
        for ms, nilai, _ in sorted(rows):
            tgl = dt.datetime.fromtimestamp(ms / 1000, WIB).date()
            f.write(f'{tgl},{nilai}\n')
    return raw


def tarik_data360(p, raw_dir, stamp):
    """World Bank Data360: JSON, paling banyak 1.000 baris per halaman -> satu CSV.

    Diminta satu indikator per kali: permintaan gabungan dengan skip besar sangat lambat di server.
    """
    import csv
    from urllib.parse import urlsplit, parse_qsl, urlencode, urlunsplit
    u = urlsplit(p['sumber']['url'])
    q = [(k, v) for k, v in parse_qsl(u.query) if k != 'skip']
    indikator = next((v for k, v in q if k == 'INDICATOR'), '').split(',')
    ref_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'ref', 'wdi_indikator.json')
    nama = json.load(open(ref_path, encoding='utf-8')) if os.path.exists(ref_path) else {}
    halaman = os.path.join(raw_dir, f'{stamp}.page.json')
    baris = {}
    for ind in indikator:
        qi = [(k, ind if k == 'INDICATOR' else v) for k, v in q]
        dapat, skip, total = 0, 0, None
        while total is None or skip < total:
            curl(urlunsplit(u._replace(query=urlencode(qi + [('skip', skip)], safe=','))), halaman)
            d = json.load(open(halaman, encoding='utf-8'))
            total = d.get('count', 0)
            nilai = d.get('value') or []
            if not nilai:
                break
            for v in nilai:
                kode = re.sub(r'^WB_WDI_', '', v.get('INDICATOR', '')).replace('_', '.')
                k = (kode, v.get('REF_AREA'), v.get('UNIT_MEASURE'), v.get('FREQ'), v.get('TIME_PERIOD'))
                baris[k] = [nama.get(kode, kode), kode, *k[1:], v.get('OBS_VALUE')]
            dapat += len(nilai)
            skip += len(nilai)
        if total and dapat < total:
            raise RuntimeError(f'{ind}: hanya {dapat} dari {total} baris yang terbaca; coba tarik ulang.')
        if not total:
            print(f'   {ind}: tidak ada data untuk negara yang dipilih')
    if os.path.exists(halaman):
        os.remove(halaman)
    raw = os.path.join(raw_dir, f'{stamp}.csv')
    with open(raw, 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f, lineterminator='\n')
        w.writerow(['INDICATOR_NAME', 'INDICATOR', 'REF_AREA', 'UNIT_MEASURE', 'FREQ', 'TIME_PERIOD', 'OBS_VALUE'])
        w.writerows(sorted(baris.values(), key=lambda r: r[1:6]))
    return raw


def tarik_hubnet(p, raw_dir, stamp):
    """Hubnet Kemenhub (get-data-api): JSON array datar -> satu CSV.

    Bila URL punya parameter `tahun` dan pipeline mengisi `sumber.tahun_awal`,
    tarik per tahun dari tahun_awal s.d. tahun_akhir (default: tahun berjalan);
    tahun yang kosong dilewati. Menambah kolom konstan `frekuensi`; `satuan`
    dari data dipindah ke meta katalog.
    """
    import csv
    from urllib.parse import urlsplit, parse_qsl, urlencode, urlunsplit
    s = p['sumber']
    u = urlsplit(s['url'])
    q = parse_qsl(u.query, keep_blank_values=True)

    def ambil(url, label):
        rj = os.path.join(raw_dir, f'{stamp}.{label}.json')
        curl(url, rj)
        dd = json.load(open(rj, encoding='utf-8'))
        if not isinstance(dd, list):
            raise RuntimeError('Respons hubnet bukan array JSON.')
        return dd

    if any(k == 'tahun' for k, _ in q) and s.get('tahun_awal'):
        awal = int(s['tahun_awal'])
        akhir = int(s.get('tahun_akhir') or dt.datetime.now(WIB).year)
        d = []
        for th in range(awal, akhir + 1):
            qi = [(k, str(th) if k == 'tahun' else v) for k, v in q]
            rows = ambil(urlunsplit(u._replace(query=urlencode(qi))), th)
            if rows:
                d += rows
    else:
        d = ambil(s['url'], 'all')
    if not d:
        raise RuntimeError('Respons hubnet kosong atau bukan array JSON.')
    if p.get('periode_bulan'):  # gabung tahun+bulan -> kolom sintetis 'periode_ym' = YYYY-MM
        for r in d:
            th, bl = r.get('tahun'), r.get('bulan')
            if th not in (None, '') and bl not in (None, ''):
                r['periode_ym'] = f'{int(th)}-{int(bl):02d}'
    kolom = p.get('kolom') or {}
    konst = p.get('konstan') or {}   # kolom konstan (mis. frekuensi: Tahunan), diisi di sini bukan dari sumber
    asal = [k for k in kolom if k not in konst]
    satuan = sorted({str(r.get('satuan')).strip() for r in d if r.get('satuan')})
    p['_meta'] = {'satuan': ', '.join(satuan) or p.get('satuan', ''), 'catatan_sumber': '', 'diperbarui_sumber': ''}
    raw = os.path.join(raw_dir, f'{stamp}.csv')
    with open(raw, 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f, lineterminator='\n')
        w.writerow(asal + list(konst))
        for r in d:
            w.writerow([r.get(k) for k in asal] + [konst[c] for c in konst])
    return raw


def kunci_bps():
    """API key WebAPI BPS: variabel lingkungan BPS_API_KEY (GitHub secret) atau berkas ~/.bps_key. Tidak pernah ditulis ke repo."""
    k = os.environ.get('BPS_API_KEY', '').strip()
    if not k and os.path.exists(os.path.expanduser('~/.bps_key')):
        k = re.sub(r'\s+', '', open(os.path.expanduser('~/.bps_key'), encoding='utf-8').read())
    if not k:
        raise RuntimeError('API key BPS belum ada: isi secret BPS_API_KEY (GitHub) atau berkas ~/.bps_key (lokal).')
    return k


def _bps_json(url, tujuan):
    curl(url, tujuan)
    d = json.load(open(tujuan, encoding='utf-8'))
    if d.get('status') != 'OK':
        raise RuntimeError(f"WebAPI BPS menolak: {d.get('message') or d.get('status')}")
    return d


def tarik_bps(p, raw_dir, stamp):
    """WebAPI BPS, tabel dinamis: ambil daftar tahun, tarik semua tahun, bongkar datacontent ke CSV panjang.

    Kunci datacontent = vervar + var + turvar + tahun + turtahun (kode digabung sebagai teks).
    Isian th/... di tautan diabaikan; yang ditarik selalu semua tahun yang tersedia.
    """
    import csv
    url = p['sumber']['url']
    m = re.search(r'/domain/(\d+)/var/(\d+)', url)
    if not m:
        raise RuntimeError('Tautan WebAPI BPS harus memuat /domain/<kode>/var/<kode>.')
    domain, var = m.groups()
    lang = (re.search(r'/lang/(\w+)', url) or [None, 'ind'])[1]
    key = kunci_bps()
    base = f'https://webapi.bps.go.id/v1/api/list/model/{{model}}/lang/{lang}/domain/{domain}/var/{var}'
    tmp = os.path.join(raw_dir, f'{stamp}.tmp.json')
    try:
        tahun, hal = [], 1
        while True:
            d = _bps_json(base.format(model='th') + f'/page/{hal}/key/{key}', tmp)
            info, isi = d['data'][0], d['data'][1]
            tahun += [str(x['th_id']) for x in isi]
            if hal >= info.get('pages', 1):
                break
            hal += 1
        tahun = sorted(set(tahun), key=int)
        hasil = []
        for i in range(0, len(tahun), 3):  # paling banyak 3 tahun per permintaan (lebih dari itu ditolak 400)
            d = _bps_json(base.format(model='data') + f"/th/{';'.join(tahun[i:i + 3])}/key/{key}", tmp)
            hasil.append(d)
            json.dump({k: v for k, v in d.items()}, open(os.path.join(raw_dir, f'{stamp}.{i // 3}.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    finally:
        if os.path.exists(tmp):
            os.remove(tmp)
    v0 = ((hasil[-1].get('var') or [{}])[0]) if hasil else {}
    catatan = re.sub(r'\s*\n\s*', '\n', html.unescape(re.sub(r'<br\s*/?>|</p>', '\n', v0.get('note') or '')))
    catatan = re.sub(r'<[^>]+>', '', catatan).strip()
    p['_meta'] = {'satuan': v0.get('unit') or '', 'catatan_sumber': catatan,
                  'diperbarui_sumber': hasil[-1].get('last_update', '') if hasil else ''}
    raw = os.path.join(raw_dir, f'{stamp}.csv')
    baris = {}
    for d in hasil:
        dc = d.get('datacontent') or {}
        vv = d.get('vervar') or [{'val': 0, 'label': ''}]
        tv = d.get('turvar') or [{'val': 0, 'label': ''}]
        th = d.get('tahun') or []
        tt = d.get('turtahun') or [{'val': 0, 'label': ''}]
        bulanan = any(1 <= int(x['val']) <= 12 for x in tt) and len(tt) >= 12
        for a in vv:
            for b in tv:
                for c in th:
                    for e in tt:
                        k = f"{a['val']}{var}{b['val']}{c['val']}{e['val']}"
                        if k not in dc:
                            continue
                        n = int(e['val'])
                        if bulanan and 1 <= n <= 12:
                            periode, frek = f"{c['label']}-{n:02d}", 'Bulanan'
                        elif n in (0, 13) or e['label'].lower().startswith('tahun'):
                            periode, frek = c['label'], 'Tahunan'
                        else:
                            periode, frek = f"{c['label']} {e['label']}", e['label']
                        baris[(a['label'], b['label'], periode)] = [a['label'], b['label'], frek, periode, dc[k]]
    with open(raw, 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f, lineterminator='\n')
        w.writerow(['vervar', 'turvar', 'frekuensi', 'tahun+turtahun', 'datacontent'])
        w.writerows(sorted(baris.values(), key=lambda r: (r[0], r[1], r[3])))
    return raw


def pilih_penarik(url):
    if 'stats.bis.org/api/' in url:
        return tarik_bis
    if 'data360api.worldbank.org/data360/data' in url:
        return tarik_data360
    if 'webapi.bps.go.id' in url and '/model/data/' in url:
        return tarik_bps
    if 'hubnet.kemenhub.go.id' in url and '/get-data-api/' in url:
        return tarik_hubnet
    if 'bi.go.id' in url and re.search(r'/statistik/indikator/bi-rate\.aspx', url, re.I):
        return tarik_bi_rate
    return None


# ---------- Pemetaan ke staging ----------

KOLOM_NILAI = {'OBS_VALUE', 'chart[1]', 'datacontent', 'jumlah', 'nilai'}
KOLOM_WAKTU = {'TIME_PERIOD', 'chart[0]', 'tahun+turtahun', 'tahun'}


def ke_staging(p, raw, tujuan, ditarik_pada):
    kolom = p.get('kolom') or {}
    pilih, syarat = [], []
    for asal, nama in kolom.items():
        if asal in KOLOM_NILAI or nama == 'nilai':
            ekspr = f'TRY_CAST({sql_id(asal)} AS DOUBLE)'
            syarat.append(f'{ekspr} IS NOT NULL AND NOT isnan({ekspr})')  # buang NaN (hari libur)
        else:
            ekspr = sql_id(asal)
        pilih.append(f'{ekspr} AS {sql_id(nama)}')
        if asal in KOLOM_WAKTU or nama == 'periode':
            # Kolom tanggal seragam: harian apa adanya, bulanan -> tgl 1, tahunan -> 1 Jan.
            c = sql_id(asal)
            pilih.append(f"""CASE WHEN length({c}) = 10 THEN TRY_CAST({c} AS DATE)
                 WHEN length({c}) = 7 THEN TRY_CAST({c} || '-01' AS DATE)
                 WHEN length({c}) = 4 THEN TRY_CAST({c} || '-01-01' AS DATE) END AS tanggal""")
    if not pilih:
        pilih = ['*']
    pilih += [f"{sql_str(p['id'])} AS pipeline",
              f"{sql_str(p['sumber'].get('penerbit', ''))} AS penerbit",
              f"TIMESTAMP {sql_str(ditarik_pada)} AS ditarik_pada"]
    where = f"WHERE {' AND '.join(syarat)}" if syarat else ''
    os.makedirs(os.path.dirname(tujuan), exist_ok=True)
    distinct = 'DISTINCT ' if p.get('distinct') else ''
    jalankan_sql(f"""COPY (
        SELECT {distinct}{', '.join(pilih)}
        FROM read_csv({sql_str(raw)}, all_varchar = true, header = true, quote = '"', escape = '"')
        {where}
    ) TO {sql_str(tujuan)} (FORMAT parquet, COMPRESSION zstd);""")
    return tujuan


def ringkas(path):
    return duck.rows(f"SELECT count(*) AS n FROM read_parquet({sql_str(path)})")[0]['n']


# ---------- Utama ----------

def main(argv):
    semua = '--semua' in argv
    pilihan = [a for a in argv if not a.startswith('--')]
    files = sorted(glob.glob(os.path.join(ROOT, 'pipelines', '*.yaml')))
    if not files:
        sys.exit('Belum ada pipeline di folder pipelines/.')
    sekarang = dt.datetime.now(WIB)
    stamp = sekarang.strftime('%Y-%m-%d')
    ditarik_pada = sekarang.strftime('%Y-%m-%d %H:%M:%S')
    gagal = 0
    for f in files:
        p = baca_pipeline(f)
        pid = p.get('id') or os.path.splitext(os.path.basename(f))[0]
        p['id'] = pid
        if pilihan and pid not in pilihan:
            continue
        if not pilihan and not semua and p.get('jadwal') == 'manual':
            print(f'·  {pid}: dilewati (jadwal manual)')
            continue
        # Jadwal otomatis (cron) jalan tiap Senin; pipeline bulanan ikut hanya pada Senin pertama tiap bulan.
        # Tarikan manual (tombol "Run workflow" atau dari terminal) selalu menyertakannya.
        terjadwal = os.environ.get('GITHUB_EVENT_NAME') == 'schedule'
        if terjadwal and not pilihan and p.get('jadwal') == 'bulanan' and sekarang.day > 7:
            print(f'·  {pid}: dilewati (jadwal bulanan, menunggu Senin pertama)')
            continue
        url = p.get('sumber', {}).get('url', '')
        dataset = p.get('target', {}).get('dataset', '')
        penarik = pilih_penarik(url)
        if not penarik or not dataset:
            print(f'·  {pid}: dilewati ({"jenis sumber belum didukung penarik" if not penarik else "dataset kosong"})')
            continue
        try:
            raw_dir = os.path.join(ROOT, 'data', 'raw', pid)
            os.makedirs(raw_dir, exist_ok=True)
            raw = penarik(p, raw_dir, stamp)
            out = ke_staging(p, raw, os.path.join(ROOT, 'data', 'staging', dataset, f'{pid}.parquet'), ditarik_pada)
            if p.get('_meta'):  # satuan & catatan resmi sumber, dibaca setujui.py untuk katalog
                with open(os.path.join(ROOT, 'data', 'staging', dataset, f'{pid}.meta.json'), 'w', encoding='utf-8') as f:
                    json.dump(p['_meta'], f, ensure_ascii=False, indent=1)
            print(f'✓  {pid}: {ringkas(out)} baris → {os.path.relpath(out, ROOT)}')
        except Exception as e:  # satu sumber gagal tidak menghentikan yang lain
            gagal += 1
            print(f'✗  {pid}: {sensor(e)}')
    sys.exit(1 if gagal else 0)


if __name__ == '__main__':
    main(sys.argv[1:])
