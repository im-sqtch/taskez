// Itens do modo game: equipamento medieval, relíquias, utilidades e
// cosméticos. Códigos, raridade, preço, valor e poder iguais aos do banco
// (tabela game_items, 20261203130000_game_coins_chests.sql). A moeda da loja
// é a task coin (TC), que vem dos baús.

import { GAME_FOCUS_TRACKS } from './focusMusic.ts'

export type ItemCategory = 'weapon' | 'shield' | 'helmet' | 'armor' | 'relic' | 'utility' | 'consumable' | 'companion' | 'accessory' | 'palette' | 'sound' | 'music'
export type ItemRarity = 'common' | 'rare' | 'mystic' | 'legendary'
export type EquipSlot = 'weapon' | 'shield' | 'helmet' | 'armor'

export interface GameItem {
  code: string
  category: ItemCategory
  rarity: ItemRarity
  // Preço em TC (null: só sai de baú).
  price: number | null
  // Valor de referência (desmontar devolve 10%).
  value: number
  power: number
  name: string
  description: string
  // Valor que o item liga no perfil (modelo, acessório, paleta ou som).
  value_key?: string
}

const item = (
  code: string,
  category: ItemCategory,
  rarity: ItemRarity,
  price: number | null,
  value: number,
  power: number,
  name: string,
  description: string,
): GameItem => ({ code, category, rarity, price, value, power, name, description, value_key: code.includes(':') ? code.split(':')[1] : code })

// Músicas do modo foco vendidas na loja (lista em focusMusic.ts).
const MUSIC_PRICES = { common: 80, rare: 150, mystic: 300 } as const

