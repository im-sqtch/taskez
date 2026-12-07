-- Modo game: véu do fundo ilustrado escolhido pelo usuário (0 a 100%).
-- Nulo = cada paleta usa o próprio véu padrão. Preferência salva na conta.

alter table public.game_profiles
  add column bg_veil smallint check (bg_veil between 0 and 100);

grant update (bg_veil) on public.game_profiles to authenticated;
