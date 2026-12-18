"""Pembantu DuckDB untuk skrip IntelliCent: modul Python `duckdb` bila ada, kalau tidak CLI `duckdb`."""
import json
import shutil
import subprocess
import sys


def _cli():
    exe = shutil.which('duckdb')
    if not exe:
        sys.exit('DuckDB tidak ditemukan. Pasang modul Python `duckdb` atau CLI `duckdb`.')
    return exe


def run(sql):
    try:
        import duckdb
        duckdb.connect().execute(sql)
    except ImportError:
        subprocess.run([_cli(), '-c', sql], check=True)


def rows(sql):
    """Hasil kueri (pernyataan terakhir) sebagai list of dict."""
    try:
        import duckdb
        con = duckdb.connect()
        *pre, last = [s for s in sql.split(';\n') if s.strip()]
        for s in pre:
            con.execute(s)
        cur = con.execute(last)
        cols = [d[0] for d in cur.description]
        return [dict(zip(cols, r)) for r in cur.fetchall()]
    except ImportError:
        out = subprocess.run([_cli(), '-json', '-c', sql], check=True, capture_output=True, text=True).stdout
        # CLI mencetak satu array JSON per pernyataan yang menghasilkan baris; ambil yang terakhir.
        arrays, dec, i = [], json.JSONDecoder(), 0
        while i < len(out):
            if out[i] in '[{':
                obj, i = dec.raw_decode(out, i)
                arrays.append(obj)
            else:
                i += 1
        return arrays[-1] if arrays else []


def s(x):
    return "'" + str(x).replace("'", "''") + "'"


def ident(x):
    return '"' + str(x).replace('"', '""') + '"'