export const GAME_ITEMS: GameItem[] = [
  item('weapon:oak_club', 'weapon', 'common', 40, 40, 5, 'Clava de carvalho', 'Pesada, simples e honesta.'),
  item('weapon:apprentice_staff', 'weapon', 'common', 50, 50, 6, 'Cajado de aprendiz', 'Uma pedra verde que mal brilha. Ainda.'),
  item('weapon:woodcutter_axe', 'weapon', 'common', 55, 55, 7, 'Machado de lenhador', 'Serve para lenha e para aventuras.'),
  item('weapon:short_sword', 'weapon', 'common', 60, 60, 8, 'Espada curta de ferro', 'A primeira espada de todo aventureiro.'),
  item('weapon:silver_dagger', 'weapon', 'rare', 150, 150, 15, 'Adaga de prata', 'Leve e rápida, com guarda dourada.'),
  item('weapon:guard_spear', 'weapon', 'rare', 170, 170, 17, 'Lança de guarda', 'Mantém os problemas à distância.'),
  item('weapon:knight_sword', 'weapon', 'rare', 220, 220, 22, 'Espada de cavaleiro', 'Lâmina longa, forjada para torneios.'),
  item('weapon:war_hammer', 'weapon', 'mystic', 450, 450, 40, 'Martelo de guerra', 'Cada golpe soa como um sino.'),
  item('weapon:arcane_staff', 'weapon', 'mystic', 520, 520, 45, 'Cajado arcano', 'Faíscas violeta dançam na ponta.'),
  item('weapon:rune_blade', 'weapon', 'legendary', null, 1500, 90, 'Lâmina rúnica', 'Runas antigas acendem a cada tarefa feita.'),
  item('shield:wooden', 'shield', 'common', 40, 40, 5, 'Escudo de madeira', 'Já aguentou muita coisa.'),
  item('shield:iron', 'shield', 'rare', 170, 170, 17, 'Escudo de ferro', 'Firme como um prazo bem planejado.'),
  item('shield:tower', 'shield', 'mystic', 480, 480, 40, 'Escudo-torre', 'Quase uma muralha portátil.'),
  item('shield:griffin', 'shield', 'legendary', null, 1500, 85, 'Escudo do grifo', 'Dizem que o grifo pisca para quem é constante.'),
  item('helmet:leather_hood', 'helmet', 'common', 45, 45, 5, 'Capuz de couro', 'Protege da chuva e dos olhares.'),
  item('helmet:iron', 'helmet', 'rare', 160, 160, 16, 'Elmo de ferro', 'Clássico e confiável.'),
  item('helmet:horned', 'helmet', 'mystic', 420, 420, 38, 'Elmo com chifres', 'Imponente, mesmo sem dizer nada.'),
  item('helmet:ancient_crown', 'helmet', 'legendary', null, 1500, 80, 'Coroa antiga', 'De um reino que cumpria todos os prazos.'),
  item('armor:leather', 'armor', 'common', 60, 60, 7, 'Gibão de couro', 'Confortável para longas jornadas.'),
  item('armor:mage_robe', 'armor', 'rare', 190, 190, 18, 'Manto de mago', 'Bordado com estrelas douradas.'),
  item('armor:chainmail', 'armor', 'rare', 200, 200, 20, 'Cota de malha', 'Mil argolas, nenhuma fora do lugar.'),
  item('armor:plate', 'armor', 'mystic', 550, 550, 48, 'Armadura de placas', 'Brilha como prata polida.'),
  item('armor:scale', 'armor', 'legendary', null, 1500, 95, 'Armadura de escamas', 'Escamas verdes de uma fera lendária.'),
  item('relic:travel_boots', 'relic', 'common', 50, 50, 0, 'Botas de viajante', 'Já andaram por muitas estradas.'),
  item('relic:copper_ring', 'relic', 'common', 45, 45, 0, 'Anel de cobre', 'Com uma pedrinha azul-esverdeada.'),
  item('relic:moon_amulet', 'relic', 'rare', 180, 180, 0, 'Amuleto da lua', 'Fica mais frio nas noites de lua cheia.'),
  item('relic:explorer_cloak', 'relic', 'mystic', 400, 400, 0, 'Capa de explorador', 'Tem bolsos para mapas que ainda não existem.'),
  item('relic:dragon_egg', 'relic', 'legendary', null, 2000, 0, 'Ovo de dragão', 'Morno ao toque. Algo se mexe lá dentro.'),
  item('utility:backpack', 'utility', 'common', 80, 80, 0, 'Mochila', 'Item de coleção.'),
  item('utility:wisdom_potion', 'utility', 'rare', 100, 100, 0, 'Poção de sabedoria', 'Item de coleção.'),
  item('utility:luck_rune', 'utility', 'rare', 120, 120, 0, 'Runa da sorte', 'Item de coleção.'),
  item('utility:hourglass', 'utility', 'mystic', 300, 300, 0, 'Ampulheta', 'Item de coleção.'),
  item('utility:golden_key', 'utility', 'mystic', 350, 350, 0, 'Chave dourada', 'Item de coleção.'),
  item('freeze', 'consumable', 'common', 75, 75, 0, 'Pergaminho de proteção', 'Um congelamento: cobre um dia perdido da sequência. Dá para guardar até 5.'),
  item('companion:musgo', 'companion', 'common', 100, 100, 0, 'Musgo', 'Um mago tranquilo, de chapéu estrelado.'),
  item('companion:brasa', 'companion', 'common', 100, 100, 0, 'Brasa', 'Aventureira de capuz de raposa.'),
  item('companion:ferro', 'companion', 'common', 100, 100, 0, 'Ferro', 'Um pequeno cavaleiro de pluma vermelha.'),
  item('companion:lume', 'companion', 'rare', 120, 120, 0, 'Lume', 'Mineiro de capacete com lanterna.'),
  item('companion:coral', 'companion', 'rare', 120, 120, 0, 'Coral', 'Pirata de bandana vermelha.'),
  item('accessory:glasses', 'accessory', 'common', 50, 50, 0, 'Óculos redondos', 'Para ler as tarefas com atenção.'),
  item('accessory:mustache', 'accessory', 'common', 40, 40, 0, 'Bigode', 'Elegância instantânea.'),
  item('accessory:brooch', 'accessory', 'rare', 60, 60, 0, 'Broche dourado', 'Um brilho no peito do companheiro.'),
  item('palette:dungeon', 'palette', 'rare', 150, 150, 0, 'Masmorra', 'Tema game escuro, à luz de tochas.'),
  item('palette:ocean', 'palette', 'rare', 100, 100, 0, 'Oceano', 'Tema game escuro: praia à noite com ondas que brilham.'),
  item('palette:moonlight', 'palette', 'rare', 150, 150, 0, 'Moonlight', 'Tema escuro lavanda: céu estrelado sob a lua cheia.'),
  item('palette:night_forest', 'palette', 'rare', 150, 150, 0, 'Floresta à noite', 'Tema escuro de folhas e vaga-lumes.'),
  item('palette:space', 'palette', 'mystic', 250, 250, 0, 'Espaço sideral', 'Tema escuro: planeta neon, nebulosa e estrelas.'),
  item('palette:dreams', 'palette', 'rare', 150, 150, 0, 'Sonhos', 'Tema escuro azul: floresta encantada com borboletas de luz.'),
  item('palette:lofi_garden', 'palette', 'rare', 120, 120, 0, 'Jardim lo-fi', 'Tema escuro: quintal à noite com lanternas e flores.'),
  item('palette:dragon_lair', 'palette', 'mystic', 250, 250, 0, 'Lar do dragão', 'Tema escuro: mata do dragão com vaga-lumes.'),
  item('palette:alchemist_lab', 'palette', 'mystic', 250, 250, 0, 'Laboratório do alquimista', 'Tema escuro: laboratório com poções e caldeirões.'),
  item('palette:kingdom_village', 'palette', 'mystic', 250, 250, 0, 'Vila do reino', 'Tema escuro: vila à noite com lampiões e o castelo no alto.'),
  item('palette:forest_train', 'palette', 'mystic', 250, 250, 0, 'Trem na floresta', 'Tema escuro: trem antigo nos trilhos da mata com neblina.'),
  item('palette:wizard_tower', 'palette', 'mystic', 250, 250, 0, 'Torre do mago', 'Tema claro: torre no alto da colina, entre nuvens e flores lilás.'),
  item('sound:bell', 'sound', 'common', 60, 60, 0, 'Sinos', 'Sons suaves, como sininhos.'),
  item('sound:arcade', 'sound', 'common', 60, 60, 0, 'Fliperama', 'Sons mais graves e encorpados.'),
  item('sound:marimba', 'sound', 'common', 60, 60, 0, 'Marimba', 'Batidinhas de madeira, curtas e redondas.'),
  item('sound:echo', 'sound', 'common', 70, 70, 0, 'Eco', 'Cada som volta mais baixinho, como numa caverna.'),
  item('sound:harp', 'sound', 'rare', 110, 110, 0, 'Harpa', 'Cordas dedilhadas que soam por mais tempo.'),
  item('sound:space', 'sound', 'rare', 120, 120, 0, 'Espacial', 'Notas que ondulam, como num filme de ficção.'),
  ...GAME_FOCUS_TRACKS.map((track) => {
    const price = MUSIC_PRICES[track.rarity]
    return item(track.code, 'music', track.rarity, price, price, 0, track.title, track.description)
  }),
]

