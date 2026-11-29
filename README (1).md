# UNIK – gra zręcznościowa na micro:bit z rankingiem online

Gracz omija spadające przeszkody na matrycy 5×5 i wpisuje 3 litery inicjałów, które są jego identyfikatorem. micro:bit z grą wysyła wynik **radiem** (grupa 67, format `id|wynik`) do drugiego micro:bita (**bramy**), który jest podłączony kablem USB do komputera. Strona w przeglądarce zapisuje wynik w bazie PostgreSQL (Supabase), a ranking top 3 rozsyła z powrotem przez bramę.

Brama przyjmuje wyniki z **dowolnej gry** zgodnej ze standardem opisanym niżej.

## Struktura repozytorium

| Plik | Co to jest |
|---|---|
| `index.html` | Strona z rankingiem i stanowiskiem gry (Web Serial + Supabase) |
| `microbit/unik.ts` | Program micro:bita z grą (MakeCode, JavaScript) |
| `microbit/brama.ts` | Program micro:bita-bramy (MakeCode, JavaScript) |
| `database/schema.sql` | Tabela wyników, widok rankingu i zabezpieczenia bazy (nowy projekt) |
| `database/migracja-2-standard-67.sql` | Przejście istniejącej bazy na standard `id\|wynik` |
| `docs/architektura/` | Diagramy architektury C4 (draw.io) |

## Architektura (C4)

Pełny opis i wszystkie diagramy: [docs/architektura](docs/architektura/README.md).

![Diagram kontenerów](docs/architektura/c4-2-kontenery.drawio.svg)

## Standard wysyłania wyniku

Każdy wynik jest wysyłany **jednym pakietem radiowym w grupie 67**. Wiadomość zawiera tylko identyfikator i wynik, oddzielone znakiem `|`, np. `22|42`.

**Instrukcja dla twórców gry:**
1. Przy uruchomieniu gry ustawcie `radio.setGroup(67)`.
2. Po zatwierdzeniu wyniku wywołajcie `radio.sendString(id + "|" + wynik)` **raz** dla danej rozgrywki.
3. Zachowajcie `id` jako tekst, np. `001`. Identyfikator ma być niepusty i składać się ze znaków ASCII bez `|` i znaków końca linii. Wynik zapiszcie jako liczbę całkowitą, np. `42` albo `-5`.
4. Przed wysłaniem sprawdźcie długość całej wiadomości. Limit to **19 znaków** łącznie z separatorem i ewentualnym minusem (limit `radio.sendString()` w MakeCode). Przykładowo przy wyniku `42` identyfikator może mieć maksymalnie 16 znaków.

W grze UNIK robi to funkcja `sendScore()` w `microbit/unik.ts`, a identyfikatorem są 3 litery inicjałów.

## Przepływ danych

```
micro:bit z grą ──radio "id|wynik"──> micro:bit brama ──USB──> strona w przeglądarce ──HTTPS──> Supabase (PostgreSQL)
        ^                                    │                          │
        └────────── ranking top 3 (radio) ───┘ <──── ranking (USB) ─────┘
```

1. **Co wychodzi z micro:bita z grą:** jeden pakiet radiowy `ABC|950` (identyfikator i wynik). Radio dołącza do pakietu numer seryjny nadawcy.
2. **Co odbiera brama:** każdy pakiet z dokładnie jednym `|`. Wysyła przez USB linię `S|<serial>|ABC|950`.
3. **Co robi komputer:** strona odczytuje linię przez Web Serial, sprawdza ją według standardu (niepuste id ASCII bez `|`, wynik całkowity, maks. 19 znaków) i wysyła wynik do Supabase przez REST API (HTTPS, JSON). Niepoprawne wiadomości są odrzucane z opisem w logu strony.
4. **Zapis w bazie:** wiersz w tabeli `scores` (identyfikator, wynik, numer micro:bita, data). Ranking liczy widok `leaderboard`.
5. **Ranking na urządzeniu:** po każdym zapisie i co 30 s strona wysyła top 3 (`R,C`, `R,1,ABC,950`…), a brama rozsyła je radiem. Gra pokazuje ranking po A+B.
6. **Ranking WWW:** strona pobiera `leaderboard` z Supabase i odświeża go na żywo.

