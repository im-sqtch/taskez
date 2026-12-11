// Arte em pixels dos itens do modo game (originais, estilo RPG medieval).
// Cada arte é uma grade de caracteres: "." é transparente e as outras letras
// são chaves da paleta da própria arte. Em armas e escudos, "H" marca onde a
// mão segura (e é pintado com a cor de `handColor`).

export interface PixelArt {
  rows: string[]
  palette: Record<string, string>
  // Cor do pixel "H" (o ponto de pegada).
  handColor?: string
  // Quadros extras de animação, do mesmo tamanho e com a mesma paleta (hoje,
  // sempre 3 quadros no total: ver game-sprite-frame em index.css).
  frames?: string[][]
}

const OUTLINE = '#1b1f2e'
const IRON = { M: '#8a96a8', m: '#d7dee8' }
const WOOD = { W: '#7a4f2a', w: '#b07a45' }
const GOLD = { g: '#f2b22a', G: '#c2850c' }

export const WEAPON_ART: Record<string, PixelArt> = {
  'weapon:oak_club': {
    rows: ['.ooo.', 'owwwo', 'owWwo', 'owwwo', '.oWo.', '.oWo.', '.oWo.', '.oHo.', '..o..'],
    palette: { o: OUTLINE, ...WOOD },
    handColor: WOOD.W,
  },
  'weapon:apprentice_staff': {
    rows: ['.ooo.', 'orRro', '.ooo.', '.oWo.', '.oWo.', '.oWo.', '.oWo.', '.oWo.', '.oHo.', '.oWo.', '..o..'],
    palette: { o: OUTLINE, r: '#7ee0a8', R: '#2f9e64', ...WOOD },
    handColor: WOOD.W,
  },
  'weapon:woodcutter_axe': {
    rows: ['.ooo.', 'oMmMo', 'oMmWo', 'oMMWo', '.ooWo', '..oWo', '..oWo', '..oHo', '...o.'],
    palette: { o: OUTLINE, ...IRON, ...WOOD },
    handColor: WOOD.W,
  },
  'weapon:short_sword': {
    rows: ['..o..', '.omo.', '.omo.', '.omo.', '.omo.', 'oogoo', '.oWo.', '.oHo.', '..o..'],
    palette: { o: OUTLINE, ...IRON, ...GOLD, ...WOOD },
    handColor: WOOD.W,
  },
  'weapon:silver_dagger': {
    rows: ['..o..', '.omo.', '.omo.', 'oMgMo', '.oHo.', '..o..'],
    palette: { o: OUTLINE, ...IRON, ...GOLD },
    handColor: '#5a3a24',
  },
  'weapon:guard_spear': {
    rows: ['..o..', '.omo.', 'omMmo', '.oWo.', '.oWo.', '.oWo.', '.oWo.', '.oWo.', '.oHo.', '.oWo.', '.oWo.', '..o..'],
    palette: { o: OUTLINE, ...IRON, ...WOOD },
    handColor: WOOD.W,
  },
  'weapon:knight_sword': {
    rows: ['..o..', '.omo.', '.omo.', '.omo.', '.omo.', '.omo.', '.omo.', 'ogggo', '.oWo.', '.oHo.', '..g..'],
    palette: { o: OUTLINE, ...IRON, ...GOLD, ...WOOD },
    handColor: WOOD.W,
  },
  'weapon:war_hammer': {
    rows: ['ooooo', 'oMmMo', 'oMMMo', 'ooWoo', '.oWo.', '.oWo.', '.oWo.', '.oHo.', '..o..'],
    palette: { o: OUTLINE, ...IRON, ...WOOD },
    handColor: WOOD.W,
  },
  'weapon:arcane_staff': {
    rows: ['r...r', '.ooo.', 'orRro', 'orRro', '.ooo.', '.oWo.', '.oWo.', '.oWo.', '.oHo.', '.oWo.', '..o..'],
    palette: { o: OUTLINE, r: '#c2b0ff', R: '#7c5cff', ...WOOD },
    handColor: WOOD.W,
  },
  'weapon:rune_blade': {
    rows: ['..o..', '.oro.', '.omo.', '.oro.', '.omo.', '.oro.', '.omo.', 'ogggo', '.oWo.', '.oHo.', '..g..'],
    palette: { o: OUTLINE, r: '#6fe0d4', ...IRON, ...GOLD, W: '#3a2a40' },
    handColor: '#3a2a40',
  },
}

