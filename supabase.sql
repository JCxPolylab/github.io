-- =====================================================================================
-- Ardoise en ligne : base de données Supabase
-- À coller dans Supabase → SQL Editor → New query, puis « Run ».
-- Le script peut être relancé sans perte de données : il met la base à jour.
--
-- Organisation :
--   - les tables vivent dans le schéma privé « ardoise », jamais exposé à l'API ;
--   - l'application n'y accède que par les fonctions « ard_… » du schéma public, qui vérifient
--     qui appelle (auth.uid()) et ce qu'il a le droit de faire ;
--   - les comptes sont ceux de Supabase Auth, créés avec un pseudo : l'adresse est fictive
--     (pseudo@ardoise.invalid) et ne reçoit jamais de message.
-- =====================================================================================

begin;

create extension if not exists pgcrypto with schema extensions;
create schema if not exists ardoise;
revoke all on schema ardoise from public;

-- ---------------------------------------------------------------- tables
create table if not exists ardoise.meta (key text primary key, value jsonb);

create table if not exists ardoise.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  pseudo text not null,
  login text not null unique,
  avatar text not null default '',
  hue text not null default '',
  is_admin boolean not null default false,
  created_at timestamptz not null default now(),
  last_seen timestamptz
);

create table if not exists ardoise.modules (
  id text primary key,
  author uuid references ardoise.profiles (id) on delete set null,
  title text not null default '',
  data jsonb,
  rev integer not null default 1,
  size integer not null default 0,
  deleted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists ardoise.user_docs (
  user_id uuid not null references ardoise.profiles (id) on delete cascade,
  key text not null,
  doc jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

create table if not exists ardoise.points (
  user_id uuid not null references ardoise.profiles (id) on delete cascade,
  module_id text not null,
  day date not null,
  pts integer not null default 0,
  primary key (user_id, module_id, day)
);
create index if not exists points_module_day on ardoise.points (module_id, day);
create index if not exists points_day on ardoise.points (day);

create table if not exists ardoise.counters (
  user_id uuid not null references ardoise.profiles (id) on delete cascade,
  key text not null,
  n integer not null default 0,
  primary key (user_id, key)
);

create table if not exists ardoise.stats (
  user_id uuid not null references ardoise.profiles (id) on delete cascade,
  module_id text not null,
  mastery real not null default 0,
  detail jsonb not null default '{}'::jsonb,
  best_pct real,
  best_scale real,
  best_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, module_id)
);
create index if not exists stats_module on ardoise.stats (module_id);

create table if not exists ardoise.challenges (
  id uuid primary key default gen_random_uuid(),
  module_id text not null,
  from_user uuid not null references ardoise.profiles (id) on delete cascade,
  to_user uuid not null references ardoise.profiles (id) on delete cascade,
  questions jsonb not null,
  seed bigint not null,
  status text not null default 'open',          -- open | done | declined | expired
  from_result jsonb,
  to_result jsonb,
  winner uuid,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  finished_at timestamptz
);
create index if not exists challenges_from on ardoise.challenges (from_user, created_at desc);
create index if not exists challenges_to on ardoise.challenges (to_user, created_at desc);

create table if not exists ardoise.weekly_sets (
  module_id text not null,
  week text not null,
  questions jsonb not null,
  seed bigint not null,
  created_at timestamptz not null default now(),
  primary key (module_id, week)
);
create table if not exists ardoise.weekly_results (
  module_id text not null,
  week text not null,
  user_id uuid not null references ardoise.profiles (id) on delete cascade,
  score real,
  max real,
  ms integer,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  primary key (module_id, week, user_id)
);

create table if not exists ardoise.duels (
  id uuid primary key default gen_random_uuid(),
  module_id text not null,
  a uuid not null references ardoise.profiles (id) on delete cascade,
  b uuid not null references ardoise.profiles (id) on delete cascade,
  questions jsonb not null,
  seed bigint not null,
  status text not null default 'invited',       -- invited | running | done | declined | cancelled | expired
  a_state jsonb not null default '{"i": 0, "score": 0, "ms": 0, "answers": []}'::jsonb,
  b_state jsonb not null default '{"i": 0, "score": 0, "ms": 0, "answers": []}'::jsonb,
  a_seen timestamptz,
  b_seen timestamptz,
  winner uuid,
  forfeit text,
  created_at timestamptz not null default now(),
  start_at timestamptz,
  deadline timestamptz,
  finished_at timestamptz
);
create index if not exists duels_a on ardoise.duels (a, created_at desc);
create index if not exists duels_b on ardoise.duels (b, created_at desc);

create table if not exists ardoise.inbox (
  id bigserial primary key,
  user_id uuid not null references ardoise.profiles (id) on delete cascade,
  kind text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists inbox_user on ardoise.inbox (user_id, id desc);

-- Aucune table n'est lisible depuis l'API, même par erreur : sécurité au niveau des lignes activée, sans règle.
do $$ declare t record; begin
  for t in select tablename from pg_tables where schemaname = 'ardoise' loop
    execute format('alter table ardoise.%I enable row level security', t.tablename);
    execute format('revoke all on ardoise.%I from public, anon, authenticated', t.tablename);
  end loop;
end $$;

insert into ardoise.meta (key, value) values ('schema', '1') on conflict (key) do update set value = excluded.value;

-- ---------------------------------------------------------------- outils internes
create or replace function ardoise.fail(p_code text, p_detail text default null) returns void
language plpgsql as $$
begin
  raise exception using errcode = 'P0001', message = p_code, detail = coalesce(p_detail, '');
end $$;

create or replace function ardoise.clamp(p_x double precision, p_lo double precision, p_hi double precision) returns double precision
language sql immutable as $$ select least(p_hi, greatest(p_lo, coalesce(p_x, p_lo))) $$;

-- Identifiant de connexion : le pseudo en minuscules, sans accents (« Élodie » et « elodie » sont le même compte).
create or replace function ardoise.canon(p text) returns text
language sql immutable as $$
  select pg_catalog.translate(pg_catalog.lower(coalesce(p, '')), 'àâäáãåçéèêëíìîïñóòôöõúùûüýÿ', 'aaaaaaceeeeiiiinooooouuuuyy')
$$;

create or replace function ardoise.valid_pseudo(p text) returns boolean
language sql immutable as $$
  select p is not null
     and p ~ '^[A-Za-z0-9_àâäáãåçéèêëíìîïñóòôöõúùûüýÿÀÂÄÁÃÅÇÉÈÊËÍÌÎÏÑÓÒÔÖÕÚÙÛÜÝŸ-]{3,20}$'
     and ardoise.canon(p) ~ '^[a-z0-9_-]{3,20}$'
$$;

create or replace function ardoise.today() returns date
language sql stable as $$ select (now() at time zone 'Europe/Paris')::date $$;

create or replace function ardoise.week_start() returns date
language sql stable as $$ select pg_catalog.date_trunc('week', ardoise.today())::date $$;

create or replace function ardoise.week_key() returns text
language sql stable as $$ select pg_catalog.to_char(ardoise.today(), 'IYYY-"S"IW') $$;

-- Niveau n atteint à 50·n·(n − 1) points : 100 points pour le niveau 2, 300 pour le 3, 4 500 pour le 10.
create or replace function ardoise.level(p_xp bigint) returns integer
language sql immutable as $$
  select greatest(1, pg_catalog.floor((1 + pg_catalog.sqrt(1 + 4 * greatest(coalesce(p_xp, 0), 0) / 50.0)) / 2 + 1e-9)::integer)
$$;

create or replace function ardoise.xp(p_user uuid) returns bigint
language sql stable as $$ select coalesce(sum(pts), 0)::bigint from ardoise.points where user_id = p_user $$;

-- Carte de visite d'un joueur, telle que les autres la voient.
create or replace function ardoise.brief(p_user uuid) returns jsonb
language sql stable as $$
  select pg_catalog.jsonb_build_object('id', p.id, 'pseudo', p.pseudo, 'avatar', p.avatar, 'hue', p.hue,
           'xp', x.v, 'level', ardoise.level(x.v), 'online', coalesce(p.last_seen > now() - interval '2 minutes', false))
  from ardoise.profiles p, lateral (select ardoise.xp(p.id) as v) x
  where p.id = p_user
$$;

create or replace function ardoise.me() returns uuid
language plpgsql stable as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null then perform ardoise.fail('not_authenticated'); end if;
  if not exists (select 1 from ardoise.profiles where id = v_user) then perform ardoise.fail('no_profile'); end if;
  return v_user;
end $$;

create or replace function ardoise.admin() returns uuid
language plpgsql stable as $$
declare v_user uuid := ardoise.me();
begin
  if not exists (select 1 from ardoise.profiles where id = v_user and is_admin) then perform ardoise.fail('not_admin'); end if;
  return v_user;
end $$;

create or replace function ardoise.module_title(p_module text) returns text
language sql stable as $$ select title from ardoise.modules where id = p_module $$;

create or replace function ardoise.module_ok(p_module text) returns void
language plpgsql stable as $$
begin
  if not exists (select 1 from ardoise.modules where id = p_module and not deleted) then perform ardoise.fail('unknown_module'); end if;
end $$;

-- Points du jour pour un module : plafonnés à 1 500 par jour et par module (les récompenses de défis ne le sont pas).
create or replace function ardoise.add_points(p_user uuid, p_module text, p_pts integer, p_capped boolean default true) returns integer
language plpgsql as $$
declare v_day date := ardoise.today(); v_cur integer; v_add integer;
begin
  select t.pts into v_cur from ardoise.points t where t.user_id = p_user and t.module_id = p_module and t.day = v_day for update;
  v_cur := coalesce(v_cur, 0);
  v_add := greatest(0, case when p_capped then least(coalesce(p_pts, 0), 1500 - v_cur) else coalesce(p_pts, 0) end);
  insert into ardoise.points as t (user_id, module_id, day, pts) values (p_user, p_module, v_day, v_add)
    on conflict (user_id, module_id, day) do update set pts = t.pts + excluded.pts;
  return v_add;
end $$;

create or replace function ardoise.bump(p_user uuid, p_key text, p_n integer default 1) returns void
language plpgsql as $$
begin
  if coalesce(p_n, 0) = 0 then return; end if;
  insert into ardoise.counters as c (user_id, key, n) values (p_user, p_key, p_n)
    on conflict (user_id, key) do update set n = c.n + excluded.n;
end $$;

create or replace function ardoise.notify(p_user uuid, p_kind text, p_payload jsonb) returns void
language plpgsql as $$
begin
  insert into ardoise.inbox (user_id, kind, payload) values (p_user, p_kind, coalesce(p_payload, '{}'::jsonb));
  delete from ardoise.inbox where user_id = p_user
    and id < (select min(id) from (select id from ardoise.inbox where user_id = p_user order by id desc limit 100) t);
end $$;

-- Série de jours d'activité, d'après le journal que tient l'application (jours avec au moins une réponse).
create or replace function ardoise.streaks(p_user uuid) returns jsonb
language plpgsql stable as $$
declare v_doc jsonb; v_day date; v_prev date; v_run integer := 0; v_best integer := 0; v_cur integer := 0;
begin
  select doc into v_doc from ardoise.user_docs where user_id = p_user and key = 'activity';
  if v_doc is null or pg_catalog.jsonb_typeof(v_doc -> 'days') is distinct from 'object' then
    return '{"current": 0, "best": 0}'::jsonb;
  end if;
  begin
    for v_day in
      select e.k::date from pg_catalog.jsonb_each(v_doc -> 'days') as e(k, v)
      where e.k ~ '^\d{4}-\d{2}-\d{2}$' and pg_catalog.jsonb_typeof(e.v -> 'n') = 'number' and (e.v ->> 'n')::numeric > 0
      order by 1
    loop
      if v_prev is not null and v_day = v_prev + 1 then v_run := v_run + 1; else v_run := 1; end if;
      v_best := greatest(v_best, v_run);
      v_prev := v_day;
    end loop;
  exception when others then
    return '{"current": 0, "best": 0}'::jsonb;
  end;
  if v_prev is not null and v_prev >= ardoise.today() - 1 then v_cur := v_run; end if;
  return pg_catalog.jsonb_build_object('current', v_cur, 'best', v_best);
end $$;

-- Badges : chaque badge a un objectif ; « got » indique s'il est obtenu, « n » où en est le joueur.
create or replace function ardoise.badges(p_user uuid) returns jsonb
language plpgsql stable as $$
declare
  c jsonb; s jsonb; v_xp bigint; v_mods integer; v_authored integer; v_champ integer;
  v_ex integer; v_exok integer; v_cards integer; v_cardsok integer;
begin
  select coalesce(pg_catalog.jsonb_object_agg(key, n), '{}'::jsonb) into c from ardoise.counters where user_id = p_user;
  s := ardoise.streaks(p_user);
  v_xp := ardoise.xp(p_user);
  select count(distinct module_id) into v_mods from ardoise.points where user_id = p_user and pts > 0;
  select count(*) into v_authored from ardoise.modules where author = p_user and not deleted;
  select count(*) into v_champ from ardoise.weekly_results r
  where r.user_id = p_user and r.finished_at is not null and r.week < ardoise.week_key()
    and (select count(*) from ardoise.weekly_results o where o.module_id = r.module_id and o.week = r.week and o.finished_at is not null) >= 2
    and not exists (select 1 from ardoise.weekly_results o where o.module_id = r.module_id and o.week = r.week and o.finished_at is not null
                    and (o.score > r.score or (o.score = r.score and o.ms < r.ms)));
  v_ex := coalesce((c ->> 'ex')::integer, 0); v_exok := coalesce((c ->> 'ex_ok')::integer, 0);
  v_cards := coalesce((c ->> 'cards')::integer, 0); v_cardsok := coalesce((c ->> 'cards_ok')::integer, 0);
  return (
    select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id', b.id, 'n', b.n, 'goal', b.goal, 'got', b.n >= b.goal) order by b.ord)
    from (values
      (1,  'premiers-pas',  v_ex + v_cards, 1),
      (2,  'assidu',        (s ->> 'best')::integer, 3),
      (3,  'regulier',      (s ->> 'best')::integer, 7),
      (4,  'infatigable',   (s ->> 'best')::integer, 30),
      (5,  'lecteur',       coalesce((c ->> 'reads')::integer, 0), 10),
      (6,  'cent',          v_exok, 100),
      (7,  'mille',         v_exok, 1000),
      (8,  'memoire',       v_cardsok, 500),
      (9,  'sans-faute',    coalesce((c ->> 'exam_perfect')::integer, 0), 1),
      (10, 'duelliste',     coalesce((c ->> 'duel_win')::integer, 0), 1),
      (11, 'gladiateur',    coalesce((c ->> 'duel_win')::integer, 0), 10),
      (12, 'defi-releve',   coalesce((c ->> 'challenge_win')::integer, 0), 1),
      (13, 'champion',      v_champ, 1),
      (14, 'auteur',        v_authored, 1),
      (15, 'touche-a-tout', v_mods, 5),
      (16, 'niveau-10',     ardoise.level(v_xp), 10)
    ) as b(ord, id, n, goal)
  );
end $$;

-- ---------------------------------------------------------------- comptes
create or replace function public.ard_info() returns jsonb
language sql stable security definer set search_path = '' as $$
  select pg_catalog.jsonb_build_object('app', 'ardoise', 'schema', (select value from ardoise.meta where key = 'schema'),
    'admin', exists (select 1 from ardoise.profiles where is_admin), 'week', ardoise.week_key(), 'now', now())
$$;

create or replace function public.ard_pseudo_free(p_pseudo text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select pg_catalog.jsonb_build_object('valid', ardoise.valid_pseudo(p_pseudo), 'login', ardoise.canon(p_pseudo),
    'free', ardoise.valid_pseudo(p_pseudo) and not exists (select 1 from ardoise.profiles where login = ardoise.canon(p_pseudo)))
$$;

-- Premier appel après la connexion : crée la fiche du joueur au besoin (le tout premier compte devient administrateur).
create or replace function public.ard_me(p_pseudo text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_email text; v_login text; v_pseudo text; v_first boolean; p ardoise.profiles%rowtype;
begin
  if v_user is null then perform ardoise.fail('not_authenticated'); end if;
  if not exists (select 1 from ardoise.profiles where id = v_user) then
    select email into v_email from auth.users where id = v_user;
    if v_email is null then perform ardoise.fail('not_authenticated'); end if;
    v_login := pg_catalog.split_part(v_email, '@', 1);
    if v_login !~ '^[a-z0-9_-]{3,20}$' or exists (select 1 from ardoise.profiles where login = v_login) then
      v_login := 'joueur-' || pg_catalog.substr(pg_catalog.replace(v_user::text, '-', ''), 1, 8);
    end if;
    v_pseudo := case when ardoise.valid_pseudo(p_pseudo) and ardoise.canon(p_pseudo) = v_login then p_pseudo else v_login end;
    perform pg_catalog.pg_advisory_xact_lock(84726);
    v_first := not exists (select 1 from ardoise.profiles where is_admin);
    insert into ardoise.profiles (id, pseudo, login, is_admin) values (v_user, v_pseudo, v_login, v_first)
      on conflict (id) do nothing;
  end if;
  update ardoise.profiles set last_seen = now() where id = v_user returning * into p;
  return ardoise.brief(v_user) || pg_catalog.jsonb_build_object('login', p.login, 'is_admin', p.is_admin, 'created_at', p.created_at,
    'streak', ardoise.streaks(v_user), 'week', ardoise.week_key(), 'now', now());
end $$;

create or replace function public.ard_profile_update(p_avatar text default null, p_hue text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := ardoise.me();
begin
  if p_avatar is not null and pg_catalog.char_length(p_avatar) > 8 then perform ardoise.fail('bad_avatar'); end if;
  if p_hue is not null and p_hue not in ('', 'bleu', 'orange', 'turquoise', 'jaune', 'rose', 'vert', 'violet', 'rouge') then perform ardoise.fail('bad_hue'); end if;
  update ardoise.profiles set avatar = coalesce(p_avatar, avatar), hue = coalesce(p_hue, hue) where id = v_user;
  return ardoise.brief(v_user);
end $$;

-- Changement de mot de passe sans e-mail : l'ancien mot de passe est vérifié ici (hachage bcrypt de Supabase Auth).
create or replace function public.ard_change_password(p_current text, p_new text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := ardoise.me(); v_hash text;
begin
  if p_new is null or pg_catalog.char_length(p_new) < 8 then perform ardoise.fail('weak_password'); end if;
  if pg_catalog.char_length(p_new) > 72 then perform ardoise.fail('long_password'); end if;
  select encrypted_password into v_hash from auth.users where id = v_user;
  if v_hash is null or v_hash = '' or extensions.crypt(coalesce(p_current, ''), v_hash) <> v_hash then perform ardoise.fail('wrong_password'); end if;
  update auth.users set encrypted_password = extensions.crypt(p_new, extensions.gen_salt('bf', 10)), updated_at = now() where id = v_user;
  return '{"ok": true}'::jsonb;
end $$;

create or replace function public.ard_delete_me(p_confirm text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := ardoise.me(); p ardoise.profiles%rowtype;
begin
  select * into p from ardoise.profiles where id = v_user;
  if ardoise.canon(p_confirm) <> p.login then perform ardoise.fail('confirm_mismatch'); end if;
  if p.is_admin and not exists (select 1 from ardoise.profiles where is_admin and id <> v_user)
     and exists (select 1 from ardoise.profiles where id <> v_user) then
    perform ardoise.fail('last_admin');
  end if;
  delete from auth.users where id = v_user;
  delete from ardoise.profiles where id = v_user;
  return '{"ok": true}'::jsonb;
end $$;

-- ---------------------------------------------------------------- modules partagés
-- Le client envoie les révisions qu'il connaît ; il reçoit les modules nouveaux ou modifiés (8 au plus par appel),
-- la liste de ceux qui ont disparu et l'auteur de chaque module.
create or replace function public.ard_modules_sync(p_known jsonb default '{}'::jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_user uuid := ardoise.me(); v_changed jsonb; v_more boolean;
begin
  if pg_catalog.jsonb_typeof(p_known) is distinct from 'object' then p_known := '{}'::jsonb; end if;
  with todo as (
    select m.* from ardoise.modules m
    where not m.deleted and (p_known ->> m.id) is distinct from m.rev::text
    order by m.updated_at, m.id
  )
  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id', t.id, 'rev', t.rev, 'updated_at', t.updated_at, 'data', t.data) order by t.updated_at, t.id),
         (select count(*) from todo) > 8
    into v_changed, v_more
  from (select * from todo limit 8) t;
  return pg_catalog.jsonb_build_object(
    'changed', coalesce(v_changed, '[]'::jsonb),
    'more', coalesce(v_more, false),
    'gone', coalesce((select pg_catalog.jsonb_agg(k) from pg_catalog.jsonb_object_keys(p_known) k
                      where not exists (select 1 from ardoise.modules m where m.id = k and not m.deleted)), '[]'::jsonb),
    'authors', coalesce((select pg_catalog.jsonb_object_agg(m.id, pg_catalog.jsonb_build_object('id', m.author, 'pseudo', coalesce(p.pseudo, '')))
                         from ardoise.modules m left join ardoise.profiles p on p.id = m.author where not m.deleted), '{}'::jsonb),
    'now', now());
end $$;

create or replace function public.ard_module_put(p_module jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := ardoise.me(); v_id text; v_size integer; v_title text; m ardoise.modules%rowtype; v_admin boolean;
begin
  if pg_catalog.jsonb_typeof(p_module) is distinct from 'object' then perform ardoise.fail('bad_module'); end if;
  v_id := p_module ->> 'id';
  if v_id is null or v_id !~ '^[a-z0-9][a-z0-9-]{0,63}$' then perform ardoise.fail('bad_module_id'); end if;
  v_size := pg_catalog.octet_length(p_module::text);
  if v_size > 4194304 then perform ardoise.fail('module_too_big'); end if;
  v_title := pg_catalog.left(coalesce(nullif(p_module ->> 'title', ''), v_id), 200);
  select * into m from ardoise.modules where id = v_id for update;
  if not found then
    insert into ardoise.modules (id, author, title, data, rev, size) values (v_id, v_user, v_title, p_module, 1, v_size);
    return pg_catalog.jsonb_build_object('id', v_id, 'rev', 1, 'author', v_user, 'created', true);
  end if;
  select is_admin into v_admin from ardoise.profiles where id = v_user;
  if not m.deleted and m.author is distinct from v_user and not v_admin then
    perform ardoise.fail('not_author', coalesce((select pseudo from ardoise.profiles where id = m.author), ''));
  end if;
  update ardoise.modules
     set data = p_module, title = v_title, size = v_size, rev = m.rev + 1, updated_at = now(), deleted = false,
         author = case when m.deleted then v_user else m.author end
   where id = v_id
   returning * into m;
  return pg_catalog.jsonb_build_object('id', v_id, 'rev', m.rev, 'author', m.author, 'created', false);
end $$;

create or replace function public.ard_module_delete(p_id text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := ardoise.me(); m ardoise.modules%rowtype;
begin
  select * into m from ardoise.modules where id = p_id for update;
  if not found or m.deleted then return '{"ok": true}'::jsonb; end if;
  if m.author is distinct from v_user and not exists (select 1 from ardoise.profiles where id = v_user and is_admin) then
    perform ardoise.fail('not_author', coalesce((select pseudo from ardoise.profiles where id = m.author), ''));
  end if;
  update ardoise.modules set deleted = true, data = null, size = 0, rev = m.rev + 1, updated_at = now() where id = p_id;
  return '{"ok": true}'::jsonb;
end $$;

-- ---------------------------------------------------------------- données personnelles synchronisées
-- Réglages, journal d'activité et progression de chaque module : visibles par leur seul propriétaire.
create or replace function public.ard_docs_get(p_since timestamptz default null) returns jsonb
language sql stable security definer set search_path = '' as $$
  select pg_catalog.jsonb_build_object(
    'docs', coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('key', d.key, 'doc', d.doc, 'updated_at', d.updated_at) order by d.key)
                      from ardoise.user_docs d where d.user_id = ardoise.me() and (p_since is null or d.updated_at > p_since)), '[]'::jsonb),
    'keys', coalesce((select pg_catalog.jsonb_agg(d.key order by d.key) from ardoise.user_docs d where d.user_id = ardoise.me()), '[]'::jsonb),
    'now', now())
$$;

create or replace function public.ard_doc_put(p_key text, p_doc jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := ardoise.me(); v_at timestamptz := pg_catalog.clock_timestamp();
begin
  if p_key is null or p_key !~ '^(settings|activity|p-[a-z0-9][a-z0-9-]{0,63})$' then perform ardoise.fail('bad_key'); end if;
  if p_doc is null or pg_catalog.jsonb_typeof(p_doc) <> 'object' then perform ardoise.fail('bad_doc'); end if;
  if pg_catalog.octet_length(p_doc::text) > 1048576 then perform ardoise.fail('doc_too_big'); end if;
  insert into ardoise.user_docs as d (user_id, key, doc, updated_at) values (v_user, p_key, p_doc, v_at)
    on conflict (user_id, key) do update set doc = excluded.doc, updated_at = excluded.updated_at;
  return pg_catalog.jsonb_build_object('updated_at', v_at);
end $$;

create or replace function public.ard_doc_delete(p_key text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  delete from ardoise.user_docs where user_id = ardoise.me() and key = p_key;
  return '{"ok": true}'::jsonb;
end $$;

-- ---------------------------------------------------------------- points, maîtrise, meilleure note
-- Les points sont calculés ici à partir de ce que le joueur vient de faire :
--   exercice : 10 × (1, 1,5 ou 2 selon la difficulté) × part réussie, au moins 1 point par essai ;
--   carte    : 2 points si elle est retrouvée, 1 sinon ;
--   cours    : 5 points par partie lue ;
--   examen   : la moitié du pourcentage obtenu (50 points pour un sans-faute).
create or replace function public.ard_award(p_module text, p_events jsonb default '[]'::jsonb, p_stats jsonb default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := ardoise.me(); e jsonb; v_k text; v_pts integer := 0; v_d integer; v_s double precision; v_pct double precision; v_scale double precision;
  n_ex integer := 0; n_exok integer := 0; n_cards integer := 0; n_cardsok integer := 0; n_reads integer := 0; n_exams integer := 0; n_perfect integer := 0;
  v_added integer := 0; v_best double precision := null; v_best_scale double precision := null;
begin
  perform ardoise.module_ok(p_module);
  if pg_catalog.jsonb_typeof(p_events) = 'array' then
    for e in select x from pg_catalog.jsonb_array_elements(p_events) with ordinality as a(x, i) where i <= 80 loop
      v_k := e ->> 'k';
      if v_k = 'ex' then
        v_d := ardoise.clamp(coalesce((e ->> 'd')::double precision, 1), 1, 3)::integer;
        v_s := ardoise.clamp((e ->> 's')::double precision, 0, 1);
        v_pts := v_pts + greatest(1, pg_catalog.round(10 * (1 + (v_d - 1) * 0.5) * v_s))::integer;
        n_ex := n_ex + 1;
        if v_s >= 0.999 then n_exok := n_exok + 1; end if;
      elsif v_k = 'card' then
        n_cards := n_cards + 1;
        if (e ->> 'ok')::boolean then v_pts := v_pts + 2; n_cardsok := n_cardsok + 1; else v_pts := v_pts + 1; end if;
      elsif v_k = 'read' then
        v_pts := v_pts + 5; n_reads := n_reads + 1;
      elsif v_k = 'exam' then
        v_pct := ardoise.clamp((e ->> 'pct')::double precision, 0, 100);
        v_scale := ardoise.clamp(coalesce((e ->> 'scale')::double precision, 20), 1, 1000);
        v_pts := v_pts + pg_catalog.round(v_pct / 2)::integer;
        n_exams := n_exams + 1;
        if v_pct >= 99.95 then n_perfect := n_perfect + 1; end if;
        if v_best is null or v_pct > v_best then v_best := v_pct; v_best_scale := v_scale; end if;
      end if;
    end loop;
  end if;
  if v_pts > 0 or n_ex + n_cards + n_reads + n_exams > 0 then v_added := ardoise.add_points(v_user, p_module, v_pts); end if;
  perform ardoise.bump(v_user, 'ex', n_ex);
  perform ardoise.bump(v_user, 'ex_ok', n_exok);
  perform ardoise.bump(v_user, 'cards', n_cards);
  perform ardoise.bump(v_user, 'cards_ok', n_cardsok);
  perform ardoise.bump(v_user, 'reads', n_reads);
  perform ardoise.bump(v_user, 'exams', n_exams);
  perform ardoise.bump(v_user, 'exam_perfect', n_perfect);
  if v_best is not null then
    insert into ardoise.stats as st (user_id, module_id, best_pct, best_scale, best_at) values (v_user, p_module, v_best, v_best_scale, now())
      on conflict (user_id, module_id) do update set
        best_scale = case when st.best_pct is null or excluded.best_pct > st.best_pct then excluded.best_scale else st.best_scale end,
        best_at = case when st.best_pct is null or excluded.best_pct > st.best_pct then excluded.best_at else st.best_at end,
        best_pct = greatest(coalesce(st.best_pct, -1), excluded.best_pct);
  end if;
  if pg_catalog.jsonb_typeof(p_stats) = 'object' and pg_catalog.jsonb_typeof(p_stats -> 'mastery') = 'number' then
    insert into ardoise.stats as st (user_id, module_id, mastery, detail, updated_at)
      values (v_user, p_module, ardoise.clamp((p_stats ->> 'mastery')::double precision, 0, 1),
              case when pg_catalog.jsonb_typeof(p_stats -> 'detail') = 'object' and pg_catalog.octet_length((p_stats -> 'detail')::text) < 2000 then p_stats -> 'detail' else '{}'::jsonb end, now())
      on conflict (user_id, module_id) do update set mastery = excluded.mastery, detail = excluded.detail, updated_at = excluded.updated_at;
  end if;
  return pg_catalog.jsonb_build_object('added', v_added, 'asked', v_pts, 'xp', ardoise.xp(v_user), 'level', ardoise.level(ardoise.xp(v_user)),
    'module', (select coalesce(sum(pts), 0) from ardoise.points where user_id = v_user and module_id = p_module),
    'today', (select coalesce(sum(pts), 0) from ardoise.points where user_id = v_user and module_id = p_module and day = ardoise.today()));
end $$;

-- ---------------------------------------------------------------- classements
-- p_kind : points (depuis le début), week (semaine en cours, du lundi au dimanche, heure de Paris),
--          exam (meilleure note d'examen), mastery (maîtrise du module). Sans module : tous les modules (points, week).
create or replace function public.ard_board(p_module text default null, p_kind text default 'points', p_limit integer default 50) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_user uuid := ardoise.me(); v_rows jsonb; v_me jsonb; v_total integer; v_ws date := ardoise.week_start(); v_lim integer;
begin
  v_lim := ardoise.clamp(coalesce(p_limit, 50), 1, 200)::integer;
  if p_kind in ('points', 'week') then
    with agg as (
      select user_id, sum(pts)::bigint as v from ardoise.points
      where (p_module is null or module_id = p_module) and (p_kind = 'points' or day >= v_ws)
      group by user_id having sum(pts) > 0
    ), ranked as (select user_id, v, rank() over (order by v desc) as r from agg)
    select (select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('rank', t.r, 'user', ardoise.brief(t.user_id), 'value', t.v) order by t.r, t.user_id)
              from (select * from ranked order by r, user_id limit v_lim) t),
           (select pg_catalog.jsonb_build_object('rank', r, 'value', v) from ranked where user_id = v_user),
           (select count(*) from ranked)
      into v_rows, v_me, v_total;
  elsif p_kind = 'exam' then
    if p_module is null then perform ardoise.fail('module_required'); end if;
    with ranked as (
      select user_id, best_pct as v, best_scale as sc, best_at, rank() over (order by best_pct desc) as r
      from ardoise.stats where module_id = p_module and best_pct is not null
    )
    select (select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('rank', t.r, 'user', ardoise.brief(t.user_id), 'value', t.v, 'scale', t.sc, 'at', t.best_at) order by t.r, t.best_at)
              from (select * from ranked order by r, best_at limit v_lim) t),
           (select pg_catalog.jsonb_build_object('rank', r, 'value', v, 'scale', sc) from ranked where user_id = v_user),
           (select count(*) from ranked)
      into v_rows, v_me, v_total;
  elsif p_kind = 'mastery' then
    if p_module is null then perform ardoise.fail('module_required'); end if;
    with ranked as (
      select user_id, mastery as v, detail, updated_at, rank() over (order by mastery desc) as r
      from ardoise.stats where module_id = p_module and mastery > 0
    )
    select (select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('rank', t.r, 'user', ardoise.brief(t.user_id), 'value', t.v, 'detail', t.detail) order by t.r, t.updated_at)
              from (select * from ranked order by r, updated_at limit v_lim) t),
           (select pg_catalog.jsonb_build_object('rank', r, 'value', v) from ranked where user_id = v_user),
           (select count(*) from ranked)
      into v_rows, v_me, v_total;
  else
    perform ardoise.fail('bad_kind');
  end if;
  return pg_catalog.jsonb_build_object('kind', p_kind, 'module', p_module, 'rows', coalesce(v_rows, '[]'::jsonb), 'me', v_me, 'total', coalesce(v_total, 0),
    'week', ardoise.week_key(), 'week_start', v_ws, 'week_end', v_ws + 6, 'now', now());
end $$;

-- ---------------------------------------------------------------- joueurs
create or replace function public.ard_players(p_query text default '', p_limit integer default 20) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(pg_catalog.jsonb_agg(ardoise.brief(t.id) order by t.online desc, t.xp desc, t.pseudo), '[]'::jsonb)
  from (
    select p.id, p.pseudo, coalesce(p.last_seen > now() - interval '2 minutes', false) as online, ardoise.xp(p.id) as xp
    from ardoise.profiles p
    where p.id <> ardoise.me()
      and (coalesce(p_query, '') = '' or p.login like pg_catalog.replace(pg_catalog.replace(ardoise.canon(p_query), '_', '\_'), '%', '\%') || '%')
    order by 3 desc, 4 desc, 2
    limit ardoise.clamp(coalesce(p_limit, 20), 1, 50)::integer
  ) t
$$;

create or replace function public.ard_profile(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_user uuid := ardoise.me(); v jsonb; p ardoise.profiles%rowtype;
begin
  select * into p from ardoise.profiles where id = p_user;
  if not found then perform ardoise.fail('unknown_user'); end if;
  v := ardoise.brief(p_user);
  return v || pg_catalog.jsonb_build_object(
    'created_at', p.created_at, 'is_admin', p.is_admin, 'me', p_user = v_user,
    'streak', ardoise.streaks(p_user), 'badges', ardoise.badges(p_user),
    'counters', coalesce((select pg_catalog.jsonb_object_agg(key, n) from ardoise.counters where user_id = p_user), '{}'::jsonb),
    'week_xp', (select coalesce(sum(pts), 0) from ardoise.points where user_id = p_user and day >= ardoise.week_start()),
    'modules', coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id', id, 'title', title) order by updated_at desc)
                         from ardoise.modules where author = p_user and not deleted), '[]'::jsonb),
    'top', coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id', t.module_id, 'title', ardoise.module_title(t.module_id), 'xp', t.v) order by t.v desc)
                     from (select module_id, sum(pts) as v from ardoise.points where user_id = p_user group by module_id
                           having sum(pts) > 0 order by 2 desc limit 6) t), '[]'::jsonb),
    'duels', pg_catalog.jsonb_build_object(
      'won', (select count(*) from ardoise.duels where status = 'done' and winner = p_user),
      'played', (select count(*) from ardoise.duels where status = 'done' and (a = p_user or b = p_user))),
    'challenges', pg_catalog.jsonb_build_object(
      'won', (select count(*) from ardoise.challenges where status = 'done' and winner = p_user),
      'played', (select count(*) from ardoise.challenges where status = 'done' and (from_user = p_user or to_user = p_user))));
end $$;

-- ---------------------------------------------------------------- défis envoyés à un ami
create or replace function ardoise.check_questions(p_questions jsonb, p_max integer) returns void
language plpgsql immutable as $$
begin
  if pg_catalog.jsonb_typeof(p_questions) is distinct from 'array' or pg_catalog.jsonb_array_length(p_questions) < 1
     or pg_catalog.jsonb_array_length(p_questions) > p_max
     or exists (select 1 from pg_catalog.jsonb_array_elements(p_questions) q where pg_catalog.jsonb_typeof(q) <> 'string' or pg_catalog.char_length(q #>> '{}') > 80) then
    perform ardoise.fail('bad_questions');
  end if;
end $$;

create or replace function ardoise.challenge_view(c ardoise.challenges, p_user uuid) returns jsonb
language sql stable as $$
  select pg_catalog.jsonb_build_object(
    'id', c.id, 'module', pg_catalog.jsonb_build_object('id', c.module_id, 'title', coalesce(ardoise.module_title(c.module_id), c.module_id)),
    'from', ardoise.brief(c.from_user), 'to', ardoise.brief(c.to_user), 'mine', c.from_user = p_user,
    'n', pg_catalog.jsonb_array_length(c.questions), 'questions', c.questions, 'seed', c.seed,
    'status', c.status, 'created_at', c.created_at, 'expires_at', c.expires_at, 'finished_at', c.finished_at,
    'my_result', case when c.from_user = p_user then c.from_result else c.to_result end,
    'other_played', (case when c.from_user = p_user then c.to_result else c.from_result end) is not null,
    'other_result', case when c.status <> 'open' or (case when c.from_user = p_user then c.from_result else c.to_result end) is not null
                         then (case when c.from_user = p_user then c.to_result else c.from_result end) end,
    'outcome', case when c.status <> 'done' then null when c.winner is null then 'tie' when c.winner = p_user then 'win' else 'loss' end)
$$;

create or replace function public.ard_challenge_create(p_module text, p_to uuid, p_questions jsonb, p_seed bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := ardoise.me(); c ardoise.challenges%rowtype;
begin
  perform ardoise.module_ok(p_module);
  perform ardoise.check_questions(p_questions, 30);
  if p_to is null or p_to = v_user or not exists (select 1 from ardoise.profiles where id = p_to) then perform ardoise.fail('bad_opponent'); end if;
  if (select count(*) from ardoise.challenges where from_user = v_user and status = 'open' and expires_at > now()) >= 20 then perform ardoise.fail('too_many_challenges'); end if;
  insert into ardoise.challenges (module_id, from_user, to_user, questions, seed) values (p_module, v_user, p_to, p_questions, coalesce(p_seed, 1))
    returning * into c;
  perform ardoise.notify(p_to, 'challenge_new', pg_catalog.jsonb_build_object('challenge', c.id, 'from', (select pseudo from ardoise.profiles where id = v_user),
    'module', p_module, 'title', ardoise.module_title(p_module), 'n', pg_catalog.jsonb_array_length(p_questions)));
  return ardoise.challenge_view(c, v_user);
end $$;

create or replace function ardoise.challenge_finish(p_id uuid) returns void
language plpgsql as $$
declare c ardoise.challenges%rowtype; fs double precision; ts double precision; v_win uuid; v_payload jsonb;
begin
  select * into c from ardoise.challenges where id = p_id for update;
  if c.status <> 'open' or c.from_result is null or c.to_result is null then return; end if;
  fs := (c.from_result ->> 'score')::double precision; ts := (c.to_result ->> 'score')::double precision;
  if fs > ts then v_win := c.from_user;
  elsif ts > fs then v_win := c.to_user;
  elsif (c.from_result ->> 'ms')::bigint < (c.to_result ->> 'ms')::bigint then v_win := c.from_user;
  elsif (c.to_result ->> 'ms')::bigint < (c.from_result ->> 'ms')::bigint then v_win := c.to_user;
  end if;
  update ardoise.challenges set status = 'done', winner = v_win, finished_at = now() where id = p_id;
  if v_win is null then
    perform ardoise.add_points(c.from_user, c.module_id, 20, false); perform ardoise.add_points(c.to_user, c.module_id, 20, false);
  else
    perform ardoise.add_points(v_win, c.module_id, 30, false);
    perform ardoise.add_points(case when v_win = c.from_user then c.to_user else c.from_user end, c.module_id, 10, false);
    perform ardoise.bump(v_win, 'challenge_win', 1);
  end if;
  perform ardoise.bump(c.from_user, 'challenge', 1); perform ardoise.bump(c.to_user, 'challenge', 1);
  v_payload := pg_catalog.jsonb_build_object('challenge', c.id, 'module', c.module_id, 'title', ardoise.module_title(c.module_id));
  perform ardoise.notify(c.from_user, 'challenge_done', v_payload || pg_catalog.jsonb_build_object('other', (select pseudo from ardoise.profiles where id = c.to_user),
    'outcome', case when v_win is null then 'tie' when v_win = c.from_user then 'win' else 'loss' end, 'mine', c.from_result -> 'score', 'theirs', c.to_result -> 'score', 'max', c.from_result -> 'max'));
  perform ardoise.notify(c.to_user, 'challenge_done', v_payload || pg_catalog.jsonb_build_object('other', (select pseudo from ardoise.profiles where id = c.from_user),
    'outcome', case when v_win is null then 'tie' when v_win = c.to_user then 'win' else 'loss' end, 'mine', c.to_result -> 'score', 'theirs', c.from_result -> 'score', 'max', c.to_result -> 'max'));
end $$;

create or replace function ardoise.challenges_expire(p_user uuid) returns void
language sql as $$
  update ardoise.challenges set status = 'expired', finished_at = now()
  where status = 'open' and expires_at < now() and (from_user = p_user or to_user = p_user)
$$;

create or replace function public.ard_challenge_submit(p_id uuid, p_score double precision, p_max double precision, p_ms integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := ardoise.me(); c ardoise.challenges%rowtype; v_res jsonb;
begin
  select * into c from ardoise.challenges where id = p_id for update;
  if not found or (c.from_user <> v_user and c.to_user <> v_user) then perform ardoise.fail('unknown_challenge'); end if;
  if c.status = 'open' and c.expires_at < now() then
    update ardoise.challenges set status = 'expired', finished_at = now() where id = p_id;
    perform ardoise.fail('expired');
  end if;
  if c.status <> 'open' then perform ardoise.fail('challenge_closed'); end if;
  v_res := pg_catalog.jsonb_build_object('score', ardoise.clamp(p_score, 0, 1000), 'max', ardoise.clamp(p_max, 0, 1000),
                                         'ms', ardoise.clamp(p_ms, 0, 3600000)::bigint, 'at', now());
  if c.from_user = v_user then
    if c.from_result is not null then perform ardoise.fail('already_played'); end if;
    update ardoise.challenges set from_result = v_res where id = p_id;
  else
    if c.to_result is not null then perform ardoise.fail('already_played'); end if;
    update ardoise.challenges set to_result = v_res where id = p_id;
    if c.from_result is null then
      perform ardoise.notify(c.from_user, 'challenge_played', pg_catalog.jsonb_build_object('challenge', c.id, 'other', (select pseudo from ardoise.profiles where id = v_user),
        'module', c.module_id, 'title', ardoise.module_title(c.module_id)));
    end if;
  end if;
  perform ardoise.challenge_finish(p_id);
  select * into c from ardoise.challenges where id = p_id;
  return ardoise.challenge_view(c, v_user);
end $$;

create or replace function public.ard_challenge_decline(p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := ardoise.me(); c ardoise.challenges%rowtype;
begin
  select * into c from ardoise.challenges where id = p_id for update;
  if not found or c.to_user <> v_user then perform ardoise.fail('unknown_challenge'); end if;
  if c.status <> 'open' or c.to_result is not null then perform ardoise.fail('challenge_closed'); end if;
  update ardoise.challenges set status = 'declined', finished_at = now() where id = p_id returning * into c;
  perform ardoise.notify(c.from_user, 'challenge_declined', pg_catalog.jsonb_build_object('challenge', c.id, 'other', (select pseudo from ardoise.profiles where id = v_user),
    'module', c.module_id, 'title', ardoise.module_title(c.module_id)));
  return ardoise.challenge_view(c, v_user);
end $$;

create or replace function public.ard_challenges(p_limit integer default 40) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := ardoise.me();
begin
  perform ardoise.challenges_expire(v_user);
  return coalesce((
    select pg_catalog.jsonb_agg(ardoise.challenge_view(c, v_user) order by (c.status = 'open') desc, c.created_at desc)
    from ardoise.challenges c
    where c.id in (select id from ardoise.challenges where from_user = v_user or to_user = v_user
                   order by created_at desc limit ardoise.clamp(coalesce(p_limit, 40), 1, 100)::integer)
  ), '[]'::jsonb);
end $$;

-- ---------------------------------------------------------------- défi de la semaine
-- La série de questions de la semaine est fixée par le premier joueur qui l'ouvre : tout le monde a les mêmes.
create or replace function public.ard_weekly(p_module text, p_questions jsonb default null, p_seed bigint default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := ardoise.me(); v_week text := ardoise.week_key(); s ardoise.weekly_sets%rowtype; r ardoise.weekly_results%rowtype;
begin
  perform ardoise.module_ok(p_module);
  if p_questions is not null then
    perform ardoise.check_questions(p_questions, 30);
    insert into ardoise.weekly_sets (module_id, week, questions, seed) values (p_module, v_week, p_questions, coalesce(p_seed, 1))
      on conflict (module_id, week) do nothing;
  end if;
  select * into s from ardoise.weekly_sets where module_id = p_module and week = v_week;
  select * into r from ardoise.weekly_results where module_id = p_module and week = v_week and user_id = v_user;
  return pg_catalog.jsonb_build_object(
    'module', p_module, 'week', v_week, 'week_end', ardoise.week_start() + 6, 'now', now(),
    'questions', s.questions, 'seed', s.seed,
    'mine', case when r.user_id is null then null else pg_catalog.jsonb_build_object('score', r.score, 'max', r.max, 'ms', r.ms,
              'started_at', r.started_at, 'finished_at', r.finished_at) end,
    'board', coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('rank', t.rk, 'user', ardoise.brief(t.user_id), 'score', t.score, 'max', t.max, 'ms', t.ms) order by t.rk, t.ms)
                       from (select w.user_id, w.score, w.max, w.ms, rank() over (order by w.score desc, w.ms) as rk from ardoise.weekly_results w
                             where w.module_id = p_module and w.week = v_week and w.finished_at is not null order by rk, ms limit 20) t), '[]'::jsonb),
    'total', (select count(*) from ardoise.weekly_results where module_id = p_module and week = v_week and finished_at is not null));
end $$;

create or replace function public.ard_weekly_start(p_module text, p_week text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := ardoise.me();
begin
  perform ardoise.module_ok(p_module);
  if p_week is distinct from ardoise.week_key() then perform ardoise.fail('week_over'); end if;
  if not exists (select 1 from ardoise.weekly_sets where module_id = p_module and week = p_week) then perform ardoise.fail('no_weekly'); end if;
  insert into ardoise.weekly_results (module_id, week, user_id) values (p_module, p_week, v_user) on conflict do nothing;
  if not found then perform ardoise.fail('already_played'); end if;
  return pg_catalog.jsonb_build_object('started_at', now());
end $$;

create or replace function public.ard_weekly_submit(p_module text, p_week text, p_score double precision, p_max double precision, p_ms integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := ardoise.me(); r ardoise.weekly_results%rowtype; v_rank bigint;
begin
  select * into r from ardoise.weekly_results where module_id = p_module and week = p_week and user_id = v_user for update;
  if not found then perform ardoise.fail('not_started'); end if;
  if r.finished_at is not null then perform ardoise.fail('already_played'); end if;
  if now() > r.started_at + interval '3 hours' then perform ardoise.fail('too_late'); end if;
  update ardoise.weekly_results set score = ardoise.clamp(p_score, 0, 1000), max = ardoise.clamp(p_max, 0, 1000),
         ms = ardoise.clamp(p_ms, 0, 10800000)::integer, finished_at = now()
   where module_id = p_module and week = p_week and user_id = v_user returning * into r;
  perform ardoise.add_points(v_user, p_module, 20, false);
  perform ardoise.bump(v_user, 'weekly', 1);
  select count(*) + 1 into v_rank from ardoise.weekly_results o
   where o.module_id = p_module and o.week = p_week and o.finished_at is not null and o.user_id <> v_user
     and (o.score > r.score or (o.score = r.score and o.ms < r.ms));
  return pg_catalog.jsonb_build_object('rank', v_rank, 'total', (select count(*) from ardoise.weekly_results where module_id = p_module and week = p_week and finished_at is not null));
end $$;

-- Vue d'ensemble de la semaine : pour chaque module, a-t-on joué, à quel rang, combien de participants.
create or replace function public.ard_weekly_overview() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
      'module', m.id, 'title', m.title,
      'ready', exists (select 1 from ardoise.weekly_sets s where s.module_id = m.id and s.week = ardoise.week_key()),
      'played', r.user_id is not null, 'finished', r.finished_at is not null, 'score', r.score, 'max', r.max,
      'rank', case when r.finished_at is not null then (select count(*) + 1 from ardoise.weekly_results o where o.module_id = m.id and o.week = ardoise.week_key()
                    and o.finished_at is not null and (o.score > r.score or (o.score = r.score and o.ms < r.ms))) end,
      'total', (select count(*) from ardoise.weekly_results o where o.module_id = m.id and o.week = ardoise.week_key() and o.finished_at is not null)
    ) order by m.title), '[]'::jsonb)
  from ardoise.modules m
  left join ardoise.weekly_results r on r.module_id = m.id and r.week = ardoise.week_key() and r.user_id = ardoise.me()
  where not m.deleted
$$;

-- ---------------------------------------------------------------- duels en direct
-- Une invitation vaut 2 minutes. Une fois acceptée, la course démarre 5 secondes plus tard ; chacun dispose de
-- 45 secondes par question au total. Un joueur silencieux depuis 40 secondes déclare forfait.
create or replace function ardoise.duel_view(d ardoise.duels, p_user uuid) returns jsonb
language sql stable as $$
  select pg_catalog.jsonb_build_object(
    'id', d.id, 'status', d.status, 'module', pg_catalog.jsonb_build_object('id', d.module_id, 'title', coalesce(ardoise.module_title(d.module_id), d.module_id)),
    'n', pg_catalog.jsonb_array_length(d.questions), 'questions', d.questions, 'seed', d.seed,
    'created_at', d.created_at, 'start_at', d.start_at, 'deadline', d.deadline, 'finished_at', d.finished_at, 'now', pg_catalog.clock_timestamp(),
    'me', case when d.a = p_user then 'a' when d.b = p_user then 'b' end,
    'a', ardoise.brief(d.a) || pg_catalog.jsonb_build_object('state', d.a_state, 'seen_ago', extract(epoch from now() - d.a_seen)),
    'b', ardoise.brief(d.b) || pg_catalog.jsonb_build_object('state', d.b_state, 'seen_ago', extract(epoch from now() - d.b_seen)),
    'winner', d.winner, 'forfeit', d.forfeit)
$$;

create or replace function ardoise.duel_tick(p_id uuid) returns void
language plpgsql as $$
declare d ardoise.duels%rowtype; v_n integer; a_done boolean; b_done boolean; v_win uuid; v_forfeit text;
  sa double precision; sb double precision; v_payload jsonb;
begin
  select * into d from ardoise.duels where id = p_id for update;
  if not found then return; end if;
  if d.status = 'invited' and d.created_at < now() - interval '2 minutes' then
    update ardoise.duels set status = 'expired', finished_at = now() where id = p_id;
    return;
  end if;
  if d.status <> 'running' then return; end if;
  v_n := pg_catalog.jsonb_array_length(d.questions);
  a_done := (d.a_state ->> 'i')::integer >= v_n; b_done := (d.b_state ->> 'i')::integer >= v_n;
  if not (a_done and b_done) and now() <= d.deadline + interval '5 seconds' then
    if now() < d.start_at + interval '40 seconds' then return; end if;
    if not a_done and coalesce(d.a_seen, d.start_at) < now() - interval '40 seconds' and coalesce(d.b_seen, d.start_at) >= now() - interval '40 seconds' then v_forfeit := 'a';
    elsif not b_done and coalesce(d.b_seen, d.start_at) < now() - interval '40 seconds' and coalesce(d.a_seen, d.start_at) >= now() - interval '40 seconds' then v_forfeit := 'b';
    elsif coalesce(d.a_seen, d.start_at) < now() - interval '40 seconds' and coalesce(d.b_seen, d.start_at) < now() - interval '40 seconds' then v_forfeit := null;
    else return;
    end if;
  end if;
  sa := (d.a_state ->> 'score')::double precision; sb := (d.b_state ->> 'score')::double precision;
  if v_forfeit = 'a' then v_win := d.b;
  elsif v_forfeit = 'b' then v_win := d.a;
  elsif sa > sb then v_win := d.a;
  elsif sb > sa then v_win := d.b;
  elsif (d.a_state ->> 'ms')::bigint < (d.b_state ->> 'ms')::bigint then v_win := d.a;
  elsif (d.b_state ->> 'ms')::bigint < (d.a_state ->> 'ms')::bigint then v_win := d.b;
  end if;
  update ardoise.duels set status = 'done', winner = v_win, forfeit = v_forfeit, finished_at = now() where id = p_id;
  if v_win is null then
    perform ardoise.add_points(d.a, d.module_id, 25, false); perform ardoise.add_points(d.b, d.module_id, 25, false);
  else
    perform ardoise.add_points(v_win, d.module_id, 40, false);
    if v_forfeit is null then perform ardoise.add_points(case when v_win = d.a then d.b else d.a end, d.module_id, 15, false); end if;
    perform ardoise.bump(v_win, 'duel_win', 1);
  end if;
  perform ardoise.bump(d.a, 'duel', 1); perform ardoise.bump(d.b, 'duel', 1);
  v_payload := pg_catalog.jsonb_build_object('duel', d.id, 'module', d.module_id, 'title', ardoise.module_title(d.module_id), 'forfeit', v_forfeit);
  perform ardoise.notify(d.a, 'duel_done', v_payload || pg_catalog.jsonb_build_object('other', (select pseudo from ardoise.profiles where id = d.b),
    'outcome', case when v_win is null then 'tie' when v_win = d.a then 'win' else 'loss' end, 'mine', sa, 'theirs', sb, 'max', v_n));
  perform ardoise.notify(d.b, 'duel_done', v_payload || pg_catalog.jsonb_build_object('other', (select pseudo from ardoise.profiles where id = d.a),
    'outcome', case when v_win is null then 'tie' when v_win = d.b then 'win' else 'loss' end, 'mine', sb, 'theirs', sa, 'max', v_n));
end $$;

create or replace function ardoise.duels_tick_user(p_user uuid) returns void
language plpgsql as $$
declare v_id uuid;
begin
  for v_id in select id from ardoise.duels where (a = p_user or b = p_user) and status in ('invited', 'running') loop
    perform ardoise.duel_tick(v_id);
  end loop;
end $$;

create or replace function public.ard_duel_invite(p_module text, p_to uuid, p_questions jsonb, p_seed bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := ardoise.me(); d ardoise.duels%rowtype;
begin
  perform ardoise.module_ok(p_module);
  perform ardoise.check_questions(p_questions, 20);
  if p_to is null or p_to = v_user or not exists (select 1 from ardoise.profiles where id = p_to) then perform ardoise.fail('bad_opponent'); end if;
  perform ardoise.duels_tick_user(v_user);
  perform ardoise.duels_tick_user(p_to);
  if exists (select 1 from ardoise.duels where (a = v_user or b = v_user) and status in ('invited', 'running')) then perform ardoise.fail('duel_busy'); end if;
  if exists (select 1 from ardoise.duels where (a = p_to or b = p_to) and status in ('invited', 'running')) then perform ardoise.fail('opponent_busy'); end if;
  insert into ardoise.duels (module_id, a, b, questions, seed, a_seen) values (p_module, v_user, p_to, p_questions, coalesce(p_seed, 1), now())
    returning * into d;
  return ardoise.duel_view(d, v_user);
end $$;

create or replace function public.ard_duel_respond(p_id uuid, p_accept boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := ardoise.me(); d ardoise.duels%rowtype;
begin
  perform ardoise.duel_tick(p_id);
  select * into d from ardoise.duels where id = p_id for update;
  if not found or d.b <> v_user then perform ardoise.fail('unknown_duel'); end if;
  if d.status = 'expired' then perform ardoise.fail('expired'); end if;
  if d.status <> 'invited' then perform ardoise.fail('duel_closed'); end if;
  if p_accept then
    update ardoise.duels set status = 'running', b_seen = now(), a_seen = coalesce(a_seen, now()), start_at = now() + interval '5 seconds',
           deadline = now() + interval '5 seconds' + pg_catalog.jsonb_array_length(questions) * interval '45 seconds'
     where id = p_id returning * into d;
  else
    update ardoise.duels set status = 'declined', finished_at = now() where id = p_id returning * into d;
  end if;
  return ardoise.duel_view(d, v_user);
end $$;

create or replace function public.ard_duel_cancel(p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := ardoise.me(); d ardoise.duels%rowtype;
begin
  select * into d from ardoise.duels where id = p_id for update;
  if not found or d.a <> v_user then perform ardoise.fail('unknown_duel'); end if;
  if d.status = 'invited' then
    update ardoise.duels set status = 'cancelled', finished_at = now() where id = p_id returning * into d;
  end if;
  return ardoise.duel_view(d, v_user);
end $$;

-- Interrogé chaque seconde pendant un duel : met à jour la présence du joueur et fait avancer le duel.
create or replace function public.ard_duel_state(p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := ardoise.me(); d ardoise.duels%rowtype;
begin
  update ardoise.duels set a_seen = case when a = v_user then now() else a_seen end, b_seen = case when b = v_user then now() else b_seen end
   where id = p_id and (a = v_user or b = v_user) and status in ('invited', 'running');
  perform ardoise.duel_tick(p_id);
  select * into d from ardoise.duels where id = p_id;
  if not found or (d.a <> v_user and d.b <> v_user) then perform ardoise.fail('unknown_duel'); end if;
  return ardoise.duel_view(d, v_user);
end $$;

create or replace function public.ard_duel_answer(p_id uuid, p_index integer, p_score double precision, p_ms integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := ardoise.me(); d ardoise.duels%rowtype; v_side text; v_state jsonb; v_n integer;
begin
  select * into d from ardoise.duels where id = p_id for update;
  if not found or (d.a <> v_user and d.b <> v_user) then perform ardoise.fail('unknown_duel'); end if;
  v_side := case when d.a = v_user then 'a' else 'b' end;
  v_state := case when v_side = 'a' then d.a_state else d.b_state end;
  v_n := pg_catalog.jsonb_array_length(d.questions);
  if d.status = 'running' and now() >= d.start_at - interval '2 seconds' and now() <= d.deadline + interval '5 seconds'
     and (v_state ->> 'i')::integer = p_index and p_index < v_n then
    v_state := pg_catalog.jsonb_build_object(
      'i', p_index + 1,
      'score', (v_state ->> 'score')::double precision + ardoise.clamp(p_score, 0, 1),
      'ms', (v_state ->> 'ms')::bigint + ardoise.clamp(p_ms, 0, 120000)::bigint,
      'answers', coalesce(v_state -> 'answers', '[]'::jsonb) || pg_catalog.to_jsonb(pg_catalog.round(ardoise.clamp(p_score, 0, 1)::numeric, 3)));
    if v_side = 'a' then update ardoise.duels set a_state = v_state, a_seen = now() where id = p_id;
    else update ardoise.duels set b_state = v_state, b_seen = now() where id = p_id; end if;
  end if;
  perform ardoise.duel_tick(p_id);
  select * into d from ardoise.duels where id = p_id;
  return ardoise.duel_view(d, v_user);
end $$;

-- Duels récents (pour l'historique et la revanche).
create or replace function public.ard_duels(p_limit integer default 15) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := ardoise.me();
begin
  perform ardoise.duels_tick_user(v_user);
  return coalesce((select pg_catalog.jsonb_agg(ardoise.duel_view(d, v_user) order by d.created_at desc)
                   from ardoise.duels d
                   where d.id in (select id from ardoise.duels where (a = v_user or b = v_user) and status in ('done', 'running', 'invited')
                                  order by created_at desc limit ardoise.clamp(coalesce(p_limit, 15), 1, 50)::integer)), '[]'::jsonb);
end $$;

-- ---------------------------------------------------------------- présence et notifications
create or replace function public.ard_ping() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := ardoise.me();
begin
  update ardoise.profiles set last_seen = now() where id = v_user;
  perform ardoise.duels_tick_user(v_user);
  return pg_catalog.jsonb_build_object(
    'now', now(), 'week', ardoise.week_key(),
    'xp', ardoise.xp(v_user),   -- points du joueur, y compris ceux des défis et duels gagnés entre-temps
    -- messages non lus, sauf l'annonce d'un défi à jouer : le défi est déjà compté dans to_play
    'unread', (select count(*) from ardoise.inbox where user_id = v_user and read_at is null and kind not in ('challenge_new', 'challenge_played')),
    -- dernier message reçu : l'application affiche les nouveaux quand ce numéro change
    'inbox_last', coalesce((select max(id) from ardoise.inbox where user_id = v_user), 0),
    'invites', coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id', d.id, 'from', ardoise.brief(d.a),
                 'module', pg_catalog.jsonb_build_object('id', d.module_id, 'title', coalesce(ardoise.module_title(d.module_id), d.module_id)),
                 'n', pg_catalog.jsonb_array_length(d.questions), 'expires_in', extract(epoch from d.created_at + interval '2 minutes' - now())) order by d.created_at)
               from ardoise.duels d where d.b = v_user and d.status = 'invited'), '[]'::jsonb),
    'duel', (select d.id from ardoise.duels d where (d.a = v_user or d.b = v_user) and d.status = 'running' order by d.created_at desc limit 1),
    'to_play', (select count(*) from ardoise.challenges c where c.status = 'open' and c.expires_at > now()
                and ((c.to_user = v_user and c.to_result is null) or (c.from_user = v_user and c.from_result is null))));
end $$;

create or replace function public.ard_online() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(pg_catalog.jsonb_agg(ardoise.brief(p.id) order by p.last_seen desc), '[]'::jsonb)
  from ardoise.profiles p where p.id <> ardoise.me() and p.last_seen > now() - interval '2 minutes'
$$;

create or replace function public.ard_inbox(p_limit integer default 30) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id', i.id, 'kind', i.kind, 'payload', i.payload, 'created_at', i.created_at, 'read', i.read_at is not null) order by i.id desc), '[]'::jsonb)
  from (select * from ardoise.inbox where user_id = ardoise.me() order by id desc limit ardoise.clamp(coalesce(p_limit, 30), 1, 100)::integer) i
$$;

create or replace function public.ard_inbox_read() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  update ardoise.inbox set read_at = now() where user_id = ardoise.me() and read_at is null;
  return '{"ok": true}'::jsonb;
end $$;

-- ---------------------------------------------------------------- administration
create or replace function public.ard_admin_users() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id', p.id, 'pseudo', p.pseudo, 'login', p.login, 'is_admin', p.is_admin,
           'created_at', p.created_at, 'last_seen', p.last_seen, 'xp', ardoise.xp(p.id),
           'modules', (select count(*) from ardoise.modules m where m.author = p.id and not m.deleted)) order by p.created_at), '[]'::jsonb)
  from ardoise.profiles p where ardoise.admin() is not null
$$;

-- Sans e-mail, c'est l'administrateur qui débloque un joueur qui a oublié son mot de passe.
create or replace function public.ard_admin_reset_password(p_user uuid, p_password text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_admin uuid := ardoise.admin();
begin
  if p_password is null or pg_catalog.char_length(p_password) < 8 then perform ardoise.fail('weak_password'); end if;
  if not exists (select 1 from ardoise.profiles where id = p_user) then perform ardoise.fail('unknown_user'); end if;
  update auth.users set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf', 10)), updated_at = now() where id = p_user;
  begin
    delete from auth.sessions where user_id = p_user;   -- déconnecte ses appareils
  exception when others then null;
  end;
  return '{"ok": true}'::jsonb;
end $$;

create or replace function public.ard_admin_set_admin(p_user uuid, p_admin boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_admin uuid := ardoise.admin();
begin
  if not coalesce(p_admin, false) and not exists (select 1 from ardoise.profiles where is_admin and id <> p_user) then perform ardoise.fail('last_admin'); end if;
  update ardoise.profiles set is_admin = coalesce(p_admin, false) where id = p_user;
  if not found then perform ardoise.fail('unknown_user'); end if;
  return '{"ok": true}'::jsonb;
end $$;

create or replace function public.ard_admin_delete_user(p_user uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_admin uuid := ardoise.admin();
begin
  if p_user = v_admin then perform ardoise.fail('use_delete_me'); end if;
  if exists (select 1 from ardoise.profiles where id = p_user and is_admin) then perform ardoise.fail('target_is_admin'); end if;
  delete from auth.users where id = p_user;
  delete from ardoise.profiles where id = p_user;
  return '{"ok": true}'::jsonb;
end $$;

-- ---------------------------------------------------------------- droits d'appel
-- Seules les fonctions « ard_… » sont appelables depuis l'application, et seulement par un joueur connecté
-- (ard_info et ard_pseudo_free le sont aussi avant la connexion).
revoke all on all functions in schema ardoise from public, anon, authenticated;
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'ard\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to authenticated', f.sig);
    if f.proname in ('ard_info', 'ard_pseudo_free') then execute format('grant execute on function %s to anon', f.sig); end if;
  end loop;
end $$;

commit;

notify pgrst, 'reload schema';
