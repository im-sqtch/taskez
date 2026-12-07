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

// Broto pequeno (celular).
export const PLANT_SPROUT: PixelArt = {
  rows: ['..ll..ll.', '.lgg.lgG.', '.gGg.gGg.', '..gGsGg..', '...sG....', '..ss.....', '.ss......', 'ss.......'],
  palette: { g: FERN_DAY.g, G: FERN_DAY.G, l: FERN_DAY.l, s: STEM.s },
}

// Passarinho em silhueta, batendo as asas (3 quadros: asas em cima, no
// meio e embaixo), para atravessar o céu do fundo da Floresta.
export const BIRD: PixelArt = {
  rows: ['dd.....dd', '..d...d..', '...ddd...'],
  frames: [
    ['.........', 'ddd...ddd', '...ddd...'],
    ['.........', '...ddd...', '.dd...dd.'],
  ],
  palette: { d: '#4a3428' },
}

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

// ── Floresta (enfeites de outono) ────────────────────────────────────────
// Trepadeira, galho, cogumelos, coroa de folhas atrás do avatar e raminhos
// atrás dos botões de criar, nas cores mornas do pôr do sol do fundo.

const AUTUMN_GREEN = { g: '#7fa84f', G: '#4f7a3a', l: '#b5d27a' }
const BARK = { s: '#6b4a2e', S: '#4a3220' }

export const AUTUMN_VINE: VinePalette = { ...AUTUMN_GREEN, p: '#e48a3c', P: '#b0552a', s: BARK.s, w: '#fbf1e3', y: '#f2c35a' }
export const AUTUMN_FERN: PixelArt = fernArt({ g: '#8fae55', G: '#5d7f3c', l: '#c4d98a', s: BARK.s, S: BARK.S })

const AMANITA = { c: '#d9472f', C: '#a8321f', w: '#fbf1e3', S: '#efe3cf', t: '#c9b89c' }
const BOLETE = { c: '#b5733f', C: '#7f4f2a', w: '#d9a46a', S: '#efe3cf', t: '#c9b89c' }
export const MUSHROOM_RED: PixelArt = { rows: MUSHROOM_BIG_ROWS, palette: AMANITA }
export const MUSHROOM_SMALL_RED: PixelArt = { rows: MUSHROOM_SMALL_ROWS, palette: AMANITA }
export const MUSHROOM_BROWN: PixelArt = { rows: MUSHROOM_BIG_ROWS, palette: BOLETE }
export const MUSHROOM_SMALL_BROWN: PixelArt = { rows: MUSHROOM_SMALL_ROWS, palette: BOLETE }

// Junta desenhos numa grade só (cada um com a sua paleta), para montar
// raminhos e coroas a partir das folhas soltas.
interface Part {
  art: PixelArt
  x: number
  y: number
  flip?: boolean
}
const KEYS = 'abcdefghijkmnopqrsuvxzABCDEFGHIJKMNOPQRSUVXZ0123456789'
function compose(width: number, height: number, parts: Part[], base?: PixelArt): PixelArt {
  const art = grid(width, height)
  const palette: Record<string, string> = {}
  const keyFor = new Map<string, string>()
  const put = (source: PixelArt, x0: number, y0: number, flip = false) => {
    source.rows.forEach((row, y) => {
      const chars = flip ? [...row].reverse() : [...row]
      chars.forEach((char, x) => {
        if (char === '.') return
        const color = source.palette[char]!
        let key = keyFor.get(color)
        if (!key) {
          key = KEYS[keyFor.size]!
          keyFor.set(color, key)
          palette[key] = color
        }
        art.set(x0 + x, y0 + y, key)
      })
    })
  }
  if (base) put(base, 0, 0)
  for (const part of parts) put(part.art, part.x, part.y, part.flip)
  return { rows: art.rows(), palette }
}

// Galho que entra pelo canto de cima à direita, com folhas presas pelo
// talo nas pontas. `drop` desce o galho (espaço para algo pousado nele).
const BRANCH_TIPS: Array<[number, number, boolean]> = [[2, 10, false], [15, 10, true], [9, 1, false], [15, 13, false], [34, 1, false]]
export function branchArt(leaves: PixelArt[], drop = 0, bark: Record<'s' | 'S', string> = BARK): PixelArt {
  const width = 46
  const height = 26 + drop
  const art = grid(width, height)
  // Galho principal: da borda direita para a esquerda, descendo de leve.
  for (let x = width - 1; x >= 6; x--) {
    const t = (width - 1 - x) / (width - 7)
    const y = 9 + drop + t * t * 9
    art.set(x, y, 's')
    if (t < 0.55) art.set(x, y + 1, 'S')
  }
  // Galhinhos, com as pontas em (23, 18), (13, 9) e (19, 21), mais o drop.
  for (const [x0, y0, dx, dy, length] of [[30, 11, -1, 1, 7], [18, 14, -1, -1, 5], [24, 13, -0.6, 1, 8]] as const) {
    for (let k = 1; k <= length; k++) art.set(x0 + dx * k, y0 + drop + dy * k, 's')
  }
  const wood: PixelArt = { rows: art.rows(), palette: bark }
  // Folhas nas pontas (o talo do bordo sai do meio, embaixo; o da folha
  // comum, do canto).
  const parts = leaves.slice(0, BRANCH_TIPS.length).map((leaf, index) => {
    const [x, y, flip] = BRANCH_TIPS[index]!
    return { art: leaf, x, y: y + drop, flip }
  })
  return compose(width, height, parts, wood)
}
export const AUTUMN_BRANCH: PixelArt = branchArt([leafArt(2), leafArt(0), leafArt(4), leafArt(3), leafArt(4)])

// Coroa de folhas atrás da foto do perfil: dois ramos que sobem dos lados,
// abertos em cima.
export function wreathArt(leaves: PixelArt[]): PixelArt {
  const size = 44
  const center = size / 2
  const radius = 18
  const parts: Part[] = []
  let index = 0
  // Do alto de cada lado (60°) até embaixo, no meio (180°).
  for (let angle = 60; angle <= 180; angle += 20) {
    const rad = (angle * Math.PI) / 180
    for (const side of [1, -1]) {
      const x = center + side * Math.sin(rad) * radius - 4.5
      const y = center - Math.cos(rad) * radius - 4.5
      parts.push({ art: leaves[index % leaves.length]!, x: Math.round(x), y: Math.round(y), flip: side < 0 })
    }
    index++
  }
  return compose(size, size, parts)
}
export const AUTUMN_WREATH: PixelArt = wreathArt([0, 2, 4, 3, 0, 4, 2].map(leafArt))

// Raminho de folhas que aparece atrás dos dois lados do botão de criar.
export function sprigArt(leaves: [PixelArt, PixelArt, PixelArt, PixelArt]): PixelArt {
  return compose(30, 12, [
    { art: leaves[0], x: 0, y: 2, flip: true },
    { art: leaves[1], x: 6, y: 0, flip: true },
    { art: leaves[2], x: 15, y: 0 },
    { art: leaves[3], x: 21, y: 2 },
  ])
}
export const AUTUMN_SPRIG: PixelArt = sprigArt([leafArt(2), leafArt(0), leafArt(4), leafArt(3)])

// Floresta à noite: as mesmas peças em folhagem escura, com folhas que
// brilham em verde-água e lilás.
const NIGHT_LEAF_TEAL: PixelArt = { rows: LEAF_ROWS, palette: { L: GLOW_TEAL.C, l: GLOW_TEAL.c, D: '#1f6f68' } }
const NIGHT_LEAF_LILAC: PixelArt = { rows: LEAF_ROWS, palette: { L: GLOW_LILAC.C, l: GLOW_LILAC.c, D: '#5a3a8a' } }
const NIGHT_BARK = { s: '#3a2c2a', S: '#271c1b' }
// Galho mais baixo, com espaço para a coruja pousar (ver ThemeDecor).
export const NIGHT_BRANCH_DROP = 12
export const NIGHT_BRANCH: PixelArt = branchArt([NIGHT_LEAF, NIGHT_LEAF_TEAL, NIGHT_LEAF, NIGHT_LEAF_LILAC], NIGHT_BRANCH_DROP, NIGHT_BARK)
export const NIGHT_WREATH: PixelArt = wreathArt([NIGHT_LEAF, NIGHT_LEAF_TEAL, NIGHT_LEAF, NIGHT_LEAF_LILAC])
export const NIGHT_SPRIG: PixelArt = sprigArt([NIGHT_LEAF, NIGHT_LEAF_TEAL, NIGHT_LEAF_LILAC, NIGHT_LEAF])

