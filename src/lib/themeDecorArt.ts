// Decoração do tema game: Floresta (paleta padrão) e Floresta à noite.
// Plantas, trepadeiras, folhas, cogumelos e coruja em pixel art, desenhados
// pelo PixelArtView. Cores próprias da arte (como as dos itens).

import type { PixelArt } from './gameItemArt.ts'

const GREEN = { g: '#5fae62', G: '#3c7d45', l: '#8fd18a' }
const PURPLE = { g: '#9b72d0', G: '#6b4a9e', l: '#c7a8f0' }
const STEM = { s: '#4b6b3a' }

// Folhas soltas (caindo e pousadas nos cards): verde, roxa e de outono.
export const LEAF_COLORS = [
  { L: '#5fae62', D: '#3c7d45' },
  { L: '#9b72d0', D: '#6b4a9e' },
  { L: '#e0883a', D: '#b5592a' },
  { L: '#c95b3a', D: '#8f3a26' },
  { L: '#e8b84a', D: '#b98a2a' },
]

const LEAF_ROWS = ['....LL.', '...LLLL', '..LLLDL', '.LLLDLL', 'LLLDLL.', '.LDLL..', 'D......']
const MAPLE_ROWS = ['...L...', '.L.L.L.', '.LLLLL.', 'LLLDLLL', '.LLDLL.', '..LDL..', '...D...']

export function leafArt(index: number): PixelArt {
  const palette = LEAF_COLORS[index % LEAF_COLORS.length]!
  // As de outono são de bordo; a verde e a roxa, folhas comuns.
  return { rows: index % LEAF_COLORS.length >= 2 ? MAPLE_ROWS : LEAF_ROWS, palette }
}

// Plantas que saem de trás da sidebar (desktop) ou da barra inferior
// (celular). O caule nasce na borda esquerda/de baixo do desenho.
export const PLANT_FERN: PixelArt = {
  rows: [
    '......ll....',
    '.....lgGg...',
    '....gGgg....',
    '.ll.Gg......',
    'lgGgs.......',
    '.ggGs..ll...',
    '....s.lgGg..',
    '....sgGgg...',
    '...sGg......',
    '.l.s........',
    'lgGs........',
    'ggGs..ll....',
    '...s.lgGg...',
    '...sgGgg....',
    '..sGg.......',
    '..s.........',
    'ss..........',
  ],
  palette: { ...GREEN, ...STEM },
}

export const PLANT_PURPLE: PixelArt = {
  rows: [
    '....ll...',
    '...lgg...',
    '...gGg.l.',
    '.l..Gsgg.',
    'lgg.sGg..',
    '.gGgs....',
    '...Gs.ll.',
    '....sgGg.',
    '.ll.sGg..',
    'lgGgs....',
    '..gGs....',
    '....s....',
    '...ss....',
    'sss......',
  ],
  palette: { ...PURPLE, ...STEM },
}

export const PLANT_SPROUT: PixelArt = {
  rows: ['..ll..ll', '.lgg.lgG', '.gGg.gG.', '..gGsG..', '...sG...', '..ss....', '.ss.....', 'ss......'],
  palette: { ...GREEN, ...STEM },
}

// Trepadeira pendurada do alto: caule que ondula e folhas alternadas, com
// algumas roxas. Sempre igual para o mesmo comprimento.
type VinePalette = Record<'g' | 'G' | 'l' | 'p' | 'P' | 's', string>
const DAY_VINE: VinePalette = { ...GREEN, p: PURPLE.g, P: PURPLE.G, ...STEM }

export function vineArt(length: number, seed = 1, palette: VinePalette = DAY_VINE): PixelArt {
  const width = 9
  const rows = Array.from({ length }, () => Array(width).fill('.') as string[])
  let x = 4
  for (let y = 0; y < length; y++) {
    if (y > 0 && (y * 7 + seed * 3) % 5 === 0) x = x === 4 ? (y % 2 ? 3 : 5) : 4
    rows[y]![x] = 's'
    if (y > 1 && (y + seed) % 4 === 0) {
      const right = Math.floor((y + seed) / 4) % 2 === 0
      const purple = (y + seed * 5) % 13 === 0
      const [main, dark] = purple ? ['p', 'P'] : ['g', 'G']
      const dir = right ? 1 : -1
      const set = (dx: number, dy: number, char: string) => {
        const px = x + dx * dir
        const row = rows[y + dy]
        if (row && px >= 0 && px < width && row[px] === '.') row[px] = char
      }
      set(1, 0, main)
      set(2, 0, main)
      set(3, 0, dark)
      set(1, 1, dark)
      set(2, 1, main)
      set(2, -1, 'l')
    }
  }
  return { rows: rows.map((row) => row.join('')), palette }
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

export const NIGHT_FERN: PixelArt = { rows: PLANT_FERN.rows, palette: { ...NIGHT_GREEN, ...NIGHT_STEM } }
export const NIGHT_SPROUT: PixelArt = { rows: PLANT_SPROUT.rows, palette: { ...NIGHT_GREEN, ...NIGHT_STEM } }

export const NIGHT_VINE: VinePalette = { ...NIGHT_GREEN, p: GLOW_TEAL.c, P: GLOW_TEAL.C, ...NIGHT_STEM }

const MUSHROOM_BIG_ROWS = ['..ccccc..', '.cwcCcwc.', 'cCcccwccC', 'CCCCCCCCC', '...SSt...', '...SSt...', '..SSSSt..']
const MUSHROOM_SMALL_ROWS = ['.ccc.', 'cwcCc', 'CCCCC', '.SSt.', '.SSt.']

export const MUSHROOM_TEAL: PixelArt = { rows: MUSHROOM_BIG_ROWS, palette: { ...GLOW_TEAL, ...MUSHROOM_STEM } }
export const MUSHROOM_LILAC: PixelArt = { rows: MUSHROOM_BIG_ROWS, palette: { ...GLOW_LILAC, ...MUSHROOM_STEM } }
export const MUSHROOM_SMALL_TEAL: PixelArt = { rows: MUSHROOM_SMALL_ROWS, palette: { ...GLOW_TEAL, ...MUSHROOM_STEM } }
export const MUSHROOM_SMALL_LILAC: PixelArt = { rows: MUSHROOM_SMALL_ROWS, palette: { ...GLOW_LILAC, ...MUSHROOM_STEM } }

// Folha escura, para pousar nas linhas de tarefa.
export const NIGHT_LEAF: PixelArt = { rows: LEAF_ROWS, palette: { L: NIGHT_GREEN.l, D: NIGHT_GREEN.G } }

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
