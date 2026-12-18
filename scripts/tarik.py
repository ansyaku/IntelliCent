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
import shutil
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

def jalankan_sql(sql):
    try:
        import duckdb  # noqa: F401
        duckdb.connect().execute(sql)
        return
    except ImportError:
        pass
    exe = shutil.which('duckdb')
    if not exe:
        sys.exit('DuckDB tidak ditemukan. Pasang modul Python `duckdb` atau CLI `duckdb`.')
    subprocess.run([exe, '-c', sql], check=True)


def sql_str(s):
    return "'" + s.replace("'", "''") + "'"


def sql_id(s):
    return '"' + s.replace('"', '""') + '"'


# ---------- Unduh ----------

def curl(url, tujuan):
    subprocess.run(['curl', '-sSL', '--fail', '--retry', '2', '--max-time', '300',
                    '-A', UA, '-o', tujuan, url], check=True)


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


def pilih_penarik(url):
    if 'stats.bis.org/api/' in url:
        return tarik_bis
    if 'bi.go.id' in url and re.search(r'/statistik/indikator/bi-rate\.aspx', url, re.I):
        return tarik_bi_rate
    return None


# ---------- Pemetaan ke staging ----------

KOLOM_NILAI = {'OBS_VALUE', 'chart[1]', 'datacontent'}
KOLOM_WAKTU = {'TIME_PERIOD', 'chart[0]'}


def ke_staging(p, raw, tujuan, ditarik_pada):
    kolom = p.get('kolom') or {}
    pilih, syarat = [], []
    for asal, nama in kolom.items():
        if asal in KOLOM_NILAI:
            ekspr = f'TRY_CAST({sql_id(asal)} AS DOUBLE)'
            syarat.append(f'{ekspr} IS NOT NULL AND NOT isnan({ekspr})')  # buang NaN (hari libur)
        else:
            ekspr = sql_id(asal)
        pilih.append(f'{ekspr} AS {sql_id(nama)}')
        if asal in KOLOM_WAKTU:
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
    jalankan_sql(f"""COPY (
        SELECT {', '.join(pilih)}
        FROM read_csv({sql_str(raw)}, all_varchar = true, header = true)
        {where}
    ) TO {sql_str(tujuan)} (FORMAT parquet, COMPRESSION zstd);""")
    return tujuan


def ringkas(path):
    sql = f"SELECT count(*) FROM read_parquet({sql_str(path)})"
    try:
        import duckdb
        return duckdb.connect().execute(sql).fetchone()[0]
    except ImportError:
        out = subprocess.run([shutil.which('duckdb'), '-csv', '-noheader', '-c', sql],
                             check=True, capture_output=True, text=True).stdout
        return int(out.strip() or 0)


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
            print(f'✓  {pid}: {ringkas(out)} baris → {os.path.relpath(out, ROOT)}')
        except Exception as e:  # satu sumber gagal tidak menghentikan yang lain
            gagal += 1
            print(f'✗  {pid}: {e}')
    sys.exit(1 if gagal else 0)


if __name__ == '__main__':
    main(sys.argv[1:])
