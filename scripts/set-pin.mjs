// Atur PIN pemilik:  npm run set-pin -- 123456
// Menulis hash PIN (bukan PIN-nya) ke src/config.js.
import { createHash, randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';

const pin = process.argv[2];
if (!pin || !/^\d{4,8}$/.test(pin)) {
  console.error('Pakai: npm run set-pin -- <PIN 4-8 angka>');
  process.exit(1);
}
const salt = randomBytes(12).toString('hex');
const hash = createHash('sha256').update(`${salt}:${pin}`).digest('hex');
writeFileSync(
  new URL('../src/config.js', import.meta.url),
  `// Dibuat oleh scripts/set-pin.mjs. Jangan diisi PIN asli.\nexport const PIN_SALT = '${salt}';\nexport const PIN_HASH = '${hash}';\n`
);
console.log('PIN tersimpan (sebagai hash) di src/config.js');
