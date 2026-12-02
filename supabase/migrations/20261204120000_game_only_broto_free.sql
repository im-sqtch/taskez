-- Modo game: só o Broto é grátis. Musgo, Brasa e Ferro passam a ser
-- vendidos na loja (como Lume e Coral). Quem usa um companheiro que não
-- comprou volta para o Broto.

insert into public.game_items (code, category, rarity, price, value, power) values
  ('companion:musgo', 'companion', 'common', 100, 100, 0),
  ('companion:brasa', 'companion', 'common', 100, 100, 0),
  ('companion:ferro', 'companion', 'common', 100, 100, 0);

alter table public.game_profiles alter column avatar set default 'broto';

update public.game_profiles p
set avatar = 'broto'
where avatar <> 'broto' and not public.game_owns(p.user_id, 'companion:' || p.avatar);

create or replace function public.game_check_equipped()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.avatar <> 'broto' and not public.game_owns(new.user_id, 'companion:' || new.avatar) then
    raise exception 'Companheiro não comprado' using errcode = 'check_violation';
  end if;
  if new.accessory is not null and not public.game_owns(new.user_id, 'accessory:' || new.accessory) then
    raise exception 'Acessório não comprado' using errcode = 'check_violation';
  end if;
  if new.palette <> 'forest' and not public.game_owns(new.user_id, 'palette:' || new.palette) then
    raise exception 'Paleta não comprada' using errcode = 'check_violation';
  end if;
  if new.sound_pack <> 'classic' and not public.game_owns(new.user_id, 'sound:' || new.sound_pack) then
    raise exception 'Pacote de som não comprado' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