export const ITEMS_BY_CODE = new Map(GAME_ITEMS.map((entry) => [entry.code, entry]))

export function itemByCode(code: string | null | undefined): GameItem | undefined {
  return code ? ITEMS_BY_CODE.get(code) : undefined
}

// Itens à venda (lendários só saem de baú).
export const SHOP_ITEMS = GAME_ITEMS.filter((entry) => entry.price !== null)

export const CATEGORY_LABELS: Record<ItemCategory, string> = {
  weapon: 'Armas',
  shield: 'Escudos',
  helmet: 'Elmos',
  armor: 'Armaduras',
  relic: 'Relíquias',
  utility: 'Utilidades',
  consumable: 'Proteção',
  companion: 'Companheiros',
  accessory: 'Acessórios',
  palette: 'Paletas do tema',
  sound: 'Sons',
  music: 'Músicas de foco',
}

export const RARITY_LABELS: Record<ItemRarity, string> = { common: 'Comum', rare: 'Raro', mystic: 'Místico', legendary: 'Lendário' }

// Do mais raro para o mais comum.
export const RARITY_ORDER: ItemRarity[] = ['legendary', 'mystic', 'rare', 'common']

// Cor de cada raridade (texto, borda e brilho).
export const RARITY_COLORS: Record<ItemRarity, string> = {
  common: '#8a96a8',
  rare: '#3c8fe0',
  mystic: '#9b6cff',
  legendary: '#f2b22a',
}

