-- Modo game, Etapa 4: sequência de dias (streak) com congelamentos e conquistas.
--
-- Sequência: conta os dias seguidos (no fuso do perfil) com pelo menos uma
-- tarefa ou subtarefa concluída no prazo. A cada 7 dias seguidos ganha-se um
-- congelamento (máximo 2 ganhos assim), que cobre um dia perdido. Devolver XP
-- não desfaz a sequência: ela marca o hábito, não o saldo.
--
-- Conquistas: liberadas pelo banco depois de cada ganho de XP e guardadas
-- para sempre (gastar ou devolver XP não tira conquista). O catálogo com
-- nomes e textos fica em src/lib/gameAchievements.ts, com os mesmos códigos.

alter table public.game_profiles
  add column streak_current integer not null default 0 check (streak_current >= 0),
  add column streak_best integer not null default 0 check (streak_best >= 0),
  add column streak_last_day date,
  add column streak_freezes integer not null default 0 check (streak_freezes >= 0);

-- Prioridade da tarefa (task/subtask), para as conquistas por prioridade.
alter table public.game_xp_events add column detail text;

create table public.game_achievements (
  user_id uuid not null references public.profiles (id) on delete cascade,
  code text not null,
  unlocked_at timestamptz not null default now(),
  primary key (user_id, code)
);

alter table public.game_achievements enable row level security;

create policy "game_achievements: dono vê" on public.game_achievements
  for select using (user_id = auth.uid());

revoke insert, update, delete on public.game_achievements from anon, authenticated;

alter publication supabase_realtime add table public.game_achievements;

-- Data local (no fuso do perfil) de um instante.
create function public.game_local_time(p_user uuid, p_at timestamptz)
returns timestamp
language sql
stable
security definer
set search_path = public
as $$
  select (p_at at time zone 'UTC')
    + make_interval(hours => public.profile_utc_offset_hours((select timezone from public.profiles where id = p_user)))
$$;

-- Registra atividade no dia e atualiza a sequência.
create function public.game_touch_streak(p_user uuid, p_at timestamptz)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_day date := public.game_local_time(p_user, p_at)::date;
  v_profile public.game_profiles%rowtype;
  v_gap integer;
  v_current integer;
  v_freezes integer;
begin
  select * into v_profile from public.game_profiles where user_id = p_user for update;
  if not found then return; end if;
  if v_profile.streak_last_day is not null and v_day <= v_profile.streak_last_day then return; end if;

  v_freezes := v_profile.streak_freezes;
  if v_profile.streak_last_day is null then
    v_current := 1;
  else
    v_gap := v_day - v_profile.streak_last_day - 1;
    if v_gap = 0 then
      v_current := v_profile.streak_current + 1;
    elsif v_gap <= v_freezes then
      v_freezes := v_freezes - v_gap;
      v_current := v_profile.streak_current + 1;
    else
      v_current := 1;
    end if;
  end if;

  if v_current % 7 = 0 and v_freezes < 2 then
    v_freezes := v_freezes + 1;
  end if;

  update public.game_profiles
  set streak_current = v_current,
      streak_best = greatest(streak_best, v_current),
      streak_last_day = v_day,
      streak_freezes = v_freezes,
      updated_at = now()
  where user_id = p_user;
end;
$$;

-- Libera as conquistas que o jogador já alcançou.
create function public.game_check_achievements(p_user uuid)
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

  select streak_best, public.game_level_for_xp(xp) into v_streak, v_level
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
    ('level_20', v_level >= 20)
  ) as catalog (code, reached)
  where reached
  on conflict do nothing;
end;
$$;

-- game_award ganha a prioridade (detail), a sequência e as conquistas.
drop function public.game_award(uuid, text, text, uuid, integer, text);

