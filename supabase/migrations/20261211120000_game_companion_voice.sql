-- Modo game: "voz do dia" do companheiro, escrita pela IA (Gemini) pela Edge
-- Function companion-voice. Uma linha por pessoa e por dia, com as variações
-- das falas (só modelos com marcadores, sem dados das tarefas) e quantas
-- gerações já foram tentadas no dia. Só a função (service role) escreve.

create table public.game_companion_voice (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  avatar text not null,
  lines jsonb not null default '{}'::jsonb,
  attempts integer not null default 0 check (attempts >= 0),
  created_at timestamptz not null default now(),
  primary key (user_id, day)
);

alter table public.game_companion_voice enable row level security;

create policy "game_companion_voice_select_own" on public.game_companion_voice
  for select using (user_id = auth.uid());
