// Floresta (paleta padrão do tema game): fim de tarde dourado num lago
// entre pinheiros. Céu lilás que esquenta até o dourado, nuvens finas
// iluminadas por baixo, três camadas de pinheiros sumindo na névoa quente,
// lago com o sol refletido e primeiro plano escuro com tronco e cogumelos.
// Pintado em tons contínuos e reduzido a uma paleta tirada da própria cena.
import { clamp, fbm2, hex, mixc, noise2, Paint, rng, smooth } from './paint.mjs'

const SKY = [
  [0, '#8e88a9'],
  [0.22, '#a39bb7'],
  [0.42, '#bfaab5'],
  [0.58, '#d8b19c'],
  [0.74, '#e7b67c'],
  [0.9, '#efbd6c'],
  [1, '#f2c36f'],
].map(([t, c]) => [t, hex(c)])

function ramp(stops, t) {
  t = clamp(t)
  for (let i = 1; i < stops.length; i++) {
    if (t <= stops[i][0]) {
      const [t0, c0] = stops[i - 1]
      const [t1, c1] = stops[i]
      return mixc(c0, c1, (t - t0) / (t1 - t0))
    }
  }
  return stops[stops.length - 1][1]
}

// Silhueta de pinheiro: camadas de galhos caídos com ponta irregular dos
// dois lados. Chama paint(x, y, info) para cada pixel; info.edge marca a borda
// e info.clump uma textura de tufos de agulhas (para a luz).
export function pine(cx, base, height, seed, paint, { spread = 0.22, tierSize = 8 } = {}) {
  const r = rng(seed)
  const n = noise2(seed)
  const tiers = clamp(Math.round(height / tierSize), 3, 16)
  const offset = r() * 0.5
  const top = base - height
  for (let yy = 0; yy <= height; yy++) {
    const t = yy / height
    const phase = (Math.pow(t, 0.9) * tiers + offset) % 1
    const droop = 0.42 + 0.58 * Math.pow(phase, 0.75)
    let half = height * spread * Math.pow(t, 0.8) * droop
    if (yy < 2) half = 0.3
    const jag = (side) => (n(yy * 1.7, side) - 0.5) * Math.min(3, 0.6 + half * 0.25)
    const left = Math.max(0.3, half + jag(3))
    const right = Math.max(0.3, half + jag(9))
    const x0 = Math.round(cx - left)
    const x1 = Math.round(cx + right)
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx
      paint(x, top + yy, { t, phase, side: dx >= 0 ? dx / right : dx / left, edge: x === x0 || x === x1, clump: n(x * 0.45, yy * 0.6 + 40) })
    }
  }
  for (let yy = 0; yy < Math.max(1, height * 0.05); yy++) paint(cx, base + yy, { t: 1, phase: 1, side: 0, trunk: true, clump: 0 })
}

// Árvore seca e fina: tronco com galhos curtos.
function deadTree(cx, base, height, seed, paint) {
  const r = rng(seed)
  for (let yy = 0; yy <= height; yy++) {
    const y = base - yy
    paint(cx, y)
    if (yy > height * 0.25 && yy % 3 === 0) {
      const t = 1 - yy / height
      const length = Math.round(1 + t * height * 0.16 * (0.5 + r()))
      const dir = r() < 0.5 ? -1 : 1
      for (let k = 1; k <= length; k++) paint(cx + dir * k, y + Math.floor(k / 3))
      if (r() < 0.6) for (let k = 1; k <= Math.max(1, length - 2); k++) paint(cx - dir * k, y + 1 + Math.floor(k / 3))
    }
  }
}

export function kmeansPalette(paint, k, seed) {
  const r = rng(seed)
  const sample = Array.from({ length: 16000 }, () => paint.px[Math.floor(r() * paint.px.length)])
  let centers = Array.from({ length: k }, (_, i) => [...sample[Math.floor((i / k) * sample.length)]])
  for (let iter = 0; iter < 12; iter++) {
    const sums = centers.map(() => [0, 0, 0, 0])
    for (const c of sample) {
      let best = 0
      let bestD = Infinity
      centers.forEach((p, i) => {
        const d = (c[0] - p[0]) ** 2 * 0.3 + (c[1] - p[1]) ** 2 * 0.59 + (c[2] - p[2]) ** 2 * 0.11
        if (d < bestD) {
          bestD = d
          best = i
        }
      })
      const s = sums[best]
      s[0] += c[0]
      s[1] += c[1]
      s[2] += c[2]
      s[3]++
    }
    centers = centers.map((p, i) => (sums[i][3] ? [sums[i][0] / sums[i][3], sums[i][1] / sums[i][3], sums[i][2] / sums[i][3]] : p))
  }
  return centers.map((c) => `#${c.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('')}`)
}