// ── Masmorra (ruínas com musgo e cristais) ───────────────────────────────

const MOSS = { g: '#7a9a3c', G: '#4f6b2a', l: '#a9c45e' }
const STONE = { s: '#6f6655', S: '#4d4639', t: '#8f8670' }
const CRYSTAL_CYAN = { c: '#5fd8e8', C: '#2b9fb8', w: '#d8fbff' }
const CRYSTAL_LILAC = { c: '#c08ae8', C: '#8a55c0', w: '#f1e0ff' }

export const DUNGEON_VINE: VinePalette = { ...MOSS, p: '#e07ab0', P: '#a8487e', s: '#4a5a2a', w: '#f6c6dc', y: '#f2d45c' }
const IVY_LEAF: PixelArt = { rows: LEAF_ROWS, palette: { L: MOSS.g, l: MOSS.l, D: MOSS.G } }
const IVY_LEAF_DARK: PixelArt = { rows: LEAF_ROWS, palette: { L: MOSS.G, l: MOSS.g, D: '#34481c' } }
const PINK_FLOWER: PixelArt = { rows: ['.p.', 'pyp', '.p.'], palette: { p: '#e07ab0', y: '#f2d45c' } }

const CRYSTAL_ROWS = [
  '..c......',
  '.cwc...c.',
  '.cwC..cwc',
  '.cwC..cwC',
  '.cwCc.cwC',
  'ccwCwccwC',
  'cCwCwCcwC',
  'tSSSSSSSt',
]
const CRYSTAL_SMALL_ROWS = ['.c...', 'cwc.c', 'cwCcw', 'cwCcC', 'tSSSt']
export const CRYSTAL_BLUE: PixelArt = { rows: CRYSTAL_ROWS, palette: { ...CRYSTAL_CYAN, ...STONE } }
export const CRYSTAL_PURPLE: PixelArt = { rows: CRYSTAL_ROWS, palette: { ...CRYSTAL_LILAC, ...STONE } }
export const CRYSTAL_SMALL_BLUE: PixelArt = { rows: CRYSTAL_SMALL_ROWS, palette: { ...CRYSTAL_CYAN, ...STONE } }
export const CRYSTAL_SMALL_PURPLE: PixelArt = { rows: CRYSTAL_SMALL_ROWS, palette: { ...CRYSTAL_LILAC, ...STONE } }

// Pedras soltas no chão, com um tufo de musgo.
export const RUBBLE: PixelArt = {
  rows: ['......gg.....', '..tt.glg.....', '.tsst.g..tt..', 'tssSs...tssS.', 'sssSSs.tssSSs', 'SSSSSS.SSSSSS'],
  palette: { ...STONE, ...MOSS },
}

// Teia de aranha presa no canto de cima à direita: fios saindo do canto e
// anéis ligando os fios.
function cobwebArt(): PixelArt {
  const size = 26
  const art = grid(size, size)
  const corner: [number, number] = [size - 1, 0]
  const angles = [180, 198, 216, 234, 252, 270].map((deg) => (deg * Math.PI) / 180)
  const point = (angle: number, radius: number): [number, number] => [corner[0] + Math.cos(angle) * radius, corner[1] - Math.sin(angle) * radius]
  const line = (from: [number, number], to: [number, number], char: string) => {
    const steps = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) * 2)
    for (let k = 0; k <= steps; k++) art.set(from[0] + ((to[0] - from[0]) * k) / steps, from[1] + ((to[1] - from[1]) * k) / steps, char)
  }
  for (const angle of angles) line(corner, point(angle, size), 'w')
  for (const radius of [6, 11, 16, 21]) {
    for (let index = 0; index < angles.length - 1; index++) {
      // O anel cede um pouco no meio de cada vão, como fio solto.
      const a = point(angles[index]!, radius)
      const b = point(angles[index + 1]!, radius)
      const mid: [number, number] = [(a[0] + b[0]) / 2 + 0.8, (a[1] + b[1]) / 2 + 0.8]
      line(a, mid, 'W')
      line(mid, b, 'W')
    }
  }
  return { rows: art.rows(), palette: { w: '#d9d3c3', W: '#b3ad9d' } }
}
export const COBWEB: PixelArt = cobwebArt()

// Coroa de hera com florzinhas rosa, como as das colunas.
export const DUNGEON_WREATH: PixelArt = compose(
  44,
  44,
  [
    { art: PINK_FLOWER, x: 5, y: 20 },
    { art: PINK_FLOWER, x: 36, y: 20 },
    { art: PINK_FLOWER, x: 20, y: 39 },
    { art: PINK_FLOWER, x: 9, y: 31 },
    { art: PINK_FLOWER, x: 32, y: 31 },
  ],
  wreathArt([IVY_LEAF, IVY_LEAF_DARK, IVY_LEAF]),
)
export const DUNGEON_SPRIG: PixelArt = sprigArt([IVY_LEAF_DARK, IVY_LEAF, IVY_LEAF, IVY_LEAF_DARK])
export const DUNGEON_FLOWER: PixelArt = PINK_FLOWER
export const DUNGEON_IVY_LEAF: PixelArt = IVY_LEAF

// Morcego batendo as asas (3 quadros), para atravessar as ruínas.
export const BAT: PixelArt = {
  rows: ['b.......b', 'bb.....bb', '.bbbbbbb.', '...beb...'],
  frames: [
    ['.........', 'bbb.b.bbb', '.bbbbbbb.', '...beb...'],
    ['.........', '....b....', '.bbbbbbb.', 'bb.beb.bb'],
  ],
  palette: { b: '#2a2230', e: '#e8c84c' },
}

// Oceano: praia à noite com ondas que brilham. Mata escura com brilhos
// ciano, folhas de coqueiro, conchas, estrela-do-mar e pedras azuladas.
const JUNGLE = { g: '#2c5a52', G: '#1c3d3a', l: '#3f7d70' }
const SEA_GLOW = { c: '#7fe8f5', C: '#34b6e8' }
const SHORE_ROCK = { s: '#3a4f8a', S: '#26356a', t: '#5a73b8' }

export const OCEAN_VINE: VinePalette = { ...JUNGLE, p: SEA_GLOW.c, P: SEA_GLOW.C, s: '#24433d', w: '#d8fbff', y: SEA_GLOW.c }
const KELP_LEAF: PixelArt = { rows: LEAF_ROWS, palette: { L: JUNGLE.l, l: '#5fa892', D: JUNGLE.G } }
const KELP_LEAF_GLOW: PixelArt = { rows: LEAF_ROWS, palette: { L: SEA_GLOW.C, l: SEA_GLOW.c, D: '#1f6f8f' } }

// Concha em leque (rosada) e estrela-do-mar (coral).
export const SHELL: PixelArt = {
  rows: ['..wpwpw..', '.wpPpPpw.', 'wpPwpwPpw', 'pPwpPpwPp', '.pPpPpPp.', '..PpPpP..', '...PPP...'],
  palette: { w: '#fbe3dc', p: '#f0a8a0', P: '#c8726e' },
}
export const SHELL_SMALL: PixelArt = { rows: ['.wpw.', 'wpPpw', 'pPpPp', '.PPP.'], palette: SHELL.palette }
export const STARFISH: PixelArt = {
  rows: ['....o....', '....o....', '...oOo...', 'ooooOoooo', '.oOOyOOo.', '..oOOOo..', '..oO.Oo..', '.oO...Oo.', '.o.....o.'],
  palette: { o: '#f2876a', O: '#c9583f', y: '#ffd27a' },
}
export const STARFISH_SMALL: PixelArt = { rows: ['..o..', 'ooOoo', '.oyo.', 'o...o'], palette: STARFISH.palette }

// Pedras azuladas da beira-mar, com alga.
export const SHORE_ROCKS: PixelArt = { rows: RUBBLE.rows, palette: { ...SHORE_ROCK, g: JUNGLE.l, G: JUNGLE.G, l: SEA_GLOW.C } }