export const SHIELD_ART: Record<string, PixelArt> = {
  'shield:wooden': {
    rows: ['ooooo', 'owwwo', 'owWwo', 'owHwo', 'owwwo', '.ooo.'],
    palette: { o: OUTLINE, ...WOOD },
    handColor: WOOD.w,
  },
  'shield:iron': {
    rows: ['ooooo', 'oMmMo', 'omMmo', 'omHmo', '.omo.', '..o..'],
    palette: { o: OUTLINE, ...IRON },
    handColor: IRON.M,
  },
  'shield:tower': {
    rows: ['ooooo', 'oMMMo', 'oMgMo', 'oMMMo', 'oMHMo', 'oMMMo', 'oMMMo', 'ooooo'],
    palette: { o: OUTLINE, ...IRON, ...GOLD },
    handColor: IRON.M,
  },
  'shield:griffin': {
    rows: ['ooooo', 'ogrgo', 'orgro', 'ogHgo', '.ogo.', '..o..'],
    palette: { o: OUTLINE, ...GOLD, r: '#d93b3b' },
    handColor: GOLD.g,
  },
}

// Elmos substituem as 8 linhas de cima do companheiro. "h" é o cabelo do modelo.
export const HELMET_ART: Record<string, PixelArt> = {
  'helmet:leather_hood': {
    rows: [
      '................',
      '.....oooooo.....',
      '....oWWWWWWo....',
      '...oWWwwwwWWo...',
      '..oWWwwwwwwWWo..',
      '..oWWWWWWWWWWo..',
      '..oWhhhhhhhhWo..',
      '..oWhhhhhhhhWo..',
    ],
    palette: { o: OUTLINE, ...WOOD },
  },
  'helmet:iron': {
    rows: [
      '................',
      '......oooo......',
      '....ooMMMMoo....',
      '...oMMmmmmMMo...',
      '..oMMmmmmmmMMo..',
      '..oMMMMMMMMMMo..',
      '..oMooooooooMo..',
      '..oMhhhhhhhhMo..',
    ],
    palette: { o: OUTLINE, ...IRON },
  },
  'helmet:horned': {
    rows: [
      '.o............o.',
      'oBo..........oBo',
      'oBBo.oooooo.oBBo',
      '.oBBoMMMMMMoBBo.',
      '..oMMmmmmmmMMo..',
      '..oMMMMMMMMMMo..',
      '..oMooooooooMo..',
      '..oMhhhhhhhhMo..',
    ],
    palette: { o: OUTLINE, ...IRON, B: '#efe6cf' },
  },
  'helmet:ancient_crown': {
    rows: [
      '................',
      '....o..oo..o....',
      '...ogo.og.ogo...',
      '...oggoggoggo...',
      '...ogrgggrggo...',
      '..ohhhhhhhhhho..',
      '..ohhhhhhhhhho..',
      '..ohhhhhhhhhho..',
    ],
    palette: { o: OUTLINE, ...GOLD, r: '#d93b3b' },
  },
}

// Armaduras trocam as cores da roupa (c, C, a) e podem ter um desenho no peito.
export interface ArmorStyle {
  c: string
  C: string
  a: string
  pattern?: 'mail' | 'plate' | 'stars' | 'scales'
}

