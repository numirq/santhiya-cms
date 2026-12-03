import fs from 'node:fs';
import path from 'node:path';

const ETYKIETY = [
  ['en/devices/', 'device'],
  ['en/face/', 'face treatment'],
  ['en/body/', 'body treatment'],
  ['en/massage/', 'massage'],
  ['en/pricing/', 'price list'],
  ['en/', 'treatment'],
  ['urzadzenia/', 'urządzenie'],
  ['zabiegi/', 'zabieg'],
  ['porady/', 'porada eksperta'],
  ['cennik/', 'cennik'],
];

const ENCJE = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', ndash: '–', mdash: '—' };
const odkoduj = (s) => s
  .replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n))
  .replace(/&#x([0-9a-f]+);/gi, (m, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&([a-z]+);/gi, (m, n) => ENCJE[n.toLowerCase()] ?? m);
const tekst = (h) => odkoduj(h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ''))
  .replace(/\s+/g, ' ').replace(/\s+([,.;:!?])/g, '$1').trim();
const atrybut = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

function skroc(s, max = 158) {
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  return cut.slice(0, cut.lastIndexOf(' ')).replace(/[\s,;:–-]+$/, '') + '…';
}

function opisStrony(html, rel) {
  const a = html.indexOf('<main');
  const main = a < 0 ? html : html.slice(a, html.indexOf('</main>', a) + 1 || undefined);
  const h1 = main.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/);
  const nazwa = h1 ? tekst(h1[1]) : '';
  let opis = '';
  if (h1) {
    const reszta = main.slice(h1.index + h1[0].length);
    for (const m of reszta.matchAll(/<(p|h2|h3|h4|table|figure)\b[^>]*>([\s\S]*?)<\/\1>/g)) {
      if (m[1] !== 'p') { if (opis) break; if (m[1] !== 'figure') break; continue; }
      const t = tekst(m[2]);
      if (!t || /^[←<]/.test(t) || /^(©|tel\.)/i.test(t)) continue;
      opis = opis ? `${opis} ${t}` : t;
      if (opis.length >= 70) break;
    }
  }
  const strona = rel.match(/\/page\/(\d+)\//);
  if (strona && opis) return `${skroc(opis, 140)} ${rel.startsWith('en/') ? 'Page' : 'Strona'} ${strona[1]}.`;
  if (opis.length >= 40) return skroc(opis);
  if (!nazwa) return '';
  return rel.startsWith('en/')
    ? skroc(`${nazwa} at Santhiya – Institute of Beautiful Body in Miasteczko Wilanów, Warsaw. Free consultation before every treatment: +48 503 738 364.`)
    : skroc(`${nazwa} w Santhiya – Instytut Pięknego Ciała, Miasteczko Wilanów (Warszawa). Bezpłatna konsultacja przed zabiegiem: 503 738 364.`);
}

export function seo(outDir) {
  const strony = [];
  for (const f of fs.readdirSync(outDir, { recursive: true })) {
    const rel = String(f).replace(/\\/g, '/');
    if (!rel.endsWith('.html') || rel.startsWith('admin/')) continue;
    strony.push({ rel, plik: path.join(outDir, f), html: fs.readFileSync(path.join(outDir, f), 'utf8') });
  }

  const tytuly = new Map();
  for (const s of strony) {
    const m = s.html.match(/<title>([\s\S]*?)<\/title>/);
    s.tytul = m ? m[1] : null;
    if (s.tytul) tytuly.set(s.tytul, (tytuly.get(s.tytul) || 0) + 1);
  }

  let opisy = 0, zmienioneTytuly = 0;
  for (const s of strony) {
    let h = s.html;
    if (s.tytul && tytuly.get(s.tytul) > 1) {
      const et = ETYKIETY.find(([p]) => s.rel.startsWith(p));
      const m = s.tytul.match(/^(.*?)( (?:&#8211;|–|-|\|) Santhiya)$/);
      if (et && m && !m[1].toLowerCase().includes(et[1])) {
        h = h.replace(`<title>${s.tytul}</title>`, `<title>${m[1]} (${et[1]})${m[2]}</title>`);
        zmienioneTytuly++;
      }
    }
    if (!/<meta\s+name="description"/i.test(h)) {
      const opis = opisStrony(h, s.rel);
      if (opis) {
        h = h.replace(/<title>/, `<meta name="description" content="${atrybut(opis)}">\n<title>`);
        opisy++;
      }
    }
    if (h !== s.html) fs.writeFileSync(s.plik, h);
  }
  return { opisy, zmienioneTytuly, strony: strony.length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1'))) {
  console.log(seo(path.resolve(process.argv[2] || '_site')));
}
