// Jednorazowo: zamienia tabele cen z formatu "Nazwa | 60" na osobne pola (Zabieg, Cena, Cena 2, Cena 3),
// a znaczniki HTML w komórkach (<strong>, <em>, <br>) na zwykłe pogrubienie/kursywę.
// Uruchomienie: node narzedzia/cenniki-na-pola.mjs
import fs from 'node:fs';
import path from 'node:path';
import markdownIt from 'markdown-it';

const md = markdownIt({ html: true });
const DIR = path.resolve('src/_data/cenniki');
const txt = (h) => h.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const boldTxt = (h) => [...h.matchAll(/<strong>([\s\S]*?)<\/strong>/g)].map((m) => txt(m[1])).join('|');

let zmienione = 0, zostawione = [];
function komorka(html) {
  if (!/<[a-z]/i.test(html)) return html.trim();
  const conv = html
    .replace(/<br\s*\/?>/g, ' ')
    .replace(/<strong>\s*([\s\S]*?)\s*<\/strong>/g, '**$1**')
    .replace(/<em>\s*([\s\S]*?)\s*<\/em>/g, '*$1*')
    .replace(/\s+/g, ' ').trim();
  const out = md.renderInline(conv);
  // akceptuj tylko, jeśli tekst i pogrubienia wyglądają tak samo jak w oryginale
  if (txt(out) === txt(html.replace(/<br\s*\/?>/g, ' ')) && boldTxt(out) === boldTxt(html) && !/<[a-z]/i.test(conv)) {
    zmienione++;
    return conv;
  }
  zostawione.push(html);
  return html.trim();
}

for (const f of fs.readdirSync(DIR).filter((n) => n.endsWith('.json'))) {
  const p = path.join(DIR, f);
  const d = JSON.parse(fs.readFileSync(p, 'utf8'));
  for (const s of d.sekcje) {
    s.bloki = s.bloki.filter((b) => b.type !== 'html' || console.warn('blok HTML w', f));
    s.bloki = s.bloki.map((b) => {
      if (b.type !== 'tabela' || !('kolumny' in b)) return b;
      const kol = b.kolumny.split('|').map((x) => x.trim());
      const wiersze = b.wiersze.map((w) => {
        const c = w.split('|').map(komorka);
        const o = { nazwa: c[0] };
        if (c[1] !== undefined) o.cena = c[1];
        if (c[2] !== undefined) o.cena_2 = c[2];
        if (c[3] !== undefined) o.cena_3 = c[3];
        return o;
      });
      return { type: 'tabela', kolumna_nazwa: kol[0], kolumny_cen: kol.slice(1), wiersze };
    });
  }
  fs.writeFileSync(p, JSON.stringify(d, null, 2) + '\n');
}
console.log('komórek przerobionych z HTML:', zmienione, ' zostawionych z HTML:', zostawione.length);
for (const z of zostawione) console.log('  zostawiono:', z);