export const ARMOR_STYLES: Record<string, ArmorStyle> = {
  'armor:leather': { c: '#8a5a32', C: '#6a4224', a: '#c9a36a' },
  'armor:mage_robe': { c: '#5b3fa0', C: '#432c7a', a: '#f2b22a', pattern: 'stars' },
  'armor:chainmail': { c: '#9aa3ad', C: '#6f7882', a: '#5a6470', pattern: 'mail' },
  'armor:plate': { c: '#c9d1dc', C: '#8a96a8', a: '#f2b22a', pattern: 'plate' },
  'armor:scale': { c: '#2f8f7a', C: '#1f6b5a', a: '#f2b22a', pattern: 'scales' },
}

// Ícone de armadura (um peitoral) com as cores do estilo.
export function armorIcon(style: ArmorStyle): PixelArt {
  return {
    rows: ['.oo....oo.', 'oCcoooocCo', 'occcaaccco', 'oCccaaccCo', '.occcccco.', '.oCccccCo.', '.occcccco.', '.oaaaaaao.', '.occcccco.', '..oooooo..'],
    palette: { o: OUTLINE, c: style.c, C: style.C, a: style.a },
  }
}

// Ícones dos itens que não se vestem (relíquias, utilidades, consumíveis).
export const ICON_ART: Record<string, PixelArt> = {
  'relic:travel_boots': {
    rows: ['..oooo....', '..oWWo....', '..oWWo....', '..oWWo....', '..oWWo....', '..oWWooo..', '..oWWWWWo.', '..oWWWWWWo', '..oooooooo', '..........'],
    palette: { o: OUTLINE, W: '#8a5a32' },
  },
  'relic:copper_ring': {
    rows: ['..........', '....oo....', '...orro...', '..oggggo..', '.og....go.', '.og....go.', '.og....go.', '..oggggo..', '...oooo...', '..........'],
    palette: { o: OUTLINE, g: '#d0874a', r: '#6fe0d4' },
  },
  'relic:moon_amulet': {
    rows: ['.o......o.', '..o....o..', '...o..o...', '....gg....', '...oMMo...', '..oMmMMo..', '..oMMmMo..', '...oMMo...', '....oo....', '..........'],
    palette: { o: OUTLINE, g: '#f2b22a', M: '#8aa6d8', m: '#e6eefc' },
  },
  'relic:explorer_cloak': {
    rows: ['...oooo...', '..occcco..', '..occcco..', '.occcccco.', '.occCccco.', 'occcCcccco', 'occcCcccco', 'occcCcccco', 'oooooooooo', '..........'],
    palette: { o: OUTLINE, c: '#2f6f8f', C: '#1f4f6b' },
  },
  'relic:dragon_egg': {
    rows: ['...oooo...', '..orrRRo..', '.orrRRrro.', '.oRrrrRRo.', 'orrRRrrrRo', 'oRRrrRRrro', 'orrrRRrrRo', '.oRrrrrRo.', '..oooooo..', '..........'],
    palette: { o: OUTLINE, r: '#e8573f', R: '#f2b22a' },
  },
  'utility:backpack': {
    rows: ['...oooo...', '..o....o..', '.oooooooo.', 'oWWWWWWWWo', 'oWwwwwwwWo', 'oWwoooowWo', 'oWwoggowWo', 'oWwwwwwwWo', 'oWWWWWWWWo', '.oooooooo.'],
    palette: { o: OUTLINE, ...WOOD, g: '#f2b22a' },
  },
  'utility:wisdom_potion': {
    rows: ['....oo....', '...oWWo...', '....oo....', '...o..o...', '..o....o..', '.oRRRRRRo.', '.oRrRRRRo.', '.oRRRRRRo.', '..oRRRRo..', '...oooo...'],
    palette: { o: OUTLINE, W: '#b07a45', R: '#3c6fd1', r: '#bcd2ff' },
  },
  'utility:luck_rune': {
    rows: ['..oooooo..', '.oSSSSSSo.', 'oSSSrSSSSo', 'oSSrSrSSSo', 'oSSSrSSSSo', 'oSSSrSSSSo', 'oSSrSrSSSo', '.oSSSSSSo.', '..oooooo..', '..........'],
    palette: { o: OUTLINE, S: '#8a8f9c', r: '#7ee0a8' },
  },
  'utility:hourglass': {
    rows: ['oooooooooo', '.oyyyyyyo.', '..oyyyyo..', '...oyyo...', '....oo....', '...o..o...', '..o.yy.o..', '.o.yyyy.o.', 'oooooooooo', '..........'],
    palette: { o: OUTLINE, y: '#f2c96a' },
  },
  'utility:golden_key': {
    rows: ['..........', '.oooo.....', 'og..go....', 'og..gooooo', 'og..gggggo', 'og..gooogo', '.oooo..ogo', '.......oo.', '..........', '..........'],
    palette: { o: OUTLINE, g: '#f2b22a' },
  },
  freeze: {
    rows: ['.oooooooo.', 'oWppppppWo', '.oppppppo.', '.opllllpo.', '.oppppppo.', '.opllllpo.', '.oppppppo.', 'oWppppppWo', '.oooooooo.', '..........'],
    palette: { o: OUTLINE, W: '#b07a45', p: '#f2e6c4', l: '#6fa8d8' },
  },
}

