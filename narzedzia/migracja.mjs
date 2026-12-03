// Jednorazowa migracja: statyczny HTML (src/) -> dane (Markdown/JSON) + szablony Eleventy.
// Uruchomienie: node narzedzia/migracja.mjs
import fs from 'node:fs';
import path from 'node:path';
import TurndownService from 'turndown';

const SRC = path.resolve('src');
const rd = (p) => fs.readFileSync(path.join(SRC, p), 'utf8');
const wr = (p, s) => { fs.mkdirSync(path.dirname(path.join(SRC, p)), { recursive: true }); fs.writeFileSync(path.join(SRC, p), s, 'utf8'); };

// ---------- pomocnicze ----------
const ENT = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ', hellip: '…', ndash: '–', mdash: '—' };
const decode = (s) => s
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&([a-z]+);/gi, (m, n) => ENT[n] ?? m);
const strip = (s) => decode(s.replace(/<[^>]+>/g, '')).trim();
const yaml = (v) => JSON.stringify(v);                    // JSON-owy string jest poprawnym YAML-em
function must(re, s, what) { const m = s.match(re); if (!m) throw new Error('Nie znaleziono: ' + what); return m; }

const splitPage = (html) => {
  const a = html.indexOf('<main'), b = html.indexOf('</main>') + 7;
  return { pre: html.slice(0, a), main: html.slice(a, b), post: html.slice(b) };
};
// style w <head>: bloki <style id="…-inline-css"> oraz arkusze <link rel='stylesheet' id='…'>
const styleBlocks = (html) => {
  const head = html.slice(0, html.indexOf('</head>'));
  return [
    ...[...head.matchAll(/<style id="([^"]+-inline-css)">[\s\S]*?<\/style>\n?/g)].map((m) => ({ id: m[1], html: m[0] })),
    ...[...head.matchAll(/<link rel='stylesheet' id='([^']+)'[^>]*>\n?/g)].map((m) => ({ id: m[1], html: m[0] })),
  ];
};
function withAllStyles(pre, pages) {
  const have = new Set(styleBlocks(pre).map((s) => s.id));
  let extra = '';
  for (const p of pages) for (const s of styleBlocks(p)) if (!have.has(s.id)) { have.add(s.id); extra += s.html; }
  return pre.replace('</head>', extra + '</head>');
}
function templatize(pre, { title, bodyClass }) {
  let out = pre;
  out = out.replace(/<title>[^<]*<\/title>/, title);
  out = out.replace(/<link rel="canonical"[^>]*>/, '<link rel="canonical" href="{{ site.url }}{{ page.url }}" />');
  out = out.replace(/<body class="[^"]*">/, `<body class="${bodyClass}">`);
  if (!out.includes('{{ site.url }}')) throw new Error('canonical');
  return out;
}

const td = new TurndownService({ headingStyle: 'atx', bulletListMarker: '-', emDelimiter: '*', strongDelimiter: '**', hr: '---' });
td.keep((node) => node.nodeName === 'FIGURE' && /wp-block-gallery/.test(node.getAttribute('class') || ''));
td.addRule('figura', {
  filter: (n) => n.nodeName === 'FIGURE' && /wp-block-image/.test(n.getAttribute('class') || ''),
  replacement: (_, n) => { const img = n.querySelector('img'); return img ? `\n\n![${img.getAttribute('alt') || ''}](${img.getAttribute('src')})\n\n` : ''; },
});
// pogrubienie/kursywa: gdy Markdown by się „nie domknął” (np. **Icoone.**Zabiegi), zostaw znacznik HTML
for (const [name, tags, mark, tag] of [['mocne', ['strong', 'b'], '**', 'strong'], ['kursywa', ['em', 'i'], '*', 'em']]) {
  td.addRule(name, {
    filter: tags,
    replacement: (content, node) => {
      if (!content.trim()) return content;
      const next = (node.nextSibling && node.nextSibling.textContent || '').charAt(0);
      const prevS = node.previousSibling && node.previousSibling.textContent || '';
      const prev = prevS.charAt(prevS.length - 1);
      const word = /[\p{L}\p{N}]/u;
      const punct = /[\p{P}\p{S}]/u;
      const risky = (punct.test(content.slice(-1)) && word.test(next)) || (punct.test(content.charAt(0)) && word.test(prev))
        || (word.test(next) && word.test(content.slice(-1)) && tag === 'em') || (word.test(prev) && word.test(content.charAt(0)) && tag === 'em');
      return risky ? `<${tag}>${content}</${tag}>` : mark + content + mark;
    },
  });
}

