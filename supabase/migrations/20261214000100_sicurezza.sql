-- Sicurezza (docs/SECURITY.md), dal controllo di Supabase del 14/12/2026.

-- 1. set_updated_at con search_path fisso (avviso "function_search_path_mutable")
alter function public.set_updated_at() set search_path = '';

-- 2. Password delle statistiche: prima si poteva provare all'infinito. Ora dopo 20 tentativi
--    sbagliati in 10 minuti (da chiunque) la verifica si ferma per qualche minuto.
create table if not exists public.stats_password_failures (
  at timestamptz not null default now()
);
alter table public.stats_password_failures enable row level security;
-- nessuna policy: la scrive e la legge solo la funzione qui sotto
comment on table public.stats_password_failures is 'Tentativi sbagliati della password delle statistiche (limite contro chi prova a indovinarla).';

create or replace function public.check_stats_password(pw text)
returns boolean
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  ok boolean;
begin
  if (select count(*) from public.stats_password_failures where at > now() - interval '10 minutes') >= 20 then
    raise exception 'Troppi tentativi: riprova tra qualche minuto' using errcode = 'P0001';
  end if;
  select coalesce(
    (select password_hash is not null
            and password_hash = encode(sha256(convert_to(password_salt || lower(trim(coalesce(pw, ''))), 'UTF8')), 'hex')
       from public.stats_lock_settings
      where id = 1),
    false)
    into ok;
  if not ok and coalesce(trim(pw), '') <> '' then
    insert into public.stats_password_failures default values;
    delete from public.stats_password_failures where at < now() - interval '1 day';
  end if;
  return ok;
end;
$$;
grant execute on function public.check_stats_password(text) to anon, authenticated;

-- Il cookie di sblocco non contiene più la password in chiaro: dopo la password giusta riceve un
-- gettone (l'impronta salata della password, 64 caratteri). Il gettone non si indovina, quindi
-- controllarlo a ogni pagina non ha bisogno di limiti; cambiando password i gettoni vecchi scadono.
create or replace function public.stats_unlock_token(pw text)
returns text
language plpgsql
volatile
security definer
set search_path = public
as $$
begin
  if not public.check_stats_password(pw) then
    return null;
  end if;
  return (select password_hash from public.stats_lock_settings where id = 1);
end;
$$;
grant execute on function public.stats_unlock_token(text) to anon, authenticated;

create or replace function public.check_stats_token(token text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select password_hash is not null and length(coalesce(token, '')) = 64 and password_hash = token
       from public.stats_lock_settings
      where id = 1),
    false);
$$;
grant execute on function public.check_stats_token(text) to anon, authenticated;

-- "sblocca per tutti": con il gettone del cookie (pw) oppure da admin e Statistiche (pw vuota)
create or replace function public.release_stats(pw text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  n integer;
begin
  if not (public.is_staff() or public.check_stats_token(pw)) then
    raise exception 'Sblocco non valido: rimetti la password';
  end if;
  update public.live_games
     set stats_released_at = now()
   where stats_released_at is null
     and finished_at is not null
     and finished_at > now() - interval '24 hours';
  get diagnostics n = row_count;
  return n;
end;
$$;
grant execute on function public.release_stats(text) to anon, authenticated;

-- 3. Feedback: si può scrivere senza account, quindi un limite contro lo spam
--    (al massimo 20 messaggi in 10 minuti da tutto il sito).
create or replace function public.feedback_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.feedback where created_at > now() - interval '10 minutes') >= 20 then
    raise exception 'Troppi messaggi in poco tempo: riprova tra qualche minuto' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.feedback_rate_limit() from public, anon, authenticated;
drop trigger if exists feedback_rate_limit on public.feedback;
create trigger feedback_rate_limit before insert on public.feedback
  for each row execute function public.feedback_rate_limit();
