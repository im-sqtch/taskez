-- Modo game: novas chances de baú e de item dentro do baú.
--
-- Baú por prioridade (nada / comum / raro / místico / lendário):
--   baixa    35 / 55 /  9 /  1   / 0
--   média    20 / 60 / 15 /  4,5 / 0,5   (também a meta de água)
--   alta     10 / 55 / 25 /  8,5 / 1,5
--   urgente   0 / 45 / 35 / 16   / 4
--
-- Item dentro do baú (as moedas não mudam):
--   comum     5% de item comum
--   raro     25% de item comum
--   místico  50% de item raro
--   lendário sempre um item: 50% místico, 50% lendário

create or replace function public.game_chest_rarity(p_priority text, p_roll numeric)
returns text
language sql
immutable
as $$
  select case p_priority
    when 'low' then case when p_roll < 35 then null when p_roll < 90 then 'common' when p_roll < 99 then 'rare' else 'mystic' end
    when 'medium' then case when p_roll < 20 then null when p_roll < 80 then 'common' when p_roll < 95 then 'rare' when p_roll < 99.5 then 'mystic' else 'legendary' end
    when 'high' then case when p_roll < 10 then null when p_roll < 65 then 'common' when p_roll < 90 then 'rare' when p_roll < 98.5 then 'mystic' else 'legendary' end
    when 'urgent' then case when p_roll < 45 then 'common' when p_roll < 80 then 'rare' when p_roll < 96 then 'mystic' else 'legendary' end
  end
$$;

create or replace function public.game_open_chest(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_chest public.game_chests%rowtype;
  v_coins integer;
  v_item_rarity text;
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

  v_item_rarity := case v_chest.rarity
    when 'common' then case when random() < 0.05 then 'common' end
    when 'rare' then case when random() < 0.25 then 'common' end
    when 'mystic' then case when random() < 0.5 then 'rare' end
    else case when random() < 0.5 then 'mystic' else 'legendary' end
  end;

  if v_item_rarity is not null then
    select code into v_item from public.game_items
    where category in ('weapon', 'shield', 'helmet', 'armor', 'relic', 'utility')
      and rarity = v_item_rarity
    order by random() limit 1;
  end if;

  if v_item is not null then perform public.game_add_item(v_user, v_item); end if;
  update public.game_profiles set coins = coins + v_coins, updated_at = now() where user_id = v_user;
  v_contents := jsonb_build_object('coins', v_coins, 'item', v_item);
  update public.game_chests set opened_at = now(), contents = v_contents where id = p_id;
  return jsonb_build_object('ok', true, 'rarity', v_chest.rarity, 'coins', v_coins, 'item', v_item);
end;
$$;

revoke execute on function public.game_chest_rarity(text, numeric) from public, anon, authenticated;
revoke execute on function public.game_open_chest(uuid) from public, anon;
grant execute on function public.game_open_chest(uuid) to authenticated;
