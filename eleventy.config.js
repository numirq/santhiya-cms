// Konfiguracja generatora strony Santhiya (Eleventy 3).
// src/            – źródła: statyczne strony HTML (kopiowane bez zmian) + szablony .njk + porady .md
// src/_data/      – dane: cenniki (JSON), adres strony
// _site/          – gotowa strona do wgrania na hosting (powstaje po `npm run build`)

const POLSKA = 'Europe/Warsaw';

function isoWarszawa(d) {
  const date = new Date(d);
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: POLSKA, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', timeZoneName: 'longOffset',
  }).formatToParts(date).map((p) => [p.type, p.value]));
  const off = parts.timeZoneName === 'GMT' ? '+00:00' : parts.timeZoneName.replace('GMT', '');
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}${off}`;
}
const dataPL = (d) => new Intl.DateTimeFormat('pl-PL', { timeZone: POLSKA, day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(d));
const miesiacPL = (d) => new Intl.DateTimeFormat('pl-PL', { timeZone: POLSKA, month: 'long', year: 'numeric' }).format(new Date(d));

// klasy WordPressa, od których zależą style motywu
function wpBloki(html) {
  return String(html)
    .replace(/<li>\s*<p>([\s\S]*?)<\/p>\s*<\/li>/g, (m, inner) => (inner.includes('<p>') ? m : `<li>${inner}</li>`))
    .replace(/<p>(\s*<img [^>]*>)\s*<\/p>/g, '<figure class="wp-block-image size-large">$1</figure>')
    .replace(/<p>/g, '<p class="wp-block-paragraph">')
    .replace(/<(h[2-6])>/g, '<$1 class="wp-block-heading">')
    .replace(/<(ul|ol)>/g, '<$1 class="wp-block-list">')
    .replace(/<hr ?\/?>/g, '<hr class="wp-block-separator has-alpha-channel-opacity"/>');
}

function zajawka(p) {
  if (p.data && p.data.excerpt) return p.data.excerpt;
  const txt = String(p.content || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const words = txt.split(' ');
  return words.length > 25 ? words.slice(0, 25).join(' ') + '…' : txt;
}

// tabela cen z panelu: nagłówek 1. kolumny + nagłówki kolumn z cenami; wiersz = { nazwa, cena, cena_2, cena_3 }.
// Wiersz z mniejszą liczbą cen niż kolumn -> ostatnia komórka rozciąga się na resztę (np. „Upięcia | od 100”).
function tabelaCen(b, md) {
  const inl = (s) => md.renderInline(String(s ?? '').trim());
  const kol = [b.kolumna_nazwa || 'Zabieg', ...((b.kolumny_cen && b.kolumny_cen.length) ? b.kolumny_cen : ['Cena'])];
  const th = kol.map((k) => `<th>${inl(k)}</th>`).join('');
  const tr = (b.wiersze || []).map((w) => {
    const c = [w.nazwa, w.cena, w.cena_2, w.cena_3].slice(0, kol.length);
    while (c.length > 1 && (c[c.length - 1] === undefined || String(c[c.length - 1]).trim() === '')) c.pop();
    const tds = c.map((x, i) => (i === c.length - 1 && c.length < kol.length)
      ? `<td colspan="${kol.length - c.length + 1}">${inl(x)}</td>` : `<td>${inl(x)}</td>`).join('');
    return `<tr>${tds}</tr>`;
  }).join('');
  return `<figure class="wp-block-table is-style-price-list"><table><thead><tr>${th}</tr></thead><tbody>${tr}</tbody></table></figure>`;
}

// identyfikator sekcji z nazwy (do menu skrótów), gdy w danych go nie ma
const slugify = (s) => String(s || '').toLowerCase()
  .replace(/ą/g, 'a').replace(/ć/g, 'c').replace(/ę/g, 'e').replace(/ł/g, 'l').replace(/ń/g, 'n')
  .replace(/ó/g, 'o').replace(/ś/g, 's').replace(/[źż]/g, 'z')
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'sekcja';

// stronicowanie w stylu WordPressa (end_size 1, mid_size 2)
function stronicowanie(pg) {
  const total = pg.pages.length;
  if (total < 2) return '';
  const cur = pg.pageNumber + 1;
  const url = (n) => (n === 1 ? '/porady/' : `/porady/page/${n}/`);
  let nums = '', dots = false;
  for (let n = 1; n <= total; n++) {
    if (n === cur) { nums += `<span aria-current="page" class="page-numbers current">${n}</span>\n`; dots = false; }
    else if (n <= 1 || n > total - 1 || Math.abs(n - cur) <= 2) { nums += `<a class="page-numbers" href="${url(n)}">${n}</a>\n`; dots = false; }
    else if (!dots) { nums += '<span class="page-numbers dots">&hellip;</span>\n'; dots = true; }
  }
  const prev = cur > 1 ? `<a href="${url(cur - 1)}" class="wp-block-query-pagination-previous">Nowsze</a>\n` : '';
  const next = cur < total ? `<a href="${url(cur + 1)}" class="wp-block-query-pagination-next">Starsze</a>\n` : '\n';
  return `<nav class="wp-block-query-pagination is-content-justification-center is-layout-flex wp-container-core-query-pagination-is-layout-3b210250 wp-block-query-pagination-is-layout-flex" aria-label="Stronicowanie">
