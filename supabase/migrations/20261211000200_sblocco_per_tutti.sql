-- Statistiche bloccate dopo la partita: non più per un'ora fissa (20261211000100), ma finché chi
-- conosce la password (o admin / Statistiche) non le sblocca per tutti con un pulsante.
-- Per sicurezza il blocco finisce comunque 24 ore dopo "Termina partita" (vedi il sito).

alter table public.live_games add column if not exists stats_released_at timestamptz;

-- sblocca per tutti le partite finite nelle ultime 24 ore e ancora bloccate; restituisce quante
create or replace function public.release_stats(pw text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  n integer;
begin
  if not (public.is_staff() or public.check_stats_password(pw)) then
    raise exception 'Password sbagliata';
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
