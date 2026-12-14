-- Profili dei tifosi registrati (Google o email e password), base per i pronostici.
-- Gli account di admin, Statistiche e squadra restano come sono: un profilo qui non dà nessun ruolo
-- (i permessi stanno in user_roles) e nessuna policy esistente concede qualcosa al solo "authenticated".

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nickname text not null check (char_length(nickname) between 3 and 20 and nickname ~ '^[A-Za-zÀ-ÿ0-9._ -]+$'),
  -- chi si registra conferma di avere almeno 14 anni e di aver letto la privacy (quando, per poterlo dimostrare)
  age_confirmed_at timestamptz not null default now(),
  privacy_accepted_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index profiles_nickname_key on public.profiles (lower(nickname));
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;
-- i soprannomi saranno nelle classifiche dei pronostici: leggibili da tutti (niente email, stanno in auth)
create policy "profiles_public_read" on public.profiles for select to anon, authenticated using (true);
-- ognuno crea e modifica solo il suo profilo, con un soprannome non offensivo
create policy "profiles_own_insert" on public.profiles for insert to authenticated
  with check (id = (select auth.uid()) and not public.chat_is_offensive(nickname));
create policy "profiles_own_update" on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()) and not public.chat_is_offensive(nickname));
-- dal sito si scrivono solo id e soprannome: le date di consenso le mette il database e non si cambiano
revoke insert, update on public.profiles from anon, authenticated;
grant insert (id, nickname) on public.profiles to authenticated;
grant update (nickname) on public.profiles to authenticated;

-- Elimina il proprio account (e a cascata profilo e, in futuro, pronostici). Non vale per chi ha un
-- ruolo (admin, Statistiche, squadra): quegli account si gestiscono dall'admin.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  if me is null then
    raise exception 'Devi essere entrato per eliminare l''account' using errcode = '42501';
  end if;
  if exists (select 1 from public.user_roles where user_id = me) then
    raise exception 'Questo account ha un ruolo nella squadra: si elimina dall''admin' using errcode = '42501';
  end if;
  delete from auth.users where id = me;
end;
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
