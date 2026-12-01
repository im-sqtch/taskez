// Ícones pixelados (grade 11×11) usados na navegação quando o tema game está
// ativo. "#" é contorno; "+" é o miolo, preenchido só no item ativo.

const ICONS = {
  home: [
    '.....#.....',
    '....#+#....',
    '...#+++#...',
    '..#+++++#..',
    '.#+++++++#.',
    '###+++++###',
    '.#+++++++#.',
    '.#++###++#.',
    '.#++#.#++#.',
    '.#++#.#++#.',
    '.#########.',
  ],
  folder: [
    '...........',
    '.####......',
    '#++++#####.',
    '#+++++++++#',
    '###########',
    '#+++++++++#',
    '#+++++++++#',
    '#+++++++++#',
    '#+++++++++#',
    '###########',
    '...........',
  ],
  tasks: [
    '###########',
    '#+++++++++#',
    '#++++++++##',
    '#+++++++#+#',
    '#+#++++#++#',
    '#++#++#+++#',
    '#+++##++++#',
    '#+++++++++#',
    '#+++++++++#',
    '#+++++++++#',
    '###########',
  ],
  calendar: [
    '..#.....#..',
    '###########',
    '#+++++++++#',
    '###########',
    '#+++++++++#',
    '#+#+#+#+#+#',
    '#+++++++++#',
    '#+#+#+#+++#',
    '#+++++++++#',
    '#+++++++++#',
    '###########',
  ],
  files: [
    '.#######...',
    '.#+++++##..',
    '.#+++++#+#.',
    '.#+++++####',
    '.#++++++++#',
    '.#+######+#',
    '.#++++++++#',
    '.#+######+#',
    '.#++++++++#',
    '.#++++++++#',
    '.##########',
  ],
  bell: [
    '.....#.....',
    '...#####...',
    '..#+++++#..',
    '..#+++++#..',
    '.#+++++++#.',
    '.#+++++++#.',
    '.#+++++++#.',
    '#+++++++++#',
    '###########',
    '....###....',
    '.....#.....',
  ],
  search: [
    '..#####....',
    '.#+++++#...',
    '#+++++++#..',
    '#+++++++#..',
    '#+++++++#..',
    '#+++++++#..',
    '.#+++++#...',
    '..#####.#..',
    '.......###.',
    '........###',
    '.........#.',
  ],
  user: [
    '...#####...',
    '..#+++++#..',
    '..#+++++#..',
    '..#+++++#..',
    '...#####...',
    '...........',
    '..#######..',
    '.#+++++++#.',
    '#+++++++++#',
    '#+++++++++#',
    '###########',
  ],
  settings: [
    '....###....',
    '.##.#+#.##.',
    '.#########.',
    '..#+++++#..',
    '###++#++###',
    '#+#+###+#+#',
    '###++#++###',
    '..#+++++#..',
    '.#########.',
    '.##.#+#.##.',
    '....###....',
  ],
  trash: [
    '....###....',
    '###########',
    '.#+++++++#.',
    '.#+#+#+#+#.',
    '.#+#+#+#+#.',
    '.#+#+#+#+#.',
    '.#+#+#+#+#.',
    '.#+#+#+#+#.',
    '.#+++++++#.',
    '.#########.',
    '...........',
  ],
  plus: [
    '...........',
    '....###....',
    '....###....',
    '....###....',
    '.#########.',
    '.#########.',
    '.#########.',
    '....###....',
    '....###....',
    '....###....',
    '...........',
  ],
} satisfies Record<string, string[]>

export type PixelIconName = keyof typeof ICONS

// Junta pixels vizinhos da mesma linha num retângulo só.
function runs(rows: string[], char: string) {
  const rects: { x: number; y: number; w: number }[] = []
  rows.forEach((row, y) => {
    let start = -1
    for (let x = 0; x <= row.length; x++) {
      if (row[x] === char) {
        if (start < 0) start = x
      } else if (start >= 0) {
        rects.push({ x: start, y, w: x - start })
        start = -1
      }
    }
  })
  return rects
}

const CACHE = new Map<string, { outline: ReturnType<typeof runs>; fill: ReturnType<typeof runs> }>()

export function PixelIcon({ name, size = 22, filled = false }: { name: PixelIconName; size?: number; filled?: boolean }) {
  let shape = CACHE.get(name)
  if (!shape) {
    shape = { outline: runs(ICONS[name], '#'), fill: runs(ICONS[name], '+') }
    CACHE.set(name, shape)
  }
  return (
    <svg width={size} height={size} viewBox="0 0 11 11" shapeRendering="crispEdges" fill="currentColor" aria-hidden className="shrink-0">
      {filled && shape.fill.map((r, i) => <rect key={`f${i}`} x={r.x} y={r.y} width={r.w} height={1} opacity={0.35} />)}
      {shape.outline.map((r, i) => <rect key={i} x={r.x} y={r.y} width={r.w} height={1} />)}
    </svg>
  )
}
