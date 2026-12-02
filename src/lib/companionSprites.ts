import { ARMOR_STYLES, HELMET_ART, SHIELD_ART, WEAPON_ART, type PixelArt } from './gameItemArt.ts'

// Companheiros do modo game: personagens originais em pixel art (grade 16×24),
// de corpo inteiro, com animações de 4 quadros montadas a partir de partes
// (topo da cabeça de cada modelo + rosto, corpo e pernas compartilhados).
//
// Cada caractere é um pixel: "." transparente e as outras letras são chaves
// da paleta do modelo. As cores aqui são arte (como as cores de projeto), não
// tokens de interface.

export type CompanionModel = 'musgo' | 'brasa' | 'ferro' | 'broto' | 'lume' | 'coral'
export type CompanionAccessory = 'glasses' | 'mustache' | 'brooch'
export type CompanionAnim = 'idle' | 'walk' | 'celebrate' | 'sleep'

export const SPRITE_WIDTH = 16
export const SPRITE_HEIGHT = 24

interface ModelDef {
  name: string
  description: string
  top: string[]
  palette: Record<string, string>
}

// Cores comuns a todos: contorno, pele, olhos, boca.
export const SHARED_PALETTE: Record<string, string> = {
  o: '#1b1f2e',
  s: '#f6c9a0',
  S: '#dda27a',
  b: '#f29a8a',
  e: '#1b1f2e',
  w: '#ffffff',
  m: '#b5544a',
  // Acessórios da loja.
  g: '#3b3045',
  u: '#4a3020',
  k: '#f2b22a',
  K: '#c2850c',
}

export const COMPANIONS: Record<CompanionModel, ModelDef> = {
  musgo: {
    name: 'Musgo',
    description: 'Um mago tranquilo, de chapéu estrelado.',
    top: [
      '........oo......',
      '.......oxo......',
      '......oxxo......',
      '......oxxxo.....',
      '.....oxxyxxo....',
      '....oxxxxxxxo...',
      '..oyyyyyyyyyyo..',
      '.oXXXXXXXXXXXXo.',
    ],
    palette: { h: '#6b4a2f', x: '#2c3e7a', X: '#1d2a57', y: '#f2b22a', c: '#2f8f5b', C: '#1f6b42', a: '#f2b22a', p: '#3b3045', f: '#5a3a24' },
  },
  brasa: {
    name: 'Brasa',
    description: 'Aventureira de capuz de raposa.',
    top: [
      '..oo........oo..',
      '..oxo......oxo..',
      '..oxyo....oyxo..',
      '..oxxxooooxxxo..',
      '..oxxxxxxxxxxo..',
      '..oxxxxxxxxxxo..',
      '..oxXhhhhhhXxo..',
      '..oXhhhhhhhhXo..',
    ],
    palette: { h: '#c4452c', x: '#f07a2a', X: '#c25a17', y: '#ffe3c4', c: '#7a4b2a', C: '#5a3520', a: '#d93b3b', p: '#3a4a5c', f: '#2a1f1a' },
  },
  ferro: {
    name: 'Ferro',
    description: 'Um pequeno cavaleiro de pluma vermelha.',
    top: [
      '.......oo.......',
      '......oyyo......',
      '.....oyyyo......',
      '....ooxxxxoo....',
      '...oxxxxxxxxo...',
      '..oxxxxxxxxxxo..',
      '..oxXXXXXXXXxo..',
      '..oXooooooooXo..',
    ],
    palette: { h: '#8a96a8', x: '#c9d1dc', X: '#8a96a8', y: '#d93b3b', c: '#3c6fd1', C: '#2a52a3', a: '#f2b22a', p: '#6b7585', f: '#3a3f4a' },
  },
  broto: {
    name: 'Broto',
    description: 'Jardineira de chapéu de palha.',
    top: [
      '..........oo....',
      '.........oyyo...',
      '......oooooyo...',
      '.....oxxxxxoo...',
      '....oxxxxxxxxo..',
      '....oXXXXXXXXo..',
      '.ooxxxxxxxxxxxoo',
      '..ohhhhhhhhhho..',
    ],
    palette: { h: '#4a3020', x: '#f0cf6a', X: '#c99a3a', y: '#4caf50', c: '#7fb36a', C: '#5a8f48', a: '#c99a3a', p: '#5b6fa8', f: '#6b4a2f' },
  },
  lume: {
    name: 'Lume',
    description: 'Mineiro de capacete com lanterna.',
    top: [
      '......oooo......',
      '.....oyyyyo.....',
      '....ooyyyyoo....',
      '...oxxooooxxo...',
      '..oxxxxxxxxxxo..',
      '..oxxxxxxxxxxo..',
      '.oXXXXXXXXXXXXo.',
      '..ohhhhhhhhhho..',
    ],
    palette: { h: '#3a2a20', x: '#f2c230', X: '#c9941a', y: '#fff4b0', c: '#5b6b7a', C: '#435160', a: '#c9941a', p: '#3a4a5c', f: '#3a2a20' },
  },
  coral: {
    name: 'Coral',
    description: 'Pirata de bandana vermelha.',
    top: [
      '................',
      '................',
      '....oooooooo....',
      '...oxxyxxxyxo...',
      '..oxxxxxxyxxxo..',
      '..oxyxxxxxxxxooo',
      '..oXXXXXXXXXXoxo',
      '..ohhhhhhhhhho.o',
    ],
    palette: { h: '#2a2230', x: '#d93b3b', X: '#a82a2a', y: '#ffffff', c: '#f2efe6', C: '#d6d0c0', a: '#2a2230', p: '#3a3f6a', f: '#2a1f1a' },
  },
}

