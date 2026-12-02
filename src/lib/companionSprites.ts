// Companheiros do modo game: personagens originais em pixel art (grade 16×24),
// de corpo inteiro, com animações de 4 quadros montadas a partir de partes
// (topo da cabeça de cada modelo + rosto, corpo e pernas compartilhados).
//
// Cada caractere é um pixel: "." transparente e as outras letras são chaves
// da paleta do modelo. As cores aqui são arte (como as cores de projeto), não
// tokens de interface.

export type CompanionModel = 'musgo' | 'brasa' | 'ferro' | 'broto'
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
}

export const COMPANION_MODELS = Object.keys(COMPANIONS) as CompanionModel[]

export function isCompanionModel(value: unknown): value is CompanionModel {
  return typeof value === 'string' && value in COMPANIONS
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
}

export const FRAME_COUNT = 4

export function companionFrame(model: CompanionModel, anim: CompanionAnim, frame: number): SpriteFrame {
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