export const EQUIP_SLOTS: { slot: EquipSlot; label: string }[] = [
  { slot: 'weapon', label: 'Arma' },
  { slot: 'shield', label: 'Escudo' },
  { slot: 'helmet', label: 'Elmo' },
  { slot: 'armor', label: 'Armadura' },
]

export const MAX_FREEZES = 5
export const DISMANTLE_RATE = 0.1

export function dismantleValue(entry: GameItem): number {
  return Math.max(1, Math.round(entry.value * DISMANTLE_RATE))
}

export type Equipment = Partial<Record<EquipSlot, string | null>>

// Poder do companheiro: soma do equipamento (só para diversão).
export function equipmentPower(equipment: Equipment): number {
  return Object.values(equipment).reduce((total, code) => total + (itemByCode(code)?.power ?? 0), 0)
}

export const GAME_PALETTES = ['forest', 'dungeon', 'ocean', 'moonlight', 'night_forest', 'space', 'dreams', 'lofi_garden', 'dragon_lair', 'alchemist_lab', 'kingdom_village', 'forest_train', 'wizard_tower'] as const
export type GamePalette = (typeof GAME_PALETTES)[number]
export const SOUND_PACKS = ['classic', 'bell', 'arcade', 'marimba', 'echo', 'harp', 'space'] as const
export type SoundPack = (typeof SOUND_PACKS)[number]

export function isGamePalette(value: unknown): value is GamePalette {
  return GAME_PALETTES.includes(value as GamePalette)
}

export function isSoundPack(value: unknown): value is SoundPack {
  return SOUND_PACKS.includes(value as SoundPack)
}

// Chance de cada baú por prioridade, em % (mesma tabela de game_chest_rarity).
export const CHEST_ODDS = {
  low: { none: 35, common: 55, rare: 9, mystic: 1, legendary: 0 },
  medium: { none: 20, common: 60, rare: 15, mystic: 4.5, legendary: 0.5 },
  high: { none: 10, common: 55, rare: 25, mystic: 8.5, legendary: 1.5 },
  urgent: { none: 0, common: 45, rare: 35, mystic: 16, legendary: 4 },
} as const

export interface LootItem {
  item: GameItem
  quantity: number
}

// Junta os itens iguais que saíram dos baús, do mais raro para o mais comum.
export function groupLoot(codes: string[]): LootItem[] {
  const quantities = new Map<string, number>()
  for (const code of codes) quantities.set(code, (quantities.get(code) ?? 0) + 1)
  return [...quantities]
    .flatMap(([code, quantity]) => {
      const item = itemByCode(code)
      return item ? [{ item, quantity }] : []
    })
    .sort((a, b) => RARITY_ORDER.indexOf(a.item.rarity) - RARITY_ORDER.indexOf(b.item.rarity) || a.item.name.localeCompare(b.item.name, 'pt-BR'))
}

export const CHEST_LABELS: Record<ItemRarity, string> = { common: 'Baú comum', rare: 'Baú raro', mystic: 'Baú místico', legendary: 'Baú lendário' }

// Véu padrão do fundo ilustrado de cada paleta, em %. Precisa bater com o
// --bg-veil de cada paleta no index.css; é o valor que a barra mostra antes
// de o usuário escolher o próprio.
const PALETTE_VEIL: Partial<Record<GamePalette, number>> = { lofi_garden: 40, alchemist_lab: 45, kingdom_village: 35, forest_train: 52, wizard_tower: 0 }
export function paletteVeil(palette: string): number {
  return isGamePalette(palette) ? PALETTE_VEIL[palette] ?? 30 : 30
}
