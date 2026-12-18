// DuckDB-WASM di browser: membaca Parquet resmi (public/data/official/) untuk Explorer.
// Mesin dan worker diambil dari jsDelivr (versi sama dengan paket npm) supaya bundel situs tetap kecil.

let dbPromise = null;
const loaded = new Set();

async function init() {
  const duckdb = await import('@duckdb/duckdb-wasm'); // dimuat hanya saat Explorer dipakai
  const bundle = await duckdb.selectBundle(duckdb.getJsDelivrBundles());
  const workerUrl = URL.createObjectURL(new Blob([`importScripts("${bundle.mainWorker}");`], { type: 'text/javascript' }));
  const worker = new Worker(workerUrl);
  const db = new duckdb.AsyncDuckDB(new duckdb.VoidLogger(), worker);
  await db.instantiate(bundle.mainModule, bundle.pthreadWorker);
  URL.revokeObjectURL(workerUrl);
  return db;
}

export const getDb = () => (dbPromise ??= init());

// Daftarkan berkas Parquet (diunduh utuh; dataset resmi berukuran kecil) sebagai view.
export async function loadDataset(kode, berkas) {
  const db = await getDb();
  if (!loaded.has(kode)) {
    const res = await fetch(`./${berkas}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`Berkas ${berkas} tidak ditemukan (${res.status}).`);
    await db.registerFileBuffer(`${kode}.parquet`, new Uint8Array(await res.arrayBuffer()));
    const c = await db.connect();
    await c.query(`CREATE OR REPLACE VIEW "${kode}" AS SELECT * FROM read_parquet('${kode}.parquet')`);
    await c.close();
    loaded.add(kode);
  }
}

// Jalankan kueri; hasil sebagai array objek JS biasa (BigInt -> Number).
export async function query(sql) {
  const db = await getDb();
  const c = await db.connect();
  try {
    const t = await c.query(sql);
    return t.toArray().map((r) => {
      const o = r.toJSON();
      for (const k in o) if (typeof o[k] === 'bigint') o[k] = Number(o[k]);
      return o;
    });
  } finally {
    await c.close();
  }
}

export const qid = (s) => `"${String(s).replace(/"/g, '""')}"`;
export const qstr = (s) => `'${String(s).replace(/'/g, "''")}'`;