export type ChestRarity = 'common' | 'rare' | 'mystic' | 'legendary'

const CHEST_COLORS: Record<ChestRarity, { W: string; w: string; M: string; g: string; K: string }> = {
  common: { W: '#6a4224', w: '#9a6a3a', M: '#6f7882', g: '#9aa3ad', K: '#3b3045' },
  rare: { W: '#2a4f8f', w: '#3c6fd1', M: '#8a96a8', g: '#d7dee8', K: '#1b1f2e' },
  mystic: { W: '#432c7a', w: '#7c5cff', M: '#c2b0ff', g: '#efe6ff', K: '#1b1f2e' },
  legendary: { W: '#8a5a10', w: '#f2b22a', M: '#ffe39a', g: '#fff4d0', K: '#d93b3b' },
}

export function chestArt(rarity: ChestRarity, open = false): PixelArt {
  const closed = [
    '..oooooooooo..',
    '.oWwwwwwwwwWo.',
    'oWwwwwwwwwwwWo',
    'oMMMMMggMMMMMo',
    'oWwwwwgKgwwwWo',
    'oWwwwwwgwwwwWo',
    'oWwwwwwwwwwwWo',
    'oMMMMMMMMMMMMo',
    'oooooooooooooo',
  ]
  const opened = [
    '..oooooooooo..',
    '.oWwwwwwwwwWo.',
    'oMMMMMMMMMMMMo',
    'oyyyyyyyyyyyyo',
    'oWwwwwgKgwwwWo',
    'oWwwwwwgwwwwWo',
    'oWwwwwwwwwwwWo',
    'oMMMMMMMMMMMMo',
    'oooooooooooooo',
  ]
  return { rows: open ? opened : closed, palette: { o: OUTLINE, y: '#fff4b0', ...CHEST_COLORS[rarity] } }
}

// Task coin (TC), a moeda da loja.
// Chama da sequência: contorno vermelho, miolo laranja e amarelo e brasa
// clara na base. Os quadros extras inclinam a ponta para tremular.
const FLAME_BASE = ['rOOYYYOOOOr', 'rOYYYYYOYOr', 'rOYYYYYYYOr', 'rOYYYWYYYOr', '.rOYWWWWYr.', '..rOYWWYOr.', '...rrrrrr..']

