-- Ordenação da visualização "Todas" da aba Tarefas do projeto (mesmo formato
-- do `sort` das visualizações salvas). Null = padrão (prazo, crescente).
alter table public.projects add column all_tasks_sort jsonb;
