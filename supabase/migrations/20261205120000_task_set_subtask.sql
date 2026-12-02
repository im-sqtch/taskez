-- Define o estado de uma subtarefa direto (pendente, cumprida ou não cumprida).
-- O clique no círculo passou a só alternar entre vazio e cumprida; o X vem de
-- um menu (botão direito ou segurar o dedo), sem passar pela conclusão.
-- task_toggle_subtask continua existindo para versões antigas do app.
create or replace function public.task_set_subtask(p_task_id uuid, p_subtask_id uuid, p_state text)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_subtasks jsonb;
  v_status text;
  v_done boolean := p_state in ('done', 'not_fulfilled');
  v_not_fulfilled boolean := p_state = 'not_fulfilled';
begin
  if p_state not in ('pending', 'done', 'not_fulfilled') then
    raise exception 'estado de subtarefa inválido: %', p_state;
  end if;

  select subtasks, status into v_subtasks, v_status from public.tasks where id = p_task_id for update;
  if not found then return; end if;

  select coalesce(
    jsonb_agg(
      case
        when (e ->> 'id') <> p_subtask_id::text then e
        else jsonb_set(jsonb_set(e, '{done}', to_jsonb(v_done)), '{notFulfilled}', to_jsonb(v_not_fulfilled))
      end
    ),
    '[]'::jsonb
  )
  into v_subtasks
  from jsonb_array_elements(v_subtasks) e;

  update public.tasks
  set subtasks = v_subtasks, status = public.derive_task_status(v_status, v_subtasks), updated_at = now()
  where id = p_task_id;
end;
$$;

grant execute on function public.task_set_subtask(uuid, uuid, text) to authenticated;
