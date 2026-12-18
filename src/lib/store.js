// Penyimpanan sementara di browser (localStorage) untuk kueri dan pipeline.
// Nanti diganti server lokal yang menulis ke folder queries/ dan pipelines/ di repo,
// sehingga semua versi tercatat di git.

const read = (key) => JSON.parse(localStorage.getItem(key) || '[]');
const write = (key, val) => localStorage.setItem(key, JSON.stringify(val));

export const queries = {
  all: () => read('ic.queries'),
  saveVersion(name, sql, note) {
    const list = read('ic.queries');
    let q = list.find((x) => x.name === name);
    if (!q) { q = { name, versions: [] }; list.push(q); }
    const last = q.versions.at(-1);
    if (last && last.sql === sql) return { q, changed: false };
    q.versions.push({ v: q.versions.length + 1, sql, note, at: new Date().toISOString() });
    write('ic.queries', list);
    return { q, changed: true };
  },
};

export const pipelines = {
  all: () => read('ic.pipelines'),
  save(pipeline) {
    const list = read('ic.pipelines').filter((r) => r.id !== pipeline.id);
    list.push(pipeline);
    write('ic.pipelines', list);
  },
};

export const fmtDate = (iso) =>
  new Date(iso).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
