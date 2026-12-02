-- Modo game: rastreador de água (hidratação).
--
-- - Cada dia (no fuso do perfil) tem uma linha em game_water_days com o total
--   bebido e os copos registrados (para desfazer o último).
-- - Bater a meta do dia paga 15 XP, uma vez por dia (source_key
--   'water:<dia>'). Desfazer e ficar abaixo da meta devolve o XP.
-- - Sequência própria de hidratação: dias seguidos com a meta batida. É
--   recalculada a partir dos dias a cada registro, então desfazer também a
--   corrige. Sem congelamentos e sem baú.
-- - O total do dia para em 1,5× a meta.
-- - Conquistas: primeira meta, 7 e 30 dias seguidos.
-- Tudo passa por funções do banco: o app não escreve direto na tabela.

alter table public.game_profiles
  add column water_goal_ml integer not null default 2000 check (water_goal_ml between 500 and 6000),
  add column water_cup_ml integer not null default 250 check (water_cup_ml between 100 and 1000),
  add column water_reminders boolean not null default true,
  add column water_start_hour smallint not null default 8 check (water_start_hour between 0 and 23),
  add column water_end_hour smallint not null default 22 check (water_end_hour between 1 and 24),
  add column water_streak_current integer not null default 0 check (water_streak_current >= 0),
  add column water_streak_best integer not null default 0 check (water_streak_best >= 0),
  add column water_streak_last_day date,
  add constraint game_profiles_water_window check (water_start_hour < water_end_hour);

grant update (water_goal_ml, water_cup_ml, water_reminders, water_start_hour, water_end_hour) on public.game_profiles to authenticated;

create table public.game_water_days (
  user_id uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  ml integer not null default 0 check (ml >= 0),
  -- Meta em vigor no último registro do dia.
  goal_ml integer not null,
  -- Copos registrados no dia, em ml (o último sai ao desfazer).
  cups integer[] not null default '{}',
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);

alter table public.game_water_days enable row level security;

create policy "game_water_days: dono vê" on public.game_water_days
  for select using (user_id = auth.uid());

revoke insert, update, delete on public.game_water_days from anon, authenticated;

alter publication supabase_realtime add table public.game_water_days;

-- Recalcula a sequência de hidratação a partir dos dias com a meta batida.
create function public.game_water_refresh_streak(p_user uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today date := public.game_local_time(p_user, now())::date;
  v_last date;
  v_current integer := 0;
  v_best integer := 0;
begin
  with met as (
    select day, day - (row_number() over (order by day))::integer as island
    from public.game_water_days
    where user_id = p_user and ml >= goal_ml
  ), islands as (
    select max(day) as last_day, count(*)::integer as length from met group by island
  )
  select
    coalesce(max(length), 0),
    max(last_day),
    coalesce((select length from islands order by last_day desc limit 1), 0)
  into v_best, v_last, v_current
  from islands;

  -- Último dia com a meta antes de ontem: a sequência já quebrou.
  if v_last is null or v_last < v_today - 1 then v_current := 0; end if;

  update public.game_profiles
  set water_streak_current = v_current,
      water_streak_best = v_best,
      water_streak_last_day = v_last,
      updated_at = now()
  where user_id = p_user;
end;
$$;

-- Estado de hoje, no formato que o app usa.
create function public.game_water_today_json(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'ok', true,
    'day', public.game_local_time(p_user, now())::date,
    'ml', coalesce((select ml from public.game_water_days where user_id = p_user and day = public.game_local_time(p_user, now())::date), 0)
  )
$$;

-- Confere a meta de hoje: paga ou devolve o XP e atualiza a sequência.
create function public.game_water_settle(p_user uuid, p_day date)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_met boolean;
begin
  select ml >= goal_ml into v_met from public.game_water_days where user_id = p_user and day = p_day;
  if coalesce(v_met, false) then
    perform public.game_award(p_user, 'water:' || p_day, 'water', null, 15, 'Meta de água');
  else
    perform public.game_revoke('water:' || p_day);
  end if;
  perform public.game_water_refresh_streak(p_user);
  perform public.game_check_achievements(p_user);
end;
$$;

-- +1 copo (do tamanho configurado).
create function public.game_water_drink()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_profile public.game_profiles%rowtype;
  v_day date;
  v_ml integer;
begin
  select * into v_profile from public.game_profiles where user_id = v_user and enabled for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'disabled'); end if;
  v_day := public.game_local_time(v_user, now())::date;

  select ml into v_ml from public.game_water_days where user_id = v_user and day = v_day for update;
  if coalesce(v_ml, 0) + v_profile.water_cup_ml > v_profile.water_goal_ml * 3 / 2 then
    return public.game_water_today_json(v_user) || jsonb_build_object('ok', false, 'error', 'cap');
  end if;

  insert into public.game_water_days (user_id, day, ml, goal_ml, cups)
  values (v_user, v_day, v_profile.water_cup_ml, v_profile.water_goal_ml, array[v_profile.water_cup_ml])
  on conflict (user_id, day) do update
  set ml = game_water_days.ml + excluded.ml,
      goal_ml = excluded.goal_ml,
      cups = game_water_days.cups || excluded.cups,
      updated_at = now();

  perform public.game_water_settle(v_user, v_day);
  return public.game_water_today_json(v_user);
