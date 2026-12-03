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

// tabela cen: "Zabieg | Cena" + wiersze "Nazwa | 120"; krótszy wiersz -> ostatnia komórka rozciąga się na resztę kolumn
function tabelaCen(b) {
  const kol = String(b.kolumny || '').split('|').map((s) => s.trim());
  const th = kol.map((k) => `<th>${k}</th>`).join('');
  const tr = (b.wiersze || []).map((w) => {
    const c = String(w).split('|').map((s) => s.trim());
    const tds = c.map((x, i) => (i === c.length - 1 && c.length < kol.length)
      ? `<td colspan="${kol.length - c.length + 1}">${x}</td>` : `<td>${x}</td>`).join('');
    return `<tr>${tds}</tr>`;
  }).join('');
  return `<figure class="wp-block-table is-style-price-list"><table><thead><tr>${th}</tr></thead><tbody>${tr}</tbody></table></figure>`;
}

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
  eleventyConfig.addFilter('tabelaCen', tabelaCen);
  eleventyConfig.addFilter('stronicowanie', stronicowanie);
  eleventyConfig.addFilter('mdInline', (s) => md.renderInline(String(s || '')));
  eleventyConfig.addFilter('isoData', (d) => new Date(d).toISOString().slice(0, 10));

  eleventyConfig.addCollection('porady', (api) =>
    api.getFilteredByGlob('src/porady/wpisy/*.md').sort((a, b) => b.date - a.date));

  return {
    dir: { input: 'src', output: '_site', includes: '_includes', data: '_data' },
    templateFormats: ['njk', 'md'],
    markdownTemplateEngine: false,
    htmlTemplateEngine: 'njk',
  };
}
