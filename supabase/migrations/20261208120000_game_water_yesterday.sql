-- Modo game: registrar a água de ontem.
--
-- Quem bateu a meta mas não marcou a tempo pode lançar os copos no dia
-- seguinte. O app pergunta uma vez por dia: "bebeu mais água ontem?" ou
-- "começar o novo dia".
--
-- - A pergunta aparece quando a meta de ontem não foi batida, o usuário
--   registrou água em algum dos últimos 7 dias (está usando o rastreador) e
--   ainda não escolheu "começar o novo dia" hoje.
-- - Só ontem pode ser corrigido, e só até escolher "começar o novo dia"
--   (water_day_started = hoje).
-- - Copos de ontem pagam a meta de ontem (XP, sorteio de baú e sequência)
--   como se tivessem sido marcados no dia.

alter table public.game_profiles
  add column water_day_started date;

-- Estado de hoje e de ontem, no formato que o app usa.
create or replace function public.game_water_today_json(p_user uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_today date := public.game_local_time(p_user, now())::date;
  v_profile public.game_profiles%rowtype;
  v_ml integer;
  v_yesterday public.game_water_days%rowtype;
  v_y_goal integer;
  v_active boolean;
begin
  select * into v_profile from public.game_profiles where user_id = p_user;
  select ml into v_ml from public.game_water_days where user_id = p_user and day = v_today;
  select * into v_yesterday from public.game_water_days where user_id = p_user and day = v_today - 1;
  v_y_goal := coalesce(v_yesterday.goal_ml, v_profile.water_goal_ml, 2000);
  select exists (
    select 1 from public.game_water_days
    where user_id = p_user and day between v_today - 7 and v_today - 1 and ml > 0
  ) into v_active;

  return jsonb_build_object(
    'ok', true,
    'day', v_today,
    'ml', coalesce(v_ml, 0),
    'yesterday', jsonb_build_object('day', v_today - 1, 'ml', coalesce(v_yesterday.ml, 0), 'goal_ml', v_y_goal),
    'yesterday_open', v_profile.water_day_started is distinct from v_today,
    'ask_yesterday', v_active and coalesce(v_yesterday.ml, 0) < v_y_goal and v_profile.water_day_started is distinct from v_today
  );
end;
$$;

-- +1 copo ontem.
create function public.game_water_drink_yesterday()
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
  v_goal integer;
begin
  select * into v_profile from public.game_profiles where user_id = v_user and enabled for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'disabled'); end if;
  if v_profile.water_day_started = public.game_local_time(v_user, now())::date then
    return public.game_water_today_json(v_user) || jsonb_build_object('ok', false, 'error', 'closed');
  end if;
  v_day := public.game_local_time(v_user, now())::date - 1;

  select ml, goal_ml into v_ml, v_goal from public.game_water_days where user_id = v_user and day = v_day for update;
  v_goal := coalesce(v_goal, v_profile.water_goal_ml);
  if coalesce(v_ml, 0) + v_profile.water_cup_ml > v_goal * 3 / 2 then
    return public.game_water_today_json(v_user) || jsonb_build_object('ok', false, 'error', 'cap');
  end if;

  -- Mantém a meta que valia ontem (se havia registro).
  insert into public.game_water_days (user_id, day, ml, goal_ml, cups)
  values (v_user, v_day, v_profile.water_cup_ml, v_goal, array[v_profile.water_cup_ml])
  on conflict (user_id, day) do update
  set ml = game_water_days.ml + excluded.ml,
      cups = game_water_days.cups || excluded.cups,
      updated_at = now();

  perform public.game_water_settle(v_user, v_day);
  return public.game_water_today_json(v_user);
end;
$$;

-- Desfaz o último copo de ontem.
create function public.game_water_undo_yesterday()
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
  if v_profile.water_day_started = public.game_local_time(v_user, now())::date then
    return public.game_water_today_json(v_user) || jsonb_build_object('ok', false, 'error', 'closed');
  end if;
  v_day := public.game_local_time(v_user, now())::date - 1;

  select cups into v_cups from public.game_water_days where user_id = v_user and day = v_day for update;
  if coalesce(cardinality(v_cups), 0) = 0 then
    return public.game_water_today_json(v_user) || jsonb_build_object('ok', false, 'error', 'empty');
  end if;

  update public.game_water_days
  set ml = greatest(0, ml - v_cups[cardinality(v_cups)]),
      cups = v_cups[1:cardinality(v_cups) - 1],
      updated_at = now()
  where user_id = v_user and day = v_day;

  perform public.game_water_settle(v_user, v_day);
  return public.game_water_today_json(v_user);
end;
$$;

-- "Começar o novo dia": fecha ontem e para de perguntar hoje.
create function public.game_water_start_day()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
begin
  update public.game_profiles
  set water_day_started = public.game_local_time(v_user, now())::date, updated_at = now()
  where user_id = v_user and enabled;
  if not found then return jsonb_build_object('ok', false, 'error', 'disabled'); end if;
  return public.game_water_today_json(v_user);
end;
$$;

revoke execute on function public.game_water_today_json(uuid) from public, anon, authenticated;
revoke execute on function public.game_water_drink_yesterday() from public, anon;
revoke execute on function public.game_water_undo_yesterday() from public, anon;
revoke execute on function public.game_water_start_day() from public, anon;
grant execute on function public.game_water_drink_yesterday() to authenticated;
grant execute on function public.game_water_undo_yesterday() to authenticated;
grant execute on function public.game_water_start_day() to authenticated;
