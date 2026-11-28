-- Visualizações salvas da aba Tarefas do projeto (filtros e ordenação, como
-- no Notion). Ficam no próprio projeto, compartilhadas com os membros.
alter table public.projects add column task_views jsonb not null default '[]'::jsonb;
