-- Modo game: decoração animada do tema (plantas, trepadeiras e folhas caindo)
-- e fundo ilustrado no lugar dos quadradinhos. Preferências salvas na conta.

alter table public.game_profiles
  add column theme_effects boolean not null default true,
  add column theme_background boolean not null default false;

grant update (theme_effects, theme_background) on public.game_profiles to authenticated;
