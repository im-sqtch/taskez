-- Modo game: nova paleta Trem na floresta à venda na loja.
-- A coluna palette não tem lista fixa: o gatilho game_check_equipped só
-- confere se a paleta foi comprada.

insert into public.game_items (code, category, rarity, price, value, power) values
  ('palette:forest_train', 'palette', 'mystic', 250, 250, 0)
on conflict (code) do nothing;