export const FLAME_ART: PixelArt = {
  rows: ['....r......', '.....r.....', '....rOr....', '...rOOr....', '..rOOOr....', '..rOOOr..r.', '.rOOYOOrrOr', ...FLAME_BASE],
  palette: { r: '#d9352b', O: '#f28a22', Y: '#ffd23f', W: '#fff7c9' },
  frames: [
    ['.....r.....', '.....rr....', '....rOr....', '...rOOr..r.', '..rOOOr.rOr', '..rOOOOrrOr', '.rOOYOOOOOr', 'rOOYYYOOOOr', 'rOYYYYYYYOr', 'rOYYYYYYYOr', 'rOYYWYYYYOr', '.rOYWWWWYr.', '..rOYWWYOr.', '...rrrrrr..'],
    ['...r.......', '....r......', '...rOr.....', '...rOOr....', '..rOOOr....', '..rOOOr....', '.rOOYOOr.rr', 'rOOYYYOrrOr', 'rOYYYYYOYOr', 'rOYYYYYYYOr', 'rOYYYYWYYOr', '.rOYWWWWYr.', '..rOYWWYOr.', '...rrrrrr..'],
  ],
}

// Gota d'água do rastreador de hidratação: contorno azul-escuro (aparece nos
// temas claro e escuro), brilho no centro e reflexo branco embaixo à esquerda.
export const DROP_ART: PixelArt = {
  rows: [
    '.....o.....',
    '.....o.....',
    '....oDo....',
    '....oDo....',
    '...oDWDo...',
    '...oDWDo...',
    '..oDWLWDo..',
    '..oDWLLDo..',
    '.oDWWLLWDo.',
    '.oDWLLHLDo.',
    'oDWWLHHLWDo',
    'oDSWLLLLWDo',
    '.oDSWWWWDo.',
    '..oDSSWDo..',
    '...ooooo...',
  ],
  palette: { o: '#0b3a5c', D: '#1676ab', W: '#2f9fdc', L: '#5fc4f0', H: '#b5ebff', S: '#f4fbff' },
}

// Task coin: moeda octogonal com aro, brilho no canto de cima e um T no meio.
export const COIN_ART: PixelArt = {
  rows: [
    '...ooooooo...',
    '..ohhyyyyyo..',
    '.ohhdddddyYo.',
    'ohydyyyyydyyo',
    'ohdytttttydyo',
    'oydyyytyyydyo',
    'oydyyytyyydyo',
    'oydyyytyyydyo',
    'oydyyytyyydso',
    'oyydyyyyydyso',
    '.oyydddddyso.',
    '..oyyyyysso..',
    '...ooooooo...',
  ],
  palette: { o: '#6b2412', h: '#fff6dc', y: '#f5c542', Y: '#fff06a', d: '#e0963a', t: '#a8581a', s: '#c97a2a' },
}

// Medalha com fita: atalho das conquistas no lobby do companheiro.
export const MEDAL_ART: PixelArt = {
  rows: [
    'oRRRo.oBBBo',
    '.oRRRoBBBo.',
    '..oRRBBBo..',
    '...ooooo...',
    '..oyyyyyo..',
    '.oyYyyyddo.',
    'oyYyytyydyo',
    'oyyyttyydyo',
    'oyyyytyydyo',
    'oyyyytyydyo',
    '.oyytttydo.',
    '..oyyyyyo..',
    '...ooooo...',
  ],
  palette: { o: '#6b2412', y: '#f5c542', Y: '#fff06a', d: '#e0963a', t: '#a8581a', R: '#d94a4a', B: '#3c8fe0' },
}

// Fita cassete das músicas do modo foco, na cor da raridade.
const CASSETTE_COLORS: Record<string, string> = { common: '#8a96a8', rare: '#3c8fe0', mystic: '#9b6cff' }

export function cassetteArt(rarity: string): PixelArt {
  return {
    rows: [
      'oooooooooooo',
      'oCCCCCCCCCCo',
      'oCLLLLLLLLCo',
      'oCLooLLooLCo',
      'oCLooLLooLCo',
      'oCLLLLLLLLCo',
      'oCCCCCCCCCCo',
      'oCCooooooCCo',
      'oooooooooooo',
    ],
    palette: { o: OUTLINE, C: CASSETTE_COLORS[rarity] ?? CASSETTE_COLORS.common!, L: '#fff6dc' },
  }
}