## Protokół

Radio: grupa **67**, maks. 19 znaków w pakiecie. USB: 115200 bodów, linie zakończone `\n`.

| Komunikat | Kierunek | Znaczenie |
|---|---|---|
| `ABC\|950` | gra → brama (radio) | wynik według standardu, wysyłany raz |
| `S\|<serial>\|ABC\|950` | brama → strona (USB) | to samo + numer seryjny micro:bita z grą |
| `R,C` | strona → brama → gra | wyczyść ranking |
| `R,1,ABC,950` | strona → brama → gra | pozycja rankingu (top 3); zbyt długie id jest skracane do 19 znaków pakietu |

**Uwaga:** standard przewiduje jedną wysyłkę bez potwierdzenia. Wynik wysłany poza zasięgiem bramy lub przy wyłączonej stronie przepada. Ranking przez radio to dodatek poza standardem; jego pakiety nie zawierają `|`, więc nie mylą się z wynikami. Można go wyłączyć stałą `SEND_RANKING = false` w `microbit/brama.ts`.

## Zapis w bazie

```
scores
  id          bigint      klucz główny
  player_id   text        identyfikator gracza: 1–17 znaków ASCII bez | i końca linii
  score       bigint      liczba całkowita, także ujemna
  device      text        numer seryjny micro:bita z grą
  created_at  timestamptz czas zapisu

leaderboard (widok)
  player_id, best_score   najlepszy wynik każdego gracza, top 10
```

Ograniczenie `scores_message_length_check` pilnuje, żeby `id|wynik` miało maks. 19 znaków. Reguły RLS pozwalają anonimowo tylko dodawać i czytać wyniki, bez edycji i usuwania.

---

## Wdrożenie krok po kroku

### Krok 1. Baza danych (Supabase)

1. Załóż konto na <https://supabase.com> i utwórz nowy projekt (region np. Frankfurt).
2. Otwórz **SQL Editor → New query**, wklej całą zawartość `database/schema.sql` i kliknij **Run**.
   Jeśli baza była już utworzona wcześniejszą wersją, uruchom zamiast tego `database/migracja-2-standard-67.sql`. Dotychczasowe wyniki zostaną, a inicjały staną się identyfikatorami.
3. Otwórz **Project Settings → API Keys** (lub **Connect**) i skopiuj **Project URL** oraz klucz **publishable** (albo **anon public**).

> Nie używaj klucza `service_role` / `secret`. Klucz publishable może być jawny w repozytorium, bo dostęp ograniczają reguły RLS.

### Krok 2. Konfiguracja strony

W `index.html` uzupełnij:

```js
const SUPABASE_URL = "https://TWOJ-PROJEKT.supabase.co";
const SUPABASE_KEY = "TWOJ_KLUCZ_PUBLISHABLE_LUB_ANON";
```

### Krok 3. Repozytorium GitHub

1. Na <https://github.com> kliknij **New repository**, nadaj nazwę (np. `microbit-unik`) i utwórz repozytorium.
2. Kliknij **uploading an existing file**, przeciągnij wszystkie pliki i foldery i kliknij **Commit changes**.

### Krok 4. Publikacja strony (GitHub Pages)

1. W repozytorium wejdź w **Settings → Pages** (menu po lewej, grupa *Code and automation*).
2. W sekcji **Build and deployment** ustaw **Source: Deploy from a branch**, a w **Branch** wybierz `main` i folder `/ (root)`. Kliknij **Save**.
3. Po 1–2 minutach strona będzie pod adresem `https://<twój-login>.github.io/microbit-unik/`.
4. Każdy commit do `main` automatycznie aktualizuje stronę (postęp w zakładce **Actions**).

