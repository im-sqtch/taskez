-- Modo game, Etapa 5: loja. A moeda é o próprio XP: comprar desconta do XP
-- total, e o nível (que sai do XP) pode descer.
--
-- Catálogo (mesmos códigos e preços de src/lib/gameShop.ts):
-- companheiros extras, acessórios do companheiro, paletas do tema game,
-- pacotes de som e congelamentos de sequência (consumíveis).

alter table public.game_profiles
  add column accessory text,
  add column palette text not null default 'forest',
  add column sound_pack text not null default 'classic';

alter table public.game_profiles drop constraint game_profiles_avatar_check;
alter table public.game_profiles
  add constraint game_profiles_avatar_check check (avatar in ('musgo', 'brasa', 'ferro', 'broto', 'lume', 'coral'));

create table public.game_purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  item text not null,
  price integer not null check (price > 0),
  created_at timestamptz not null default now()
);

create index game_purchases_user_idx on public.game_purchases (user_id, item);

alter table public.game_purchases enable row level security;

create policy "game_purchases: dono vê" on public.game_purchases
  for select using (user_id = auth.uid());

revoke insert, update, delete on public.game_purchases from anon, authenticated;

-- Preço de cada item (null: não existe).
create function public.game_item_price(p_item text)
returns integer
language sql
immutable
as $$
  select case p_item
    when 'companion:lume' then 400
    when 'companion:coral' then 400
    when 'accessory:glasses' then 150
    when 'accessory:mustache' then 120
    when 'accessory:brooch' then 200
    when 'palette:dungeon' then 500
    when 'palette:ocean' then 350
    when 'sound:bell' then 200
    when 'sound:arcade' then 200
    when 'freeze' then 250
  end
$$;

create function public.game_owns(p_user uuid, p_item text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.game_purchases where user_id = p_user and item = p_item)
$$;

-- Compra: confere preço, saldo e posse, desconta o XP e registra.
create function public.game_buy(p_item text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_price integer := public.game_item_price(p_item);
  v_profile public.game_profiles%rowtype;
begin
  if v_user is null or v_price is null then
    return jsonb_build_object('ok', false, 'error', 'unknown');
  end if;
  select * into v_profile from public.game_profiles where user_id = v_user and enabled for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'unknown');
  end if;
  if p_item <> 'freeze' and public.game_owns(v_user, p_item) then
    return jsonb_build_object('ok', false, 'error', 'owned');
  end if;
  if p_item = 'freeze' and v_profile.streak_freezes >= 5 then
    return jsonb_build_object('ok', false, 'error', 'max_freezes');
  end if;
  if v_profile.xp < v_price then
    return jsonb_build_object('ok', false, 'error', 'insufficient');
  end if;

  insert into public.game_purchases (user_id, item, price) values (v_user, p_item, v_price);
  update public.game_profiles
  set xp = xp - v_price,
      streak_freezes = streak_freezes + case when p_item = 'freeze' then 1 else 0 end,
      updated_at = now()
  where user_id = v_user;
  return jsonb_build_object('ok', true, 'xp', v_profile.xp - v_price);
end;
$$;

revoke execute on function public.game_buy(text) from public, anon;
grant execute on function public.game_buy(text) to authenticated;
revoke execute on function public.game_owns(uuid, text) from public, anon, authenticated;

-- Só dá para usar o que é grátis ou foi comprado.
create function public.game_check_equipped()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.avatar in ('lume', 'coral') and not public.game_owns(new.user_id, 'companion:' || new.avatar) then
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

create trigger game_profiles_check_equipped
  before update of avatar, accessory, palette, sound_pack on public.game_profiles
  for each row execute function public.game_check_equipped();

grant update (enabled, sound_enabled, avatar, companion_auto, accessory, palette, sound_pack) on public.game_profiles to authenticated;
