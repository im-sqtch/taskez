-- Modo game: nova paleta Torre do mago à venda na loja.
-- A coluna palette não tem lista fixa: o gatilho game_check_equipped só
-- confere se a paleta foi comprada.

insert into public.game_items (code, category, rarity, price, value, power) values
  ('palette:wizard_tower', 'palette', 'mystic', 250, 250, 0)
on conflict (code) do nothing;
