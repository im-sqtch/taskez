-- Nível máximo 100 no modo game (a curva de XP continua a mesma, +10% por
-- nível) e duas conquistas novas: níveis 50 e 100.

create or replace function public.game_level_for_xp(p_xp integer)
returns integer
language plpgsql
immutable
as $$
declare
  v_level integer := 1;
  v_floor integer := 0;
begin
  loop
    exit when v_level >= 100;
    exit when v_floor + public.game_level_cost(v_level) > p_xp;
    v_floor := v_floor + public.game_level_cost(v_level);
    v_level := v_level + 1;
  end loop;
  return v_level;
end;
$$;

-- Conquistas: as 25 de antes e as 2 de nível.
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
    ('level_50', v_level >= 50),
    ('level_100', v_level >= 100),
    ('water_1', v_water >= 1),
    ('water_7', v_water >= 7),
    ('water_30', v_water >= 30)
  ) as catalog (code, reached)
  where reached
  on conflict do nothing;
end;
$$;

revoke execute on function public.game_check_achievements(uuid) from public, anon, authenticated;