// Folhas de coqueiro entrando pelo canto de cima à direita: folhas
// compridas que caem em arco, com folíolos pendurados dos dois lados.
function palmCornerArt(): PixelArt {
  const width = 48
  const height = 30
  const art = grid(width, height)
  // Ângulo inicial (graus; 180 é para a esquerda, 90 para baixo), comprimento e quanto cai.
  const fronds: Array<[number, number, number]> = [
    [172, 44, 1.6],
    [150, 30, 1.8],
    [118, 20, 1.2],
  ]
  const rad = (deg: number) => (deg * Math.PI) / 180
  for (const [start, length, droop] of fronds) {
    let x = width - 1
    let y = 0
    let angle = start
    for (let k = 0; k < length; k++) {
      x += Math.cos(rad(angle))
      y += Math.sin(rad(angle))
      // A folha vai caindo para baixo.
      angle = Math.max(95, angle - droop * (k / length) * 2.4)
      art.set(x, y, 's')
      if (k > 1 && k % 2 === 0) {
        const size = Math.max(1, Math.round(6 * (1 - k / length) + 1))
        for (const side of [-1, 1]) {
          const dir = angle + side * 62
          for (let d = 1; d <= size; d++) {
            const char = d === size ? 'l' : side < 0 ? 'G' : 'g'
            art.set(x + Math.cos(rad(dir)) * d, y + Math.abs(Math.sin(rad(dir))) * d, char, false)
          }
        }
      }
    }
  }
  return { rows: art.rows(), palette: { s: '#3a5a32', g: JUNGLE.l, G: JUNGLE.g, l: '#5fa892' } }
}
export const PALM_CORNER: PixelArt = palmCornerArt()

// Bolhas (anel com brilho) e coroa do perfil: um pouco de alga subindo
// por baixo e bolhas soltas pelos lados e em cima.
const BUBBLE_PALETTE = { b: '#8fdff2', w: '#ffffff', B: '#4fb8d8' }
export const BUBBLE: PixelArt = { rows: ['.bbb.', 'bw..b', 'b...B', 'b..BB', '.BBB.'], palette: BUBBLE_PALETTE }
const BUBBLE_SMALL: PixelArt = { rows: ['.bb.', 'bw.B', 'b..B', '.BB.'], palette: BUBBLE_PALETTE }
function oceanWreathArt(): PixelArt {
  const size = 44
  const center = size / 2
  const parts: Part[] = []
  const around = (angle: number, radius: number, art: PixelArt, flip = false) => {
    const rad = (angle * Math.PI) / 180
    const half = (art.rows[0]!.length - 1) / 2
    parts.push({ art, x: Math.round(center + Math.sin(rad) * radius - half), y: Math.round(center - Math.cos(rad) * radius - half), flip })
  }
  // Alga só na parte de baixo.
  ;[130, 155, 180].forEach((angle, index) => {
    around(angle, 18, index % 2 ? KELP_LEAF_GLOW : KELP_LEAF)
    if (angle < 180) around(-angle, 18, index % 2 ? KELP_LEAF_GLOW : KELP_LEAF, true)
  })
  // Bolhas de tamanhos variados subindo pelos lados.
  const bubbles: Array<[number, number, boolean]> = [[102, 19, true], [80, 19, false], [60, 18, true], [40, 19, false], [22, 18, false]]
  for (const [angle, radius, big] of bubbles) {
    around(angle, radius, big ? BUBBLE : BUBBLE_SMALL)
    around(-angle - 6, radius - 1, big ? BUBBLE_SMALL : BUBBLE)
  }
  return compose(size, size, parts)
}
export const OCEAN_WREATH: PixelArt = oceanWreathArt()
export const OCEAN_SPRIG: PixelArt = sprigArt([KELP_LEAF, KELP_LEAF_GLOW, KELP_LEAF_GLOW, KELP_LEAF])

// Moonlight: noite estrelada no campo. Folhagem escura azulada com folhas
// lavanda, lampião, estrelinhas e nuvenzinhas.
const MOON_GREEN = { g: '#2c3a5a', G: '#1d2640', l: '#45588a' }
const LAVENDER = { c: '#b9a3ec', C: '#8a72cc', w: '#efe6ff' }
const MOON_LEAF: PixelArt = { rows: LEAF_ROWS, palette: { L: MOON_GREEN.g, l: MOON_GREEN.l, D: MOON_GREEN.G } }
const MOON_LEAF_LAVENDER: PixelArt = { rows: LEAF_ROWS, palette: { L: LAVENDER.C, l: LAVENDER.c, D: '#5e4a9a' } }
const MOON_BARK = { s: '#2a2438', S: '#1b1726' }

export const MOON_BRANCH: PixelArt = branchArt([MOON_LEAF, MOON_LEAF_LAVENDER, MOON_LEAF, MOON_LEAF_LAVENDER, MOON_LEAF], 0, MOON_BARK)
export const MOON_FERN: PixelArt = fernArt({ ...MOON_GREEN, s: '#232c48', S: '#181e33' })

// Estrelinha de quatro pontas e flor-da-lua branca.
export const STAR_SMALL: PixelArt = { rows: ['..y..', '..y..', 'yywyy', '..y..', '..y..'], palette: { y: '#ffe9a8', w: '#ffffff' } }
const STAR_TINY: PixelArt = { rows: ['.y.', 'ywy', '.y.'], palette: STAR_SMALL.palette }
export const MOONFLOWER: PixelArt = {
  rows: ['.w.w.', 'wwyww', '.www.', '..g..', '.gg..', '..g..'],
  palette: { w: '#f1ecff', y: '#ffe08a', g: MOON_GREEN.l },
}

// Lampião aceso, com alça e vidro amarelo.
export const LANTERN: PixelArt = {
  rows: ['..kkk..', '.k...k.', '.kkkkk.', 'kYyyyYk', 'kyywyyk', 'kyywyyk', 'kYyyyYk', '.kkkkk.', '..kkk..'],
  palette: { k: '#2a2438', y: '#ffd36a', Y: '#e8a840', w: '#fff6d0' },
}

// Nuvenzinha lavanda que atravessa o céu bem devagar.
function cloudArt(): PixelArt {
  const width = 38
  const height = 15
  const art = grid(width, height)
  // Bolas que formam a nuvem (centro e raio), com base reta embaixo.
  const puffs: Array<[number, number, number]> = [[7, 10, 4], [13, 7, 5], [21, 5, 6], [28, 8, 5], [33, 10, 4]]
  const inside = (x: number, y: number) => y <= 13 && puffs.some(([cx, cy, r]) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!inside(x, y)) continue
      art.set(x, y, !inside(x, y - 1) || !inside(x, y - 2) ? 'w' : y >= 12 ? 'C' : 'c')
    }
  }
  return { rows: art.rows(), palette: { ...LAVENDER, w: '#e2d8fa' } }
}
export const MOON_CLOUD: PixelArt = cloudArt()

// Coroa de folhas com estrelinhas e raminho dos botões de criar.
export const MOON_WREATH: PixelArt = compose(
  44,
  44,
  [
    { art: STAR_SMALL, x: 4, y: 8 },
    { art: STAR_TINY, x: 37, y: 12 },
    { art: STAR_TINY, x: 10, y: 2 },
    { art: STAR_SMALL, x: 33, y: 3 },
  ],
  wreathArt([MOON_LEAF, MOON_LEAF_LAVENDER, MOON_LEAF]),
)
export const MOON_SPRIG: PixelArt = sprigArt([MOON_LEAF, MOON_LEAF_LAVENDER, MOON_LEAF_LAVENDER, MOON_LEAF])
export const MOON_LEAF_ART: PixelArt = MOON_LEAF
export const MOON_LEAF_LAVENDER_ART: PixelArt = MOON_LEAF_LAVENDER

// Espaço sideral: foguetinho, satélite, asteroides, planetinha com anel,
// disco voador e estrelinhas, nas cores do céu e do violeta neon.
const NEON = { v: '#b27aff', V: '#8a3dff', n: '#5a22b8' }
const SPACE_STAR: PixelArt = { rows: ['..w..', '..v..', 'wvWvw', '..v..', '..w..'], palette: { w: '#d9c4ff', v: NEON.v, W: '#ffffff' } }
const SPACE_STAR_TINY: PixelArt = { rows: ['.v.', 'vWv', '.v.'], palette: { v: NEON.v, W: '#ffffff' } }
export const SPACE_STAR_ART: PixelArt = SPACE_STAR

export const ROCKET: PixelArt = {
  rows: [
    '...ww...',
    '..wWWw..',
    '..wWWw..',
    '.wWccWw.',
    '.wWcCWw.',
    '.wWWWWw.',
    '.wWWWWw.',
    'rwWWWWwr',
    'rrwWWwrr',
    'r.oyyo.r',
    '...oo...',
    '...o....',
  ],
  palette: { w: '#c9cde8', W: '#eef0ff', c: '#7fd8ff', C: '#3a8fd0', r: '#e2506a', o: '#ff9a3c', y: '#ffe07a' },
}

