-- Ponte dell'Immacolata (04/12/2026): lunedì 7 dicembre niente allenamento.
-- Teo porta le paste giovedì 10 dicembre, Peppo slitta a lunedì 21 dicembre.

insert into public.training_breaks (season_id, start_date, end_date, label)
select s.id, '2026-12-07', '2026-12-08', 'Ponte dell''Immacolata'
from public.seasons s
where s.slug = '2026-27'
  and not exists (
    select 1 from public.training_breaks b
    where b.season_id = s.id and b.start_date <= '2026-12-08' and b.end_date >= '2026-12-07'
  );

update public.private_profiles pp
set paste_day = '12-10'
from public.players p
where p.slug = 'matteo-mazzanti' and pp.player_id = p.id;

update public.private_profiles pp
set paste_day = '12-21'
from public.staff_members sm
where sm.slug = 'pietro-venturi'
  and (pp.staff_id = sm.id or (sm.player_id is not null and pp.player_id = sm.player_id));
