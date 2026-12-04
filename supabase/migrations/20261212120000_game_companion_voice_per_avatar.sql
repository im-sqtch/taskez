-- Modo game: a voz do dia passa a ser guardada por companheiro. Trocar de
-- companheiro e voltar não gera as falas de novo no mesmo dia.

alter table public.game_companion_voice drop constraint game_companion_voice_pkey;
alter table public.game_companion_voice add primary key (user_id, day, avatar);
