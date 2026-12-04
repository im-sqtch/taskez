-- Modo game: conversa livre com o companheiro, pela Edge Function
-- companion-chat (Gemini). Só abre para quem tem game_profiles.ai_chat:
-- a conversa manda as tarefas ao Gemini. A coluna não entra no grant de
-- update do cliente: só é ligada direto no banco.

alter table public.game_profiles add column ai_chat boolean not null default false;

create table public.game_companion_chat (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('user', 'companion')),
  text text not null check (char_length(text) <= 2000),
  created_at timestamptz not null default now()
);

create index game_companion_chat_user_created on public.game_companion_chat (user_id, created_at desc);

alter table public.game_companion_chat enable row level security;

-- Ler e apagar a própria conversa; só a função escreve.
create policy "game_companion_chat_select_own" on public.game_companion_chat
  for select using (user_id = auth.uid());

create policy "game_companion_chat_delete_own" on public.game_companion_chat
  for delete using (user_id = auth.uid());

grant select, delete on public.game_companion_chat to authenticated;
revoke insert, update on public.game_companion_chat from anon, authenticated;
