-- Modo game: novas paletas do tema game à venda na loja.
-- Escuras: Moonlight, Floresta à noite, Espaço sideral, Sonhos e Laboratório do
-- alquimista. Claras e relaxantes: Jardim lo-fi e Lar do dragão.
-- A coluna palette não tem lista fixa: o gatilho game_check_equipped só
-- confere se a paleta foi comprada.

insert into public.game_items (code, category, rarity, price, value, power) values
  ('palette:moonlight', 'palette', 'rare', 150, 150, 0),
  ('palette:night_forest', 'palette', 'rare', 150, 150, 0),
  ('palette:space', 'palette', 'mystic', 250, 250, 0),
  ('palette:dreams', 'palette', 'rare', 150, 150, 0),
  ('palette:lofi_garden', 'palette', 'rare', 120, 120, 0),
  ('palette:dragon_lair', 'palette', 'mystic', 250, 250, 0),
  ('palette:alchemist_lab', 'palette', 'mystic', 250, 250, 0);
