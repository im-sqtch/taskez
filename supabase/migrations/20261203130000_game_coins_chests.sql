-- Modo game: task coins, baús e equipamento medieval.
--
-- - Task coins (TC) são a moeda da loja (o XP volta a ser só nível). Vêm só
--   dos baús.
-- - Tarefa concluída no prazo sorteia um baú (ou nada) uma única vez na vida
--   da tarefa; quanto maior a prioridade, mais chance de baú e de baú raro.
--   Depois de 15 baús sem místico, o próximo é místico. A cada 7 dias de
--   sequência vem um baú raro. Desmarcar a tarefa remove o baú se ainda não
--   foi aberto.
-- - Itens: catálogo em game_items (mesmos códigos de src/lib/gameItems.ts).
--   Lendários só saem de baú. Itens repetidos podem ser desmontados por 10%
--   do valor. Equipamento (arma, escudo, elmo, armadura) aparece no
--   companheiro e soma "poder".

-- ============================================================
-- Catálogo
-- ============================================================

create table public.game_items (
  code text primary key,
  -- weapon | shield | helmet | armor | relic | utility | consumable |
  -- companion | accessory | palette | sound
  category text not null,
  rarity text not null check (rarity in ('common', 'rare', 'mystic', 'legendary')),
  -- Preço na loja em TC (null: só sai de baú).
  price integer check (price > 0),
  -- Valor de referência (base do desmonte).
  value integer not null check (value > 0),
  power integer not null default 0
);

alter table public.game_items enable row level security;
create policy "game_items: todos veem" on public.game_items for select using (true);
revoke insert, update, delete on public.game_items from anon, authenticated;

insert into public.game_items (code, category, rarity, price, value, power) values
  ('weapon:oak_club', 'weapon', 'common', 40, 40, 5),
  ('weapon:apprentice_staff', 'weapon', 'common', 50, 50, 6),
  ('weapon:woodcutter_axe', 'weapon', 'common', 55, 55, 7),
  ('weapon:short_sword', 'weapon', 'common', 60, 60, 8),
  ('weapon:silver_dagger', 'weapon', 'rare', 150, 150, 15),
  ('weapon:guard_spear', 'weapon', 'rare', 170, 170, 17),
  ('weapon:knight_sword', 'weapon', 'rare', 220, 220, 22),
  ('weapon:war_hammer', 'weapon', 'mystic', 450, 450, 40),
  ('weapon:arcane_staff', 'weapon', 'mystic', 520, 520, 45),
  ('weapon:rune_blade', 'weapon', 'legendary', null, 1500, 90),
  ('shield:wooden', 'shield', 'common', 40, 40, 5),
  ('shield:iron', 'shield', 'rare', 170, 170, 17),
  ('shield:tower', 'shield', 'mystic', 480, 480, 40),
  ('shield:griffin', 'shield', 'legendary', null, 1500, 85),
  ('helmet:leather_hood', 'helmet', 'common', 45, 45, 5),
  ('helmet:iron', 'helmet', 'rare', 160, 160, 16),
  ('helmet:horned', 'helmet', 'mystic', 420, 420, 38),
  ('helmet:ancient_crown', 'helmet', 'legendary', null, 1500, 80),
  ('armor:leather', 'armor', 'common', 60, 60, 7),
  ('armor:mage_robe', 'armor', 'rare', 190, 190, 18),
  ('armor:chainmail', 'armor', 'rare', 200, 200, 20),
  ('armor:plate', 'armor', 'mystic', 550, 550, 48),
  ('armor:scale', 'armor', 'legendary', null, 1500, 95),
  ('relic:travel_boots', 'relic', 'common', 50, 50, 0),
  ('relic:copper_ring', 'relic', 'common', 45, 45, 0),
  ('relic:moon_amulet', 'relic', 'rare', 180, 180, 0),
  ('relic:explorer_cloak', 'relic', 'mystic', 400, 400, 0),
  ('relic:dragon_egg', 'relic', 'legendary', null, 2000, 0),
  ('utility:backpack', 'utility', 'common', 80, 80, 0),
  ('utility:wisdom_potion', 'utility', 'rare', 100, 100, 0),
  ('utility:luck_rune', 'utility', 'rare', 120, 120, 0),
  ('utility:hourglass', 'utility', 'mystic', 300, 300, 0),
  ('utility:golden_key', 'utility', 'mystic', 350, 350, 0),
  ('freeze', 'consumable', 'common', 75, 75, 0),
  ('companion:lume', 'companion', 'rare', 120, 120, 0),
  ('companion:coral', 'companion', 'rare', 120, 120, 0),
  ('accessory:glasses', 'accessory', 'common', 50, 50, 0),
  ('accessory:mustache', 'accessory', 'common', 40, 40, 0),
  ('accessory:brooch', 'accessory', 'rare', 60, 60, 0),
  ('palette:dungeon', 'palette', 'rare', 150, 150, 0),
  ('palette:ocean', 'palette', 'rare', 100, 100, 0),
  ('sound:bell', 'sound', 'common', 60, 60, 0),
  ('sound:arcade', 'sound', 'common', 60, 60, 0);

