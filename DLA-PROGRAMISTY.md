# Santhiya — informacje techniczne

Instrukcja dla pracowników salonu: [INSTRUKCJA.md](INSTRUKCJA.md).

## Jak to działa

- Strona statyczna budowana przez **Eleventy 3** (`npm run build` → folder `_site/`).
- Panel **Sveltia CMS** pod `/admin/` (konfiguracja w formacie Decap CMS: `src/admin/config.yml`).
  Zapisuje zmiany jako commity w repozytorium **github.com/malfajt/santhiya-cms** (gałąź `main`).
- Wersja testowa: **GitHub Pages** — akcja `.github/workflows/pages.yml` buduje `npm run build:pages`
  (dopisuje prefiks `/santhiya-cms/` do adresów) i publikuje na https://malfajt.github.io/santhiya-cms/.
  Repozytorium musi być **publiczne** (darmowy plan GitHub nie publikuje Pages z prywatnych).

## Praca lokalna

Wymagany Node.js (`C:\Program Files\nodejs`) i Chrome lub Edge.

- `Uruchom panel.cmd` — uruchamia podgląd na http://localhost:8080 i otwiera panel; w panelu
  „Pracuj z lokalnym repozytorium” → wskaż folder projektu (zapis bezpośrednio do plików w `src/`).
- `npm start` — podgląd z odświeżaniem; `npm run build` — strona do wgrania; `npm run build:pages` — wersja dla GitHub Pages.
- Zmiany lokalne trzeba potem wysłać: `git add -A`, `git commit -m "…"`, `git push`.
- Nowy plik dodany podczas `npm start` czasem nie pojawia się w podglądzie — wystarczy restart podglądu.

## Gdzie są dane

| Treść | Pliki | Szablon |
|---|---|---|
| Porady | `src/porady/wpisy/*.md` | `src/_includes/porada.njk`, lista `src/porady/index.njk` (12 na stronę) |
| Cenniki | `src/_data/cenniki/*.json` | `src/cennik/cennik.njk` |
| Promocje | `src/_data/promocje.json`, EN: `src/_data/promocjeEN.json` | `src/promocje/index.njk`, `src/en/promotions/index.njk` |
| Pakiety | `src/pakiety-zabiegowe/wpisy/*.md`, `src/_data/pakietyStrony.json` | `src/_includes/pakiet.njk`, `src/pakiety-zabiegowe/**/index.njk` |
| Galeria | `src/_data/galeria.json` | `src/galeria/index.njk` |
| Strona główna | — | `src/index.njk` (blok „Porada miesiąca” z kolekcji porad) |
| Kontakt | — | `src/kontakt/index.njk`, EN: `src/en/contact/index.njk` |
| Pozostałe strony | zwykłe pliki HTML w `src/` (kopiowane bez zmian) | — |
| Adres strony | `src/_data/site.json` | canonical, `sitemap.njk` |

Filtry w `eleventy.config.js`: daty po polsku (strefa Europe/Warsaw), klasy WordPressa w treści Markdown,
tabele cen, ceny („zł”), stronicowanie jak w WordPressie.

Zdjęcia z panelu trafiają do `src/wp-content/uploads/cms/`.

## Przejście na własną domenę (santhiya.pl)

1. Hosting z budowaniem z Gita (np. **Netlify**, darmowy): build `npm run build`, katalog `_site`.
2. Logowanie do panelu przez GitHub: GitHub OAuth App (callback `https://api.netlify.com/auth/done`)
   + Netlify → Access & security → OAuth → GitHub. Logowanie tokenem działa niezależnie.
3. W `src/admin/config.yml` zmień `site_url` i `display_url` na `https://santhiya.pl`.
4. W `.github/workflows/pages.yml` (jeśli zostaje) zamień `build:pages` na `build` albo wyłącz akcję.
5. Przekierowania ze starych adresów: `src/_redirects` (Netlify / Cloudflare Pages), dla nginx `narzedzia/nginx-przekierowania.conf`.
6. Zgłoś `https://santhiya.pl/sitemap.xml` w Google Search Console.

## Narzędzia (`narzedzia/`)

- `migracja.mjs`, `cenniki-na-pola.mjs` — jednorazowe migracje z HTML do danych (już wykonane).
- `prefiks.mjs` — dopisuje prefiks podfolderu do adresów i znacznik `noindex, nofollow` (używane przez `build:pages`,
  żeby testowa kopia na GitHub Pages nie trafiła do Google). Wersja docelowa (`npm run build`) nie ma `noindex`
  poza stroną 404 i panelem.
- `seo.mjs` — uruchamiany automatycznie po każdym budowaniu (`eleventy.after`): dopisuje `meta description`
  stronom, które go nie mają (tekst spod nagłówka H1), i dodaje dopisek do powtarzających się tytułów (np. „Icoone (zabieg)”).
  W poradach opisem jest pole „Krótki opis na liście porad”.
- `porownaj.py` — porównuje zbudowaną stronę z wersją wzorcową.
- `*-stara-wersja*` — kopie stron sprzed przebudowy (do porównań).
