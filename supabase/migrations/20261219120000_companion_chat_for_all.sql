-- Conversa com o companheiro (IA) liberada para todas as contas, inclusive as
-- novas. Contas em game_ai_unlimited não têm o limite diário de mensagens; a
-- tabela não tem políticas: só o servidor (service role) lê e escreve.
alter table public.game_profiles alter column ai_chat set default true;
update public.game_profiles set ai_chat = true where ai_chat = false;

create table public.game_ai_unlimited (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.game_ai_unlimited enable row level security;