-- ============================================================
-- Perfil, inventário e baús
-- ============================================================

alter table public.game_profiles
  add column coins integer not null default 0 check (coins >= 0),
  add column chests_since_mystic integer not null default 0,
  add column equip_weapon text references public.game_items (code),
  add column equip_shield text references public.game_items (code),
  add column equip_helmet text references public.game_items (code),
  add column equip_armor text references public.game_items (code);

create table public.game_inventory (
  user_id uuid not null references public.profiles (id) on delete cascade,
  item text not null references public.game_items (code),
  quantity integer not null default 1 check (quantity >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, item)
);

alter table public.game_inventory enable row level security;
create policy "game_inventory: dono vê" on public.game_inventory for select using (user_id = auth.uid());
revoke insert, update, delete on public.game_inventory from anon, authenticated;

-- O que já tinha sido comprado com XP vira inventário.
insert into public.game_inventory (user_id, item, quantity)
select user_id, item, count(*) from public.game_purchases
where item <> 'freeze'
group by user_id, item
on conflict do nothing;

create table public.game_chests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  rarity text not null check (rarity in ('common', 'rare', 'mystic', 'legendary')),
  source text not null,
  source_key text not null unique,
  created_at timestamptz not null default now(),
  opened_at timestamptz,
  -- O que saiu: {"coins": 12, "item": "weapon:short_sword"}.
  contents jsonb
);

create index game_chests_user_idx on public.game_chests (user_id, opened_at);

alter table public.game_chests enable row level security;
create policy "game_chests: dono vê" on public.game_chests for select using (user_id = auth.uid());
revoke insert, update, delete on public.game_chests from anon, authenticated;

-- Cada tarefa sorteia uma vez só (com ou sem baú), para desmarcar e marcar
-- de novo não virar uma roleta.
create table public.game_chest_rolls (
  source_key text primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  rarity text,
  created_at timestamptz not null default now()
);

alter table public.game_chest_rolls enable row level security;
revoke insert, update, delete, select on public.game_chest_rolls from anon, authenticated;

alter publication supabase_realtime add table public.game_chests;
alter publication supabase_realtime add table public.game_inventory;

-- ============================================================
-- Sorteio de baús
-- ============================================================

-- Raridade sorteada por prioridade (null: sem baú). p_roll de 0 a 100.
create function public.game_chest_rarity(p_priority text, p_roll numeric)
returns text
language sql
immutable
as $$
  select case p_priority
    when 'low' then case when p_roll < 50 then null when p_roll < 90 then 'common' when p_roll < 99 then 'rare' else 'mystic' end
    when 'medium' then case when p_roll < 35 then null when p_roll < 80 then 'common' when p_roll < 95 then 'rare' when p_roll < 99.5 then 'mystic' else 'legendary' end
    when 'high' then case when p_roll < 20 then null when p_roll < 65 then 'common' when p_roll < 90 then 'rare' when p_roll < 98.5 then 'mystic' else 'legendary' end
    when 'urgent' then case when p_roll < 10 then null when p_roll < 45 then 'common' when p_roll < 80 then 'rare' when p_roll < 96 then 'mystic' else 'legendary' end
  end