end;
$$;

-- Desfaz o último copo de hoje.
create function public.game_water_undo()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_profile public.game_profiles%rowtype;
  v_day date;
  v_cups integer[];
begin
  select * into v_profile from public.game_profiles where user_id = v_user and enabled for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'disabled'); end if;
  v_day := public.game_local_time(v_user, now())::date;

  select cups into v_cups from public.game_water_days where user_id = v_user and day = v_day for update;
  if coalesce(cardinality(v_cups), 0) = 0 then
    return public.game_water_today_json(v_user) || jsonb_build_object('ok', false, 'error', 'empty');
  end if;

  update public.game_water_days
  set ml = greatest(0, ml - v_cups[cardinality(v_cups)]),
      goal_ml = v_profile.water_goal_ml,
      cups = v_cups[1:cardinality(v_cups) - 1],
      updated_at = now()
  where user_id = v_user and day = v_day;

  perform public.game_water_settle(v_user, v_day);
  return public.game_water_today_json(v_user);
end;
$$;

create function public.game_water_status()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select public.game_water_today_json(auth.uid())
$$;

-- Conquistas: as 22 de antes e as 3 de hidratação.
create or replace function public.game_check_achievements(p_user uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tasks integer;
  v_urgent integer;
  v_high integer;
  v_subtasks integer;
  v_focus integer;
  v_early boolean;
  v_late boolean;
  v_weekend boolean;
  v_best_day integer;
  v_streak integer;
  v_level integer;
  v_water integer;
begin
  with events as (
    select source, detail, public.game_local_time(p_user, created_at) as local_at
    from public.game_xp_events
    where user_id = p_user
  )
  select
    count(*) filter (where source = 'task'),
    count(*) filter (where source = 'task' and detail = 'urgent'),
    count(*) filter (where source = 'task' and detail = 'high'),
    count(*) filter (where source = 'subtask'),
    count(*) filter (where source = 'focus'),
    coalesce(bool_or(source in ('task', 'subtask') and extract(hour from local_at) < 8), false),
    coalesce(bool_or(source in ('task', 'subtask') and extract(hour from local_at) >= 22), false),
    coalesce(bool_or(source in ('task', 'subtask') and extract(isodow from local_at) in (6, 7)), false)
  into v_tasks, v_urgent, v_high, v_subtasks, v_focus, v_early, v_late, v_weekend
  from events;

  select coalesce(max(total), 0) into v_best_day
  from (
    select count(*) as total
    from public.game_xp_events
    where user_id = p_user and source = 'task'
    group by public.game_local_time(p_user, created_at)::date
  ) days;

  select streak_best, public.game_level_for_xp(xp), water_streak_best into v_streak, v_level, v_water
  from public.game_profiles where user_id = p_user;

  insert into public.game_achievements (user_id, code)
  select p_user, code
  from (values
    ('first_task', v_tasks >= 1),
    ('tasks_10', v_tasks >= 10),
    ('tasks_50', v_tasks >= 50),
    ('tasks_100', v_tasks >= 100),
    ('tasks_500', v_tasks >= 500),
    ('urgent_1', v_urgent >= 1),
    ('urgent_10', v_urgent >= 10),
    ('high_25', v_high >= 25),
    ('subtasks_25', v_subtasks >= 25),
    ('focus_1', v_focus >= 1),
    ('focus_25', v_focus >= 25),
    ('day_5', v_best_day >= 5),
    ('early_bird', v_early),
    ('night_owl', v_late),
    ('weekend', v_weekend),
    ('streak_3', v_streak >= 3),
    ('streak_7', v_streak >= 7),
    ('streak_30', v_streak >= 30),
    ('streak_100', v_streak >= 100),
    ('level_5', v_level >= 5),
    ('level_10', v_level >= 10),
    ('level_20', v_level >= 20),
    ('water_1', v_water >= 1),
    ('water_7', v_water >= 7),
    ('water_30', v_water >= 30)
  ) as catalog (code, reached)
  where reached
  on conflict do nothing;
end;
$$;

revoke execute on function public.game_water_refresh_streak(uuid) from public, anon, authenticated;
revoke execute on function public.game_water_today_json(uuid) from public, anon, authenticated;
revoke execute on function public.game_water_settle(uuid, date) from public, anon, authenticated;
revoke execute on function public.game_check_achievements(uuid) from public, anon, authenticated;
revoke execute on function public.game_water_drink() from public, anon;
revoke execute on function public.game_water_undo() from public, anon;
revoke execute on function public.game_water_status() from public, anon;
grant execute on function public.game_water_drink() to authenticated;
grant execute on function public.game_water_undo() to authenticated;
grant execute on function public.game_water_status() to authenticated;