export const SATELLITE: PixelArt = {
  rows: [
    'bbbb.......bbbb',
    'bBbB.......bBbB',
    'bbbb..ggg..bbbb',
    'bBbBkkgGgkkbBbB',
    'bbbb..ggg..bbbb',
    'bBbB...k...bBbB',
    'bbbb...v...bbbb',
  ],
  palette: { b: '#3d4fa8', B: '#6a7ee0', g: '#c9cde8', G: '#eef0ff', k: '#8890b8', v: NEON.v },
}

export const ASTEROID: PixelArt = {
  rows: ['..aaaa..', '.aAaaAa.', 'aaaDaaaa', 'aAaaaaDa', 'aaDaaAaa', '.aaaaaa.', '..aDDa..'],
  palette: { a: '#4a4870', A: '#6c6a98', D: '#2e2c4c' },
}
export const ASTEROID_SMALL: PixelArt = { rows: ['.aa.', 'aAaa', 'aaDa', '.aa.'], palette: ASTEROID.palette }

// Planetinha com anel (o anel passa na frente embaixo e atrás em cima).
function ringedPlanetArt(): PixelArt {
  const width = 26
  const height = 18
  const art = grid(width, height)
  const cx = 13
  const cy = 9
  const r = 6
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const d = Math.hypot(x - cx, y - cy)
      if (d <= r) art.set(x, y, x - cx + (y - cy) < -3 ? 'p' : d > r - 1.2 ? 'P' : 'q')
    }
  }
  // Anel inclinado: a metade de trás some atrás do planeta.
  for (let step = 0; step < 360; step += 2) {
    const a = (step * Math.PI) / 180
    const x = cx + Math.cos(a) * 12
    const y = cy + Math.sin(a) * 3 + (x - cx) * 0.22
    const front = Math.sin(a) > 0
    art.set(x, y, front ? 'v' : 'V', front)
  }
  return { rows: art.rows(), palette: { p: '#f2a0d0', q: '#d46aa8', P: '#9a3c7c', v: NEON.v, V: NEON.n } }
}
export const RINGED_PLANET: PixelArt = ringedPlanetArt()

// Disco voador piscando (3 quadros nas luzinhas de baixo).
export const UFO: PixelArt = {
  rows: ['...ccc...', '..cCCCc..', '.ggggggg.', 'gGyGgGyGg', '.ggggggg.'],
  frames: [
    ['...ccc...', '..cCCCc..', '.ggggggg.', 'gGgGyGgGg', '.ggggggg.'],
    ['...ccc...', '..cCCCc..', '.ggggggg.', 'gGgGgGgGy', '.ggggggg.'],
  ],
  palette: { c: '#7fd8ff', C: '#c9f0ff', g: '#8890b8', G: '#5a6090', y: '#ffe07a' },
}

// Coroa do perfil: estrelinhas e dois planetinhas girando em volta.
const PLANET_TINY: PixelArt = { rows: ['.pp.', 'pqqp', 'pqqP', '.PP.'], palette: { p: '#7fd8ff', q: '#3a8fd0', P: '#2a5f9a' } }
const PLANET_TINY_PINK: PixelArt = { rows: ['.pp.', 'pqqp', 'pqqP', '.PP.'], palette: { p: '#f2a0d0', q: '#d46aa8', P: '#9a3c7c' } }
function spaceWreathArt(): PixelArt {
  const size = 44
  const center = size / 2
  const parts: Part[] = []
  const pieces = [SPACE_STAR, SPACE_STAR_TINY, PLANET_TINY, SPACE_STAR_TINY, SPACE_STAR, SPACE_STAR_TINY, PLANET_TINY_PINK, SPACE_STAR_TINY, SPACE_STAR, SPACE_STAR_TINY]
  pieces.forEach((art, index) => {
    const angle = ((index * 36 + 10) * Math.PI) / 180
    const half = (art.rows[0]!.length - 1) / 2
    parts.push({ art, x: Math.round(center + Math.sin(angle) * 19 - half), y: Math.round(center - Math.cos(angle) * 19 - half) })
  })
  return compose(size, size, parts)
}
export const SPACE_WREATH: PixelArt = spaceWreathArt()
export const SPACE_SPRIG: PixelArt = compose(30, 12, [
  { art: SPACE_STAR, x: 0, y: 4 },
  { art: SPACE_STAR_TINY, x: 7, y: 1 },
  { art: PLANET_TINY, x: 18, y: 2 },
  { art: SPACE_STAR, x: 24, y: 5 },
])

// Sonhos: floresta encantada azul. Folhagem azul com folhas que brilham em
// ciano e lilás, cogumelos luminosos e borboletas de luz.
const DREAM_BLUE = { g: '#2c4fb8', G: '#1d3380', l: '#4a78e0' }
const DREAM_CYAN = { c: '#7fe8ff', C: '#34b6e8' }
const DREAM_VIOLET = { c: '#c49af0', C: '#8a5cf0' }
const DREAM_LEAF: PixelArt = { rows: LEAF_ROWS, palette: { L: DREAM_BLUE.g, l: DREAM_BLUE.l, D: DREAM_BLUE.G } }
const DREAM_LEAF_CYAN: PixelArt = { rows: LEAF_ROWS, palette: { L: DREAM_CYAN.C, l: DREAM_CYAN.c, D: '#1f6fa8' } }
const DREAM_LEAF_VIOLET: PixelArt = { rows: LEAF_ROWS, palette: { L: DREAM_VIOLET.C, l: DREAM_VIOLET.c, D: '#5a3a9a' } }
const DREAM_BARK = { s: '#2a2c5e', S: '#1b1c40' }
const DREAM_STEM = { w: '#e8f6ff', S: '#a8b8e8', t: '#6a7cc0' }

export const DREAM_VINE: VinePalette = { ...DREAM_BLUE, p: DREAM_CYAN.c, P: DREAM_CYAN.C, s: '#1b2a6a', w: '#d8f6ff', y: DREAM_CYAN.c }
export const DREAM_BRANCH: PixelArt = branchArt([DREAM_LEAF, DREAM_LEAF_CYAN, DREAM_LEAF, DREAM_LEAF_VIOLET, DREAM_LEAF_CYAN], 0, DREAM_BARK)
export const DREAM_FERN: PixelArt = fernArt({ ...DREAM_BLUE, s: '#1b2a6a', S: '#121d4c' })
export const DREAM_MUSHROOM: PixelArt = { rows: MUSHROOM_BIG_ROWS, palette: { ...DREAM_CYAN, ...DREAM_STEM } }
export const DREAM_MUSHROOM_VIOLET: PixelArt = { rows: MUSHROOM_BIG_ROWS, palette: { ...DREAM_VIOLET, ...DREAM_STEM } }
export const DREAM_MUSHROOM_SMALL: PixelArt = { rows: MUSHROOM_SMALL_ROWS, palette: { ...DREAM_CYAN, ...DREAM_STEM } }
export const DREAM_MUSHROOM_SMALL_VIOLET: PixelArt = { rows: MUSHROOM_SMALL_ROWS, palette: { ...DREAM_VIOLET, ...DREAM_STEM } }

// Borboleta de luz batendo as asas (aberta, no meio e fechada).
export const BUTTERFLY: PixelArt = {
  rows: ['cc.....cc', 'cwc...cwc', 'cwwc.cwwc', '.cwwkwwc.', '..cckcc..', '.cwc.cwc.', '.cc...cc.'],
  frames: [
    ['.........', '.cc...cc.', '.cwc.cwc.', '.cwwkwwc.', '..cckcc..', '..cw.wc..', '..c...c..'],
    ['.........', '..c...c..', '..cwkwc..', '..cwkwc..', '...ckc...', '..cw.wc..', '..c...c..'],
  ],
  palette: { c: '#9fe8ff', w: '#ffffff', k: '#3a4fa8' },
}
const BUTTERFLY_VIOLET: PixelArt = { rows: BUTTERFLY.rows, palette: { c: '#d4b4ff', w: '#ffffff', k: '#5a3a9a' } }
export const BUTTERFLY_ART: PixelArt = { rows: BUTTERFLY.rows, palette: BUTTERFLY.palette }

// Coroa de folhas com borboletinhas e raminho dos botões de criar.
export const DREAM_WREATH: PixelArt = compose(
  44,
  44,
  [
    { art: BUTTERFLY_ART, x: 2, y: 6 },
    { art: BUTTERFLY_VIOLET, x: 33, y: 4 },
    { art: STAR_TINY, x: 18, y: 0 },
  ],
  wreathArt([DREAM_LEAF, DREAM_LEAF_CYAN, DREAM_LEAF, DREAM_LEAF_VIOLET]),
)
export const DREAM_SPRIG: PixelArt = sprigArt([DREAM_LEAF, DREAM_LEAF_CYAN, DREAM_LEAF_VIOLET, DREAM_LEAF])
export const DREAM_LEAF_ART: PixelArt = DREAM_LEAF
export const DREAM_LEAF_VIOLET_ART: PixelArt = DREAM_LEAF_VIOLET

