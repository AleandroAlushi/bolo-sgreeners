-- =============================================================================
-- Efficiency (EFF), come nelle statistiche NBA:
--   punti + rimbalzi + assist + recuperi + stoppate
--   - tiri dal campo sbagliati - tiri liberi sbagliati - palle perse
-- Si calcola partita per partita e conta solo dove ci sono tutte le voci (alcuni box score
-- storici sono parziali): le view dei totali espongono, in coda, eff ed eff_games (partite con
-- l'efficiency), più eff_on_min ed eff_min per il valore per 30 minuti. Le view sono identiche a
-- quelle della migration 20261102000300_per_30, con le colonne nuove aggiunte in fondo.
-- Nel catalogo anche il PER Sgreeners, calcolato dal sito (non dal database).
-- =============================================================================

create or replace view public.v_player_competition_totals with (security_invoker = true) as
select
  l.player_id,
  l.season_id,
  l.competition_id,
  'match_data'::text as basis,
  count(*)::integer as games,
  sum(l.minutes) as minutes, count(l.minutes)::integer as minutes_games,
  sum(l.points)::integer as points, count(l.points)::integer as points_games,
  sum(l.fgm)::integer as fgm, sum(l.fga)::integer as fga, count(l.fga)::integer as fga_games,
  sum(l.fg2m)::integer as fg2m, sum(l.fg2a)::integer as fg2a, count(l.fg2a)::integer as fg2a_games,
  sum(l.fg3m)::integer as fg3m, sum(l.fg3a)::integer as fg3a, count(l.fg3a)::integer as fg3a_games,
  sum(l.ftm)::integer as ftm, sum(l.fta)::integer as fta, count(l.fta)::integer as fta_games,
  sum(l.oreb)::integer as oreb, count(l.oreb)::integer as oreb_games,
  sum(l.dreb)::integer as dreb, count(l.dreb)::integer as dreb_games,
  sum(l.reb)::integer as reb, count(l.reb)::integer as reb_games,
  sum(l.ast)::integer as ast, count(l.ast)::integer as ast_games,
  sum(l.stl)::integer as stl, count(l.stl)::integer as stl_games,
  sum(l.tov)::integer as tov, count(l.tov)::integer as tov_games,
  sum(l.blk)::integer as blk, count(l.blk)::integer as blk_games,
  sum(l.pf)::integer as pf, count(l.pf)::integer as pf_games,
  sum(l.plus_minus)::integer as plus_minus, count(l.plus_minus)::integer as plus_minus_games,
  -- per 30 minuti: <stat>_on_min = statistica nelle partite con i minuti registrati,
  -- <stat>_min = minuti di quelle partite (dove anche la statistica è registrata)
  sum(l.points) filter (where l.minutes is not null)::integer as points_on_min, sum(l.minutes) filter (where l.points is not null) as points_min,
  sum(l.fgm) filter (where l.minutes is not null)::integer as fgm_on_min, sum(l.minutes) filter (where l.fgm is not null) as fgm_min,
  sum(l.fga) filter (where l.minutes is not null)::integer as fga_on_min, sum(l.minutes) filter (where l.fga is not null) as fga_min,
  sum(l.fg3m) filter (where l.minutes is not null)::integer as fg3m_on_min, sum(l.minutes) filter (where l.fg3m is not null) as fg3m_min,
  sum(l.fg3a) filter (where l.minutes is not null)::integer as fg3a_on_min, sum(l.minutes) filter (where l.fg3a is not null) as fg3a_min,
  sum(l.ftm) filter (where l.minutes is not null)::integer as ftm_on_min, sum(l.minutes) filter (where l.ftm is not null) as ftm_min,
  sum(l.fta) filter (where l.minutes is not null)::integer as fta_on_min, sum(l.minutes) filter (where l.fta is not null) as fta_min,
  sum(l.oreb) filter (where l.minutes is not null)::integer as oreb_on_min, sum(l.minutes) filter (where l.oreb is not null) as oreb_min,
  sum(l.dreb) filter (where l.minutes is not null)::integer as dreb_on_min, sum(l.minutes) filter (where l.dreb is not null) as dreb_min,
  sum(l.reb) filter (where l.minutes is not null)::integer as reb_on_min, sum(l.minutes) filter (where l.reb is not null) as reb_min,
  sum(l.ast) filter (where l.minutes is not null)::integer as ast_on_min, sum(l.minutes) filter (where l.ast is not null) as ast_min,
  sum(l.stl) filter (where l.minutes is not null)::integer as stl_on_min, sum(l.minutes) filter (where l.stl is not null) as stl_min,
  sum(l.tov) filter (where l.minutes is not null)::integer as tov_on_min, sum(l.minutes) filter (where l.tov is not null) as tov_min,
  sum(l.blk) filter (where l.minutes is not null)::integer as blk_on_min, sum(l.minutes) filter (where l.blk is not null) as blk_min,
  sum(l.pf) filter (where l.minutes is not null)::integer as pf_on_min, sum(l.minutes) filter (where l.pf is not null) as pf_min,
  sum(l.plus_minus) filter (where l.minutes is not null)::integer as plus_minus_on_min, sum(l.minutes) filter (where l.plus_minus is not null) as plus_minus_min,
  -- efficiency NBA, partita per partita: null se manca una delle voci (la partita non conta)
  sum((l.points + l.reb + l.ast + l.stl + l.blk - (l.fga - l.fgm) - (l.fta - l.ftm) - l.tov))::integer as eff, count((l.points + l.reb + l.ast + l.stl + l.blk - (l.fga - l.fgm) - (l.fta - l.ftm) - l.tov))::integer as eff_games,
  sum((l.points + l.reb + l.ast + l.stl + l.blk - (l.fga - l.fgm) - (l.fta - l.ftm) - l.tov)) filter (where l.minutes is not null)::integer as eff_on_min, sum(l.minutes) filter (where (l.points + l.reb + l.ast + l.stl + l.blk - (l.fga - l.fgm) - (l.fta - l.ftm) - l.tov) is not null) as eff_min
from public.v_player_game_lines l
where l.is_own_team and l.player_id is not null and l.participation = 'played'
group by l.player_id, l.season_id, l.competition_id;

create or replace view public.v_player_season_totals with (security_invoker = true) as
select
  t.player_id, t.season_id, 'match_data'::text as basis,
  sum(t.games)::integer as games,
  sum(t.minutes) as minutes, sum(t.minutes_games)::integer as minutes_games,
  sum(t.points)::integer as points, sum(t.points_games)::integer as points_games,
  sum(t.fgm)::integer as fgm, sum(t.fga)::integer as fga, sum(t.fga_games)::integer as fga_games,
  sum(t.fg2m)::integer as fg2m, sum(t.fg2a)::integer as fg2a, sum(t.fg2a_games)::integer as fg2a_games,
  sum(t.fg3m)::integer as fg3m, sum(t.fg3a)::integer as fg3a, sum(t.fg3a_games)::integer as fg3a_games,
  sum(t.ftm)::integer as ftm, sum(t.fta)::integer as fta, sum(t.fta_games)::integer as fta_games,
  sum(t.oreb)::integer as oreb, sum(t.oreb_games)::integer as oreb_games,
  sum(t.dreb)::integer as dreb, sum(t.dreb_games)::integer as dreb_games,
  sum(t.reb)::integer as reb, sum(t.reb_games)::integer as reb_games,
  sum(t.ast)::integer as ast, sum(t.ast_games)::integer as ast_games,
  sum(t.stl)::integer as stl, sum(t.stl_games)::integer as stl_games,
  sum(t.tov)::integer as tov, sum(t.tov_games)::integer as tov_games,
  sum(t.blk)::integer as blk, sum(t.blk_games)::integer as blk_games,
  sum(t.pf)::integer as pf, sum(t.pf_games)::integer as pf_games,
  sum(t.plus_minus)::integer as plus_minus, sum(t.plus_minus_games)::integer as plus_minus_games,
  sum(t.points_on_min)::integer as points_on_min, sum(t.points_min) as points_min,
  sum(t.fgm_on_min)::integer as fgm_on_min, sum(t.fgm_min) as fgm_min,
  sum(t.fga_on_min)::integer as fga_on_min, sum(t.fga_min) as fga_min,
  sum(t.fg3m_on_min)::integer as fg3m_on_min, sum(t.fg3m_min) as fg3m_min,
  sum(t.fg3a_on_min)::integer as fg3a_on_min, sum(t.fg3a_min) as fg3a_min,
  sum(t.ftm_on_min)::integer as ftm_on_min, sum(t.ftm_min) as ftm_min,
  sum(t.fta_on_min)::integer as fta_on_min, sum(t.fta_min) as fta_min,
  sum(t.oreb_on_min)::integer as oreb_on_min, sum(t.oreb_min) as oreb_min,
  sum(t.dreb_on_min)::integer as dreb_on_min, sum(t.dreb_min) as dreb_min,
  sum(t.reb_on_min)::integer as reb_on_min, sum(t.reb_min) as reb_min,
  sum(t.ast_on_min)::integer as ast_on_min, sum(t.ast_min) as ast_min,
  sum(t.stl_on_min)::integer as stl_on_min, sum(t.stl_min) as stl_min,
  sum(t.tov_on_min)::integer as tov_on_min, sum(t.tov_min) as tov_min,
  sum(t.blk_on_min)::integer as blk_on_min, sum(t.blk_min) as blk_min,
  sum(t.pf_on_min)::integer as pf_on_min, sum(t.pf_min) as pf_min,
  sum(t.plus_minus_on_min)::integer as plus_minus_on_min, sum(t.plus_minus_min) as plus_minus_min,
  sum(t.eff)::integer as eff, sum(t.eff_games)::integer as eff_games,
  sum(t.eff_on_min)::integer as eff_on_min, sum(t.eff_min) as eff_min
from public.v_player_competition_totals t
group by t.player_id, t.season_id
union all
select
  a.player_id, a.season_id, 'historical_aggregate'::text as basis,
  sum(a.games)::integer,
  sum(a.minutes), sum(case when a.minutes is not null then a.games end)::integer,
  sum(a.points)::integer, sum(case when a.points is not null then a.games end)::integer,
  sum(a.fgm)::integer, sum(a.fga)::integer, sum(case when a.fga is not null then a.games end)::integer,
  sum(a.fgm - a.fg3m)::integer, sum(a.fga - a.fg3a)::integer, sum(case when a.fga is not null and a.fg3a is not null then a.games end)::integer,
  sum(a.fg3m)::integer, sum(a.fg3a)::integer, sum(case when a.fg3a is not null then a.games end)::integer,
  sum(a.ftm)::integer, sum(a.fta)::integer, sum(case when a.fta is not null then a.games end)::integer,
  sum(a.oreb)::integer, sum(case when a.oreb is not null then a.games end)::integer,
  sum(a.dreb)::integer, sum(case when a.dreb is not null then a.games end)::integer,
  sum(a.reb)::integer, sum(case when a.reb is not null then a.games end)::integer,
  sum(a.ast)::integer, sum(case when a.ast is not null then a.games end)::integer,
  sum(a.stl)::integer, sum(case when a.stl is not null then a.games end)::integer,
  sum(a.tov)::integer, sum(case when a.tov is not null then a.games end)::integer,
  sum(a.blk)::integer, sum(case when a.blk is not null then a.games end)::integer,
  sum(a.pf)::integer, sum(case when a.pf is not null then a.games end)::integer,
  null::integer, 0,
  sum(case when a.minutes is not null then a.points end)::integer, sum(case when a.points is not null then a.minutes end),
  sum(case when a.minutes is not null then a.fgm end)::integer, sum(case when a.fgm is not null then a.minutes end),
  sum(case when a.minutes is not null then a.fga end)::integer, sum(case when a.fga is not null then a.minutes end),
  sum(case when a.minutes is not null then a.fg3m end)::integer, sum(case when a.fg3m is not null then a.minutes end),
  sum(case when a.minutes is not null then a.fg3a end)::integer, sum(case when a.fg3a is not null then a.minutes end),
  sum(case when a.minutes is not null then a.ftm end)::integer, sum(case when a.ftm is not null then a.minutes end),
  sum(case when a.minutes is not null then a.fta end)::integer, sum(case when a.fta is not null then a.minutes end),
  sum(case when a.minutes is not null then a.oreb end)::integer, sum(case when a.oreb is not null then a.minutes end),
  sum(case when a.minutes is not null then a.dreb end)::integer, sum(case when a.dreb is not null then a.minutes end),
  sum(case when a.minutes is not null then a.reb end)::integer, sum(case when a.reb is not null then a.minutes end),
  sum(case when a.minutes is not null then a.ast end)::integer, sum(case when a.ast is not null then a.minutes end),
  sum(case when a.minutes is not null then a.stl end)::integer, sum(case when a.stl is not null then a.minutes end),
  sum(case when a.minutes is not null then a.tov end)::integer, sum(case when a.tov is not null then a.minutes end),
  sum(case when a.minutes is not null then a.blk end)::integer, sum(case when a.blk is not null then a.minutes end),
  sum(case when a.minutes is not null then a.pf end)::integer, sum(case when a.pf is not null then a.minutes end),
  null::integer, null::numeric,
  sum((a.points + a.reb + a.ast + a.stl + a.blk - (a.fga - a.fgm) - (a.fta - a.ftm) - a.tov))::integer, sum(case when (a.points + a.reb + a.ast + a.stl + a.blk - (a.fga - a.fgm) - (a.fta - a.ftm) - a.tov) is not null then a.games end)::integer,
  sum(case when a.minutes is not null then (a.points + a.reb + a.ast + a.stl + a.blk - (a.fga - a.fgm) - (a.fta - a.ftm) - a.tov) end)::integer, sum(case when (a.points + a.reb + a.ast + a.stl + a.blk - (a.fga - a.fgm) - (a.fta - a.ftm) - a.tov) is not null then a.minutes end)
from public.player_season_aggregates a
group by a.player_id, a.season_id;

create or replace view public.v_player_career_totals with (security_invoker = true) as
select
  t.player_id,
  count(distinct t.season_id)::integer as seasons_with_stats,
  bool_or(t.basis = 'historical_aggregate') as includes_historical_aggregates,
  sum(t.games)::integer as games,
  sum(t.minutes) as minutes, sum(t.minutes_games)::integer as minutes_games,
  sum(t.points)::integer as points, sum(t.points_games)::integer as points_games,
  sum(t.fgm)::integer as fgm, sum(t.fga)::integer as fga, sum(t.fga_games)::integer as fga_games,
  sum(t.fg2m)::integer as fg2m, sum(t.fg2a)::integer as fg2a, sum(t.fg2a_games)::integer as fg2a_games,
  sum(t.fg3m)::integer as fg3m, sum(t.fg3a)::integer as fg3a, sum(t.fg3a_games)::integer as fg3a_games,
  sum(t.ftm)::integer as ftm, sum(t.fta)::integer as fta, sum(t.fta_games)::integer as fta_games,
  sum(t.oreb)::integer as oreb, sum(t.oreb_games)::integer as oreb_games,
  sum(t.dreb)::integer as dreb, sum(t.dreb_games)::integer as dreb_games,
  sum(t.reb)::integer as reb, sum(t.reb_games)::integer as reb_games,
  sum(t.ast)::integer as ast, sum(t.ast_games)::integer as ast_games,
  sum(t.stl)::integer as stl, sum(t.stl_games)::integer as stl_games,
  sum(t.tov)::integer as tov, sum(t.tov_games)::integer as tov_games,
  sum(t.blk)::integer as blk, sum(t.blk_games)::integer as blk_games,
  sum(t.pf)::integer as pf, sum(t.pf_games)::integer as pf_games,
  sum(t.plus_minus)::integer as plus_minus, sum(t.plus_minus_games)::integer as plus_minus_games,
  sum(t.points_on_min)::integer as points_on_min, sum(t.points_min) as points_min,
  sum(t.fgm_on_min)::integer as fgm_on_min, sum(t.fgm_min) as fgm_min,
  sum(t.fga_on_min)::integer as fga_on_min, sum(t.fga_min) as fga_min,
  sum(t.fg3m_on_min)::integer as fg3m_on_min, sum(t.fg3m_min) as fg3m_min,
  sum(t.fg3a_on_min)::integer as fg3a_on_min, sum(t.fg3a_min) as fg3a_min,
  sum(t.ftm_on_min)::integer as ftm_on_min, sum(t.ftm_min) as ftm_min,
  sum(t.fta_on_min)::integer as fta_on_min, sum(t.fta_min) as fta_min,
  sum(t.oreb_on_min)::integer as oreb_on_min, sum(t.oreb_min) as oreb_min,
  sum(t.dreb_on_min)::integer as dreb_on_min, sum(t.dreb_min) as dreb_min,
  sum(t.reb_on_min)::integer as reb_on_min, sum(t.reb_min) as reb_min,
  sum(t.ast_on_min)::integer as ast_on_min, sum(t.ast_min) as ast_min,
  sum(t.stl_on_min)::integer as stl_on_min, sum(t.stl_min) as stl_min,
  sum(t.tov_on_min)::integer as tov_on_min, sum(t.tov_min) as tov_min,
  sum(t.blk_on_min)::integer as blk_on_min, sum(t.blk_min) as blk_min,
  sum(t.pf_on_min)::integer as pf_on_min, sum(t.pf_min) as pf_min,
  sum(t.plus_minus_on_min)::integer as plus_minus_on_min, sum(t.plus_minus_min) as plus_minus_min,
  sum(t.eff)::integer as eff, sum(t.eff_games)::integer as eff_games,
  sum(t.eff_on_min)::integer as eff_on_min, sum(t.eff_min) as eff_min
from public.v_player_season_totals t
group by t.player_id;

-- "per" (PER Sgreeners) non è nelle view: lo calcola il sito dai totali di stagione (src/lib/domain/advanced.ts)
-- e lo aggiunge alle righe; la colonna serve solo perché il catalogo possa usarlo nei Leader
insert into public.stat_columns (column_name) values ('eff'), ('per') on conflict do nothing;

insert into public.stat_definitions
  (key, label, short_label, category, kind, column_name, decimals, higher_is_better, show_in_leaderboards, min_games, min_minutes, sort_order)
values
  ('eff',     'Efficiency',             'EFF',     'impact', 'total',    'eff', 0, true, true, 0, 0,  82),
  ('effpg',   'Efficiency a partita',   'EFF/G',   'impact', 'per_game', 'eff', 1, true, true, 2, 0,  83),
  ('eff_p30', 'Efficiency per 30''',    'EFF/30',  'impact', 'per_30',   'eff', 1, true, true, 2, 60, 84),
  ('per',     'PER',                    'PER',     'impact', 'total',    'per', 1, true, true, 2, 0,  85)
on conflict (key) do nothing;
