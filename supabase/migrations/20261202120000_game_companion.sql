-- Modo game: companheiro escolhido e se ele aparece sozinho, salvos na conta.
alter table public.game_profiles
  add column avatar text not null default 'musgo' check (avatar in ('musgo', 'brasa', 'ferro', 'broto')),
  add column companion_auto boolean not null default true;

grant update (enabled, sound_enabled, avatar, companion_auto) on public.game_profiles to authenticated;
