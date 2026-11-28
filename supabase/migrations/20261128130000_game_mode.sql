-- Modo game (escondido): XP e níveis por conta. Só existe para quem o ativa
-- com o código secreto; contatos, workspaces e colegas não são afetados.
--
-- Regras (as mesmas de src/lib/game.ts):
-- - XP pela prioridade: baixa 10, média 25, alta 50, urgente 100. Só ganha
--   quem concluir dentro do prazo, e só tarefas com prazo dão XP. Concluir
--   "sem cumprir" (X vermelho) não dá XP.
-- - Subtarefa: metade do XP da tarefa (mesmo prazo). Projeto concluído no
--   prazo: 100. Sessão de foco completa (5 min ou mais): 5.
-- - Desmarcar devolve o XP. Cada ganho fica registrado em game_xp_events, e a
--   devolução apaga o registro e desconta exatamente o que foi ganho.
-- - Nível 1 -> 2 custa 100 XP e cada nível seguinte custa 10% a mais. Um ganho
--   sobe no máximo um nível: o XP para 1 abaixo do nível seguinte.
-- - O nível nunca é guardado: sai sempre do XP total.

create table public.game_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  enabled boolean not null default true,
  xp integer not null default 0 check (xp >= 0),
  activated_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.game_profiles enable row level security;

create policy "game_profiles: dono vê" on public.game_profiles
  for select using (user_id = auth.uid());
create policy "game_profiles: dono atualiza" on public.game_profiles
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Pelo app só dá para ligar e desligar; XP só muda pelas funções abaixo.
revoke insert, update, delete on public.game_profiles from anon, authenticated;
grant update (enabled) on public.game_profiles to authenticated;

create table public.game_xp_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- 'task' | 'subtask' | 'project' | 'focus'
  source text not null,
  -- Identifica a conquista para não pagar duas vezes e para devolver depois
  -- (ex.: 'task:<id>', 'subtask:<task>:<sub>').
  source_key text not null unique,
  -- Tarefa, projeto ou timer de origem (para achar o que devolver).
  entity_id uuid,
  amount integer not null check (amount > 0),
  title text,
  created_at timestamptz not null default now()
);

create index game_xp_events_user_idx on public.game_xp_events (user_id, created_at desc);
create index game_xp_events_entity_idx on public.game_xp_events (entity_id);

alter table public.game_xp_events enable row level security;

create policy "game_xp_events: dono vê" on public.game_xp_events
  for select using (user_id = auth.uid());

revoke insert, update, delete on public.game_xp_events from anon, authenticated;

-- ============================================================
-- Níveis
-- ============================================================

-- XP necessário para passar de p_level para p_level + 1.
create function public.game_level_cost(p_level integer)
returns integer
language sql
immutable
as $$
  select round(100 * power(1.1::numeric, p_level - 1))::integer
$$;

-- XP total em que o nível p_level começa (nível 1 = 0).
create function public.game_level_floor(p_level integer)
returns integer
language sql
immutable
as $$
  select coalesce(sum(public.game_level_cost(l)), 0)::integer
  from generate_series(1, p_level - 1) as l
$$;

create function public.game_level_for_xp(p_xp integer)
returns integer
language plpgsql
immutable
as $$
declare
  v_level integer := 1;
  v_floor integer := 0;
begin
  loop
    exit when v_floor + public.game_level_cost(v_level) > p_xp;
    v_floor := v_floor + public.game_level_cost(v_level);
    v_level := v_level + 1;
  end loop;
  return v_level;
end;
$$;

-- O prazo vale até o horário marcado ou, sem horário, até o fim do dia, no
-- fuso do perfil (mesma conta dos lembretes, ver profile_utc_offset_hours).
create function public.game_on_time(p_due timestamptz, p_due_time text, p_user uuid, p_at timestamptz)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select p_at <= (
    ((p_due at time zone 'UTC')::date + coalesce(p_due_time, '23:59:59')::time)
    - make_interval(hours => public.profile_utc_offset_hours((select timezone from public.profiles where id = p_user)))
  ) at time zone 'UTC'
$$;

-- ============================================================
-- Ganhar e devolver XP
-- ============================================================

create function public.game_award(p_user uuid, p_key text, p_source text, p_entity uuid, p_amount integer, p_title text)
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

  insert into public.game_xp_events (user_id, source, source_key, entity_id, amount, title)
  values (p_user, p_source, p_key, p_entity, v_new - v_xp, left(p_title, 200));
  update public.game_profiles set xp = v_new, updated_at = now() where user_id = p_user;
end;
$$;