export const COMPANION_MODELS = Object.keys(COMPANIONS) as CompanionModel[]

export function isCompanionModel(value: unknown): value is CompanionModel {
  return typeof value === 'string' && value in COMPANIONS
}

export const ACCESSORIES: Record<CompanionAccessory, { name: string; pixels: [row: number, col: number, char: string][] }> = {
  glasses: {
    name: 'Óculos redondos',
    // Dois aros em volta dos olhos (linhas 8 a 11), unidos no meio.
    pixels: [
      [8, 5, 'g'], [8, 6, 'g'], [8, 9, 'g'], [8, 10, 'g'],
      [9, 4, 'g'], [9, 7, 'g'], [9, 8, 'g'], [9, 11, 'g'],
      [10, 4, 'g'], [10, 7, 'g'], [10, 8, 'g'], [10, 11, 'g'],
      [11, 5, 'g'], [11, 6, 'g'], [11, 9, 'g'], [11, 10, 'g'],
    ],
  },
  mustache: { name: 'Bigode', pixels: [5, 6, 7, 8, 9, 10].map((col) => [11, col, 'u'] as [number, number, string]) },
  brooch: { name: 'Broche dourado', pixels: [[14, 9, 'k'], [14, 10, 'k'], [15, 9, 'K'], [15, 10, 'K']] },
}

export function isCompanionAccessory(value: unknown): value is CompanionAccessory {
  return typeof value === 'string' && value in ACCESSORIES
}

const FACE_OPEN = [
  '..ohssssssssho..',
  '..ossewssewsso..',
  '..osbeesseebso..',
  '..ossssmmsssso..',
  '...oSssssssSo...',
]

const FACE_CLOSED = [FACE_OPEN[0]!, '..osssssssssso..', '..osboossoobso..', FACE_OPEN[3]!, FACE_OPEN[4]!]

const BODY_DOWN = [
  '....oaaaaaao....',
  '..occcccccccco..',
  '.ocCccccccccCco.',
  '.ocCaaaaaaaaCco.',
  '.osCccccccccCso.',
  '..ooccccccccoo..',
]

