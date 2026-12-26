-- Modo game: abrir todos os baús de uma vez.
--
-- O sorteio do conteúdo sai de game_open_chest para uma função interna, usada
-- também por game_open_all_chests. As chances e as moedas não mudam.

create function public.game_roll_chest(p_rarity text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_coins integer;
  v_item_rarity text;
  v_item text;
begin
  v_coins := case p_rarity
    when 'common' then 5 + floor(random() * 11)
    when 'rare' then 20 + floor(random() * 21)
    when 'mystic' then 60 + floor(random() * 41)
    else 150 + floor(random() * 101)
  end;

  v_item_rarity := case p_rarity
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

  return jsonb_build_object('coins', v_coins, 'item', v_item);
end;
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
  v_contents jsonb;
begin
  select * into v_chest from public.game_chests where id = p_id and user_id = v_user and opened_at is null for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'unknown'); end if;

  v_contents := public.game_roll_chest(v_chest.rarity);
  if v_contents ->> 'item' is not null then perform public.game_add_item(v_user, v_contents ->> 'item'); end if;
  update public.game_profiles set coins = coins + (v_contents ->> 'coins')::integer, updated_at = now() where user_id = v_user;
  update public.game_chests set opened_at = now(), contents = v_contents where id = p_id;
  return jsonb_build_object('ok', true, 'rarity', v_chest.rarity) || v_contents;
end;
$$;

-- Abre todos os baús fechados de quem chamou, numa transação só. As moedas
-- entram no perfil de uma vez, para o app mostrar um único aviso com o total.
-- "items" traz um código por item ganho (repetidos aparecem mais de uma vez).
create function public.game_open_all_chests()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_chest public.game_chests%rowtype;
  v_contents jsonb;
  v_count integer := 0;
  v_coins integer := 0;
  v_items jsonb := '[]'::jsonb;
begin
  for v_chest in
    select * from public.game_chests where user_id = v_user and opened_at is null order by created_at, id for update
  loop
    v_contents := public.game_roll_chest(v_chest.rarity);
    v_count := v_count + 1;
    v_coins := v_coins + (v_contents ->> 'coins')::integer;
    if v_contents ->> 'item' is not null then
      perform public.game_add_item(v_user, v_contents ->> 'item');
      v_items := v_items || jsonb_build_array(v_contents ->> 'item');
    end if;
    update public.game_chests set opened_at = now(), contents = v_contents where id = v_chest.id;
  end loop;

  if v_count = 0 then return jsonb_build_object('ok', false, 'error', 'unknown'); end if;
  update public.game_profiles set coins = coins + v_coins, updated_at = now() where user_id = v_user;
  return jsonb_build_object('ok', true, 'count', v_count, 'coins', v_coins, 'items', v_items);
end;
$$;

revoke execute on function public.game_roll_chest(text) from public, anon, authenticated;
revoke execute on function public.game_open_all_chests() from public, anon;
grant execute on function public.game_open_all_chests() to authenticated;