// Jardim lo-fi: quintal à noite. Folhagem verde com florzinhas rosa, vasos
// de barro, lampiões e mariposas.
const GARDEN_GREEN = { g: '#4f8f3a', G: '#2f5f2a', l: '#7fbf5a' }
const GARDEN_PINK = { p: '#e86a8a', P: '#b8466a' }
const GARDEN_LEAF: PixelArt = { rows: LEAF_ROWS, palette: { L: GARDEN_GREEN.g, l: GARDEN_GREEN.l, D: GARDEN_GREEN.G } }
const GARDEN_LEAF_LIGHT: PixelArt = { rows: LEAF_ROWS, palette: { L: GARDEN_GREEN.l, l: '#b5e08a', D: GARDEN_GREEN.g } }
const GARDEN_PETAL: PixelArt = { rows: LEAF_ROWS, palette: { L: GARDEN_PINK.p, l: '#f6a0b8', D: GARDEN_PINK.P } }
const GARDEN_FLOWER: PixelArt = { rows: ['.p.', 'pyp', '.p.'], palette: { p: GARDEN_PINK.p, y: '#ffd36a' } }
const GARDEN_BARK = { s: '#5a3e2a', S: '#3d2a1c' }
const TERRACOTTA = { t: '#8f4a26', T: '#c8703a' }

export const GARDEN_VINE: VinePalette = { ...GARDEN_GREEN, p: GARDEN_PINK.p, P: GARDEN_PINK.P, s: '#3d5a2a', w: '#f6a0b8', y: '#ffd36a' }
export const GARDEN_BRANCH: PixelArt = branchArt([GARDEN_LEAF, GARDEN_PETAL, GARDEN_LEAF_LIGHT, GARDEN_LEAF, GARDEN_PETAL], 0, GARDEN_BARK)
export const GARDEN_FERN: PixelArt = fernArt({ ...GARDEN_GREEN, s: '#3d5a2a', S: '#2a3f1e' })

// Vaso de barro com flores (grande e pequeno).
export const FLOWER_POT: PixelArt = {
  rows: ['.pp...pp.', 'pyp.g.pyp', '.pp.g.pp.', 'g.Gggg..g', '.ggg.gGg.', 'tTTTTTTTt', '.tTTTTTt.', '.tTTTTTt.', '..tTTTt..'],
  palette: { ...GARDEN_PINK, y: '#ffd36a', ...GARDEN_GREEN, ...TERRACOTTA },
}
export const FLOWER_POT_SMALL: PixelArt = { rows: ['.p.p.', 'pypyp', '.g.g.', 'tTTTt', '.tTt.'], palette: FLOWER_POT.palette }

// Mariposa clarinha batendo as asas (mesmo desenho da borboleta do Sonhos).
export const MOTH: PixelArt = { rows: BUTTERFLY.rows, frames: BUTTERFLY.frames, palette: { c: '#e8d9b8', w: '#fff4dc', k: '#6a5236' } }

// Coroa de folhas com florzinhas rosa e raminho dos botões de criar.
export const GARDEN_WREATH: PixelArt = compose(
  44,
  44,
  [
    { art: GARDEN_FLOWER, x: 5, y: 12 },
    { art: GARDEN_FLOWER, x: 36, y: 12 },
    { art: GARDEN_FLOWER, x: 9, y: 30 },
    { art: GARDEN_FLOWER, x: 32, y: 30 },
    { art: GARDEN_FLOWER, x: 20, y: 38 },
  ],
  wreathArt([GARDEN_LEAF, GARDEN_LEAF_LIGHT, GARDEN_PETAL, GARDEN_LEAF]),
)
export const GARDEN_SPRIG: PixelArt = sprigArt([GARDEN_LEAF, GARDEN_PETAL, GARDEN_LEAF_LIGHT, GARDEN_LEAF])
export const GARDEN_LEAF_ART: PixelArt = GARDEN_LEAF
export const GARDEN_FLOWER_ART: PixelArt = GARDEN_FLOWER
export const GARDEN_PETAL_ART: PixelArt = GARDEN_PETAL

// Lar do dragão: mata verde-azulada com vaga-lumes. Folhagem escura com
// folhas verde-limão, cogumelos com pintas que brilham, ovo de dragão e um
// dragãozinho que atravessa a tela.
const LAIR_GREEN = { g: '#1f5a4a', G: '#123a32', l: '#2f7a62' }
const LAIR_LIME = { c: '#c8e04a', C: '#7fae1c' }
const LAIR_LEAF: PixelArt = { rows: LEAF_ROWS, palette: { L: LAIR_GREEN.g, l: LAIR_GREEN.l, D: LAIR_GREEN.G } }
const LAIR_LEAF_LIME: PixelArt = { rows: LEAF_ROWS, palette: { L: LAIR_LIME.C, l: LAIR_LIME.c, D: '#4f7a12' } }
const LAIR_BARK = { s: '#163430', S: '#0c2220' }
const LAIR_MUSHROOM_PALETTE = { c: '#1a4a42', C: '#0f302b', w: '#e8f04a', S: '#2a5a50', t: '#18403a' }

export const LAIR_VINE: VinePalette = { ...LAIR_GREEN, p: LAIR_LIME.c, P: LAIR_LIME.C, s: '#163430', w: '#f4f8a0', y: '#e8f04a' }
export const LAIR_BRANCH: PixelArt = branchArt([LAIR_LEAF, LAIR_LEAF_LIME, LAIR_LEAF, LAIR_LEAF, LAIR_LEAF_LIME], 0, LAIR_BARK)
export const LAIR_FERN: PixelArt = fernArt({ ...LAIR_GREEN, s: '#163430', S: '#0c2220' })
export const LAIR_MUSHROOM: PixelArt = { rows: MUSHROOM_BIG_ROWS, palette: LAIR_MUSHROOM_PALETTE }
export const LAIR_MUSHROOM_SMALL: PixelArt = { rows: MUSHROOM_SMALL_ROWS, palette: LAIR_MUSHROOM_PALETTE }

// Vaga-lume parado (um pontinho amarelo com brilho em volta).
export const FIREFLY_DOT: PixelArt = { rows: ['.y.', 'yYy', '.y.'], palette: { y: '#c8e04a', Y: '#fbff9a' } }

// Ovo de dragão verde com pintas limão.
export const DRAGON_EGG: PixelArt = {
  rows: ['..ggg..', '.gGlgg.', 'gGgggyg', 'gggyggg', 'gyggGgg', 'ggggggG', 'gGgyggG', '.gggGG.', '..GGG..'],
  palette: { g: '#2f7a62', G: '#1a4a42', l: '#6fc0a0', y: '#c8e04a' },
}

// Dragãozinho voando, batendo as asas (em cima, no meio e embaixo).
export const DRAGONLING: PixelArt = {
  rows: ['......W.........', '.....WW.........', '....WWW.....HH..', '...WWWW....HHHH.', 'T..BBBBBBBBHHeHh', '.TBBbbbbBBBH....', '..T.B..B........', '....L..L........'],
  frames: [
    ['................', '................', '............HH..', '..WWWWWWW..HHHH.', 'T..BBBBBBBBHHeHh', '.TBBbbbbBBBH....', '..T.B..B........', '....L..L........'],
    ['................', '................', '............HH..', '...........HHHH.', 'T..BBBBBBBBHHeHh', '.TBBWWWWBBBH....', '..T.WWWW........', '....LWWL........'],
  ],
  palette: { W: '#3fa07a', B: '#2f7a62', H: '#2f7a62', T: '#2f7a62', b: '#c8e04a', L: '#1a4a42', e: '#fbff9a', h: '#1a4a42' },
}