const BODY_UP = [
  '.oc.oaaaaaao.co.',
  '..occcccccccco..',
  '...occcccccco...',
  '...oaaaaaaaao...',
  '...occcccccco...',
  '...occcccccco...',
]

// Mãos erguidas ao lado da cabeça (linhas 9 a 12), para comemorar.
const HANDS_UP: Record<number, [string, string]> = {
  9: ['oo', 'oo'],
  10: ['os', 'so'],
  11: ['oc', 'co'],
  12: ['oc', 'co'],
}

const LEGS_STAND = ['....oppppppo....', '....oppooppo....', '....oppooppo....', '...offo..offo...', '...oooo..oooo...']
const LEGS_STEP = ['....oppppppo....', '...oppo.oppo....', '..offo..oppo....', '..oooo..offo....', '........oooo....']
const LEGS_STEP_OTHER = LEGS_STEP.map((row) => [...row].reverse().join(''))

function fit(row: string): string {
  return row.length >= SPRITE_WIDTH ? row.slice(0, SPRITE_WIDTH) : row.padEnd(SPRITE_WIDTH, '.')
}

function compose(model: CompanionModel, eyes: 'open' | 'closed', arms: 'down' | 'up', legs: string[]): string[] {
  const rows = [...COMPANIONS[model].top, ...(eyes === 'open' ? FACE_OPEN : FACE_CLOSED), ...(arms === 'down' ? BODY_DOWN : BODY_UP), ...legs].map(fit)
  if (arms === 'up') {
    for (const [index, [left, right]] of Object.entries(HANDS_UP)) {
      const row = rows[Number(index)]!
      rows[Number(index)] = left + row.slice(2, SPRITE_WIDTH - 2) + right
    }
  }
  return rows
}

export interface SpriteFrame {
  rows: string[]
  // Deslocamento vertical do corpo (respiração, pulo).
  dy: number
  // Partículas desenhadas em volta: "z" do sono e brilhos da comemoração.
  particles: { kind: 'z' | 'spark'; x: number; y: number }[]
  // Pixels por cima do corpo (elmo, arma, escudo), com a cor já resolvida.
  // Podem sair da grade 16×24 (a arma passa da mão).
  overlay: { x: number; y: number; fill: string }[]
  // Cores trocadas pela armadura (c, C, a).
  palette: Record<string, string>
}

export interface CompanionEquipment {
  weapon?: string | null
  shield?: string | null
  helmet?: string | null
  armor?: string | null
}

// Onde ficam as mãos: braços abaixados ou erguidos (comemorando).
const HANDS = {
  down: { right: [14, 17], left: [1, 17] },
  up: { right: [15, 10], left: [0, 10] },
} as const

// Pixels de uma arte, alinhando a pegada ("H") ao ponto indicado.
function artPixels(art: PixelArt, x: number, y: number, hair: string) {
  let hx = 0
  let hy = 0
  art.rows.forEach((row, rowIndex) => {
    const col = row.indexOf('H')
    if (col >= 0) {
      hx = col
      hy = rowIndex
    }
  })
  const pixels: { x: number; y: number; fill: string }[] = []
  art.rows.forEach((row, rowIndex) =>
    [...row].forEach((char, col) => {
      if (char === '.') return
      const fill = char === 'H' ? art.handColor ?? art.palette.o! : char === 'h' ? hair : art.palette[char]!
      pixels.push({ x: x + col - hx, y: y + rowIndex - hy, fill })
    }),
  )
  return pixels
}

// Desenho da armadura no peito (só onde a roupa é "c").
function armorPattern(rows: string[], pattern: string | undefined) {
  if (!pattern) return rows
  return rows.map((row, y) => {
    if (y < 14 || y > 18) return row
    return [...row]
      .map((char, x) => {
        if (char !== 'c' || x < 4 || x > 11) return char
        if (pattern === 'mail' && (x + y) % 2 === 0) return 'C'
        if (pattern === 'plate' && y === 16) return 'C'
        if (pattern === 'stars' && ((x === 5 && y === 15) || (x === 10 && y === 17) || (x === 8 && y === 14))) return 'a'
        if (pattern === 'scales' && (x + (y % 2)) % 3 === 0) return 'C'
        return char
      })
      .join('')
  })
}

