// Dopisuje prefiks do adresów od korzenia ("/cennik/" -> "/santhiya-cms/cennik/") w zbudowanej stronie (_site).
// Potrzebne, gdy strona działa w podfolderze, np. GitHub Pages: https://malfajt.github.io/santhiya-cms/
// Użycie: node narzedzia/prefiks.mjs /santhiya-cms
// Na własnej domenie (santhiya.pl) NIE uruchamiaj — wtedy wystarczy `npm run build`.
import fs from 'node:fs';
import path from 'node:path';

const PREFIX = '/' + (process.argv[2] || '').replace(/\\/g, '/').split('/').filter(Boolean).pop();
if (!/^\/[\w.-]+$/.test(PREFIX)) { console.error('Podaj prefiks, np. /santhiya-cms'); process.exit(1); }
const OUT = path.resolve('_site');

const fix = (u) => (u.startsWith('/') && !u.startsWith('//') && !u.startsWith(PREFIX + '/') ? PREFIX + u : u);
const ATTR = /(\s(?:href|src|action|poster|data-src)=)(["'])(\/[^"']*)\2/g;
const SRCSET = /(\ssrcset=)(["'])([^"']*)\2/g;
const CSSURL = /(?<![A-Za-z0-9_$.])(url\(\s*)(["']?)(\/[^"')]*)\2(\s*\))/g;
const WPSTR = /(["'])(\/wp-(?:content|includes)\/[^"']*)\1/g;      // np. importmap modułów

let pliki = 0;
for (const f of fs.readdirSync(OUT, { recursive: true })) {
  const p = path.join(OUT, f);
  if (!fs.statSync(p).isFile()) continue;
  let t;
  if (p.endsWith('.html')) {
    t = fs.readFileSync(p, 'utf8');
    t = t.replace(ATTR, (m, a, q, u) => a + q + fix(u) + q)
      .replace(SRCSET, (m, a, q, v) => a + q + v.split(',').map((s) => s.trim().replace(/^\S+/, fix)).join(', ') + q)
      .replace(CSSURL, (m, a, q, u, b) => a + q + fix(u) + q + b)
      .replace(WPSTR, (m, q, u) => q + fix(u) + q);
  } else if (p.endsWith('.css')) {
    t = fs.readFileSync(p, 'utf8').replace(CSSURL, (m, a, q, u, b) => a + q + fix(u) + q + b);
  } else continue;
  fs.writeFileSync(p, t);
  pliki++;
}
console.log(`prefiks ${PREFIX}: przerobiono ${pliki} plików`);
