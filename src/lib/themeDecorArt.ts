// Decoração do tema game: Floresta (paleta padrão) e Floresta à noite.
// Plantas, trepadeiras, folhas, cogumelos, borboletas e coruja em pixel art,
// desenhados pelo PixelArtView. Cores próprias da arte (como as dos itens).
// Os desenhos maiores são gerados por código (sempre iguais).

import type { PixelArt } from './gameItemArt.ts'

// Grade de caracteres para desenhar por código ('.' é transparente).
function grid(width: number, height: number) {
  const cells = Array.from({ length: height }, () => Array(width).fill('.') as string[])
  return {
    set(x: number, y: number, char: string, overwrite = true) {
      const row = cells[Math.round(y)]
      const px = Math.round(x)
      if (row && px >= 0 && px < width && (overwrite || row[px] === '.')) row[px] = char
    },
    rows: () => cells.map((row) => row.join('')),
  }
}

const STEM = { s: '#4b6b3a', S: '#35502a' }
const FERN_DAY = { g: '#6dbb6a', G: '#3f8248', l: '#a6dc92', ...STEM }

// Folhas soltas (caindo e pousadas nos cards): verde, roxa e de outono, com
// realce (l), cor (L) e nervura/sombra (D).
export const LEAF_COLORS = [
  { L: '#6dbb6a', l: '#a6dc92', D: '#3f8248' },
  { L: '#a07bd6', l: '#cdb3f3', D: '#6b4a9e' },
  { L: '#e48a3c', l: '#f6b469', D: '#b0552a' },
  { L: '#cf5d3b', l: '#ee8a5f', D: '#8f3a26' },
  { L: '#e9bb4c', l: '#f7dc85', D: '#b98a2a' },
]

const LEAF_ROWS = [
  '......LL.',
  '....LLlLL',
  '...LlLLDL',
  '..LlLLDLL',
  '.LlLLDLL.',
  '.lLLDLL..',
  '.LLDLL...',
  '.LDL.....',
  'D........',
]
const MAPLE_ROWS = [
  '....L....',
  '.L..L..L.',
  '.LL.l.LL.',
  'LlLLlLLlL',
  '.LLlDlLL.',
  'LLLLDLLLL',
  '..LLDLL..',
  '....D....',
  '....D....',
]

export function leafArt(index: number): PixelArt {
  const palette = LEAF_COLORS[index % LEAF_COLORS.length]!
  // As de outono são de bordo; a verde e a roxa, folhas comuns.
  return { rows: index % LEAF_COLORS.length >= 2 ? MAPLE_ROWS : LEAF_ROWS, palette }
}

// Samambaia que nasce no canto de baixo à esquerda (atrás da sidebar ou da
// barra) e abre as frondes para cima e para a direita. Cada fronde é uma
// curva com folíolos dos dois lados: o de cima na cor (g), o de baixo na
// sombra (G) e a ponta clara (l).
export function fernArt(palette: Record<'g' | 'G' | 'l' | 's' | 'S', string> = FERN_DAY): PixelArt {
  const width = 26
  const height = 28
  const art = grid(width, height)
  const baseX = 4
  const baseY = height - 1
  const fronds = [
    { angle: -12, length: 25, bend: 3 },
    { angle: 14, length: 26, bend: 5 },
    { angle: 38, length: 22, bend: 6 },
    { angle: 62, length: 17, bend: 6 },
    { angle: 84, length: 12, bend: 4 },
  ]
  for (const frond of fronds) {
    const rad = (frond.angle * Math.PI) / 180
    const dx = Math.sin(rad)
    const dy = -Math.cos(rad)
    for (let step = 0; step <= frond.length; step++) {
      const t = step / frond.length
      // Curva: a ponta pende para fora e para baixo.
      const x = baseX + dx * step + t * t * frond.bend * Math.sign(dx || 1)
      const y = baseY + dy * step + t * t * frond.bend
      art.set(x, y, t < 0.25 ? 'S' : 's')
      if (step < 3) continue
      const leaflet = Math.max(1, Math.round((1 - t) * 5 + 0.5))
      // Folíolos perpendiculares à fronde, inclinados para a ponta, um a
      // cada pixel (folhagem cheia); a cada dois, o de cima ganha realce.
      const px = -dy
      const py = dx
      for (let k = 1; k <= leaflet; k++) {
        const tip = k === leaflet && step % 2 === 0
        art.set(x + px * k + dx * k * 0.6, y + py * k + dy * k * 0.6, tip ? 'l' : 'g', false)
        art.set(x - px * k + dx * k * 0.6, y - py * k + dy * k * 0.6, k === leaflet ? 'g' : 'G', false)
      }
    }
    // Ponta enrolada.
    const tipX = baseX + dx * frond.length + frond.bend * Math.sign(dx || 1)
    const tipY = baseY + dy * frond.length + frond.bend
    art.set(tipX, tipY - 1, 'l', false)
  }
  return { rows: art.rows(), palette }
}