export function forest(width, height, { app = false } = {}) {
  const p = new Paint(width, height)
  const tall = height > width
  const r = rng(21)
  const H = height
  const horizon = Math.round(H * (tall ? 0.56 : 0.55))
  const sun = { x: width * (tall ? 0.5 : 0.54), y: H * (tall ? 0.43 : 0.41) }
  const near = (x, w) => Math.exp(-(((x - sun.x) / (width * w)) ** 2))

  // Céu com brilho do sol.
  p.each((x, y) => {
    if (y > horizon + 2) return
    let c = ramp(SKY, y / horizon)
    const d = Math.hypot(x - sun.x, (y - sun.y) * 1.15) / H
    c = mixc(c, hex('#f6cf86'), clamp(Math.exp(-((d / 0.3) ** 2)) * 0.55))
    c = mixc(c, hex('#ffe6a8'), clamp(Math.exp(-((d / 0.1) ** 2)) * 0.8))
    p.set(x, y, c)
  })
  // Disco do sol.
  const sunR = Math.max(3, H * 0.022)
  for (let y = -sunR - 1; y <= sunR + 1; y++)
    for (let x = -sunR - 1; x <= sunR + 1; x++) if (Math.hypot(x, y) <= sunR) p.set(sun.x + x, sun.y + y, hex('#fff6dc'))
  // Algumas estrelas que ainda aparecem no alto.
  for (let i = 0; i < (tall ? 5 : 8); i++) p.set(r() * width, r() * H * 0.18, hex('#d9cfe0'), 0.7)

  // Nuvens finas em faixas, iluminadas por baixo e mais douradas perto do sol.
  const cloudNoise = fbm2(5, 5)
  const bands = tall
    ? [[0.17, 0.03, 0.56], [0.25, 0.035, 0.5], [0.33, 0.03, 0.52], [0.39, 0.02, 0.6]]
    : [[0.14, 0.03, 0.56], [0.22, 0.035, 0.5], [0.3, 0.03, 0.5], [0.36, 0.02, 0.58]]
  for (const [cy, h, threshold] of bands) {
    const y0 = Math.floor((cy - h * 2) * H)
    const y1 = Math.ceil((cy + h * 2) * H)
    for (let y = y0; y <= y1; y++)
      for (let x = 0; x < width; x++) {
        const v = (y / H - cy) / h
        const envelope = Math.exp(-v * v * 1.4)
        const density = cloudNoise(x / (width * 0.09), y / (H * 0.03)) * envelope
        if (density < threshold * envelope + 0.18) continue
        const under = clamp(0.5 + v * 0.5)
        const lit = clamp(under * 0.8 + near(x, 0.3) * 0.6)
        const base = mixc(hex('#b89aac'), hex('#d8a8a0'), under)
        p.set(x, y, mixc(base, hex('#f6cf8a'), lit * 0.85))
      }
  }

  // Cor da névoa no horizonte: mais clara e dourada perto do sol.
  const fog = (x) => mixc(hex('#d29a7a'), hex('#f2c27a'), near(x, 0.28))

  // Três camadas de pinheiros ao fundo, da mais distante para a mais perto.
  const layers = [
    { depth: 0.22, color: '#a8705c', min: 0.09, max: 0.16, gapMin: 3, gapMax: 7, base: 0, tier: 5 },
    { depth: 0.46, color: '#7e5646', min: 0.14, max: 0.25, gapMin: 5, gapMax: 11, base: 1, tier: 6 },
    { depth: 0.72, color: '#5a3e33', min: 0.2, max: 0.34, gapMin: 10, gapMax: 22, base: 2, tier: 7 },
  ]
  layers.forEach((layer, index) => {
    const colorAt = (x, light = 0) => {
      const c = mixc(fog(x), hex(layer.color), layer.depth)
      const lit = near(x, 0.35) * (1 - layer.depth) * 0.22
      return mixc(c, hex('#f4c47a'), clamp(lit + light))
    }
    for (let x = 0; x < width; x++) for (let y = horizon - 1 + layer.base; y <= horizon + 3; y++) p.set(x, y, colorAt(x))
    for (let x = -6; x < width + 6; x += layer.gapMin + Math.floor(r() * (layer.gapMax - layer.gapMin))) {
      const valley = 1 - 0.4 * near(x, 0.1)
      const h = H * (layer.min + r() * (layer.max - layer.min)) * valley
      pine(x, horizon + layer.base, h, 100 * index + x + 7, (px, py, info) => {
        const sunSide = (px - x) * Math.sign(sun.x - x || 1)
        const rim = info.edge && sunSide > 0 ? 0.3 * near(px, 0.4) : 0
        p.set(px, py, colorAt(px, rim))
      }, { tierSize: layer.tier })
    }
    if (index === 1) for (const fx of tall ? [0.3] : [0.24, 0.79]) deadTree(Math.round(width * fx), horizon + 2, H * (tall ? 0.28 : 0.32), 77 + Math.round(fx * 10), (px, py) => p.set(px, py, colorAt(px, -0.04)))
  })

  // Lago: reflexo do céu e das árvores, ondulado, com o sol na água.
  const pondTop = horizon + 3
  const pondBottom = Math.round(horizon + H * (tall ? 0.13 : 0.15))
  const ripple = noise2(31)
  for (let y = pondTop; y < pondBottom; y++) {
    const depth = (y - pondTop) / (pondBottom - pondTop)
    for (let x = 0; x < width; x++) {
      const wobble = Math.round((ripple(x * 0.12, y * 0.8) - 0.5) * (1 + depth * 4))
      const source = p.get(x + wobble, pondTop - (y - pondTop) * 1.3 - 1)
      let c = mixc(source, hex('#a8704e'), 0.18 + depth * 0.22)
      const spread = width * (0.025 + depth * 0.1)
      const streak = ripple(x * 0.3, y * 1.6)
      const center = 1 - Math.abs(x - sun.x) / spread
      if (center > 0 && streak > 0.5 - center * 0.2) c = mixc(c, hex('#fff0c2'), 0.8 * center)
      // Linhas finas de brilho espalhadas pela água.
      else if (ripple(x * 0.08, y * 3 + 50) > 0.82) c = mixc(c, hex('#f6d49a'), 0.35 * (1 - depth * 0.5))
      p.set(x, y, c)
    }
  }
  for (let x = 0; x < width; x++) p.set(x, pondTop, mixc(p.get(x, pondTop), hex('#6b4a38'), 0.35))
  for (const [fx, fy, w] of tall ? [[0.24, 0.5, 6], [0.7, 0.32, 4]] : [[0.3, 0.45, 7], [0.66, 0.3, 4], [0.7, 0.36, 3]]) {
    const cx = width * fx
    const cy = pondTop + (pondBottom - pondTop) * fy
    for (let dx = -w; dx <= w; dx++) {
      const hgt = Math.round(Math.sqrt(1 - (dx / (w + 0.5)) ** 2) * w * 0.5)
      for (let dy = 0; dy <= hgt; dy++) p.set(cx + dx, cy - dy, dy === hgt && dx * Math.sign(sun.x - cx) > 0 ? hex('#b0805a') : hex(dy > hgt - 2 ? '#5a4032' : '#3e2c25'))
      p.set(cx + dx, cy + 1, hex('#f2c98e'), 0.4 * (1 - Math.abs(dx) / w))
    }
  }

  // Pinheiros grandes de primeiro plano, escuros, com tufos e borda iluminada.
  const bigTrees = tall
    ? [[0.94, 0.66], [0.04, 0.52]]
    : [[0.84, 0.66], [0.94, 0.78], [0.05, 0.6], [0.14, 0.46]]
  const shoreY = pondBottom
  bigTrees.forEach(([fx, fh], index) => {
    const cx = Math.round(width * fx)
    const base = shoreY + Math.round(H * 0.03)
    pine(cx, base, H * fh, 500 + index, (px, py, info) => {
      const toSun = Math.sign(sun.x - cx) || 1
      const sunSide = info.side * toSun
      let c = mixc(hex('#3a2a24'), hex('#2a1f1b'), clamp(info.t * 0.8))
      if (info.clump > 0.58) c = mixc(c, hex('#5a4231'), clamp((info.clump - 0.58) * 4) * clamp(0.4 + sunSide))
      if (info.phase > 0.9 && Math.abs(info.side) > 0.5) c = mixc(c, hex('#1f1714'), 0.4)
      if (info.trunk) c = hex('#2a1f1a')
      if (info.edge && sunSide > 0) c = mixc(c, hex('#d29a5c'), 0.4 + 0.4 * near(px, 0.7))
      p.set(px, py, c)
    }, { spread: 0.21, tierSize: 10 })
  })

  // Primeiro plano: margem com juncos, chão escuro que sobe nas bordas,
  // mato alto contra a luz, tronco caído, pedras, samambaias e cogumelos.
  const ground = fbm2(61, 4)
  const groundTop = (x) => {
    const u = x / width - 0.5
    return Math.round(shoreY + 1 - u * u * H * (tall ? 0.12 : 0.1) + (ground(x * 0.04, 1) - 0.5) * H * 0.04)
  }
  for (let x = 0; x < width; x++) {
    const top = groundTop(x)
    for (let y = pondBottom - 1; y < top; y++) p.set(x, y, mixc(p.get(x, pondBottom - 2), hex('#6b4a38'), 0.3))
    for (let y = top; y < height; y++) {
      const depth = (y - top) / (height - top)
      let c = mixc(hex('#5a4231'), hex('#231a16'), Math.pow(depth, 0.5))
      const tex = ground(x * 0.12, y * 0.25)
      c = mixc(c, hex('#4a3628'), clamp((tex - 0.5) * 2) * 0.5)
      if (y - top < 1) c = mixc(c, hex('#c08c56'), 0.55 * near(x, 0.4) + 0.2)
      p.set(x, y, c)
    }
  }
  // Juncos na beira da água.
  for (let group = 0; group < (tall ? 3 : 5); group++) {
    const gx = width * (0.15 + r() * 0.7)
    for (let i = 0; i < 6; i++) {
      const x = Math.round(gx + (r() - 0.5) * 12)
      const top = groundTop(x)
      const h = 4 + Math.round(r() * 8)
      const lean = (r() - 0.5) * 3
      for (let k = 0; k < h; k++) p.set(x + Math.round(lean * (k / h) ** 2), top - k, k >= h - 2 && r() < 0.5 ? mixc(hex('#4a3628'), hex('#d8a060'), near(x, 0.4)) : hex('#33261f'))
    }
  }
  // Franja de mato contra a luz ao longo da margem.
  for (let x = 0; x < width; x++) {
    const top = groundTop(x)
    const h = 1 + Math.round(ground(x * 0.7, 9) * 4 + r() * 1.5)
    for (let k = 0; k < h; k++) p.set(x, top - k + 1, k === h - 1 ? mixc(hex('#5a4231'), hex('#e0a862'), 0.35 + 0.55 * near(x, 0.35)) : hex('#3a2b22'))
  }
  // Mato: lâminas curvas, mais altas e escuras perto da borda de baixo.
  const blade = (x, y, h, lean, tipLight) => {
    for (let k = 0; k < h; k++) {
      const bend = Math.round(lean * (k / h) ** 2 * h * 0.5)
      const tip = k >= h - 2
      p.set(x + bend, y - k, tip ? mixc(hex('#3c2d24'), hex('#d09858'), tipLight) : hex('#2c211c'))
    }
  }
  for (let i = 0; i < width * 0.35; i++) {
    const x = Math.round(r() * width)
    const top = groundTop(x)
    const depth = Math.pow(r(), 0.7)
    const y = Math.round(top + 4 + depth * (height - top - 4))
    const h = Math.round(3 + depth * 10 + r() * 3)
    const tufts = 3 + Math.floor(r() * 3)
    for (let k = 0; k < tufts; k++) blade(x + k - 2, y, h - Math.abs(k - 2) * 2, (k - 2) * 0.7 + (r() - 0.5), near(x, 0.5) * (1 - depth) * 0.45)
  }
  // Tronco caído na diagonal, com casca e ponta cortada iluminada.
  const log = tall ? [[0.06, 0.93], [0.5, 0.86]] : [[0.2, 0.95], [0.46, 0.87]]
  const [[lx0, ly0], [lx1, ly1]] = log.map(([fx, fy]) => [fx * width, fy * H])
  const thick = Math.max(4, Math.round(H * 0.028))
  const steps = Math.round(Math.hypot(lx1 - lx0, ly1 - ly0))
  const bark = noise2(88)
  for (let s = 0; s <= steps; s++) {
    const x = lx0 + ((lx1 - lx0) * s) / steps
    const y = ly0 + ((ly1 - ly0) * s) / steps
    for (let k = 0; k < thick; k++) {
      let c = hex(k === 0 ? '#a07a50' : k === 1 ? '#6e5238' : k >= thick - 1 ? '#221915' : '#45332a')
      if (k > 1 && k < thick - 1 && bark(s * 0.5, k * 2) > 0.65) c = hex('#5a4232')
      p.set(x, y + k, c)
    }
  }
  for (let k = 0; k < thick; k++) {
    p.set(lx1 + 1, ly1 + k, hex(k === 0 || k === thick - 1 ? '#8a6a48' : '#d6ae7c'))
    if (k > 0 && k < thick - 1) p.set(lx1 + 2, ly1 + k, hex('#a8835a'))
  }
  // Samambaia: folhas em arco saindo do chão.
  const fern = (cx, cy, size) => {
    for (const [angle, len] of [[-2.3, 1], [-1.9, 1.15], [-1.25, 1.1], [-0.85, 0.95], [-1.57, 0.8]]) {
      const L = size * len
      for (let k = 0; k < L; k++) {
        const t = k / L
        const a = angle + (angle < -1.57 ? -1 : 1) * t * 0.9
        const x = cx + Math.cos(a) * k
        const y = cy + Math.sin(a) * k + t * t * size * 0.35
        p.set(x, y, hex('#3a2b22'))
        if (k % 2 === 0 && k > 1) {
          const leaf = Math.max(1, Math.round((1 - t) * 2.5))
          for (let q = 1; q <= leaf; q++) {
            p.set(x - Math.sin(a) * q, y + Math.cos(a) * q * 0.6, hex('#46352a'))
            p.set(x + Math.sin(a) * q, y - Math.cos(a) * q * 0.6, hex(q === leaf ? '#8a6640' : '#46352a'))
          }
        }
      }
    }
  }
  for (const [fx, fy, size] of tall ? [[0.88, 0.9, 16], [0.62, 0.97, 12]] : [[0.9, 0.9, 18], [0.6, 0.98, 13], [0.08, 0.86, 14]]) fern(width * fx, H * fy, size)
  // Pedras e cogumelos.
  const props = tall
    ? [[0.66, 0.9, 'rock', 5], [0.72, 0.87, 'shroom', 1], [0.77, 0.89, 'shroom', 0], [0.55, 0.93, 'shroom', 0], [0.3, 0.84, 'shroom', 1]]
    : [[0.62, 0.9, 'rock', 6], [0.68, 0.86, 'shroom', 1], [0.715, 0.88, 'shroom', 0], [0.78, 0.94, 'rock', 4], [0.53, 0.95, 'shroom', 0], [0.34, 0.85, 'shroom', 1]]
  for (const [fx, fy, kind, size] of props) {
    const cx = Math.round(width * fx)
    const cy = Math.round(H * fy)
    if (kind === 'rock') {
      for (let dx = -size; dx <= size; dx++) {
        const hgt = Math.round(Math.sqrt(1 - (dx / (size + 0.5)) ** 2) * size * 0.7)
        for (let dy = 0; dy <= hgt; dy++) p.set(cx + dx, cy - dy, dy === hgt ? hex(dx > 0 ? '#9a7a5c' : '#5e4a3a') : dy === hgt - 1 && dx > 0 ? hex('#6a5442') : hex('#3c2e26'))
      }
    } else {
      const big = size === 1
      const stem = big ? 4 : 3
      for (let dy = 0; dy < stem; dy++) p.set(cx, cy - dy, hex('#d8bc98'))
      if (big) for (let dy = 0; dy < stem - 1; dy++) p.set(cx - 1, cy - dy, hex('#a88c70'))
      const capW = big ? 3 : 2
      for (let dx = -capW; dx <= capW; dx++) p.set(cx + dx, cy - stem, hex(Math.abs(dx) === capW ? '#8e5a3c' : '#c27a4c'))
      for (let dx = -capW + 1; dx <= capW - 1; dx++) p.set(cx + dx, cy - stem - 1, hex(dx > 0 ? '#f0b880' : '#d48c58'))
      if (big) for (let dx = -1; dx <= 1; dx++) p.set(cx + dx, cy - stem - 2, hex(dx >= 0 ? '#f6cc96' : '#d89262'))
      p.set(cx + 1, cy - stem - 1, hex('#ffe2b8'))
    }
  }

  // Vinheta suave: escurece as bordas de baixo e os cantos.
  p.each((x, y) => {
    const dx = (x / width - 0.5) * 2
    const dy = (y / height - 0.42) * 2
    const v = smooth(0.7, 1.5, Math.hypot(dx * 0.8, dy))
    if (v > 0) p.set(x, y, mixc(p.get(x, y), hex('#1e1613'), v * 0.45))
  })

  const palette = kmeansPalette(p, 30, 9)
  p.quantize(palette, 9)
  // Versão do app: um véu creme por cima, para o texto continuar legível.
  if (app) p.veil('#ece4cc', 0.5)
  return p
}
