-- Classifiche e risultati di TUTTI i gironi di una competizione CSI (es. PCA Silver, gironi A–D), per
-- la tendina dei gironi e il percorso playoff nella pagina Classifica.
-- Tabelle a parte rispetto a official_standings/league_results, che restano solo per il nostro girone
-- (le usano calendario, schede delle squadre e statistiche): così gli altri gironi non finiscono lì e le
-- loro squadre non si aggiungono all'elenco "Squadre" dell'admin. Le scrive `npm run livescore:update`.

create table public.csi_group_standings (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references public.competitions (id) on delete cascade,
  group_name text not null,             -- "Girone A"
  is_own_group boolean not null default false,
  csi_team_id integer not null,
  team_name text not null,              -- nome ufficiale CSI (con gli sponsor)
  team_id uuid references public.teams (id) on delete set null, -- se è una squadra che conosciamo già
  logo_path text,                       -- logo copiato nel bucket media (teams/csi-<id>-<hash>.<ext>)
  position integer not null check (position > 0),
  played integer not null default 0,
  wins integer not null default 0,
  losses integer not null default 0,
  ot_losses integer not null default 0, -- SSP: sconfitte ai supplementari (1 punto)
  points numeric(5, 1) not null default 0,
  -- come sul Livescore: nelle gare ai supplementari il CSI somma due volte i tempi regolamentari,
  -- quindi il sito ricalcola punti fatti/subiti dai risultati (csi_group_results)
  points_for integer,
  points_against integer,
  as_of date,
  updated_at timestamptz not null default now(),
  unique (competition_id, csi_team_id)
);
create index csi_group_standings_competition_idx on public.csi_group_standings (competition_id, group_name, position);

create table public.csi_group_results (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references public.competitions (id) on delete cascade,
  group_name text not null,
  csi_match_id integer not null unique,
  round_number integer,
  round_label text,
  match_date date,
  start_time time,
  home_csi_team_id integer,
  away_csi_team_id integer,
  home_name text not null,
  away_name text not null,
  -- già corretti con i parziali quando il totale del Livescore non torna (bug dei supplementari)
  home_score integer check (home_score >= 0),
  away_score integer check (away_score >= 0),
  home_periods integer[],
  away_periods integer[],
  result_approved boolean,
  updated_at timestamptz not null default now()
);
create index csi_group_results_competition_idx on public.csi_group_results (competition_id, group_name);

create trigger csi_group_standings_updated_at before update on public.csi_group_standings
  for each row execute function public.set_updated_at();
create trigger csi_group_results_updated_at before update on public.csi_group_results
  for each row execute function public.set_updated_at();

alter table public.csi_group_standings enable row level security;
create policy "csi_group_standings_public_read" on public.csi_group_standings
  for select to anon, authenticated using (true);
create policy "csi_group_standings_admin_write" on public.csi_group_standings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

alter table public.csi_group_results enable row level security;
create policy "csi_group_results_public_read" on public.csi_group_results
  for select to anon, authenticated using (true);
create policy "csi_group_results_admin_write" on public.csi_group_results
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