// Lavanda: hastes em leque com espigas de flor no alto e folhas finas na base.
export const LAVENDER: PixelArt = (() => {
  const width = 15
  const height = 24
  const art = grid(width, height)
  const stems = [-6, -3, 0, 3, 6]
  stems.forEach((lean, index) => {
    const tall = height - 2 - Math.abs(index - 2) * 3
    for (let y = 0; y < tall; y++) {
      const t = y / tall
      const x = 7 + lean * 0.5 + lean * 0.5 * (0.45 * t + 0.55 * t * t)
      const py = height - 1 - y
      if (t > 0.62) {
        // Espiga: botões alternados, mais claros no alto.
        const char = y % 2 ? (t > 0.88 ? 'l' : 'p') : 'P'
        art.set(x, py, char)
        if (y % 2 && t < 0.95) art.set(x + (y % 4 === 1 ? 1 : -1), py, 'p')
      } else art.set(x, py, 'v')
    }
  })
  for (const [x, h] of [[1, 4], [2, 6], [12, 6], [13, 4]]) for (let y = 0; y < h; y++) art.set(x + (y > h / 2 ? (x < 7 ? -1 : 1) : 0), height - 1 - y, y > h - 2 ? 'V' : 'w')
  return { rows: art.rows(), palette: { p: '#9d7bd8', P: '#6f4fae', l: '#cdb6f4', v: '#5c7d4c', V: '#9ab88a', w: '#76966a' } }
})()

// Cogumelos vermelhos de pintinhas, um grande e um pequeno.
export const MUSHROOMS_RED: PixelArt = {
  rows: [
    '...rrrr....',
    '..rwrrwr...',
    '.rrrrrrwr..',
    '.rwrrrrrr..',
    '.RRRRRRRR..',
    '...sSss....',
    '...sSss.rwr',
    '...sSss.RRR',
    '..ssSsss.s.',
  ],
  palette: { r: '#d9573f', R: '#a93a2a', w: '#fbf1e3', s: '#e2cba6', S: '#b09271' },
}

// Broto pequeno (celular).
export const PLANT_SPROUT: PixelArt = {
  rows: ['..ll..ll.', '.lgg.lgG.', '.gGg.gGg.', '..gGsGg..', '...sG....', '..ss.....', '.ss......', 'ss.......'],
  palette: { g: FERN_DAY.g, G: FERN_DAY.G, l: FERN_DAY.l, s: STEM.s },
}

export const PLANT_FERN = fernArt()

// Borboleta batendo as asas (3 quadros: aberta, meio, fechada).
export function butterflyArt(wing: string, dark: string): PixelArt {
  return {
    rows: ['WW...WW', 'WwW.WwW', 'WywbwyW', '.WwbwW.', '.Ww.wW.', '..W.W..'],
    frames: [
      ['.......', '.WW.WW.', '.WwbwW.', '..wbw..', '..W.W..', '.......'],
      ['...b...', '...b...', '..WbW..', '..wbw..', '...W...', '.......'],
    ],
    palette: { W: dark, w: wing, y: '#fbf1e3', b: '#4a3a2a' },
  }
}
export const BUTTERFLIES = [butterflyArt('#b896e6', '#6f4fae'), butterflyArt('#f2c35a', '#b5762a'), butterflyArt('#f3a6a0', '#c2564a')]

// Trepadeira pendurada do alto: caule que ondula, folhas em coração com
// realce e, de vez em quando, uma florzinha. Sempre igual para o mesmo
// comprimento e semente.
type VinePalette = Record<'g' | 'G' | 'l' | 'p' | 'P' | 's' | 'w' | 'y', string>
const DAY_VINE: VinePalette = { g: FERN_DAY.g, G: FERN_DAY.G, l: FERN_DAY.l, p: '#a07bd6', P: '#6b4a9e', s: STEM.s, w: '#fbf1e3', y: '#f2c35a' }

export function vineArt(length: number, seed = 1, palette: VinePalette = DAY_VINE): PixelArt {
  const width = 11
  const art = grid(width, length)
  let x = 5
  for (let y = 0; y < length; y++) {
    if (y > 0 && (y * 7 + seed * 3) % 5 === 0) x = x === 5 ? (y % 2 ? 4 : 6) : 5
    art.set(x, y, 's')
    if (y > 1 && (y + seed) % 4 === 0) {
      const dir = Math.floor((y + seed) / 4) % 2 === 0 ? 1 : -1
      const accent = (y + seed * 5) % 13 === 0
      const [main, dark] = accent ? ['p', 'P'] : ['g', 'G']
      const put = (dx: number, dy: number, char: string) => art.set(x + dx * dir, y + dy, char, false)
      // Folha em coração, 4 de largura, com realce em cima.
      put(1, 0, main)
      put(2, 0, main)
      put(3, 0, dark)
      put(1, 1, dark)
      put(2, 1, main)
      put(3, 1, dark)
      put(2, 2, dark)
      put(2, -1, 'l')
      put(3, -1, main)
    }
    // Florzinha: cruz branca com miolo amarelo.
    if (y > 4 && (y + seed * 3) % 11 === 0) {
      const fx = x + ((y + seed) % 2 ? 2 : -2)
      art.set(fx, y, 'y')
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) art.set(fx + dx, y + dy, 'w', false)
    }
  }
  return { rows: art.rows(), palette }
}

