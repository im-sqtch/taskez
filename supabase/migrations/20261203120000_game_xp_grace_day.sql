-- Modo game: tolerância para marcar a conclusão. A tarefa feita no dia do
-- prazo, mas marcada só no dia seguinte, ainda dá XP: vale até a meia-noite
-- do dia seguinte ao prazo (no fuso do perfil), com ou sem horário marcado.
create or replace function public.game_on_time(p_due timestamptz, p_due_time text, p_user uuid, p_at timestamptz)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select p_at < (
    ((p_due at time zone 'UTC')::date + 2)::timestamp
    - make_interval(hours => public.profile_utc_offset_hours((select timezone from public.profiles where id = p_user)))
  ) at time zone 'UTC'
$$;
