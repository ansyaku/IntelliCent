// Atur warna dasar default situs:  npm run set-color -- 1A4C59
import { writeFileSync } from 'node:fs';

const ALLOWED = ['1A4C59', '7B9268', '9CB687', 'CFD661', 'FFEEB3', 'FFEFD2'];
const hex = (process.argv[2] || '').replace('#', '').toUpperCase();
if (!ALLOWED.includes(hex)) {
  console.error(`Pakai: npm run set-color -- <${ALLOWED.join(' | ')}>`);
  process.exit(1);
}
writeFileSync(
  new URL('../src/site.js', import.meta.url),
  `// Dibuat oleh scripts/set-color.mjs. Warna dasar default untuk semua pengunjung.\nexport const SITE_BRAND = '#${hex}';\n`
);
console.log(`Warna dasar situs: #${hex}. Commit dan push agar berlaku untuk semua pengunjung.`);