// Desenho pequeno em SVG (data URI) para pousar nos cards via CSS.
export function artDataUri(art: PixelArt): string {
  const width = art.rows[0]?.length ?? 0
  const rects = art.rows
    .flatMap((row, y) => [...row].map((char, x) => (char === '.' ? '' : `<rect x='${x}' y='${y}' width='1' height='1' fill='${art.palette[char]}'/>`)))
    .join('')
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${width} ${art.rows.length}' shape-rendering='crispEdges'>${rects}</svg>`)}")`
}

export function leafDataUri(index: number): string {
  return artDataUri(leafArt(index))
}

// ── Floresta à noite ─────────────────────────────────────────────────────
// Folhagem escura, cogumelos que brilham (verde-água e lilás) e uma corujinha.

const NIGHT_GREEN = { g: '#2f6a45', G: '#1f4a31', l: '#4f8f63' }
const NIGHT_STEM = { s: '#2a3d2a' }
const GLOW_TEAL = { c: '#7fe3d4', C: '#3fb3a6' }
const GLOW_LILAC = { c: '#c49af0', C: '#8e62c9' }
const MUSHROOM_STEM = { w: '#e8fff9', S: '#c9d6c0', t: '#93a38c' }

export const NIGHT_FERN: PixelArt = fernArt({ ...NIGHT_GREEN, s: '#2a3d2a', S: '#1d2b1d' })
export const NIGHT_SPROUT: PixelArt = { rows: PLANT_SPROUT.rows, palette: { ...NIGHT_GREEN, ...NIGHT_STEM } }

export const NIGHT_VINE: VinePalette = { ...NIGHT_GREEN, p: GLOW_TEAL.c, P: GLOW_TEAL.C, ...NIGHT_STEM, w: '#cfeee7', y: GLOW_TEAL.c }

const MUSHROOM_BIG_ROWS = ['..ccccc..', '.cwcCcwc.', 'cCcccwccC', 'CCCCCCCCC', '...SSt...', '...SSt...', '..SSSSt..']
const MUSHROOM_SMALL_ROWS = ['.ccc.', 'cwcCc', 'CCCCC', '.SSt.', '.SSt.']

export const MUSHROOM_TEAL: PixelArt = { rows: MUSHROOM_BIG_ROWS, palette: { ...GLOW_TEAL, ...MUSHROOM_STEM } }
export const MUSHROOM_LILAC: PixelArt = { rows: MUSHROOM_BIG_ROWS, palette: { ...GLOW_LILAC, ...MUSHROOM_STEM } }
export const MUSHROOM_SMALL_TEAL: PixelArt = { rows: MUSHROOM_SMALL_ROWS, palette: { ...GLOW_TEAL, ...MUSHROOM_STEM } }
export const MUSHROOM_SMALL_LILAC: PixelArt = { rows: MUSHROOM_SMALL_ROWS, palette: { ...GLOW_LILAC, ...MUSHROOM_STEM } }

// Folha escura, para pousar nas linhas de tarefa.
export const NIGHT_LEAF: PixelArt = { rows: LEAF_ROWS, palette: { L: NIGHT_GREEN.g, l: NIGHT_GREEN.l, D: NIGHT_GREEN.G } }

// Corujinha num galho; a versão de olhos fechados pisca por cima.
const OWL_ROWS = [
  '.B......B.',
  '.bB....Bb.',
  '.bbbbbbbb.',
  'bffffffffb',
  'bfekffekfb',
  'bfeeffeefb',
  'bbffnnffbb',
  'bBbbnnbbBb',
  'bBbBbbBbBb',
  '.bBbBBbBb.',
  '..bbbbbb..',
  'tTttttTttt',
]
const OWL_PALETTE = { b: '#7a5a3c', B: '#5a3f28', f: '#c9a77a', e: '#f2d45c', k: '#1a1410', n: '#e0a040', t: '#4a3424', T: '#33241a' }
export const OWL: PixelArt = { rows: OWL_ROWS, palette: OWL_PALETTE }
export const OWL_BLINK: PixelArt = {
  rows: OWL_ROWS.map((row, index) => (index === 4 ? 'bfBBffBBfb' : index === 5 ? 'bffffffffb' : row)),
  palette: OWL_PALETTE,
}