export const FRAME_COUNT = 4

export function companionFrame(
  model: CompanionModel,
  anim: CompanionAnim,
  frame: number,
  accessory?: CompanionAccessory | null,
  equipment?: CompanionEquipment,
): SpriteFrame {
  const base = baseFrame(model, anim, frame)
  let rows = [...base.rows]
  const overlay: SpriteFrame['overlay'] = []
  const palette: Record<string, string> = {}
  const hair = COMPANIONS[model].palette.h ?? SHARED_PALETTE.o!

  // Elmo: troca o topo da cabeça (chapéu do modelo) pelo elmo.
  const helmet = equipment?.helmet ? HELMET_ART[equipment.helmet] : undefined
  if (helmet) {
    rows = rows.map((row, y) => (y < 8 ? '.'.repeat(SPRITE_WIDTH) : row))
    helmet.rows.forEach((row, y) =>
      [...row].forEach((char, x) => {
        if (char !== '.') overlay.push({ x, y, fill: char === 'h' ? hair : helmet.palette[char]! })
      }),
    )
  }

  const armor = equipment?.armor ? ARMOR_STYLES[equipment.armor] : undefined
  if (armor) {
    palette.c = armor.c
    palette.C = armor.C
    palette.a = armor.a
    rows = armorPattern(rows, armor.pattern)
  }

  if (accessory) {
    for (const [row, col, char] of ACCESSORIES[accessory].pixels) {
      rows[row] = rows[row]!.slice(0, col) + char + rows[row]!.slice(col + 1)
    }
  }

  const hands = anim === 'celebrate' ? HANDS.up : HANDS.down
  const shield = equipment?.shield ? SHIELD_ART[equipment.shield] : undefined
  if (shield) overlay.push(...artPixels(shield, hands.left[0], hands.left[1], hair))
  const weapon = equipment?.weapon ? WEAPON_ART[equipment.weapon] : undefined
  if (weapon) overlay.push(...artPixels(weapon, hands.right[0], hands.right[1], hair))

  return { ...base, rows, overlay, palette }
}

function baseFrame(model: CompanionModel, anim: CompanionAnim, frame: number): Pick<SpriteFrame, 'rows' | 'dy' | 'particles'> {
  const f = ((frame % FRAME_COUNT) + FRAME_COUNT) % FRAME_COUNT
  switch (anim) {
    case 'idle':
      // Respira (desce 1 pixel nos quadros do meio) e pisca no último.
      return { rows: compose(model, f === 3 ? 'closed' : 'open', 'down', LEGS_STAND), dy: f === 1 || f === 2 ? 1 : 0, particles: [] }
    case 'walk':
      return {
        rows: compose(model, 'open', 'down', f === 1 ? LEGS_STEP : f === 3 ? LEGS_STEP_OTHER : LEGS_STAND),
        dy: f % 2 === 0 ? 0 : -1,
        particles: [],
      }
    case 'celebrate':
      return {
        rows: compose(model, 'open', 'up', LEGS_STAND),
        dy: f % 2 === 0 ? 0 : -2,
        particles: f % 2 === 0 ? [{ kind: 'spark', x: -2, y: 2 }, { kind: 'spark', x: 17, y: 6 }] : [{ kind: 'spark', x: 17, y: 1 }, { kind: 'spark', x: -2, y: 8 }],
      }
    case 'sleep':
      return {
        rows: compose(model, 'closed', 'down', LEGS_STAND),
        dy: f < 2 ? 0 : 1,
        particles: [{ kind: 'z', x: 14 + (f % 2), y: 1 - f }],
      }
  }
}