// porządkuje pocięte formatowanie z WordPressa, żeby dało się je zapisać w Markdown
function porzadkuj(html) {
  let prev;
  let h = html.replace(/&nbsp;| /g, ' ');
  do {
    prev = h;
    h = h.replace(/<(strong|em|b|i)>(<\1>)([\s\S]*?)<\/\1><\/\1>/g, '<$1>$3</$1>');                 // <em><em>x</em></em>
    h = h.replace(/<\/(strong|em|b|i)><\1>/g, '');                                                      // </strong><strong>
    h = h.replace(/<(strong|em|b|i)>([\s.,;:!?…–—\-()"„”'*]*)<\/\1>/g, '$2');                         // <strong>,</strong>
    h = h.replace(/<(strong|em|b|i)>(\s+)/g, '$2<$1>');                                                // <strong> x -> spacja na zewnątrz
    h = h.replace(/(\s+)<\/(strong|em|b|i)>/g, '</$2>$1');
    h = h.replace(/<(strong|em|b|i)>(<br\s*\/?>)/g, '$2<$1>');
    h = h.replace(/(<br\s*\/?>)<\/(strong|em|b|i)>/g, '</$2>$1');
    h = h.replace(/<(strong|em|b|i)><\/\1>/g, '');
  } while (h !== prev);
  return h;
}

// ---------- PORADY ----------
const pDir = path.join(SRC, 'porady');
const slugs = fs.readdirSync(pDir).filter((d) => d !== 'page' && fs.existsSync(path.join(pDir, d, 'index.html')));

// zajawki z list
const excerpts = {};
for (const f of ['porady/index.html', ...fs.readdirSync(path.join(pDir, 'page')).map((n) => `porady/page/${n}/index.html`)]) {
  const h = rd(f);
  for (const m of h.matchAll(/<h2 class="wp-block-post-title[^"]*"><a href="\/porady\/([^/]+)\/"[\s\S]*?<p class="wp-block-post-excerpt__excerpt">([\s\S]*?)<\/p>/g)) {
    excerpts[m[1]] = strip(m[2]).replace(/\s+/g, ' ').trim();   // z „…” na końcu, jeśli było skrócone
  }
}

const postPages = [];
for (const s of slugs) {
  const h = rd(`porady/${s}/index.html`);
  postPages.push(h);
  const { main } = splitPage(h);
  const title = strip(must(/<h1 class="wp-block-post-title">([\s\S]*?)<\/h1>/, main, 'h1 ' + s)[1]);
  const date = must(/<time datetime="([^"]+)">/, main, 'data ' + s)[1];
  const img = main.match(/<figure class="alignwide wp-block-post-featured-image"><img [^>]*src="([^"]+)"[^>]*alt="([^"]*)"[^>]*style="([^"]*)"/);
  const pos = img && (img[3].match(/object-position:([^;]+)/) || [])[1];
  const a = main.indexOf('<div class="entry-content');
  const bodyStart = main.indexOf('>', a) + 1;
  const bodyEnd = main.lastIndexOf('</div>', main.indexOf('</article>'));
  const bodyHtml = main.slice(bodyStart, bodyEnd);
  const md = td.turndown(porzadkuj(bodyHtml)).trim();
  const fm = ['---',
    `title: ${yaml(title)}`,
    `date: ${yaml(date)}`,
    img ? `image: ${yaml(img[1])}` : null,
    img ? `image_alt: ${yaml(strip(img[2]))}` : null,
    pos ? `image_position: ${yaml(pos.trim())}` : null,
    `excerpt: ${yaml(excerpts[s] || '')}`,
    '---', ''].filter((x) => x !== null).join('\n');
  wr(`porady/wpisy/${s}.md`, fm + md + '\n');
}
console.log('porady:', slugs.length, ' bez zajawki:', slugs.filter((s) => !excerpts[s]));

// szablon wpisu
{
  const sample = rd('porady/tradzik-jak-sobie-z-nim-radzic/index.html');
  const { pre, main, post } = splitPage(sample);
  let head = withAllStyles(pre, postPages);
  head = templatize(head, { title: '<title>{{ title }} &#8211; Santhiya</title>', bodyClass: 'wp-singular post-template-default single single-post single-format-standard wp-embed-responsive wp-theme-santhiya' });
  const articleStart = main.indexOf('<article');
  const mainTpl = main.slice(0, articleStart) + `<article class="wp-block-group has-global-padding is-layout-constrained wp-block-group-is-layout-constrained">

<p class="eyebrow wp-block-paragraph"><a href="/porady/">Porady eksperta</a></p>

<h1 class="wp-block-post-title">{{ title }}</h1>
<div class="post-date wp-block-post-date has-small-font-size"><time datetime="{{ page.date | isoWarszawa }}">{{ page.date | dataPL }}</time></div>
{% if image %}<figure class="alignwide wp-block-post-featured-image"><img src="{{ image }}" class="attachment-post-thumbnail size-post-thumbnail wp-post-image" alt="{{ image_alt or title }}" style="aspect-ratio:16/9;width:100%;object-fit:cover;{% if image_position %}object-position:{{ image_position }};{% endif %}" decoding="async" fetchpriority="high" /></figure>{% endif %}
<div class="entry-content wp-block-post-content has-global-padding is-layout-constrained wp-block-post-content-is-layout-constrained">
{{ content | wpBloki | safe }}
</div>
</article>

</main>`;
  wr('_includes/porada.njk', head + mainTpl + post);
}

// karta porady (lista)
wr('_includes/karta-porady.njk', `<li class="wp-block-post post type-post status-publish format-standard{% if p.data.image %} has-post-thumbnail{% endif %} hentry category-porady-eksperta">

<div class="wp-block-group is-style-card is-vertical is-layout-flex wp-container-core-group-is-layout-849dc51f wp-block-group-is-layout-flex">
{% if p.data.image %}<figure class="wp-block-post-featured-image"><a href="{{ p.url }}" target="_self" ><img src="{{ p.data.image }}" class="attachment-post-thumbnail size-post-thumbnail wp-post-image" alt="{{ p.data.title }}" style="aspect-ratio:3/2;width:100%;object-fit:cover;{% if p.data.image_position %}object-position:{{ p.data.image_position }};{% endif %}" decoding="async" loading="lazy" /></a></figure>
{% endif %}
<div class="wp-block-group card-body is-vertical is-layout-flex wp-container-core-group-is-layout-df256b8f wp-block-group-is-layout-flex">
<div class="post-date wp-block-post-date has-small-font-size"><time datetime="{{ p.date | isoWarszawa }}">{{ p.date | dataPL }}</time></div>
<h2 class="wp-block-post-title has-large-font-size"><a href="{{ p.url }}" target="_self" >{{ p.data.title }}</a></h2>
<div class="card-excerpt wp-block-post-excerpt has-small-font-size"><p class="wp-block-post-excerpt__excerpt">{{ p | zajawka }} </p></div>
</div>

</div>

</li>`);

// szablon listy porad (z podziałem na strony)
{
  const sample = rd('porady/page/5/index.html');
  const first = rd('porady/index.html');
  const pages = [first, ...fs.readdirSync(path.join(pDir, 'page')).map((n) => rd(`porady/page/${n}/index.html`))];
  const { pre, main, post } = splitPage(sample);
  let head = withAllStyles(pre, pages);
  head = templatize(head, {
    title: '<title>Porady{% if pagination.pageNumber > 0 %} &#8211; Strona {{ pagination.pageNumber + 1 }}{% endif %} &#8211; Santhiya</title>',
    bodyClass: 'blog{% if pagination.pageNumber > 0 %} paged{% endif %} wp-embed-responsive{% if pagination.pageNumber > 0 %} paged-{{ pagination.pageNumber + 1 }}{% endif %} wp-theme-santhiya',
  });
  const ulStart = main.indexOf('<ul class="card-grid');
  const ulOpenEnd = main.indexOf('>', ulStart) + 1;
  const navEnd = main.indexOf('</nav>') + 6;
  const tpl = main.slice(0, ulOpenEnd) + `{% for p in pagination.items %}{% include "karta-porady.njk" %}{% endfor %}</ul>
{{ pagination | stronicowanie | safe }}` + main.slice(navEnd);
  const front = `---
pagination:
  data: collections.porady
  size: 10
  alias: wpisyStrony
permalink: "{% if pagination.pageNumber == 0 %}/porady/{% else %}/porady/page/{{ pagination.pageNumber + 1 }}/{% endif %}"
eleventyExcludeFromCollections: true
---
`;
  wr('porady/index.njk', front + head + tpl + post);
}

// strona główna
{
  const h = rd('index.html');
  const s = h.indexOf('<div class="wp-block-query alignwide advice-feature-query');
  const eA = h.indexOf('advice-earlier is-layout-flow');
  const e = h.indexOf('</ul>\n</div>', eA) + '</ul>\n</div>'.length;
  if (s < 0 || eA < 0) throw new Error('blok porad na stronie głównej');
  const block = `{% set pm = collections.porady[0] %}<div class="wp-block-query alignwide advice-feature-query is-layout-flow wp-block-query-is-layout-flow">
<ul class="wp-block-post-template is-layout-flow wp-block-post-template-is-layout-flow"><li class="wp-block-post post type-post status-publish format-standard has-post-thumbnail hentry category-porady-eksperta">

<div class="wp-block-group advice-feature is-layout-flow wp-block-group-is-layout-flow">
{% if pm.data.image %}<figure class="advice-feature__image wp-block-post-featured-image"><a href="{{ pm.url }}" target="_self" ><img src="{{ pm.data.image }}" class="attachment-post-thumbnail size-post-thumbnail wp-post-image" alt="{{ pm.data.title }}" style="aspect-ratio:4/3;width:100%;object-fit:cover;{% if pm.data.image_position %}object-position:{{ pm.data.image_position }};{% endif %}" decoding="async" /></a></figure>{% endif %}

<div class="wp-block-group advice-feature__body is-vertical is-layout-flex wp-container-core-group-is-layout-df256b8f wp-block-group-is-layout-flex">
<div class="eyebrow advice-feature__date wp-block-post-date"><time datetime="{{ pm.date | isoWarszawa }}">{{ pm.date | miesiacPL }}</time></div>
<h3 class="advice-feature__title wp-block-post-title"><a href="{{ pm.url }}" target="_self" >{{ pm.data.title }}</a></h3>
<div class="advice-feature__excerpt wp-block-post-excerpt"><p class="wp-block-post-excerpt__excerpt">{{ pm | zajawka }} </p></div>
<a class="advice-feature__more wp-block-read-more" href="{{ pm.url }}" target="_self">Przeczytaj całą poradę<span class="screen-reader-text">: {{ pm.data.title }}</span></a>
</div>

</div>

</li></ul>
</div>


<p class="alignwide advice-earlier__label wp-block-paragraph">Wcześniejsze porady</p>


<div class="wp-block-query alignwide advice-earlier is-layout-flow wp-block-query-is-layout-flow">
<ul class="columns-3 has-native-responsive-grid wp-block-post-template is-layout-grid wp-container-core-post-template-is-layout-bff16afb wp-block-post-template-is-layout-grid">{% for p in collections.porady.slice(1, 4) %}<li class="wp-block-post post type-post status-publish format-standard hentry category-porady-eksperta">

<div class="wp-block-group advice-earlier__item is-vertical is-layout-flex wp-container-core-group-is-layout-df256b8f wp-block-group-is-layout-flex">
<div class="post-date wp-block-post-date"><time datetime="{{ p.date | isoWarszawa }}">{{ p.date | miesiacPL }}</time></div>
<h3 class="advice-earlier__title wp-block-post-title"><a href="{{ p.url }}" target="_self" >{{ p.data.title }}</a></h3>
</div>

</li>{% endfor %}</ul>
</div>`;
  const front = `---\npermalink: "/"\neleventyExcludeFromCollections: true\n---\n`;
  wr('index.njk', front + h.slice(0, s) + block + h.slice(e));
}

// ---------- CENNIKI ----------
const CENNIKI = ['makijaz', 'fryzjer', 'depilacja-woskiem', 'stylizacja-paznokci', 'zabiegi-laserowe', 'zabiegi-na-cialo', 'masaz-spa', 'zabiegi-na-twarz'];
const cenPages = CENNIKI.map((c) => rd(`cennik/${c}/index.html`));
const inlineMd = (html) => td.turndown(porzadkuj(html)).trim();

function parseTable(fig) {
  const cols = [...fig.match(/<thead>([\s\S]*?)<\/thead>/)[1].matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].map((m) => m[1].trim());
  const rows = [...fig.match(/<tbody>([\s\S]*?)<\/tbody>/)[1].matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map((r) => {
    const cells = [...r[1].matchAll(/<td([^>]*)>([\s\S]*?)<\/td>/g)];
    cells.forEach((c, i) => { if (/colspan/.test(c[1]) && i !== cells.length - 1) throw new Error('colspan w środku wiersza'); });
    return cells.map((c) => c[2].trim()).join(' | ');
  });
  if (cols.some((c) => c.includes('|')) || rows.some((r) => r.split(' | ').some((x) => x.includes('|')))) throw new Error('| w komórce');
  return { kolumny: cols.join(' | '), wiersze: rows };
}

for (const [i, c] of CENNIKI.entries()) {
  const { main } = splitPage(cenPages[i]);
  const title = strip(must(/<h1 class="wp-block-post-title">([\s\S]*?)<\/h1>/, main, 'h1 cennik ' + c)[1]);
  const a = main.indexOf('<div class="entry-content'); const body = main.slice(main.indexOf('>', a) + 1, main.lastIndexOf('</div>'));
  // chipy
  const chipMap = {};
  const chipsHtml = body.match(/<ul class="wp-block-list chip-nav[^"]*">([\s\S]*?)<\/ul>/);
  if (chipsHtml) for (const m of chipsHtml[1].matchAll(/<a href="#([^"]+)">([\s\S]*?)<\/a>/g)) chipMap[m[1]] = strip(m[2]);
  // podział na: przed sekcjami / sekcje / po sekcjach
  const secRe = /<div class="wp-block-group price-section[^"]*">([\s\S]*?)\n<\/div>/g;
  const secs = [...body.matchAll(secRe)];
  const before = body.slice(0, secs[0].index);
  const after = body.slice(secs.at(-1).index + secs.at(-1)[0].length);
  const intro = [...before.matchAll(/<p class="(?:note )?wp-block-paragraph">([\s\S]*?)<\/p>/g)]
    .map((m) => m[1]).filter((t) => !t.includes('Wszystkie cenniki')).map(inlineMd);
  const notes = [...after.matchAll(/<p class="(note )?wp-block-paragraph">([\s\S]*?)<\/p>/g)].map((m) => strip(m[2]));
  const nanny = notes.some((n) => n.includes('niania'));
  const stopka = notes.filter((n) => !n.includes('niania'));
  const sections = secs.map((m) => {
    const html = m[1];
    const h2m = must(/<h2 class="wp-block-heading" id="([^"]+)">([\s\S]*?)<\/h2>/, html, 'h2 ' + c);
    const rest = html.slice(h2m.index + h2m[0].length);
    const bloki = [];
    for (const b of rest.matchAll(/<(h3|p|figure|ul)\b([^>]*)>([\s\S]*?)<\/\1>/g)) {
      if (b[1] === 'h3') bloki.push({ type: 'naglowek', tekst: strip(b[3]) });
      else if (b[1] === 'p') bloki.push({ type: /class="note/.test(b[2]) ? 'uwaga' : 'opis', tekst: inlineMd(b[3]) });
      else if (b[1] === 'figure' && /wp-block-table/.test(b[2])) bloki.push({ type: 'tabela', ...parseTable(b[0]) });
      else bloki.push({ type: 'html', html: b[0] });
    }
    const name = strip(h2m[2]);
    const sec = { id: h2m[1], tytul: name };
    if (chipMap[h2m[1]] && chipMap[h2m[1]] !== name) sec.skrot = chipMap[h2m[1]];
    sec.bloki = bloki;
    return sec;
  });
  const data = { slug: c, tytul: title, wstep: intro, sekcje: sections, stopka, notka_niania: nanny, menu_skrotow: !!chipsHtml };
  wr(`_data/cenniki/${c}.json`, JSON.stringify(data, null, 2) + '\n');
  console.log(`cennik ${c}: sekcji ${sections.length}, tabel ${sections.flatMap((s) => s.bloki).filter((b) => b.type === 'tabela').length}`);
}

// szablon cennika
{
  const { pre, main, post } = splitPage(cenPages[1]);
  let head = withAllStyles(pre, cenPages);
  head = templatize(head, { title: '<title>{{ c.tytul }} &#8211; Santhiya</title>', bodyClass: 'wp-singular page-template-default page wp-embed-responsive wp-theme-santhiya' });
  const mainOpen = main.slice(0, main.indexOf('>') + 1);
  const tpl = `${mainOpen}
<h1 class="wp-block-post-title">{{ c.tytul }}</h1>


<div class="entry-content wp-block-post-content has-global-padding is-layout-constrained wp-block-post-content-is-layout-constrained">
<p class="wp-block-paragraph"><a href="/cennik/">← Wszystkie cenniki</a></p>
{% if c.menu_skrotow %}
<ul class="wp-block-list chip-nav is-scroll">
{% for s in c.sekcje %}<li><a href="#{{ s.id }}">{{ s.skrot or s.tytul }}</a></li>
{% endfor %}</ul>
{% endif %}
{% for w in c.wstep %}<p class="wp-block-paragraph">{{ w | mdInline | safe }}</p>
{% endfor %}
{% for s in c.sekcje %}
<div class="wp-block-group price-section has-global-padding is-layout-constrained wp-block-group-is-layout-constrained">
<h2 class="wp-block-heading" id="{{ s.id }}">{{ s.tytul }}</h2>
{% for b in s.bloki %}
{% if b.type == "naglowek" %}<h3 class="wp-block-heading">{{ b.tekst }}</h3>
{% elif b.type == "opis" %}<p class="wp-block-paragraph">{{ b.tekst | mdInline | safe }}</p>
{% elif b.type == "uwaga" %}<p class="note wp-block-paragraph">{{ b.tekst | mdInline | safe }}</p>
{% elif b.type == "tabela" %}{{ b | tabelaCen | safe }}
{% elif b.type == "html" %}{{ b.html | safe }}
{% endif %}{% endfor %}
</div>
{% endfor %}
{% for n in c.stopka %}<p class="note wp-block-paragraph">{{ n | mdInline | safe }}</p>
{% endfor %}
{% if c.notka_niania %}<p class="note wp-block-paragraph">W czasie wizyty dzieckiem bezpłatnie zajmie się doświadczona niania. Zgłoś to przy umawianiu wizyty.</p>{% endif %}
</div>
</main>`;
  const front = `---
pagination:
  data: cenniki
  size: 1
  alias: c
  resolve: values
permalink: "/cennik/{{ c.slug }}/"
eleventyExcludeFromCollections: true
---
`;
  wr('cennik/cennik.njk', front + head + tpl + post);
}

// ---------- usuń zmigrowane strony HTML ----------
for (const s of slugs) fs.rmSync(path.join(pDir, s), { recursive: true });
fs.rmSync(path.join(pDir, 'page'), { recursive: true });
fs.rmSync(path.join(pDir, 'index.html'));
for (const c of CENNIKI) fs.rmSync(path.join(SRC, 'cennik', c), { recursive: true });
fs.rmSync(path.join(SRC, 'index.html'));
fs.rmSync(path.join(SRC, 'sitemap.xml'));
console.log('gotowe');
