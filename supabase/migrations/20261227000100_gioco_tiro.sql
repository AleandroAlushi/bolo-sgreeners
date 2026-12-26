-- Gioco del tiro (docs/note/gioco-tiro.md): sfide a distanza, classifica della settimana e BOLO online.
-- Si gioca senza account: ogni telefono ha un codice segreto a caso (device). Le tabelle non si leggono e
-- non si scrivono dal sito: si passa solo dalle funzioni qui sotto, che rifanno i conti da sole. Il browser
-- manda i millisecondi tenuti premuti, mai il punteggio.

-- ---------------------------------------------------------------- regole (le stesse di game-config.json)
-- tests/tiro/sql.test.ts controlla che questi numeri siano uguali a quelli del gioco
create or replace function public.tiro_distanza(d int, out tempo int, out perfetto int, out buono int, out valore int)
language sql immutable set search_path = ''
as $$
  select t.tempo, t.perfetto, t.buono, t.valore
  from (values
    (0, 540, 58, 150, 2),
    (1, 620, 46, 130, 3),
    (2, 700, 36, 112, 5),
    (3, 820, 25, 85, 9)
  ) as t(id, tempo, perfetto, buono, valore)
  where t.id = d;
$$;

-- com'è andato un tiro: 2 perfetto, 1 buono, 0 fuori (sim.ts, judge)
create or replace function public.tiro_giudizio(d int, held int)
returns int language sql immutable set search_path = ''
as $$
  select case when held is null or held < 90 then 0
    when abs(held - r.tempo) <= r.perfetto then 2
    when abs(held - r.tempo) <= r.buono then 1
    else 0 end
  from public.tiro_distanza(d) r;
$$;

-- i dieci tiri di una sfida, dal seme (challenge.ts, sequence)
create or replace function public.tiro_sequenza(seme int)
returns int[] language plpgsql immutable set search_path = ''
as $$
declare
  mazzo int[] := array[0, 0, 1, 1, 1, 1, 2, 2, 2, 3];
  x bigint := seme::bigint & 2147483647;
  j int;
  t int;
begin
  for i in reverse 9..1 loop
    x := (x * 1103515245 + 12345) & 2147483647;
    j := ((x >> 16) % (i + 1))::int;
    t := mazzo[i + 1];
    mazzo[i + 1] := mazzo[j + 1];
    mazzo[j + 1] := t;
  end loop;
  return mazzo;
end;
$$;

create or replace function public.tiro_punteggio(seme int, tenuti int[])
returns int language sql immutable set search_path = ''
as $$
  select coalesce(sum(public.tiro_giudizio(s.d, tenuti[s.n::int]) * (public.tiro_distanza(s.d)).valore), 0)::int
  from unnest(public.tiro_sequenza(seme)) with ordinality as s(d, n);
$$;

-- nomi: da 2 a 16 caratteri, niente parolacce (le stesse regole della chat)
create or replace function public.tiro_nome(nome text)
returns text language plpgsql immutable set search_path = ''
as $$
declare
  n text := regexp_replace(trim(coalesce(nome, '')), '\s+', ' ', 'g');
begin
  if char_length(n) < 2 or char_length(n) > 16 or n !~ '^[A-Za-zÀ-ÿ0-9._'' -]+$' then
    raise exception 'Il nome deve avere da 2 a 16 lettere o numeri.' using errcode = 'P0001';
  end if;
  if public.chat_is_offensive(n) then
    raise exception 'Scegli un altro nome.' using errcode = 'P0001';
  end if;
  return n;
end;
$$;

-- codice corto da mettere nel link (senza lettere che si confondono)
create or replace function public.tiro_codice()
returns text language sql volatile set search_path = ''
as $$
  select string_agg(substr('abcdefghjkmnpqrstuvwxyz23456789', 1 + (get_byte(b, i) % 31), 1), '')
  from (select decode(replace(gen_random_uuid()::text, '-', ''), 'hex') as b) u, generate_series(0, 7) as i
  -- i byte 6 e 8 di un uuid non sono del tutto a caso: si usano solo i primi sei e due in fondo
  where i not in (6);