// Asas de dragão abertas atrás da foto do perfil (no lugar da coroa), com
// os ossos dos dedos, a membrana recortada e uma garrinha limão na ponta.
function dragonWingsArt(): PixelArt {
  const width = 76
  const height = 36
  const half = width / 2
  const art = grid(width, height)
  // Braço curvo do ombro (junto da foto) até a ponta, no alto.
  const arm: Array<[number, number]> = Array.from({ length: 25 }, (_, k) => {
    const t = k / 24
    const x = (1 - t) ** 2 * 33 + 2 * (1 - t) * t * 20 + t * t * 2
    const y = (1 - t) ** 2 * 17 + 2 * (1 - t) * t * 2 + t * t * 3
    return [x, y]
  })
  const tip = arm[arm.length - 1]!
  const knuckle = arm[17]!
  const fingers: Array<[number, number]> = [[4, 23], [11, 31], [21, 31], [30, 26]]
  // Contorno: da ponta até o ombro pelo braço, e de volta pelas pontas dos dedos.
  const polygon: Array<[number, number]> = [...arm, ...fingers, [33, 22]]
  const inside = (x: number, y: number) => {
    let hit = false
    for (let a = 0, b = polygon.length - 1; a < polygon.length; b = a++) {
      const [xa, ya] = polygon[a]!
      const [xb, yb] = polygon[b]!
      if (ya > y !== yb > y && x < ((xb - xa) * (y - ya)) / (yb - ya) + xa) hit = !hit
    }
    return hit
  }
  // Recortes da borda de baixo, entre as pontas dos dedos.
  const bites = fingers.slice(0, -1).map(([x0, y0], index) => {
    const [x1, y1] = fingers[index + 1]!
    const r = Math.hypot(x1 - x0, y1 - y0) / 2
    return { x: (x0 + x1) / 2 + 1.5, y: (y0 + y1) / 2 + r * 0.75, r }
  })
  const near = (x: number, y: number) => Math.min(...arm.map(([ax, ay]) => Math.hypot(x - ax, y - ay)))
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < half; x++) {
      if (!inside(x + 0.5, y + 0.5) || bites.some((b) => Math.hypot(x - b.x, y - b.y) < b.r)) continue
      art.set(x, y, near(x, y) < 3 ? 'M' : 'm')
    }
  }
  const line = (from: [number, number], to: [number, number], char: string) => {
    const steps = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]))
    for (let k = 0; k <= steps; k++) art.set(from[0] + ((to[0] - from[0]) * k) / steps, from[1] + ((to[1] - from[1]) * k) / steps, char)
  }
  // Braço com realce em cima e os dedos.
  arm.forEach(([x, y]) => art.set(x, y, 'l'))
  for (const finger of fingers) line(knuckle, finger, 'b')
  art.set(tip[0], tip[1], 'c')
  art.set(tip[0] - 1, tip[1] - 1, 'c')
  art.set(knuckle[0], knuckle[1] - 2, 'c')
  // Espelha a asa esquerda para a direita.
  const rows = art.rows().map((row) => row.slice(0, half) + [...row.slice(0, half)].reverse().join(''))
  return { rows, palette: { M: '#2f7a62', m: '#1a4a42', b: '#0c2a26', l: '#4fa080', c: '#c8e04a' } }
}
export const LAIR_WREATH: PixelArt = compose(
  76,
  36,
  [
    { art: FIREFLY_DOT, x: 22, y: 1 },
    { art: FIREFLY_DOT, x: 51, y: 3 },
    { art: FIREFLY_DOT, x: 6, y: 32 },
    { art: FIREFLY_DOT, x: 67, y: 31 },
  ],
  dragonWingsArt(),
)
export const LAIR_SPRIG: PixelArt = sprigArt([LAIR_LEAF, LAIR_LEAF_LIME, LAIR_LEAF_LIME, LAIR_LEAF])
export const LAIR_LEAF_ART: PixelArt = LAIR_LEAF
export const LAIR_LEAF_LIME_ART: PixelArt = LAIR_LEAF_LIME

// Laboratório do alquimista: hera pendurada, frascos de poção, livros, um
// caldeirão pequeno e faíscas mágicas.
const IVY = { g: '#4f8a3a', G: '#2f5a2a', l: '#7fb85a' }
const ALCH_LEAF: PixelArt = { rows: LEAF_ROWS, palette: { L: IVY.g, l: IVY.l, D: IVY.G } }
const GLASS = { g: '#8fa8b8', w: '#f4f8ff', c: '#8a5a32' }
function potionArt(light: string, dark: string): PixelArt {
  return { rows: ['..ccc..', '..ggg..', '..g.g..', '.gwllg.', 'gwllllg', 'glllllg', 'gLLLLLg', '.gLLLg.', '..ggg..'], palette: { ...GLASS, l: light, L: dark } }
}
function potionSmallArt(light: string, dark: string): PixelArt {
  return { rows: ['..c..', '.ggg.', 'gwllg', 'glllg', 'gLLLg', '.ggg.'], palette: { ...GLASS, l: light, L: dark } }
}
export const POTION_GREEN: PixelArt = potionArt('#7fe08a', '#3fae6a')
export const POTION_PURPLE: PixelArt = potionArt('#c49af0', '#8a4ed0')
export const POTION_RED: PixelArt = potionArt('#f07a5a', '#c03a3a')
export const POTION_SMALL_GREEN: PixelArt = potionSmallArt('#7fe08a', '#3fae6a')
export const POTION_SMALL_PURPLE: PixelArt = potionSmallArt('#c49af0', '#8a4ed0')
export const POTION_SMALL_AMBER: PixelArt = potionSmallArt('#ffd36a', '#e08a34')

export const BOOK_STACK: PixelArt = {
  rows: ['.rrrrrrrr.', '.RyRRRRRR.', 'bbbbbbbbb.', 'BByBBBBBB.', '..gggggggg', '..GGyGGGGG', 'pppppppp..', 'PPPPyPPP..'],
  palette: { r: '#c03a3a', R: '#8a2a2a', b: '#3a5a9a', B: '#2a3f70', g: '#3fae6a', G: '#2b7a48', p: '#8a4ed0', P: '#5e3296', y: '#ffd36a' },
}

export const CAULDRON_SMALL: PixelArt = {
  rows: ['.lllllllll.', 'kkkkkkkkkkk', 'kKkkkkkkkkk', 'kKkkkkkkkkk', '.kkkkkkkkk.', '..kkkkkkk..', '..k.....k..'],
  palette: { k: '#4a4266', K: '#7a6fa0', l: '#7fe08a' },
}

export const ALCH_VINE: VinePalette = { ...IVY, p: '#c49af0', P: '#8a4ed0', s: '#3d5a2a', w: '#e8d8ff', y: '#ffd36a' }
export const ALCH_BRANCH: PixelArt = branchArt([ALCH_LEAF, ALCH_LEAF, ALCH_LEAF, ALCH_LEAF, ALCH_LEAF], 0, { s: '#4a3424', S: '#33241a' })

// Faísca mágica verde com rastro (3 quadros), que atravessa a tela.
export const MAGIC_WISP: PixelArt = {
  rows: ['.....gg.', '..g.gWWg', 'g..gWWWg', '..g.gWWg', '.....gg.'],
  frames: [
    ['.....gg.', '.g..gWWg', '..ggWWWg', '.g..gWWg', '.....gg.'],
    ['.....gg.', '...ggWWg', '.g.gWWWg', '...ggWWg', '.....gg.'],
  ],
  palette: { g: '#7fe08a', W: '#efffe8' },
}
const SPARKLE_GREEN: PixelArt = { rows: ['.g.', 'gWg', '.g.'], palette: { g: '#7fe08a', W: '#efffe8' } }
export const SPARKLE_GREEN_ART: PixelArt = SPARKLE_GREEN

// Frascos de poção em volta da foto do perfil, com fumacinha subindo.
const SMOKE: PixelArt = { rows: ['..ss...', '.s..s..', '.s...s.', '..ss.s.', '....s..', '...s...'], palette: { s: '#b8e0c8' } }
function alchemyWreathArt(): PixelArt {
  const size = 48
  const center = size / 2
  // Frascos dos dois lados da foto (nunca embaixo, onde fica o nome), com
  // fumacinha e brilhos no alto.
  const flasks: Array<[PixelArt, number]> = [
    [POTION_GREEN, 62], [POTION_SMALL_AMBER, 92], [POTION_RED, 118],
    [POTION_PURPLE, 242], [POTION_SMALL_GREEN, 268], [POTION_GREEN, 298],
  ]
  const parts: Part[] = flasks.map(([art, degrees]) => {
    const angle = (degrees * Math.PI) / 180
    const w = art.rows[0]!.length
    const h = art.rows.length
    return { art, x: Math.round(center + Math.sin(angle) * 21 - w / 2), y: Math.round(center - Math.cos(angle) * 21 - h / 2) }
  })
  parts.push({ art: SMOKE, x: 6, y: 2 }, { art: SMOKE, x: 35, y: 2, flip: true }, { art: SPARKLE_GREEN, x: 14, y: 0 }, { art: SPARKLE_GREEN, x: 31, y: 1 })
  return compose(size, size, parts)
}
export const ALCH_WREATH: PixelArt = alchemyWreathArt()
export const ALCH_SPRIG: PixelArt = compose(30, 12, [
  { art: POTION_SMALL_GREEN, x: 1, y: 6 },
  { art: SPARKLE_GREEN, x: 8, y: 1 },
  { art: SPARKLE_GREEN, x: 19, y: 2 },
  { art: POTION_SMALL_PURPLE, x: 24, y: 6 },
])
export const ALCH_LEAF_ART: PixelArt = ALCH_LEAF

