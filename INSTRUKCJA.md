# Santhiya — strona z panelem do edycji

Strona jest statyczna (szybka, bezpieczna, tani hosting), a treści, które się zmieniają, edytuje się w panelu **/admin**.

| Co | Gdzie edytować |
|---|---|
| Porady eksperta (100 wpisów) | panel → **Porady eksperta** (pliki `src/porady/wpisy/*.md`) |
| 8 cenników | panel → **Cenniki** (pliki `src/_data/cenniki/*.json`) |
| Strona Promocje (karty z rabatem i cenami) | panel → **Promocje** (plik `src/_data/promocje.json`) |
| Galeria (16 zdjęć salonu, powiększanie po kliknięciu) | panel → **Galeria** (plik `src/_data/galeria.json`) |
| Pakiety zabiegowe (5 pakietów, każdy z własną stroną) | panel → **Pakiety zabiegowe** (pliki `src/pakiety-zabiegowe/wpisy/*.md`) i **Pakiety — teksty stron** |
| „Porada miesiąca” na stronie głównej | ustawia się sama — to najnowsza porada |
| Pozostałe strony (oferta, zabiegi, urządzenia, kontakt, EN…) | na razie zwykły HTML w `src/` — kolejne etapy |

---

## Panel online (najprościej)

Wejdź na **https://malfajt.github.io/santhiya-cms/admin/** i kliknij **„Zaloguj się za pomocą tokenu dostępu”**.

Token tworzy się raz (na każdą osobę edytującą):
1. GitHub → zdjęcie profilu → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. Nazwa: `Panel Santhiya`, ważność: np. 1 rok.
3. **Repository access → Only select repositories → `malfajt/santhiya-cms`**.
4. **Permissions → Repository permissions → Contents: Read and write** (resztę zostaw).
5. **Generate token**, skopiuj go i wklej w panelu. Przeglądarka go zapamięta — nie wysyłaj go nikomu.

Każdy zapis w panelu to zmiana w repozytorium; po ok. 1–2 min strona testowa sama się przebuduje (postęp: zakładka **Actions**).
Osoba z innym kontem GitHub potrzebuje dostępu do repozytorium (Settings → Collaborators) i własnego tokenu.

---

## 1. Praca na własnym komputerze

Wymagany Node.js (jest już zainstalowany) i przeglądarka **Chrome albo Edge**.

**Najprościej:** kliknij dwukrotnie **`Uruchom panel.cmd`**. Otworzy się okno podglądu (nie zamykaj go), a po chwili panel: <http://localhost:8080/admin/>.
Kliknij **„Pracuj z lokalnym repozytorium”** i wskaż folder `santhiya-cms` — zmiany zapisują się od razu do plików w `src/`,
a podgląd strony (<http://localhost:8080/>) odświeża się sam. Lokalne zmiany wyślij potem na GitHub (`git add -A`, `git commit -m "…"`, `git push`).

Ręcznie (PowerShell, w folderze projektu):

```powershell
npm start       # podgląd strony na http://localhost:8080 (odświeża się po każdej zmianie)
npm run build   # gotowa strona do wgrania -> folder _site/
```

> Jeśli nowo dodana porada nie pojawi się od razu w podglądzie, zamknij okno „podgląd strony” i uruchom je ponownie. Na hostingu strona i tak buduje się zawsze od zera.

### Jak używać panelu
- **Nowa porada:** Porady eksperta → „Nowa”. Tytuł, zdjęcie (przeciągnij plik), treść w zwykłym edytorze → **Zapisz**.
  Data ustawia się sama na „teraz”. Adres strony powstaje z tytułu. „Krótki opis na liście” możesz zostawić pusty.
- **Zmiana ceny:** Cenniki → wybierz cennik → rozwiń sekcję → rozwiń „Tabela cen” → kliknij pozycję (np. „Manicure klasyczny: 60”)
  → popraw pole **Cena** → **Zapisz**. Cenę wpisuj bez „zł” (np. `120` albo `od 280`).
- **Nowy zabieg w cenniku:** w tabeli „Dodaj pozycję”, wpisz nazwę zabiegu i cenę. Kolejność zmienisz, przeciągając pozycje.
- **Tabele z kilkoma kolumnami cen** (np. fryzjer: włosy krótkie / średnie / długie): wypełnij „Cena”, „Cena w 2. kolumnie”, „Cena w 3. kolumnie”.
  Jeśli wpiszesz tylko „Cena”, zajmie ona całą szerokość wiersza (np. „Upięcia: od 100”).
- **Nowa sekcja / śródtytuł / opis / uwaga:** „Dodaj sekcję” albo w sekcji „Dodaj element” i wybierz rodzaj.
- Po **Zapisz** strona odświeża się w internecie po ok. 1–2 minutach.

---

## Wersja testowa na GitHub Pages

Repozytorium **github.com/malfajt/santhiya-cms** (publiczne) publikuje się samo na
**https://malfajt.github.io/santhiya-cms/** po każdej zmianie na gałęzi `main` (akcja `.github/workflows/pages.yml`, ok. 1–2 min;
postęp w zakładce **Actions** repozytorium).

