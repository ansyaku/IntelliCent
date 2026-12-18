#!/usr/bin/env python3
"""Bandingkan data/staging dengan public/data/official per dataset; tulis public/data/review.json.

Kunci baris = kolom teks (dimensi + periode), kecuali pipeline dan penerbit.
Nilai       = kolom angka (DOUBLE). Kolom tanggal dan ditarik_pada tidak dibandingkan.

  python3 scripts/review.py
"""
import datetime as dt
import glob
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import duck  # noqa: E402
from duck import ident, s  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
META = {'pipeline', 'penerbit', 'ditarik_pada', 'tanggal'}
CONTOH = 8


def src_staging(ds):
    return f"read_parquet({s(os.path.join(ROOT, 'data', 'staging', ds, '*.parquet'))}, union_by_name = true)"


def official_path(ds):
    return os.path.join(ROOT, 'public', 'data', 'official', f'{ds}.parquet')


def kolom(ds):
    desc = duck.rows(f'DESCRIBE SELECT * FROM {src_staging(ds)}')
    kunci = [d['column_name'] for d in desc if d['column_type'] == 'VARCHAR' and d['column_name'] not in META]
    nilai = [d['column_name'] for d in desc if d['column_type'] in ('DOUBLE', 'FLOAT', 'BIGINT', 'INTEGER', 'DECIMAL') and d['column_name'] not in META]
    return kunci, nilai


def tinjau(ds):
    kunci, nilai = kolom(ds)
    pilih = ', '.join(ident(c) for c in kunci + nilai)
    o_path = official_path(ds)
    ada_resmi = os.path.exists(o_path)
    o_src = f'(SELECT {pilih} FROM read_parquet({s(o_path)}))' if ada_resmi else f'(SELECT {pilih} FROM {src_staging(ds)} WHERE false)'
    on = ' AND '.join(f'st.{ident(c)} IS NOT DISTINCT FROM rs.{ident(c)}' for c in kunci) or 'true'
    beda = ' OR '.join(f'st.{ident(c)} IS DISTINCT FROM rs.{ident(c)}' for c in nilai) or 'false'
    urut = 'ORDER BY ' + ', '.join(f'{ident(c)} DESC' for c in (['periode'] if 'periode' in kunci else kunci[:1])) if kunci else ''
    pre = (f'CREATE TEMP VIEW st AS SELECT {pilih} FROM {src_staging(ds)};\n'
           f'CREATE TEMP VIEW rs AS SELECT * FROM {o_src};\n')

    def q(body):
        return duck.rows(pre + body)

    hitung = q(f"""SELECT
        (SELECT count(*) FROM st) AS baris_staging,
        (SELECT count(*) FROM rs) AS baris_resmi,
        (SELECT count(*) FROM st ANTI JOIN rs ON {on}) AS baru,
        (SELECT count(*) FROM rs ANTI JOIN st ON {on}) AS hilang,
        (SELECT count(*) FROM st JOIN rs ON {on} WHERE {beda}) AS direvisi,
        (SELECT count(*) FROM (SELECT {', '.join(ident(c) for c in kunci) or '1'} FROM st GROUP BY ALL HAVING count(*) > 1)) AS kunci_ganda""")[0]
    lama_baru = ', '.join([f'st.{ident(c)}' for c in kunci] + [f'rs.{ident(c)} AS {ident(c + "_lama")}, st.{ident(c)} AS {ident(c + "_baru")}' for c in nilai])
    contoh = {
        'baru': q(f'SELECT * FROM (SELECT st.* FROM st ANTI JOIN rs ON {on}) {urut} LIMIT {CONTOH}'),
        'direvisi': q(f'SELECT * FROM (SELECT {lama_baru} FROM st JOIN rs ON {on} WHERE {beda}) {urut} LIMIT {CONTOH}'),
        'hilang': q(f"SELECT * FROM (SELECT rs.* FROM rs ANTI JOIN st ON {on}) {urut} LIMIT {CONTOH}"),
    }
    per_pipeline = duck.rows(
        f"SELECT pipeline, any_value(penerbit) AS penerbit, count(*) AS baris, "
        f"{'min(periode) AS periode_awal, max(periode) AS periode_akhir, ' if 'periode' in kunci else ''}"
        f"strftime(max(ditarik_pada), '%Y-%m-%d %H:%M') AS ditarik_pada FROM {src_staging(ds)} GROUP BY 1 ORDER BY 1")
    berubah = hitung['baru'] + hitung['hilang'] + hitung['direvisi']
    return {
        'dataset': ds,
        'status': 'tidak ada perubahan' if ada_resmi and berubah == 0 else ('menunggu persetujuan' if ada_resmi else 'dataset baru'),
        'ada_resmi': ada_resmi,
        'kunci': kunci, 'nilai': nilai,
        **hitung,
        'pipelines': per_pipeline,
        'contoh': contoh,
    }


def main():
    sets = sorted(os.path.basename(os.path.dirname(p)) for p in glob.glob(os.path.join(ROOT, 'data', 'staging', '*', '*.parquet')))
    hasil = [tinjau(ds) for ds in dict.fromkeys(sets)]
    out = os.path.join(ROOT, 'public', 'data', 'review.json')
    with open(out, 'w', encoding='utf-8') as f:
        json.dump({'dibuat': dt.datetime.now(dt.timezone(dt.timedelta(hours=7))).strftime('%Y-%m-%d %H:%M'), 'dataset': hasil},
                  f, ensure_ascii=False, indent=1, default=str)
    for r in hasil:
        print(f"{r['dataset']}: {r['status']} · baru {r['baru']} · direvisi {r['direvisi']} · hilang {r['hilang']}")
    print(f'→ {os.path.relpath(out, ROOT)}')


if __name__ == '__main__':
    main()
