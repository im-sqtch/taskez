-- Modo game: os acessórios do companheiro (óculos, bigode e broche) saem do
-- catálogo, e com isso da loja, das ofertas do dia e da coleção. Eles nunca
-- saíram de baú e ninguém tinha comprado; se alguém comprar antes desta
-- migration, a chave estrangeira do inventário faz ela falhar em vez de
-- apagar o item. A coluna game_profiles.accessory fica, sem uso.

delete from public.game_items where category = 'accessory';