// Vila do reino: hera escura com florzinhas amarelas, como as moitas da rua,
// barril, moedas, escudo e o estandarte vermelho e dourado do castelo.
const VILLAGE_GREEN = { g: '#3f6a3a', G: '#284a2a', l: '#6a9a4a' }
const ROYAL = { r: '#c8384a', R: '#8a2232', o: '#f2c35a', O: '#c08a2a' }
const VILLAGE_LEAF: PixelArt = { rows: LEAF_ROWS, palette: { L: VILLAGE_GREEN.g, l: VILLAGE_GREEN.l, D: VILLAGE_GREEN.G } }
const VILLAGE_LEAF_GOLD: PixelArt = { rows: LEAF_ROWS, palette: { L: '#a89a3a', l: '#d8c85a', D: '#6a6a2a' } }
export const VILLAGE_VINE: VinePalette = { ...VILLAGE_GREEN, p: '#f2d45c', P: '#c8a030', s: '#2f3f2a', w: '#fff3c0', y: '#f2c35a' }
export const VILLAGE_BRANCH: PixelArt = branchArt([VILLAGE_LEAF, VILLAGE_LEAF_GOLD, VILLAGE_LEAF, VILLAGE_LEAF, VILLAGE_LEAF_GOLD], 0, { s: '#4a3424', S: '#33241a' })
export const VILLAGE_FERN: PixelArt = fernArt({ g: '#4f7a3a', G: '#2f5a2a', l: '#d8c85a', s: '#2f3f2a', S: '#1f2b1d' })
export const YELLOW_FLOWER: PixelArt = { rows: ['.y.y.', 'yyOyy', '.yyy.', '..g..', '.gg..', '..g..'], palette: { y: '#f2d45c', O: '#c8862a', g: VILLAGE_GREEN.l } }
export const BARREL: PixelArt = {
  rows: ['.kkkkk.', 'kbBbBbk', 'kiiiiik', 'kbBbBbk', 'kbBbBbk', 'kiiiiik', 'kbBbBbk', '.kkkkk.'],
  palette: { k: '#2a1c14', b: '#8a5a32', B: '#6a4224', i: '#7a8088' },
}
export const COIN: PixelArt = { rows: ['.oo.', 'oWOo', 'oOOo', '.oo.'], palette: { o: ROYAL.o, O: ROYAL.O, W: '#fff3c0' } }
export const SHIELD_SMALL: PixelArt = {
  rows: ['ooooo', 'orrro', 'orOro', 'orrro', '.oro.', '..o..'],
  palette: { o: ROYAL.o, r: ROYAL.r, O: '#fff3c0' },
}
// Estandarte vermelho com borda e brasão dourados, pendurado numa haste,
// com a ponta em forquilha.
function bannerArt(): PixelArt {
  const width = 12
  const height = 24
  const art = grid(width, height)
  for (let x = 0; x < width; x++) art.set(x, 0, 'k')
  art.set(0, 1, 'k')
  art.set(width - 1, 1, 'k')
  for (let y = 2; y < height; y++) {
    const fork = y >= height - 4 ? y - (height - 4) : -1
    for (let x = 1; x < width - 1; x++) {
      if (fork >= 0 && Math.abs(x - (width - 1) / 2) < fork + 0.5) continue
      const edge = x === 1 || x === width - 2 || y === 2
      art.set(x, y, edge ? 'o' : x < 4 ? 'R' : 'r')
    }
  }
  // Brasão: uma flor-de-lis simples.
  for (const [x, y] of [[5, 6], [6, 6], [5, 7], [6, 7], [4, 8], [5, 8], [6, 8], [7, 8], [5, 9], [6, 9], [3, 10], [5, 10], [6, 10], [8, 10], [4, 11], [5, 11], [6, 11], [7, 11], [5, 12], [6, 12]] as const) art.set(x, y, 'o')
  return { rows: art.rows(), palette: { ...ROYAL, k: '#5a3a22' } }
}
const BANNER = bannerArt()
const CROWN: PixelArt = {
  rows: ['..o...o...o..', '.ooo.ooo.ooo.', '.ooooooooooo.', 'ooOooRooOoooo', 'oOrOOOOOOrOOo', 'ooooooooooooo'],
  palette: { o: ROYAL.o, O: ROYAL.O, r: ROYAL.r, R: '#5fd8e8' },
}
const STAR_GOLD: PixelArt = { rows: ['.y.', 'ywy', '.y.'], palette: { y: '#ffe08a', w: '#ffffff' } }
// Atrás da foto do perfil: coroa no alto e um estandarte de cada lado, numa
// caixa mais larga (ver index.css), sem nada embaixo, onde fica o nome.
function royalWreathArt(): PixelArt {
  return compose(72, 58, [
    { art: CROWN, x: 30, y: 0 },
    { art: BANNER, x: 1, y: 12 },
    { art: BANNER, x: 59, y: 12 },
    { art: STAR_GOLD, x: 20, y: 4 },
    { art: STAR_GOLD, x: 50, y: 5 },
    { art: STAR_GOLD, x: 7, y: 4 },
    { art: STAR_GOLD, x: 63, y: 3 },
  ])
}
export const VILLAGE_WREATH: PixelArt = royalWreathArt()
export const VILLAGE_SPRIG: PixelArt = compose(30, 12, [
  { art: SHIELD_SMALL, x: 1, y: 5 },
  { art: STAR_GOLD, x: 9, y: 1 },
  { art: STAR_GOLD, x: 18, y: 2 },
  { art: COIN, x: 24, y: 7 },
])
export const VILLAGE_LEAF_ART: PixelArt = VILLAGE_LEAF
export const VILLAGE_LEAF_GOLD_ART: PixelArt = VILLAGE_LEAF_GOLD

