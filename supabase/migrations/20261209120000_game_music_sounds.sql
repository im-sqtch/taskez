-- Modo game: novos pacotes de som e músicas do modo foco à venda na loja.
-- As músicas (categoria music) não equipam nada no perfil: quem compra passa
-- a ver a faixa na lista de músicas do foco. Não saem de baú (o baú só
-- sorteia equipamento, relíquias e utilidades).

insert into public.game_items (code, category, rarity, price, value, power) values
  ('sound:marimba', 'sound', 'common', 60, 60, 0),
  ('sound:echo', 'sound', 'common', 70, 70, 0),
  ('sound:harp', 'sound', 'rare', 110, 110, 0),
  ('sound:space', 'sound', 'rare', 120, 120, 0),
  ('music:brushstrokes-and-rain', 'music', 'common', 80, 80, 0),
  ('music:sunrise-stretch-flow', 'music', 'common', 80, 80, 0),
  ('music:porchlight-golden-hour', 'music', 'common', 80, 80, 0),
  ('music:sunset-offbeat', 'music', 'common', 80, 80, 0),
  ('music:fireplace-loop', 'music', 'common', 80, 80, 0),
  ('music:winter-turntable', 'music', 'common', 80, 80, 0),
  ('music:moon-through-bamboo', 'music', 'common', 80, 80, 0),
  ('music:deep-space-loop', 'music', 'common', 80, 80, 0),
  ('music:rain-on-the-boulevard', 'music', 'rare', 150, 150, 0),
  ('music:saxophone-in-the-rain', 'music', 'rare', 150, 150, 0),
  ('music:temple-at-dawn', 'music', 'rare', 150, 150, 0),
  ('music:rain-off-the-neon-signs', 'music', 'rare', 150, 150, 0),
  ('music:elevator-to-the-moon', 'music', 'rare', 150, 150, 0),
  ('music:basement-groove-86', 'music', 'rare', 150, 150, 0),
  ('music:cafe-da-tarde', 'music', 'mystic', 300, 300, 0),
  ('music:pixel-quest-save-point', 'music', 'mystic', 300, 300, 0);
