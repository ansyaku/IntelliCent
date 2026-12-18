// Bentuk YAML pipeline. File ini yang dibaca scripts/tarik.py dari folder pipelines/.
// Format sengaja sederhana (dua tingkat, string dikutip) supaya mudah dibaca tanpa pustaka YAML.

const q = (s) => `"${String(s ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;

export function toYaml(p) {
  const info = p.info || {};
  const lines = [
    `id: ${p.id}`,
    `judul: ${q(p.judul || p.id)}`,
    `versi: ${p.versi || 1}`,
    'sumber:',
    `  jenis: ${q(info.jenis || '')}`,
    ...(info.penerbit ? [`  penerbit: ${q(info.penerbit)}`] : []),
    `  url: ${q(p.url || '')}`,
    ...(info.domain ? [`  domain: ${q(info.domain)}`] : []),
    'target:',
    `  dataset: ${p.dataset || ''}`,
    'kolom:',
    ...((p.kolom || []).length
      ? p.kolom.map((c) => `  ${q(c.asal_id)}: ${c.nama}`)
      : ['  # diisi setelah pratinjau raw']),
    `jadwal: ${p.jadwal || 'manual'}`,
  ];
  return lines.join('\n') + '\n';
}

export function downloadYaml(p) {
  const blob = new Blob([toYaml(p)], { type: 'text/yaml' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${p.id}.yaml`;
  a.click();
  URL.revokeObjectURL(a.href);
}
