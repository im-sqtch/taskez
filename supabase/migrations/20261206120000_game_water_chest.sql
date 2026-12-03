-- Modo game: bater a meta de água sorteia um baú, com as mesmas chances de
-- uma tarefa de prioridade média (game_chest_rarity 'medium').
--
-- - O sorteio acontece uma vez por dia (game_chest_rolls, chave
--   'water:<dia>'): desfazer e beber de novo não sorteia outra vez.
-- - Desfazer e ficar abaixo da meta remove o baú se ele ainda não foi aberto
--   (game_revoke já apaga o baú fechado com a mesma chave).

create or replace function public.game_water_settle(p_user uuid, p_day date)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_met boolean;
  v_key text := 'water:' || p_day;
  v_rarity text;
  v_rolled text;
begin
  select ml >= goal_ml into v_met from public.game_water_days where user_id = p_user and day = p_day;
  if coalesce(v_met, false) then
    perform public.game_award(p_user, v_key, 'water', null, 15, 'Meta de água');
    if not exists (select 1 from public.game_chest_rolls where source_key = v_key) then
      v_rarity := public.game_chest_rarity('medium', (random() * 100)::numeric);
      insert into public.game_chest_rolls (source_key, user_id, rarity) values (v_key, p_user, v_rarity);
      if v_rarity is not null then
        perform public.game_grant_chest(p_user, v_rarity, 'water', v_key);
      end if;
    else
      -- Já sorteado hoje: devolve o baú que o desfazer tirou, se ainda não foi aberto.
      select rarity into v_rolled from public.game_chest_rolls where source_key = v_key;
      if v_rolled is not null and not exists (select 1 from public.game_chests where source_key = v_key) then
        insert into public.game_chests (user_id, rarity, source, source_key) values (p_user, v_rolled, 'water', v_key);
      end if;
    end if;
  else
    perform public.game_revoke(v_key);
  end if;
  perform public.game_water_refresh_streak(p_user);
  perform public.game_check_achievements(p_user);
end;
$$;

revoke execute on function public.game_water_settle(uuid, date) from public, anon, authenticated;
