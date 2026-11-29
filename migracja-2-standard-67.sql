-- UNIK – migracja istniejącej bazy do standardu "<id>|<wynik>" (grupa radiowa 67)
-- Uruchom RAZ w Supabase: SQL Editor -> New query -> Run
-- Dotychczasowe wyniki zostają (inicjały stają się identyfikatorami graczy).

begin;

drop view if exists public.leaderboard;

-- kolumna device (jeśli baza powstała z pierwszej wersji schematu)
alter table public.scores add column if not exists device text check (char_length(device) <= 12);

-- inicjały -> dowolny identyfikator tekstowy
alter table public.scores rename column initials to player_id;
alter table public.scores drop constraint if exists scores_initials_check;
alter table public.scores add constraint scores_player_id_check
  check (char_length(player_id) between 1 and 17
         and player_id ~ '^[\x01-\x7F]+$'
         and player_id !~ '[|\r\n]');

-- wynik: dowolna liczba całkowita, także ujemna
alter table public.scores drop constraint if exists scores_score_check;
alter table public.scores alter column score type bigint;
alter table public.scores add constraint scores_message_length_check
  check (char_length(player_id) + 1 + char_length(score::text) <= 19);

create view public.leaderboard
  with (security_invoker = true) as
select player_id, max(score) as best_score
from public.scores
group by player_id
order by best_score desc
limit 10;

grant select on public.leaderboard to anon;

commit;