${prev}<div class="wp-block-query-pagination-numbers">${nums.trimEnd()}</div>
${next}</nav>`;
}

export default function (eleventyConfig) {
  // wszystko poza szablonami kopiujemy 1:1
  eleventyConfig.addPassthroughCopy('src/**/*.{html,css,js,jpg,jpeg,png,webp,gif,svg,ico,woff,woff2,txt,yml,pdf}');
  eleventyConfig.addPassthroughCopy('src/_redirects');   // przekierowania ze starego santhiya.pl (Netlify / Cloudflare Pages)

  let md;
  eleventyConfig.amendLibrary('md', (lib) => { md = lib; });

  eleventyConfig.addFilter('isoWarszawa', isoWarszawa);
  eleventyConfig.addFilter('dataPL', dataPL);
  eleventyConfig.addFilter('miesiacPL', miesiacPL);
  eleventyConfig.addFilter('wpBloki', wpBloki);
  eleventyConfig.addFilter('zajawka', zajawka);
  eleventyConfig.addFilter('tabelaCen', (b) => tabelaCen(b, md));
  eleventyConfig.addFilter('stronicowanie', stronicowanie);
  eleventyConfig.addFilter('mdInline', (s) => md.renderInline(String(s || '')));
  eleventyConfig.addFilter('slugify', slugify);
  // cena z panelu: „1200” -> „1200 zł”; jeśli ktoś wpisze „zł” sam, nie dublujemy
  eleventyConfig.addFilter('cena', (s) => {
    const t = String(s ?? '').trim().replace(/\s*zł\.?$/i, '');
    return t ? `${t} zł` : '';
  });
  // tekst z edytora (może mieć kilka akapitów/list) -> HTML z klasami motywu; klasa „note” = mniejszy tekst uwagi
  eleventyConfig.addFilter('mdBlok', (s, note) => {
    const html = wpBloki(md.render(String(s || '')));
    return note ? html.replace(/<p class="wp-block-paragraph">/g, '<p class="note wp-block-paragraph">') : html;
  });
  eleventyConfig.addFilter('isoData', (d) => new Date(d).toISOString().slice(0, 10));

  eleventyConfig.addCollection('porady', (api) =>
    api.getFilteredByGlob('src/porady/wpisy/*.md').sort((a, b) => b.date - a.date));
  // pakiety zabiegowe: w kolejności z pola „kolejnosc”, potem alfabetycznie
  eleventyConfig.addCollection('pakiety', (api) =>
    api.getFilteredByGlob('src/pakiety-zabiegowe/wpisy/*.md').sort((a, b) =>
      (Number(a.data.kolejnosc) || 99) - (Number(b.data.kolejnosc) || 99) || String(a.data.title).localeCompare(String(b.data.title), 'pl')));

  return {
    dir: { input: 'src', output: '_site', includes: '_includes', data: '_data' },
    templateFormats: ['njk', 'md'],
    markdownTemplateEngine: false,
    htmlTemplateEngine: 'njk',
  };
}