create function public.game_award(p_user uuid, p_key text, p_source text, p_entity uuid, p_amount integer, p_title text, p_detail text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_xp integer;
  v_new integer;
begin
  if p_user is null or p_amount <= 0 then return; end if;
  select xp into v_xp from public.game_profiles where user_id = p_user and enabled for update;
  if not found then return; end if;
  if exists (select 1 from public.game_xp_events where source_key = p_key) then return; end if;

  v_new := least(v_xp + p_amount, public.game_level_floor(public.game_level_for_xp(v_xp) + 2) - 1);
  if v_new <= v_xp then return; end if;

  insert into public.game_xp_events (user_id, source, source_key, entity_id, amount, title, detail)
  values (p_user, p_source, p_key, p_entity, v_new - v_xp, left(p_title, 200), p_detail);
  update public.game_profiles set xp = v_new, updated_at = now() where user_id = p_user;

  if p_source in ('task', 'subtask') then
    perform public.game_touch_streak(p_user, now());
  end if;
  perform public.game_check_achievements(p_user);
end;
$$;

-- Tarefas e subtarefas passam a prioridade adiante.
create or replace function public.game_on_task_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_xp integer := public.game_task_xp(new.priority);
  v_old_ok boolean := old.status = 'done' and not old.not_fulfilled;
  v_new_ok boolean := new.status = 'done' and not new.not_fulfilled;
  v_sub record;
begin
  if not exists (select 1 from public.game_profiles where user_id = v_user and enabled)
     and not exists (select 1 from public.game_xp_events where entity_id = new.id) then
    return new;
  end if;

  if v_new_ok and not v_old_ok then
    if new.due_date is not null and new.deleted_at is null
       and public.game_on_time(new.due_date, new.due_time, v_user, least(now(), coalesce(new.completed_at, now()))) then
      perform public.game_award(v_user, 'task:' || new.id, 'task', new.id, v_xp, new.title, new.priority);
    end if;
  elsif v_old_ok and not v_new_ok then
    perform public.game_revoke('task:' || new.id);
  end if;

  if new.subtasks is distinct from old.subtasks then
    for v_sub in
      select n.e ->> 'id' as id,
             n.e ->> 'title' as title,
             coalesce((n.e ->> 'done')::boolean, false) and not coalesce((n.e ->> 'notFulfilled')::boolean, false) as now_ok,
             exists (
               select 1 from jsonb_array_elements(old.subtasks) o(e)
               where o.e ->> 'id' = n.e ->> 'id'
                 and coalesce((o.e ->> 'done')::boolean, false)
                 and not coalesce((o.e ->> 'notFulfilled')::boolean, false)
             ) as was_ok
      from jsonb_array_elements(new.subtasks) n(e)
    loop
      if v_sub.now_ok and not v_sub.was_ok then
        if new.due_date is not null and new.deleted_at is null
           and public.game_on_time(new.due_date, new.due_time, v_user, now()) then
          perform public.game_award(v_user, 'subtask:' || new.id || ':' || v_sub.id, 'subtask', new.id, round(v_xp / 2.0)::integer, v_sub.title, new.priority);
        end if;
      elsif v_sub.was_ok and not v_sub.now_ok then
        perform public.game_revoke('subtask:' || new.id || ':' || v_sub.id);
      end if;
    end loop;
  end if;

  return new;
end;
$$;

revoke execute on function public.game_award(uuid, text, text, uuid, integer, text, text) from public, anon, authenticated;
revoke execute on function public.game_touch_streak(uuid, timestamptz) from public, anon, authenticated;
revoke execute on function public.game_check_achievements(uuid) from public, anon, authenticated;
revoke execute on function public.game_local_time(uuid, timestamptz) from public, anon, authenticated;

-- Quem já jogava: a sequência sai dos dias com tarefa no prazo e as
-- conquistas já alcançadas são liberadas agora.
update public.game_profiles p
set streak_current = s.current_run,
    streak_best = s.best_run,
    streak_last_day = s.last_day
from (
  select user_id,
         max(run) filter (where last_of_user) as current_run,
         max(run) as best_run,
         max(day) as last_day
  from (
    select user_id, day,
           count(*) over (partition by user_id, grp) as run,
           day = max(day) over (partition by user_id) as last_of_user
    from (
      select user_id, day, day - (row_number() over (partition by user_id order by day))::integer as grp
      from (
        select distinct user_id, public.game_local_time(user_id, created_at)::date as day
        from public.game_xp_events
        where source in ('task', 'subtask')
      ) days
    ) grouped
  ) runs
  group by user_id
) s
where p.user_id = s.user_id;

select public.game_check_achievements(user_id) from public.game_profiles;
