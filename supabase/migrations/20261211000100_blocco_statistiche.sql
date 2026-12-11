-- Statistiche bloccate per un'ora dopo la partita (dall'11/12/2026).
-- Dopo la partita la squadra si ritrova e il coach legge le statistiche: per un'ora le statistiche
-- dei giocatori sul sito restano nascoste, e si sbloccano solo con una password che conoscono
-- l'admin e il coach. L'inizio del blocco è live_games.finished_at ("Termina partita" nella diretta).
--
-- La password non si salva in chiaro: sale casuale + sha256 (funzioni già presenti in Postgres).
-- La tabella non ha policy: si usa solo attraverso le funzioni qui sotto.

create table if not exists public.stats_lock_settings (
  id smallint primary key default 1 check (id = 1),
  password_salt text,
  password_hash text,
  updated_at timestamptz not null default now()
);
alter table public.stats_lock_settings enable row level security;
insert into public.stats_lock_settings (id) values (1) on conflict (id) do nothing;

-- maiuscole e spazi non contano: dal telefono la prima lettera spesso diventa maiuscola da sola
create or replace function public.set_stats_password(pw text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  salt text := gen_random_uuid()::text;
begin
  if not public.is_admin() then
    raise exception 'Solo un admin può cambiare la password delle statistiche';
  end if;
  if pw is null or length(trim(pw)) < 4 then
    raise exception 'La password deve avere almeno 4 caratteri';
  end if;
  update public.stats_lock_settings
     set password_salt = salt,
         password_hash = encode(sha256(convert_to(salt || lower(trim(pw)), 'UTF8')), 'hex'),
         updated_at = now()
   where id = 1;
end;
$$;

create or replace function public.check_stats_password(pw text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select password_hash is not null
            and password_hash = encode(sha256(convert_to(password_salt || lower(trim(coalesce(pw, ''))), 'UTF8')), 'hex')
       from public.stats_lock_settings
      where id = 1),
    false);
$$;

create or replace function public.stats_password_is_set()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select password_hash is not null from public.stats_lock_settings where id = 1), false);
$$;

revoke all on function public.set_stats_password(text) from public, anon;
grant execute on function public.set_stats_password(text) to authenticated;
grant execute on function public.check_stats_password(text) to anon, authenticated;
grant execute on function public.stats_password_is_set() to anon, authenticated;
