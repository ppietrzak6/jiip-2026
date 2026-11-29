-- UNIK – baza danych (Supabase / PostgreSQL)
-- NOWY projekt: wklej całość w Supabase: SQL Editor -> New query -> Run
-- ISTNIEJĄCA baza z wcześniejszej wersji: uruchom zamiast tego migracja-2-standard-67.sql
--
-- Standard wyniku: "<id>|<wynik>", maks. 19 znaków
--   id    – niepusty tekst ASCII bez "|" i znaków końca linii (np. 001, ABC)
--   wynik – liczba całkowita, także ujemna (np. 42, -5)

-- Tabela wyników
create table public.scores (
  id          bigint generated always as identity primary key,
  player_id   text        not null
              check (char_length(player_id) between 1 and 17
                     and player_id ~ '^[\x01-\x7F]+$'
                     and player_id !~ '[|\r\n]'),
  score       bigint      not null,
  device      text        check (char_length(device) <= 12),  -- numer seryjny micro:bita, który wysłał wynik
  created_at  timestamptz not null default now(),
  constraint scores_message_length_check                -- cała wiadomość "id|wynik" maks. 19 znaków
    check (char_length(player_id) + 1 + char_length(score::text) <= 19)
);

-- Zabezpieczenia: każdy może dodać i odczytać wynik, nikt nie może edytować ani usuwać
alter table public.scores enable row level security;

create policy "dodawanie wynikow"
  on public.scores for insert to anon
  with check (true);

create policy "odczyt wynikow"
  on public.scores for select to anon
  using (true);

-- Ranking: najlepszy wynik każdego gracza, top 10
create view public.leaderboard
  with (security_invoker = true) as
select player_id, max(score) as best_score
from public.scores
group by player_id
order by best_score desc
limit 10;

grant select on public.leaderboard to anon;

-- Powiadomienia na żywo o nowych wynikach (Supabase Realtime)
alter publication supabase_realtime add table public.scores;
