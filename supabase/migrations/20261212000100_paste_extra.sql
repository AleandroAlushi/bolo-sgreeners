-- =============================================================================
-- Paste extra: oltre al turno annuale, paste "di punizione" (espulsione, tecnico…) o di festa,
-- anche portate insieme da più persone. Una riga per turno extra: giorno, chi le porta
-- (giocatori e/o staff), motivo e se sono già state portate.
-- Visibili a chi entra nell'area squadra; le modifica l'admin (Admin → Area squadra).
-- =============================================================================

create table public.paste_extras (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references public.seasons (id) on delete cascade,
  day date not null,
  reason text check (reason is null or length(reason) <= 80),
  player_ids uuid[] not null default '{}',
  staff_ids uuid[] not null default '{}',
  done boolean not null default false,
  created_at timestamptz not null default now(),
  constraint paste_extras_someone check (cardinality(player_ids) + cardinality(staff_ids) > 0)
);
create index paste_extras_season_idx on public.paste_extras (season_id, day);

alter table public.paste_extras enable row level security;
create policy "paste_extras_team_read" on public.paste_extras
  for select to authenticated using (public.is_team_member());
create policy "paste_extras_admin_write" on public.paste_extras
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