$$;

-- ---------------------------------------------------------------- sfide
create table public.tiro_sfide (
  id text primary key default public.tiro_codice(),
  seme int not null default (floor(random() * 2147483647))::int,
  created_at timestamptz not null default now()
);
create table public.tiro_prove (
  id uuid primary key default gen_random_uuid(),
  sfida text not null references public.tiro_sfide (id) on delete cascade,
  device uuid not null,
  nome text not null,
  -- chi è entrato con un account della squadra; gli altri sono tifosi
  squadra boolean not null default false,
  maglia text check (maglia is null or maglia ~ '^[a-z0-9-]{1,60}$'),
  iniziata_at timestamptz not null default now(),
  finita_at timestamptz,
  tenuti int[],
  punti int,
  unique (sfida, device)
);
create index tiro_prove_settimana on public.tiro_prove (finita_at) where punti is not null;
create index tiro_prove_device on public.tiro_prove (device, iniziata_at);
alter table public.tiro_sfide enable row level security;
alter table public.tiro_prove enable row level security;
revoke all on public.tiro_sfide, public.tiro_prove from anon, authenticated;
comment on table public.tiro_prove is 'Gioco del tiro: una riga per persona e per sfida. Si cancella da sola dopo 60 giorni.';

-- Comincia una sfida (p_sfida vuota = nuova). Ognuno la gioca una volta sola: chi ricarica a metà riparte
-- dalla stessa, ma il tempo continua a contare.
create or replace function public.tiro_sfida_inizia(p_sfida text, p_nome text, p_device uuid, p_maglia text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_nome text := public.tiro_nome(p_nome);
  v_id text := nullif(trim(coalesce(p_sfida, '')), '');
  v_seme int;
  v_prova public.tiro_prove%rowtype;
begin
  if p_device is null then raise exception 'Ricarica la pagina e riprova.' using errcode = 'P0001'; end if;
  if (select count(*) from public.tiro_prove where device = p_device and iniziata_at > now() - interval '1 hour') >= 40
     or (select count(*) from public.tiro_prove where iniziata_at > now() - interval '1 minute') >= 120 then
    raise exception 'Troppe sfide in poco tempo: riprova più tardi.' using errcode = 'P0001';
  end if;
  -- pulizia: le sfide vecchie spariscono con le loro prove
  delete from public.tiro_sfide where created_at < now() - interval '60 days';
  if v_id is null then
    insert into public.tiro_sfide default values returning id, seme into v_id, v_seme;
  else
    select seme into v_seme from public.tiro_sfide where id = v_id;
    if not found then raise exception 'Questa sfida non c''è più.' using errcode = 'P0001'; end if;
  end if;
  insert into public.tiro_prove (sfida, device, nome, squadra, maglia)
  values (v_id, p_device, v_nome, public.is_team_member(), case when p_maglia ~ '^[a-z0-9-]{1,60}$' then p_maglia end)
  on conflict (sfida, device) do update set nome = excluded.nome, maglia = excluded.maglia
  returning * into v_prova;
  if v_prova.punti is not null then raise exception 'Questa sfida l''hai già giocata.' using errcode = 'P0001'; end if;
  return jsonb_build_object('sfida', v_id, 'seme', v_seme);
end;
$$;

-- Consegna: il punteggio lo calcola il database. Si rifiutano i risultati impossibili: troppo veloci,
-- o precisi al millesimo per dieci tiri di fila.
create or replace function public.tiro_sfida_consegna(p_sfida text, p_device uuid, p_tenuti int[])
returns int language plpgsql security definer set search_path = ''
as $$
declare
  v_prova public.tiro_prove%rowtype;
  v_seme int;
  v_minimo numeric;
  v_medio numeric;
  v_punti int;
begin
  select * into v_prova from public.tiro_prove where sfida = p_sfida and device = p_device for update;
  if not found then raise exception 'Sfida mai cominciata.' using errcode = 'P0001'; end if;
  if v_prova.punti is not null then return v_prova.punti; end if;
  if coalesce(array_length(p_tenuti, 1), 0) <> 10 or exists (select 1 from unnest(p_tenuti) t where t is null or t < 0 or t > 1500) then
    raise exception 'Risultato non valido.' using errcode = 'P0001';
  end if;
  select seme into v_seme from public.tiro_sfide where id = p_sfida;
  -- fra un tiro e l'altro passano almeno quattro decimi
  select sum(t) / 1000.0 + 9 * 0.4 into v_minimo from unnest(p_tenuti) t;
  select avg(abs(p_tenuti[s.n::int] - (public.tiro_distanza(s.d)).tempo)) into v_medio
  from unnest(public.tiro_sequenza(v_seme)) with ordinality as s(d, n);
  if extract(epoch from now() - v_prova.iniziata_at) < v_minimo or v_medio < 3 then
    raise exception 'Risultato non valido.' using errcode = 'P0001';
  end if;
  v_punti := public.tiro_punteggio(v_seme, p_tenuti);
  update public.tiro_prove set tenuti = p_tenuti, punti = v_punti, finita_at = now() where id = v_prova.id;
  return v_punti;
end;
$$;

-- Chi ha giocato una sfida. I tiri degli altri si vedono solo dopo aver fatto i propri: niente copiature.
create or replace function public.tiro_sfida_vedi(p_sfida text, p_device uuid)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select case when s.id is null then null else jsonb_build_object(
    'giocata', exists (select 1 from public.tiro_prove m where m.sfida = s.id and m.device = p_device and m.punti is not null),
    'prove', coalesce((
      select jsonb_agg(jsonb_build_object('nome', p.nome, 'maglia', p.maglia, 'punti', p.punti, 'io', p.device = p_device) order by p.punti desc, p.finita_at)
      from (select * from public.tiro_prove p0 where p0.sfida = s.id and p0.punti is not null order by p0.punti desc, p0.finita_at limit 50) p), '[]'::jsonb)
  ) end
  from (select 1) uno left join public.tiro_sfide s on s.id = p_sfida;
$$;

-- La classifica della settimana (da lunedì, ora italiana): il miglior punteggio di ognuno.
create or replace function public.tiro_classifica(p_device uuid)
returns jsonb language sql stable security definer set search_path = ''
as $$
  with migliori as (
    select distinct on (device) device, nome, maglia, squadra, punti, finita_at
    from public.tiro_prove
    where punti is not null
      and finita_at >= (date_trunc('week', now() at time zone 'Europe/Rome')) at time zone 'Europe/Rome'
    order by device, punti desc, finita_at
  ), posti as (
    select *, row_number() over (order by punti desc, finita_at) as posto from migliori
  )
  select coalesce(jsonb_agg(jsonb_build_object('posto', posto, 'nome', nome, 'maglia', maglia, 'squadra', squadra, 'punti', punti, 'io', device = p_device) order by posto), '[]'::jsonb)
  from posti where posto <= 100 or device = p_device;
$$;

-- ---------------------------------------------------------------- BOLO online, a turni
create table public.tiro_bolo (
  id text primary key default public.tiro_codice(),
  parola text not null check (parola ~ '^[A-Z]{3,10}$'),
  nomi text[] not null,
  maglie text[] not null,
  devices uuid[] not null,
  lettere int[] not null default array[0, 0],
  -- 0 = chi ha creato la partita, 1 = l'amico
  comanda int not null default 0,
  tocca int not null default 0,
  bersaglio int[],
  usati int[] not null default '{}',
  vince int,
  ultimo jsonb,
  mosse int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.tiro_bolo enable row level security;
revoke all on public.tiro_bolo from anon, authenticated;
comment on table public.tiro_bolo is 'Gioco del tiro: partite di BOLO online. Si cancellano da sole dopo 30 giorni senza mosse.';

create or replace function public.tiro_bolo_stato(b public.tiro_bolo, p_device uuid)
returns jsonb language sql immutable set search_path = ''
as $$
  select jsonb_build_object('id', b.id, 'parola', b.parola, 'nomi', to_jsonb(b.nomi), 'maglie', to_jsonb(b.maglie), 'lettere', to_jsonb(b.lettere),
    'comanda', b.comanda, 'tocca', b.tocca, 'bersaglio', to_jsonb(b.bersaglio), 'usati', to_jsonb(b.usati), 'vince', b.vince, 'ultimo', b.ultimo, 'mosse', b.mosse,
    'io', case when b.devices[1] = p_device then 0 when b.devices[2] = p_device then 1 end);
$$;

create or replace function public.tiro_bolo_crea(p_parola text, p_nome text, p_device uuid, p_maglia text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_nome text := public.tiro_nome(p_nome);
  b public.tiro_bolo%rowtype;
begin
  if p_device is null then raise exception 'Ricarica la pagina e riprova.' using errcode = 'P0001'; end if;
  if p_parola not in ('BOLO', 'GREEN', 'SGREENERS') then raise exception 'Parola non valida.' using errcode = 'P0001'; end if;
  if (select count(*) from public.tiro_bolo where devices[1] = p_device and created_at > now() - interval '1 hour') >= 20
     or (select count(*) from public.tiro_bolo where created_at > now() - interval '1 minute') >= 60 then
    raise exception 'Troppe partite in poco tempo: riprova più tardi.' using errcode = 'P0001';
  end if;
  delete from public.tiro_bolo where updated_at < now() - interval '30 days';
  insert into public.tiro_bolo (parola, nomi, maglie, devices)
  values (p_parola, array[v_nome], array[case when p_maglia ~ '^[a-z0-9-]{1,60}$' then p_maglia else '' end], array[p_device])
  returning * into b;
  return public.tiro_bolo_stato(b, p_device);
end;
$$;

create or replace function public.tiro_bolo_entra(p_id text, p_nome text, p_device uuid, p_maglia text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_nome text := public.tiro_nome(p_nome);
  b public.tiro_bolo%rowtype;
begin
  if p_device is null then raise exception 'Ricarica la pagina e riprova.' using errcode = 'P0001'; end if;
  select * into b from public.tiro_bolo where id = p_id for update;
  if not found then raise exception 'Questa partita non c''è più.' using errcode = 'P0001'; end if;
  if p_device = any (b.devices) then return public.tiro_bolo_stato(b, p_device); end if;
  if array_length(b.devices, 1) >= 2 then raise exception 'Questa partita è già al completo.' using errcode = 'P0001'; end if;
  update public.tiro_bolo set nomi = nomi || v_nome, maglie = maglie || case when p_maglia ~ '^[a-z0-9-]{1,60}$' then p_maglia else '' end,
    devices = devices || p_device, updated_at = now()
  where id = p_id returning * into b;
  return public.tiro_bolo_stato(b, p_device);
end;
$$;

create or replace function public.tiro_bolo_vedi(p_id text, p_device uuid)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select public.tiro_bolo_stato(b, p_device) from public.tiro_bolo b where b.id = p_id;
$$;

-- Un tiro: posto = distanza * 5 + angolo. p_mossa è il numero della mossa che si sta facendo: se la rete
-- fa arrivare due volte lo stesso tiro, il secondo non conta.
create or replace function public.tiro_bolo_tira(p_id text, p_device uuid, p_mossa int, p_posto int, p_tenuto int)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  b public.tiro_bolo%rowtype;
  io int;
  v_posto int;
  v_giudizio int;
  dentro boolean;
begin
  select * into b from public.tiro_bolo where id = p_id for update;
  if not found then raise exception 'Questa partita non c''è più.' using errcode = 'P0001'; end if;
  io := case when b.devices[1] = p_device then 0 when b.devices[2] = p_device then 1 end;
  if io is null then raise exception 'Non giochi in questa partita.' using errcode = 'P0001'; end if;
  if p_mossa is distinct from b.mosse or b.vince is not null then return public.tiro_bolo_stato(b, p_device); end if;
  if b.tocca <> io then raise exception 'Non è il tuo turno.' using errcode = 'P0001'; end if;
  if p_posto is null or p_posto < 0 or p_posto > 19 or p_tenuto is null or p_tenuto < 90 or p_tenuto > 1500 then
    raise exception 'Tiro non valido.' using errcode = 'P0001';
  end if;
  v_posto := coalesce(b.bersaglio[1], p_posto);
  v_giudizio := public.tiro_giudizio(v_posto / 5, p_tenuto);
  dentro := v_giudizio > 0;
  if b.bersaglio is null then
    -- le stesse regole di bolo.ts, play()
    if v_posto = any (b.usati) and coalesce(array_length(b.usati, 1), 0) < 20 then
      raise exception 'Da lì hai già segnato: scegli un altro posto.' using errcode = 'P0001';
    end if;
    if dentro then
      b.usati := case when coalesce(array_length(b.usati, 1), 0) >= 20 then array[v_posto] else b.usati || v_posto end;
      b.bersaglio := array[v_posto];
      b.tocca := 1 - io;
    else
      b.usati := '{}';
      b.comanda := 1 - io;
      b.tocca := 1 - io;
    end if;
    b.ultimo := jsonb_build_object('chi', io, 'posto', v_posto, 'dentro', dentro, 'lettera', false, 'tenuto', p_tenuto);
  else
    if not dentro then
      b.lettere[io + 1] := b.lettere[io + 1] + 1;
      if b.lettere[io + 1] >= char_length(b.parola) then b.vince := 1 - io; end if;
    end if;
    b.bersaglio := null;
    b.tocca := b.comanda;
    b.ultimo := jsonb_build_object('chi', io, 'posto', v_posto, 'dentro', dentro, 'lettera', not dentro, 'tenuto', p_tenuto);
  end if;
  update public.tiro_bolo set lettere = b.lettere, comanda = b.comanda, tocca = b.tocca, bersaglio = b.bersaglio, usati = b.usati, vince = b.vince,
    ultimo = b.ultimo, mosse = b.mosse + 1, updated_at = now()
  where id = p_id returning * into b;
  return public.tiro_bolo_stato(b, p_device);
end;
$$;

-- Chi ha giocato può cancellare tutto quello che il gioco sa del suo telefono (pagina /privacy).
create or replace function public.tiro_dimentica(p_device uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.tiro_prove where device = p_device;
  delete from public.tiro_bolo where p_device = any (devices);
end;
$$;

-- ---------------------------------------------------------------- chi può chiamare cosa
revoke all on function public.tiro_distanza(int), public.tiro_giudizio(int, int), public.tiro_sequenza(int), public.tiro_punteggio(int, int[]), public.tiro_nome(text), public.tiro_codice(), public.tiro_bolo_stato(public.tiro_bolo, uuid) from public, anon, authenticated;
revoke all on function public.tiro_sfida_inizia(text, text, uuid, text), public.tiro_sfida_consegna(text, uuid, int[]), public.tiro_sfida_vedi(text, uuid), public.tiro_classifica(uuid),
  public.tiro_bolo_crea(text, text, uuid, text), public.tiro_bolo_entra(text, text, uuid, text), public.tiro_bolo_vedi(text, uuid), public.tiro_bolo_tira(text, uuid, int, int, int), public.tiro_dimentica(uuid) from public;
grant execute on function public.tiro_sfida_inizia(text, text, uuid, text), public.tiro_sfida_consegna(text, uuid, int[]), public.tiro_sfida_vedi(text, uuid), public.tiro_classifica(uuid),
  public.tiro_bolo_crea(text, text, uuid, text), public.tiro_bolo_entra(text, text, uuid, text), public.tiro_bolo_vedi(text, uuid), public.tiro_bolo_tira(text, uuid, int, int, int), public.tiro_dimentica(uuid) to anon, authenticated;
