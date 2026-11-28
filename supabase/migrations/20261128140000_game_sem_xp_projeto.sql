-- Modo game: projeto concluído nunca dá XP. Só tarefas, subtarefas e sessões
-- de foco pagam XP (ver 20261128130000_game_mode.sql).
drop trigger if exists projects_game_xp on public.projects;
drop function if exists public.game_on_project_change();

-- Devolve qualquer XP de projeto que já tenha sido pago.
update public.game_profiles p
set xp = greatest(0, p.xp - e.total), updated_at = now()
from (
  select user_id, sum(amount) as total
  from public.game_xp_events
  where source = 'project'
  group by user_id
) e
where p.user_id = e.user_id;

delete from public.game_xp_events where source = 'project';