// Trem na floresta: pinheiros escuros, florzinhas laranja, troncos caídos,
// lanterna de ferrovia, sinal e placa de passagem de nível.
const PINE = { g: '#3f6a3e', G: '#26442a', l: '#6a9a58' }
const PINE_LEAF: PixelArt = { rows: LEAF_ROWS, palette: { L: PINE.g, l: PINE.l, D: PINE.G } }
const PINE_LEAF_DARK: PixelArt = { rows: LEAF_ROWS, palette: { L: PINE.G, l: PINE.g, D: '#1a3020' } }
const RAIL_BARK = { s: '#5a3a26', S: '#3a2618' }
export const TRAIN_VINE: VinePalette = { ...PINE, p: '#f08a4a', P: '#c0542a', s: '#2f3f2a', w: '#ffd8b0', y: '#f2c35a' }
export const TRAIN_BRANCH: PixelArt = branchArt([PINE_LEAF, PINE_LEAF_DARK, PINE_LEAF, PINE_LEAF_DARK, PINE_LEAF], 0, RAIL_BARK)
export const TRAIN_FERN: PixelArt = fernArt({ g: '#5a8a42', G: '#355e2e', l: '#8ab868', s: '#2f3f2a', S: '#1f2b1d' })
export const ORANGE_FLOWER: PixelArt = { rows: ['.o.o.', 'ooYoo', '.ooo.', '..g..', '.gg..', '..g..'], palette: { o: '#f08a4a', Y: '#ffd36a', g: PINE.l } }
export const LOG: PixelArt = {
  rows: ['.bbbbbbbbbbbrr.', 'bBbbBbbbBbbrRRr', 'bbbBbbbBbbbrRwr', 'BbbbbBbbbbBrRRr', '.BBBBBBBBBBBrr.'],
  palette: { b: '#7a4a2e', B: '#5a3420', r: '#b88a5a', R: '#9a6a3e', w: '#d8b080' },
}
// Lanterna de ferrovia com vidro vermelho.
export const RAIL_LANTERN: PixelArt = {
  rows: ['..kkk..', '.k...k.', 'kkkkkkk', 'kRrrrRk', 'krrwrrk', 'kRrrrRk', 'kkkkkkk', '.k...k.'],
  palette: { k: '#5a5a5e', r: '#f05a3a', R: '#b8321e', w: '#ffd8b0' },
}
// Fumacinha cinza-clara em nuvens de pixel.
const PUFF: PixelArt = { rows: ['..ww..', '.wwWw.', 'wwWwww', 'wwwwWw', '.wwww.'], palette: { w: '#d8e2dc', W: '#ffffff' } }
const PUFF_SMALL: PixelArt = { rows: ['.ww.', 'wWww', '.ww.'], palette: PUFF.palette }
// Sinal de ferrovia: poste com caixa de duas luzes (vermelha e laranja).
const SIGNAL: PixelArt = {
  rows: [
    '.kkkkk.', 'kk...kk', 'k.rrr.k', 'k.rwr.k', 'k.rrr.k', 'kk...kk', 'k.ooo.k', 'k.oYo.k', 'k.ooo.k', 'kk...kk', '.kkkkk.',
    '...p...', '...p...', '...p...', '...p...', '...p...', '...p...', '...p...', '...p...', '...p...', '...p...', '..ppp..', '.ppppp.',
  ],
  palette: { k: '#5a646a', r: '#f05a3a', w: '#ffd8b0', o: '#f0a040', Y: '#fff0c0', p: '#7a8086' },
}
// Placa em X de passagem de nível, num poste de madeira.
function crossbuckArt(): PixelArt {
  const size = 13
  const art = grid(size, 24)
  for (let i = 0; i < size; i++) {
    for (const [x, y] of [[i, i], [size - 1 - i, i]] as const) {
      art.set(x, y, 'w')
      art.set(x + 1, y, 'r', false)
      art.set(x - 1, y, 'r', false)
    }
  }
  for (let y = 0; y < 24; y++) art.set(6, y, y < size ? art.rows()[y]![6] === '.' ? 'p' : 'w' : 'p')
  art.set(5, 23, 'p')
  art.set(7, 23, 'p')
  return { rows: art.rows(), palette: { w: '#f2efe6', r: '#c8384a', p: '#6a4a2e' } }
}
const CROSSBUCK = crossbuckArt()
// Atrás da foto do perfil: fumaça do trem em arco no alto, a placa de
// passagem de nível de um lado e o sinal do outro, numa caixa mais larga (ver
// index.css), sem nada embaixo, onde fica o nome.
function trainWreathArt(): PixelArt {
  return compose(72, 58, [
    { art: PUFF_SMALL, x: 14, y: 8 },
    { art: PUFF, x: 21, y: 2 },
    { art: PUFF, x: 33, y: 0 },
    { art: PUFF, x: 45, y: 2 },
    { art: PUFF_SMALL, x: 54, y: 8 },
    { art: CROSSBUCK, x: 0, y: 14 },
    { art: SIGNAL, x: 62, y: 14 },
  ])
}
export const TRAIN_WREATH: PixelArt = trainWreathArt()
export const TRAIN_SPRIG: PixelArt = compose(30, 12, [
  { art: ORANGE_FLOWER, x: 1, y: 6 },
  { art: PUFF_SMALL, x: 8, y: 1 },
  { art: PUFF_SMALL, x: 18, y: 2 },
  { art: ORANGE_FLOWER, x: 24, y: 6 },
])
export const TRAIN_LEAF_ART: PixelArt = PINE_LEAF
export const TRAIN_LEAF_DARK_ART: PixelArt = PINE_LEAF_DARK

// Torre do mago: dia claro na colina, com flores lilás, chapéu de mago,
// cajado com cristal e livro de feitiços.
const MEADOW = { g: '#5aa83a', G: '#3a7a2a', l: '#9ad860' }
const ARCANE = { v: '#9a5ae0', V: '#6a2ab0', c: '#d8b8ff', w: '#ffffff', y: '#ffd84a' }
const MEADOW_LEAF: PixelArt = { rows: LEAF_ROWS, palette: { L: MEADOW.g, l: MEADOW.l, D: MEADOW.G } }
export const TOWER_VINE: VinePalette = { ...MEADOW, p: '#b07ae8', P: '#7a42c0', s: '#3a6a2a', w: '#f4e8ff', y: '#ffd84a' }
export const TOWER_BRANCH: PixelArt = branchArt([MEADOW_LEAF, MEADOW_LEAF, MEADOW_LEAF, MEADOW_LEAF, MEADOW_LEAF], 0, { s: '#6a4a2e', S: '#4a3220' })
export const TOWER_FERN: PixelArt = fernArt({ ...MEADOW, s: '#3a6a2a', S: '#2a4a1e' })
export const LILAC_FLOWER: PixelArt = { rows: ['.v.v.', 'vvyvv', '.vvv.', '..g..', '.gg..', '..g..'], palette: { v: '#b07ae8', y: '#ffd84a', g: MEADOW.G } }
export const LILAC_SPARKLE: PixelArt = { rows: ['..c..', '.cwc.', 'cwwwc', '.cwc.', '..c..'], palette: { c: ARCANE.c, w: ARCANE.w } }
export const STONE_SMALL: PixelArt = { rows: ['.sss.', 'sSsts', 'SSSSs'], palette: { s: '#9a96a0', S: '#6a6670', t: '#c8c4cc' } }
// Livro de feitiços com capa roxa e estrela dourada.
export const SPELLBOOK: PixelArt = {
  rows: ['.VVVVVVV', 'VvvvvvvV', 'VvvyvvvV', 'VvyyyvvV', 'VvvyvvvV', 'VvvvvvvV', 'VwwwwwwV', '.VVVVVVV'],
  palette: { ...ARCANE, w: '#f4ead8' },
}
// Chapéu de mago, pontudo e torto, com faixa e estrelas.
function wizardHatArt(): PixelArt {
  const width = 26
  const height = 16
  const art = grid(width, height)
  // Cone, com a ponta caída para a direita.
  for (let y = 0; y < 12; y++) {
    const half = 1 + y * 0.55
    const center = 13 + (y < 4 ? (4 - y) * 1.2 : 0)
    for (let x = Math.round(center - half); x <= Math.round(center + half); x++) art.set(x, y + 1, x < center - half / 3 ? 'V' : 'v')
  }
  // Faixa dourada e aba larga.
  for (let x = 6; x <= 20; x++) art.set(x, 11, 'y')
  for (let x = 0; x < width; x++) {
    art.set(x, 13, 'V')
    if (x > 1 && x < width - 2) art.set(x, 12, 'v')
    if (x > 2 && x < width - 3) art.set(x, 14, 'V')
  }
  for (const [x, y] of [[12, 6], [15, 9], [10, 9]] as const) art.set(x, y, 'c')
  art.set(13, 8, 'w')
  return { rows: art.rows(), palette: ARCANE }
}
const WIZARD_HAT = wizardHatArt()
// Cajado de madeira com um cristal lilás na ponta.
const STAFF: PixelArt = {
  rows: [
    '..c..', '.cwc.', '.ccc.', 'cvcvc', '.vcv.', 'b.v.b', '.bbb.',
    ...Array.from({ length: 30 }, (_, index) => (index % 9 === 4 ? '..B..' : '..b..')),
    '.bbb.',
  ],
  palette: { ...ARCANE, b: '#8a5a32', B: '#5a3a20' },
}
// Atrás da foto do perfil: chapéu de mago no alto (a aba aparece dos dois
// lados da foto), cajado de um lado e livro com brilhos do outro, numa caixa
// mais larga (ver index.css), sem nada embaixo, onde fica o nome.
function towerWreathArt(): PixelArt {
  return compose(72, 58, [
    { art: WIZARD_HAT, x: 23, y: 0 },
    { art: STAFF, x: 62, y: 12 },
    { art: SPELLBOOK, x: 3, y: 32 },
    { art: LILAC_SPARKLE, x: 6, y: 20 },
    { art: LILAC_SPARKLE, x: 14, y: 4 },
    { art: LILAC_SPARKLE, x: 54, y: 4 },
  ])
}
export const TOWER_WREATH: PixelArt = towerWreathArt()
export const TOWER_SPRIG: PixelArt = compose(30, 12, [
  { art: LILAC_FLOWER, x: 1, y: 6 },
  { art: LILAC_SPARKLE, x: 8, y: 0 },
  { art: LILAC_SPARKLE, x: 17, y: 2 },
  { art: LILAC_FLOWER, x: 24, y: 6 },
])
export const TOWER_LEAF_ART: PixelArt = MEADOW_LEAF
