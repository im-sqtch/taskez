-- Modo game: nova paleta Vila do reino à venda na loja.
-- A coluna palette não tem lista fixa: o gatilho game_check_equipped só
-- confere se a paleta foi comprada.

insert into public.game_items (code, category, rarity, price, value, power) values
  ('palette:kingdom_village', 'palette', 'mystic', 250, 250, 0)
on conflict (code) do nothing;
