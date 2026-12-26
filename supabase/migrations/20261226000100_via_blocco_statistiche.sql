-- Il blocco delle statistiche dopo la partita non c'è più (26/12/2026): si tolgono password, gettoni
-- e tentativi. Resta live_games.finished_at, che serve alla diretta. Le migration dell'11/12 e del
-- 14/12 che lo avevano creato non si toccano: sono lo storico del database.

drop function if exists public.release_stats(text);
drop function if exists public.check_stats_token(text);
drop function if exists public.stats_unlock_token(text);
drop function if exists public.check_stats_password(text);
drop function if exists public.set_stats_password(text);
drop function if exists public.stats_password_is_set();

drop table if exists public.stats_password_failures;
drop table if exists public.stats_lock_settings;

alter table public.live_games drop column if exists stats_released_at;
