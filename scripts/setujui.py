#!/usr/bin/env python3
"""Setujui dataset: salin data/staging/<DATASET>/*.parquet menjadi public/data/official/<DATASET>.parquet
(ikut terbit ke situs, dibaca Explorer lewat DuckDB-WASM),
catat di public/data/katalog.json, lalu perbarui public/data/review.json.

  python3 scripts/setujui.py KURS_USD [DATASET ...]
"""
import datetime as dt
import glob
import json
import os
import re
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import duck  # noqa: E402
from duck import s  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WIB = dt.timezone(dt.timedelta(hours=7))
SINGKATAN = {'USD', 'IDR', 'WDI', 'BI', 'BPS', 'BIS', 'PDB', 'LU', 'ASEAN', 'G20'}


def topik_untuk(ds):
    """Topik & subtopik dataset dari scripts/ref/topik.json (default: Lainnya)."""
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'ref', 'topik.json')
    peta = json.load(open(path, encoding='utf-8')) if os.path.exists(path) else {}
    t = peta.get(ds) or ['Lainnya', None]
    return t[0], (t[1] if len(t) > 1 else None)


def pipelines_untuk(ds):
    """Pipeline yang mengisi dataset ini: judul, keterangan (ditulis di YAML), satuan & catatan sumber (meta)."""
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from tarik import baca_pipeline
    out = []
    for f in sorted(glob.glob(os.path.join(ROOT, 'pipelines', '*.yaml'))):
        p = baca_pipeline(f)
        if (p.get('target') or {}).get('dataset') != ds:
            continue
        pid = p.get('id') or os.path.splitext(os.path.basename(f))[0]
        meta_path = os.path.join(ROOT, 'data', 'staging', ds, f'{pid}.meta.json')
        meta = json.load(open(meta_path, encoding='utf-8')) if os.path.exists(meta_path) else {}
        out.append({'pipeline': pid, 'judul': p.get('judul') or pid, 'keterangan': p.get('keterangan', ''), **meta})
    return out


def setujui(ds):
    src = os.path.join(ROOT, 'data', 'staging', ds, '*.parquet')
    if not glob.glob(src):
        print(f'✗  {ds}: tidak ada di data/staging/')
        return False
    os.makedirs(os.path.join(ROOT, 'public', 'data', 'official'), exist_ok=True)
    tujuan = os.path.join(ROOT, 'public', 'data', 'official', f'{ds}.parquet')
    desc = [d['column_name'] for d in duck.rows(f'DESCRIBE SELECT * FROM read_parquet({s(src)}, union_by_name = true)')]
    urut = ', '.join(c for c in ['pipeline', 'mata_uang', 'negara', 'frekuensi', 'periode'] if c in desc) or '1'
    duck.run(f"""COPY (SELECT * FROM read_parquet({s(src)}, union_by_name = true) ORDER BY {urut})
                 TO {s(tujuan)} (FORMAT parquet, COMPRESSION zstd);""")
    info = duck.rows(f"""SELECT count(*) AS baris,
        string_agg(DISTINCT penerbit, ', ') AS sumber,
        string_agg(DISTINCT frekuensi, ',') AS frek
        FROM read_parquet({s(tujuan)})""" if 'frekuensi' in desc else
        f"SELECT count(*) AS baris, string_agg(DISTINCT penerbit, ', ') AS sumber, NULL AS frek FROM read_parquet({s(tujuan)})")[0]

    kat_path = os.path.join(ROOT, 'public', 'data', 'katalog.json')
    katalog = json.load(open(kat_path, encoding='utf-8')) if os.path.exists(kat_path) else []
    lama = next((d for d in katalog if d.get('kode') == ds), None)
    pl = pipelines_untuk(ds)
    judul = [x['judul'] for x in pl]
    satuan = sorted({x['satuan'] for x in pl if x.get('satuan')})
    entri = {
        'kode': ds,
        'judul': lama['judul'] if lama else ' '.join(w if w in SINGKATAN else w.title() for w in ds.split('_')),
        'deskripsi': lama['deskripsi'] if lama else 'Dihimpun dari: ' + '; '.join(judul) + '.',
        'versi': (lama or {}).get('versi', 0) + 1,
        'rilis': dt.datetime.now(WIB).strftime('%Y-%m-%d'),
        'sumber': info['sumber'],
        'frekuensi': {'M': 'Bulanan', 'D': 'Harian', 'Q': 'Kuartalan', 'A': 'Tahunan'}.get(info['frek'], (info['frek'] or '').replace(',', ', ')),
        'baris': info['baris'],
        'berkas': f'data/official/{ds}.parquet',
    }
    entri['topik'], entri['subtopik'] = topik_untuk(ds)
    if satuan:
        entri['satuan'] = ', '.join(satuan)
    # Keterangan data selalu diambil ulang dari pipeline (bukan disalin dari versi lama).
    ket = [{k: x[k] for k in ('judul', 'keterangan', 'catatan_sumber', 'diperbarui_sumber') if x.get(k)}
           for x in pl if x.get('keterangan') or x.get('catatan_sumber')]
    if ket:
        entri['keterangan'] = ket
    katalog = [d for d in katalog if d.get('kode') != ds] + [entri]
    with open(kat_path, 'w', encoding='utf-8') as f:
        json.dump(katalog, f, ensure_ascii=False, indent=1)
    print(f"✓  {ds}: versi {entri['versi']} · {info['baris']} baris → {os.path.relpath(tujuan, ROOT)}")
    return True


def main(argv):
    if not argv:
        sys.exit('Pakai: python3 scripts/setujui.py DATASET [DATASET ...]')
    ok = all([setujui(ds.strip().upper()) for ds in argv if ds.strip()])
    subprocess.run([sys.executable, os.path.join(ROOT, 'scripts', 'review.py')], check=True)
    sys.exit(0 if ok else 1)


if __name__ == '__main__':
    main(argv=sys.argv[1:])