- Strona działa tam w podfolderze `/santhiya-cms/`, dlatego akcja używa `npm run build:pages`, które dopisuje ten prefiks do adresów.
  Po przejściu na własną domenę (santhiya.pl) zmień w pliku akcji na `npm run build`.
- Panel działa pod **/santhiya-cms/admin/** (logowanie tokenem — patrz „Panel online”). Przycisk „Zaloguj się przez GitHub”
  wymagałby osobnego serwisu logowania, więc na GitHub Pages używaj tokenu.
- Link kanoniczny (`canonical`) wskazuje na santhiya.pl, więc Google nie potraktuje wersji testowej jako osobnej strony.

---

## 2. Uruchomienie na hostingu z panelem (zalecane: Netlify, darmowe)

Panel na prawdziwej stronie zapisuje zmiany w repozytorium GitHub, a hosting po każdej zmianie sam przebudowuje stronę (ok. 1 min).

1. **GitHub:** załóż konto i nowe **prywatne** repozytorium, np. `santhiya-cms`. Wyślij do niego ten folder
   (`node_modules`, `_site` i `src-kopia-przed-migracja` są pomijane przez `.gitignore`).
2. **Netlify:** „Add new site → Import from Git” → wybierz repozytorium.
   - Build command: `npm run build`
   - Publish directory: `_site`
3. **Logowanie do panelu przez GitHub:**
   - GitHub → Settings → Developer settings → OAuth Apps → New:
     Homepage `https://santhiya.pl`, Callback `https://api.netlify.com/auth/done`.
   - Netlify → Site configuration → Access & security → OAuth → Install provider → GitHub → wklej Client ID i Secret.
4. W pliku `src/admin/config.yml` jest już wpisane repozytorium `malfajt/santhiya-cms` (zmień, jeśli przeniesiesz projekt).
5. Podepnij domenę **santhiya.pl** w Netlify (Domain management) — certyfikat SSL Netlify wystawia sam.
6. Panel: **https://santhiya.pl/admin/** → „Zaloguj się przez GitHub”. Osoby edytujące muszą mieć dostęp do repozytorium.
7. Zgłoś mapę strony w Google Search Console: `https://santhiya.pl/sitemap.xml`.

Przekierowania ze starych adresów (`/cennik/fryzjer.html` → `/cennik/fryzjer/`, 392 reguły) są w `src/_redirects` — Netlify i Cloudflare Pages czytają je same.
Dla serwera nginx ta sama lista jest w `narzedzia/nginx-przekierowania.conf`.

**Zwykły hosting (FTP) zamiast Netlify:** wgraj zawartość `_site/` po `npm run build`. Strona zadziała, ale panel online nie — zmiany trzeba wtedy robić lokalnie (punkt 1) i wgrywać ponownie.

---

## 3. Budowa projektu (dla programisty)

```
src/                        źródła
  _includes/                szablony: porada.njk, karta-porady.njk, cennik
  _data/cenniki/*.json      dane cenników
  _data/site.json           adres strony (canonical, sitemap)
  porady/wpisy/*.md         porady (front matter: title, date, image, image_alt, image_position, excerpt)
  porady/index.njk          lista porad, 10 na stronę, stronicowanie jak w WordPressie
  cennik/cennik.njk         strony /cennik/<nazwa>/
  index.njk                 strona główna (blok „Porada miesiąca” z danych)
  admin/                    panel Decap CMS (config.yml = pola formularzy)
  sitemap.njk, robots.txt, _redirects
  … pozostałe pliki HTML/CSS/zdjęcia kopiowane bez zmian
eleventy.config.js          filtry: daty po polsku, klasy WordPressa, tabele cen, stronicowanie
narzedzia/migracja.mjs      jednorazowa migracja z HTML (już wykonana)
narzedzia/porownaj.py       porównanie zbudowanej strony z wersją wzorcową
```

Następne etapy: zabiegi i urządzenia (opisy, ceny na kartach), potem pozostałe strony i wersja EN.