> Na darmowym koncie GitHub Pages działa tylko dla repozytorium publicznego. Dlatego w repozytorium może być wyłącznie klucz *publishable* Supabase, nigdy `service_role` / `secret`.

### Krok 5. Wgranie programów na micro:bity

Dla każdego z dwóch micro:bitów:

1. Otwórz <https://makecode.microbit.org>, kliknij **New Project** i przełącz edytor na **JavaScript**.
2. Usuń domyślny kod i wklej:
   - `microbit/unik.ts` na micro:bita z **grą**,
   - `microbit/brama.ts` na micro:bita **bramę**.
3. Podłącz micro:bita kablem USB i kliknij **Download**.

Oznacz micro:bity (np. naklejką), żeby ich nie pomylić. Brama po włączeniu pokazuje na chwilę strzałkę w górę.

### Krok 6. Uruchomienie stanowiska

1. Podłącz **bramę** kablem USB do komputera. micro:bit z grą zasil z baterii (koszyk 2×AAA) albo z drugiego kabla USB.
2. Zamknij kartę MakeCode, żeby nie blokowała portu.
3. Otwórz adres strony z kroku 4 w przeglądarce (Web Serial działa w Chrome i Edge na komputerze).
4. Kliknij **Połącz z bramą micro:bit** i wybierz port micro:bita.
5. Zagraj na micro:bicie z grą: A = start, przechylanie lub A/B = ruch, po grze A = zmiana litery, B = zatwierdzenie.
6. Po wysłaniu micro:bit pokazuje „ptaszek”, a wynik pojawia się w logu i w rankingu na stronie. Smutna minka oznacza, że wiadomość nie spełnia standardu i nie została wysłana.

---

## Sterowanie

| Ekran | Akcja |
|---|---|
| Start (uśmiech) | A = nowa gra, A+B = ranking top 3 |
| Gra | przechylanie w lewo/prawo albo A/B |
| Inicjały | A = następna litera, B = zatwierdź |

## Rozwiązywanie problemów

- **Przycisk „Połącz” jest nieaktywny:** przeglądarka nie obsługuje Web Serial. Użyj Chrome lub Edge na komputerze.
- **Brak portu na liście:** zamknij MakeCode i inne programy korzystające z portu, podłącz bramę ponownie.
- **Wynik nie pojawia się na stronie:** sprawdź, czy brama jest włączona i podłączona do strony, czy oba micro:bity mają grupę radiową 67 i czy są w zasięgu (kilka–kilkanaście metrów). Wynik jest wysyłany tylko raz, więc trzeba zagrać ponownie.
- **„Odrzucono …” w logu strony:** wiadomość z gry nie spełnia standardu; log podaje powód.
- **Środkowa dioda bramy nie mruga:** brama nie odbiera pakietów. Sprawdź grupę radiową i program bramy.
- **„Błąd zapisu” w logu strony:** sprawdź URL i klucz w `index.html` oraz czy `schema.sql` wykonał się bez błędów.
- **Kilka bram w jednej sali:** wszystkie gry nadają w grupie 67, więc każda brama w zasięgu odbierze każdy wynik. Jeśli kilka bram jest podłączonych do tej samej bazy, wynik zapisze się kilka razy. Zostawcie jedną bramę na salę.

## Strojenie gry (`microbit/unik.ts`)

| Parametr | Domyślnie | Znaczenie |
|---|---|---|
| `250` w `ax > 250` | 250 | czułość przechylenia |
| `steps % 2` | co 2 kroki | jak często pojawia się przeszkoda |
| `tick = 500` | 500 ms | tempo startowe |
| `tick > 120` | 120 ms | tempo maksymalne |
| `tick -= 6` | 6 ms | przyspieszenie na krok |
