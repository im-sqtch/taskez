-- Modo game: sons ligados ou silenciados, salvos na conta.
alter table public.game_profiles add column sound_enabled boolean not null default true;

grant update (enabled, sound_enabled) on public.game_profiles to authenticated;