-- Devolve mesmo com o modo desligado, para o XP nunca ficar "sobrando".
create function public.game_revoke(p_key text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid;
  v_amount integer;
begin
  delete from public.game_xp_events where source_key = p_key returning user_id, amount into v_user, v_amount;
  if v_user is null then return; end if;
  update public.game_profiles set xp = greatest(0, xp - v_amount), updated_at = now() where user_id = v_user;
end;
$$;

revoke execute on function public.game_award(uuid, text, text, uuid, integer, text) from public, anon, authenticated;
revoke execute on function public.game_revoke(text) from public, anon, authenticated;
revoke execute on function public.game_on_time(timestamptz, text, uuid, timestamptz) from public, anon, authenticated;

-- ============================================================
-- Gatilhos
-- ============================================================

create function public.game_task_xp(p_priority text)
returns integer
language sql
immutable
as $$
  select case p_priority when 'low' then 10 when 'medium' then 25 when 'high' then 50 when 'urgent' then 100 else 0 end
$$;

create function public.game_on_task_change()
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
  -- Quase ninguém usa o modo: sai cedo se não há o que pagar nem devolver.
  if not exists (select 1 from public.game_profiles where user_id = v_user and enabled)
     and not exists (select 1 from public.game_xp_events where entity_id = new.id) then
    return new;
  end if;

  if v_new_ok and not v_old_ok then
    if new.due_date is not null and new.deleted_at is null
       and public.game_on_time(new.due_date, new.due_time, v_user, least(now(), coalesce(new.completed_at, now()))) then
      perform public.game_award(v_user, 'task:' || new.id, 'task', new.id, v_xp, new.title);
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
          perform public.game_award(v_user, 'subtask:' || new.id || ':' || v_sub.id, 'subtask', new.id, round(v_xp / 2.0)::integer, v_sub.title);
        end if;
      elsif v_sub.was_ok and not v_sub.now_ok then
        perform public.game_revoke('subtask:' || new.id || ':' || v_sub.id);
      end if;
    end loop;
  end if;

  return new;
end;
$$;

create trigger tasks_game_xp
  after update of status, not_fulfilled, subtasks on public.tasks
  for each row execute function public.game_on_task_change();

create function public.game_on_project_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
begin
  if not exists (select 1 from public.game_profiles where user_id = v_user and enabled)
     and not exists (select 1 from public.game_xp_events where entity_id = new.id) then
    return new;
  end if;

  if new.status = 'completed' and old.status <> 'completed' then
    if new.due_date is not null and new.deleted_at is null and public.game_on_time(new.due_date, null, v_user, now()) then
      perform public.game_award(v_user, 'project:' || new.id, 'project', new.id, 100, new.name);
    end if;
  elsif old.status = 'completed' and new.status = 'active' then
    perform public.game_revoke('project:' || new.id);
  end if;
  return new;
end;
$$;

create trigger projects_game_xp
  after update of status on public.projects
  for each row execute function public.game_on_project_change();

-- Sessão de foco: paga quando a contagem chega ao fim de verdade (o fim
-- marcado já passou), e só para timers de 5 minutos ou mais.
create function public.game_on_focus_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.running and not new.running and new.seconds_left = 0
     and old.end_at is not null and old.end_at <= now() + interval '1 minute'
     and new.total_seconds >= 300 and new.user_id = auth.uid() then
    perform public.game_award(
      new.user_id,
      'focus:' || new.id || ':' || floor(extract(epoch from old.end_at))::bigint,
      'focus', new.id, 5, new.name
    );
  end if;
  return new;
end;
$$;

create trigger focus_timers_game_xp
  after update of running on public.focus_timers
  for each row execute function public.game_on_focus_change();

revoke execute on function public.game_on_task_change() from public, anon, authenticated;
revoke execute on function public.game_on_project_change() from public, anon, authenticated;
revoke execute on function public.game_on_focus_change() from public, anon, authenticated;

-- ============================================================
-- Código secreto (comparado por hash, para não ficar no app)
-- ============================================================

create function public.game_code_ok(p_code text)
returns boolean
language sql
immutable
as $$
  select encode(sha256(convert_to(lower(btrim(coalesce(p_code, ''))), 'UTF8')), 'hex')
    = '5c9834be84655c75a8230ed5ef6e11ecfc755672e8d436eee436f23fdda243ed'
$$;

-- Devolve a pergunta de confirmação quando o código bate; senão, null.
create function public.check_invite_code(p_code text)
returns text
language sql
stable
as $$
  select case when public.game_code_ok(p_code) then 'you wanna hack n'' slash?' end
$$;

create function public.redeem_invite_code(p_code text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or not public.game_code_ok(p_code) then return false; end if;
  insert into public.game_profiles (user_id) values (auth.uid())
  on conflict (user_id) do update set enabled = true, updated_at = now();
  return true;
end;
$$;

revoke execute on function public.check_invite_code(text) from public, anon;
revoke execute on function public.redeem_invite_code(text) from public, anon;
grant execute on function public.check_invite_code(text) to authenticated;
grant execute on function public.redeem_invite_code(text) to authenticated;

alter publication supabase_realtime add table public.game_profiles;
