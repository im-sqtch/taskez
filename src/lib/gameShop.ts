// Loja do modo game: o XP é a moeda. Preços e códigos iguais aos do banco
// (game_item_price em 20261202140000_game_shop.sql); quem confere saldo e
// posse é o banco (game_buy).

import { levelForXp, levelName } from './game.ts'

export type ShopCategory = 'companion' | 'accessory' | 'palette' | 'sound' | 'consumable'

export interface ShopItem {
  code: string
  category: ShopCategory
  // Valor que o item liga no perfil (modelo, acessório, paleta ou som).
  value: string
  name: string
  description: string
  price: number
}

export const SHOP_ITEMS: ShopItem[] = [
  { code: 'companion:lume', category: 'companion', value: 'lume', name: 'Lume', description: 'Mineiro de capacete com lanterna.', price: 400 },
  { code: 'companion:coral', category: 'companion', value: 'coral', name: 'Coral', description: 'Pirata de bandana vermelha.', price: 400 },
  { code: 'accessory:glasses', category: 'accessory', value: 'glasses', name: 'Óculos redondos', description: 'Para ler as tarefas com atenção.', price: 150 },
  { code: 'accessory:mustache', category: 'accessory', value: 'mustache', name: 'Bigode', description: 'Elegância instantânea.', price: 120 },
  { code: 'accessory:brooch', category: 'accessory', value: 'brooch', name: 'Broche dourado', description: 'Um brilho no peito do companheiro.', price: 200 },
  { code: 'palette:dungeon', category: 'palette', value: 'dungeon', name: 'Masmorra', description: 'Tema game escuro, à luz de tochas.', price: 500 },
  { code: 'palette:ocean', category: 'palette', value: 'ocean', name: 'Oceano', description: 'Tema game claro em tons de azul.', price: 350 },
  { code: 'sound:bell', category: 'sound', value: 'bell', name: 'Sinos', description: 'Sons suaves, como sininhos.', price: 200 },
  { code: 'sound:arcade', category: 'sound', value: 'arcade', name: 'Fliperama', description: 'Sons mais graves e encorpados.', price: 200 },
  { code: 'freeze', category: 'consumable', value: 'freeze', name: 'Congelamento', description: 'Cobre um dia perdido da sequência. Dá para guardar até 5.', price: 250 },
]

export const SHOP_CATEGORY_LABELS: Record<ShopCategory, string> = {
  companion: 'Companheiros',
  accessory: 'Acessórios',
  palette: 'Paletas do tema',
  sound: 'Sons',
  consumable: 'Itens',
}

export const MAX_FREEZES = 5

export type GamePalette = 'forest' | 'dungeon' | 'ocean'
export type SoundPack = 'classic' | 'bell' | 'arcade'

export function isGamePalette(value: unknown): value is GamePalette {
  return value === 'forest' || value === 'dungeon' || value === 'ocean'
}

export function isSoundPack(value: unknown): value is SoundPack {
  return value === 'classic' || value === 'bell' || value === 'arcade'
}

// O que muda ao comprar: saldo e, se for o caso, o nível que se perde.
export function purchaseOutcome(xp: number, price: number) {
  const after = xp - price
  const levelBefore = levelForXp(xp)
  const levelAfter = levelForXp(Math.max(0, after))
  return {
    affordable: after >= 0,
    missing: Math.max(0, -after),
    after,
    levelBefore,
    levelAfter,
    levelName: levelName(levelAfter),
    dropsLevel: after >= 0 && levelAfter < levelBefore,
  }
}