$$;

create function public.game_grant_chest(p_user uuid, p_rarity text, p_source text, p_key text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rarity text := p_rarity;
  v_pity integer;
begin
  select chests_since_mystic into v_pity from public.game_profiles where user_id = p_user for update;
  if not found then return; end if;
  -- Garantia contra azar: depois de 15 baús sem místico, vem um místico.
  if v_rarity in ('common', 'rare') and v_pity >= 15 then v_rarity := 'mystic'; end if;
  insert into public.game_chests (user_id, rarity, source, source_key) values (p_user, v_rarity, p_source, p_key)
  on conflict (source_key) do nothing;
  if not found then return; end if;
  update public.game_profiles
  set chests_since_mystic = case when v_rarity in ('mystic', 'legendary') then 0 else chests_since_mystic + 1 end
  where user_id = p_user;
end;
$$;

create function public.game_roll_chest(p_user uuid, p_key text, p_priority text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rarity text;
begin
  if exists (select 1 from public.game_chest_rolls where source_key = p_key) then return; end if;
  v_rarity := public.game_chest_rarity(p_priority, (random() * 100)::numeric);
  insert into public.game_chest_rolls (source_key, user_id, rarity) values (p_key, p_user, v_rarity);
  if v_rarity is not null then
    perform public.game_grant_chest(p_user, v_rarity, 'task', p_key);
  end if;
end;
$$;

-- game_award: tarefa no prazo sorteia o baú.
create or replace function public.game_award(p_user uuid, p_key text, p_source text, p_entity uuid, p_amount integer, p_title text, p_detail text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_xp integer;
  v_new integer;
begin
  if p_user is null or p_amount <= 0 then return; end if;
  select xp into v_xp from public.game_profiles where user_id = p_user and enabled for update;
  if not found then return; end if;
  if exists (select 1 from public.game_xp_events where source_key = p_key) then return; end if;

  v_new := least(v_xp + p_amount, public.game_level_floor(public.game_level_for_xp(v_xp) + 2) - 1);
  if v_new <= v_xp then return; end if;

  insert into public.game_xp_events (user_id, source, source_key, entity_id, amount, title, detail)
  values (p_user, p_source, p_key, p_entity, v_new - v_xp, left(p_title, 200), p_detail);
  update public.game_profiles set xp = v_new, updated_at = now() where user_id = p_user;

  if p_source in ('task', 'subtask') then
    perform public.game_touch_streak(p_user, now());
  end if;
  if p_source = 'task' then
    perform public.game_roll_chest(p_user, p_key, p_detail);
  end if;
  perform public.game_check_achievements(p_user);
end;
$$;

-- Desmarcar: devolve o XP e remove o baú ainda fechado.
create or replace function public.game_revoke(p_key text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid;
  v_amount integer;
begin
  delete from public.game_chests where source_key = p_key and opened_at is null;
  delete from public.game_xp_events where source_key = p_key returning user_id, amount into v_user, v_amount;
  if v_user is null then return; end if;
  update public.game_profiles set xp = greatest(0, xp - v_amount), updated_at = now() where user_id = v_user;
end;
$$;

-- Sequência: a cada 7 dias seguidos, um baú raro.
create or replace function public.game_touch_streak(p_user uuid, p_at timestamptz)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_day date := public.game_local_time(p_user, p_at)::date;
  v_profile public.game_profiles%rowtype;
  v_gap integer;
  v_current integer;
  v_freezes integer;
begin
  select * into v_profile from public.game_profiles where user_id = p_user for update;
  if not found then return; end if;
  if v_profile.streak_last_day is not null and v_day <= v_profile.streak_last_day then return; end if;

  v_freezes := v_profile.streak_freezes;
  if v_profile.streak_last_day is null then
    v_current := 1;
  else
    v_gap := v_day - v_profile.streak_last_day - 1;
    if v_gap = 0 then
      v_current := v_profile.streak_current + 1;
    elsif v_gap <= v_freezes then
      v_freezes := v_freezes - v_gap;
      v_current := v_profile.streak_current + 1;
    else
      v_current := 1;
    end if;
  end if;

  if v_current % 7 = 0 and v_freezes < 2 then
    v_freezes := v_freezes + 1;
  end if;

  update public.game_profiles
  set streak_current = v_current,
      streak_best = greatest(streak_best, v_current),
      streak_last_day = v_day,
      streak_freezes = v_freezes,
      updated_at = now()
  where user_id = p_user;

  if v_current % 7 = 0 then
    perform public.game_grant_chest(p_user, 'rare', 'streak', 'streak:' || p_user || ':' || v_day);
  end if;
end;
$$;

-- ============================================================
-- Abrir baú, desmontar, equipar, comprar
-- ============================================================

create function public.game_add_item(p_user uuid, p_item text)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.game_inventory (user_id, item, quantity) values (p_user, p_item, 1)
  on conflict (user_id, item) do update set quantity = game_inventory.quantity + 1, updated_at = now()
$$;

create function public.game_open_chest(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_chest public.game_chests%rowtype;
  v_coins integer;
  v_item text;
  v_contents jsonb;
begin
  select * into v_chest from public.game_chests where id = p_id and user_id = v_user and opened_at is null for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'unknown'); end if;

  v_coins := case v_chest.rarity
    when 'common' then 5 + floor(random() * 11)
    when 'rare' then 20 + floor(random() * 21)
    when 'mystic' then 60 + floor(random() * 41)
    else 150 + floor(random() * 101)
  end;

  -- Raro: 25% de chance de item comum. Místico: item raro. Lendário: item lendário.
  if v_chest.rarity = 'common' or (v_chest.rarity = 'rare' and random() >= 0.25) then
    v_item := null;
  else
    select code into v_item from public.game_items
    where category in ('weapon', 'shield', 'helmet', 'armor', 'relic', 'utility')
      and rarity = case v_chest.rarity when 'rare' then 'common' when 'mystic' then 'rare' else 'legendary' end
    order by random() limit 1;
  end if;

  if v_item is not null then perform public.game_add_item(v_user, v_item); end if;
  update public.game_profiles set coins = coins + v_coins, updated_at = now() where user_id = v_user;
  v_contents := jsonb_build_object('coins', v_coins, 'item', v_item);
  update public.game_chests set opened_at = now(), contents = v_contents where id = p_id;
  return jsonb_build_object('ok', true, 'rarity', v_chest.rarity, 'coins', v_coins, 'item', v_item);
end;
$$;

-- Repetido vira 10% do valor em TC (sempre sobra um).
create function public.game_dismantle(p_item text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_coins integer;
begin
  update public.game_inventory set quantity = quantity - 1, updated_at = now()
  where user_id = v_user and item = p_item and quantity >= 2;
  if not found then return jsonb_build_object('ok', false, 'error', 'not_duplicate'); end if;
  select greatest(1, round(value * 0.1))::integer into v_coins from public.game_items where code = p_item;
  update public.game_profiles set coins = coins + v_coins, updated_at = now() where user_id = v_user;
  return jsonb_build_object('ok', true, 'coins', v_coins);
end;
$$;

create function public.game_equip(p_slot text, p_item text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
begin
  if p_slot not in ('weapon', 'shield', 'helmet', 'armor') then
    return jsonb_build_object('ok', false, 'error', 'unknown');
  end if;
  if p_item is not null and not exists (
    select 1 from public.game_inventory i join public.game_items g on g.code = i.item
    where i.user_id = v_user and i.item = p_item and i.quantity > 0 and g.category = p_slot
  ) then
    return jsonb_build_object('ok', false, 'error', 'not_owned');
  end if;
  update public.game_profiles
  set equip_weapon = case when p_slot = 'weapon' then p_item else equip_weapon end,
      equip_shield = case when p_slot = 'shield' then p_item else equip_shield end,
      equip_helmet = case when p_slot = 'helmet' then p_item else equip_helmet end,
      equip_armor = case when p_slot = 'armor' then p_item else equip_armor end,
      updated_at = now()
  where user_id = v_user;
  return jsonb_build_object('ok', true);
end;
$$;

-- Ofertas do dia: 3 itens da loja com 30% de desconto, sorteados por
-- jogador e por dia (estável ao longo do dia).
create function public.game_daily_offers(p_user uuid, p_day date)
returns table (item text, price integer)
language sql
stable
security definer
set search_path = public
as $$
  select g.code, ceil(g.price * 0.7)::integer
  from public.game_items g
  where g.price is not null
    and (g.category = 'consumable' or not exists (
      select 1 from public.game_inventory i where i.user_id = p_user and i.item = g.code and i.quantity > 0
    ))
  order by md5(g.code || p_user::text || p_day::text)
  limit 3
$$;

create function public.game_today_offers()
returns table (item text, price integer)
language sql
stable
security definer
set search_path = public
as $$
  select * from public.game_daily_offers(auth.uid(), public.game_local_time(auth.uid(), now())::date)
$$;

-- Comprar com TC (o XP não é mais gasto).
create or replace function public.game_buy(p_item text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_price integer;
  v_offer integer;
  v_category text;
  v_profile public.game_profiles%rowtype;
begin
  select price, category into v_price, v_category from public.game_items where code = p_item;
  if v_user is null or v_price is null then
    return jsonb_build_object('ok', false, 'error', 'unknown');
  end if;
  select price into v_offer from public.game_today_offers() where item = p_item;
  v_price := coalesce(v_offer, v_price);

  select * into v_profile from public.game_profiles where user_id = v_user and enabled for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'unknown');
  end if;
  if v_category <> 'consumable' and exists (select 1 from public.game_inventory where user_id = v_user and item = p_item and quantity > 0) then
    return jsonb_build_object('ok', false, 'error', 'owned');
  end if;
  if p_item = 'freeze' and v_profile.streak_freezes >= 5 then
    return jsonb_build_object('ok', false, 'error', 'max_freezes');
  end if;
  if v_profile.coins < v_price then
    return jsonb_build_object('ok', false, 'error', 'insufficient');
  end if;

  insert into public.game_purchases (user_id, item, price) values (v_user, p_item, v_price);
  if p_item <> 'freeze' then perform public.game_add_item(v_user, p_item); end if;
  update public.game_profiles
  set coins = coins - v_price,
      streak_freezes = streak_freezes + case when p_item = 'freeze' then 1 else 0 end,
      updated_at = now()
  where user_id = v_user;
  return jsonb_build_object('ok', true, 'coins', v_profile.coins - v_price);
end;
$$;

-- Posse dos cosméticos agora vem do inventário.
create or replace function public.game_owns(p_user uuid, p_item text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.game_inventory where user_id = p_user and item = p_item and quantity > 0)
$$;

drop function public.game_item_price(text);

revoke execute on function public.game_chest_rarity(text, numeric) from public, anon, authenticated;
revoke execute on function public.game_grant_chest(uuid, text, text, text) from public, anon, authenticated;
revoke execute on function public.game_roll_chest(uuid, text, text) from public, anon, authenticated;
revoke execute on function public.game_add_item(uuid, text) from public, anon, authenticated;
revoke execute on function public.game_daily_offers(uuid, date) from public, anon, authenticated;
revoke execute on function public.game_award(uuid, text, text, uuid, integer, text, text) from public, anon, authenticated;
revoke execute on function public.game_touch_streak(uuid, timestamptz) from public, anon, authenticated;
revoke execute on function public.game_revoke(text) from public, anon, authenticated;
revoke execute on function public.game_owns(uuid, text) from public, anon, authenticated;
revoke execute on function public.game_open_chest(uuid) from public, anon;
revoke execute on function public.game_dismantle(text) from public, anon;
revoke execute on function public.game_equip(text, text) from public, anon;
revoke execute on function public.game_today_offers() from public, anon;
revoke execute on function public.game_buy(text) from public, anon;
grant execute on function public.game_open_chest(uuid) to authenticated;
grant execute on function public.game_dismantle(text) to authenticated;
grant execute on function public.game_equip(text, text) to authenticated;
grant execute on function public.game_today_offers() to authenticated;
grant execute on function public.game_buy(text) to authenticated;
