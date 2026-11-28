-- Data de início das tarefas. Mesmo formato de `due_date` (meia-noite UTC do
-- dia escolhido). Opcional: tarefas antigas ficam sem início.
alter table public.tasks add column start_date timestamptz;
