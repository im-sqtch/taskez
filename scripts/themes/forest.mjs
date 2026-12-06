// Floresta (paleta padrão do tema game): manhã dourada num lago entre
// pinheiros, com montanhas na névoa, arbustos roxos e folhas de outono no
// campo. Tons claros, puxados para o creme do tema, para não atrapalhar o texto.
import { Canvas, fbm, mix, random, rgb } from './pixel.mjs'

export function forest(width, height) {
  const c = new Canvas(width, height)
  const r = random(11)
  const tall = height > width
  const horizon = Math.round(height * (tall ? 0.6 : 0.6))
  const lakeEnd = Math.round(horizon + height * (tall ? 0.09 : 0.11))
  const sunX = Math.round(width * (tall ? 0.58 : 0.64))
  const sunY = Math.round(horizon - height * (tall ? 0.12 : 0.17))

  // Céu: azul-acinzentado no alto, pêssego e dourado no horizonte.
  c.gradient(['#a7c0cc', '#b9cfd2', '#d3dccf', '#e9dcbc', '#f3d2a3', '#f6c995'], 0, horizon)
  c.glow(sunX, sunY, height * 0.42, '#fff2cf', 0.55)
  c.glow(sunX, sunY, height * 0.13, '#fff8e4', 0.8)
  c.disc(sunX, sunY, Math.max(4, height * 0.038), '#fff9ea')

  // Nuvens em pêssego com sombra lilás.
  const cloudColors = { light: '#fff4df', mid: '#f3d8bb', shadow: '#d8b6ae' }
  const clouds = tall
    ? [[0.2, 0.16, 0.5], [0.78, 0.25, 0.45], [0.35, 0.36, 0.38]]
    : [[0.14, 0.17, 0.26], [0.42, 0.1, 0.2], [0.84, 0.22, 0.24], [0.3, 0.34, 0.17]]
  clouds.forEach(([x, y, w], index) => c.cloud(width * x, height * y, width * w, height * (tall ? 0.04 : 0.065), cloudColors, 30 + index))

  // Pássaros ao longe.
  for (const [x, y] of tall ? [[0.3, 0.28], [0.36, 0.26]] : [[0.24, 0.27], [0.28, 0.25], [0.31, 0.28]]) {
    const bx = Math.round(width * x)
    const by = Math.round(height * y)
    for (const [dx, dy] of [[-2, -1], [-1, 0], [1, 0], [2, -1]]) c.set(bx + dx, by + dy, rgb('#8d8a92'))
  }

  // Montanhas na névoa, iluminadas do lado do sol.
  const far = fbm(4)
  c.ridge((x) => horizon - height * 0.2 + far(x / (width * 0.12)) * height * 0.13, '#bfc0c8', { rim: '#f4e0c4', rimFrom: 'right' })
  const near = fbm(9)
  c.ridge((x) => horizon - height * 0.1 + near(x / (width * 0.09)) * height * 0.08, '#a9b5b6', { rim: '#ecd9b8', rimFrom: 'right' })

  // Pinheiros ao fundo (névoa), depois os do meio, até a margem do lago.
  const hazy = { dark: '#8ea59a', mid: '#9db1a3', light: '#b2c2ad', rim: '#ead9b3' }
  for (let x = -4; x < width + 4; x += 3 + Math.floor(r() * 4)) c.pine(x, horizon - 2 + Math.round(r() * 2), height * (0.06 + r() * 0.07), hazy, { seed: x + 7 })
  c.ridge(() => horizon - 3, '#9db1a3')
  const mid = { dark: '#557f66', mid: '#668f71', light: '#82a77e', rim: '#e2d496' }
  for (let x = -6; x < width + 6; x += 6 + Math.floor(r() * 8)) {
    if (Math.abs(x - sunX) < width * 0.08 && r() < 0.7) continue
    c.pine(x, horizon + 1, height * (0.1 + r() * 0.12), mid, { seed: x + 50 })
  }
  // Arbustos roxos e verdes na margem, espaçados (sem um atrás do outro).
  const shore = tall ? [0.14, 0.42, 0.78] : [0.1, 0.27, 0.45, 0.7, 0.88]
  shore.forEach((x, i) => {
    const purple = i % 2 === 0
    c.bush(width * (x + (r() - 0.5) * 0.04), horizon + 1, height * (0.022 + r() * 0.014), purple ? { dark: '#7e6aa3', mid: '#957dbb', light: '#b49bd4' } : { dark: '#5c8761', mid: '#6f9a6d', light: '#8fb683' }, { seed: 70 + i })
  })

  // Lago com reflexo e o brilho do sol na água.
  c.water(horizon + 1, lakeEnd, '#c9d8d4', 0.4)
  for (let y = horizon + 2; y < lakeEnd; y += 2) {
    const spread = (y - horizon) * (tall ? 1.4 : 2.2) + 3
    for (let k = 0; k < 3; k++) {
      const x0 = sunX + (r() - 0.5) * spread * 2
      const length = 2 + Math.floor(r() * 5)
      for (let i = 0; i < length; i++) c.set(x0 + i, y, rgb('#fff3d2'), 0.85)
    }
  }
  c.ridge(() => lakeEnd, '#8aaa6c')

  // Campo: faixas de grama pontilhadas, tufos agrupados, folhas caídas e
  // flores. Mais calmo em cima (onde fica o texto) e mais rico embaixo.
  c.gradient(['#a3bc78', '#93b06a', '#83a45e', '#6f9353'], lakeEnd, height)
  const grassLight = rgb('#b8cc8e')
  const grassDark = rgb('#5f8650')
  // Tufos: folhinhas verticais de alturas diferentes, base escura e ponta clara.
  const tufts = Math.round(width * (tall ? 0.55 : 0.4))
  for (let i = 0; i < tufts; i++) {
    const depth = r() ** 0.6
    const y = Math.round(lakeEnd + 4 + depth * (height - lakeEnd - 5))
    const x = Math.round(r() * width)
    const blades = 2 + Math.round(depth * 4)
    for (let k = 0; k < blades; k++) {
      const bx = x + k - Math.floor(blades / 2)
      const h = 1 + Math.round(r() * (1 + depth * 3))
      const lean = r() < 0.3 ? (r() < 0.5 ? -1 : 1) : 0
      for (let j = 0; j < h; j++) c.set(bx + (j === h - 1 ? lean : 0), y - j, j >= h - 1 ? grassLight : grassDark)
    }
  }
  const autumn = ['#e0883a', '#c95b3a', '#e8b84a', '#d9733a'].map(rgb)
  for (let i = 0; i < width * (tall ? 0.35 : 0.22); i++) {
    const depth = r() ** 0.5
    const x = Math.floor(r() * width)
    const y = Math.round(lakeEnd + 4 + depth * (height - lakeEnd - 5))
    const color = autumn[Math.floor(r() * autumn.length)]
    c.set(x, y, color)
    if (depth > 0.5) c.set(x + 1, y, color)
  }
  for (let i = 0; i < width * 0.1; i++) {
    const x = Math.floor(r() * width)
    const y = lakeEnd + 4 + Math.floor(r() ** 0.5 * (height - lakeEnd - 5))
    c.set(x, y, rgb(r() < 0.5 ? '#fff6e0' : '#f3df7a'))
  }
  // Moitas roxas em primeiro plano e um tronco caído.
  for (const [x, rad] of tall ? [[0.12, 0.035], [0.86, 0.04]] : [[0.08, 0.05], [0.33, 0.03], [0.9, 0.055]]) {
    c.bush(width * x, height - 2, height * rad, { dark: '#6c5794', mid: '#8670ad', light: '#a891cc' }, { seed: Math.round(x * 100) })
  }
  const logX = Math.round(width * (tall ? 0.48 : 0.6))
  const logY = Math.round(height - height * 0.06)
  const logW = Math.round(width * (tall ? 0.22 : 0.12))
  for (let x = 0; x < logW; x++) {
    c.set(logX + x, logY - 2, rgb('#b98a5a'))
    c.set(logX + x, logY - 1, rgb('#9a6b43'))
    c.set(logX + x, logY, rgb('#7a5233'))
  }
  for (const [y, color] of [[-2, '#e7c79a'], [-1, '#c99c6a'], [0, '#9a6b43']]) c.set(logX - 1, logY + y, rgb(color))
  for (const dx of [3, 6]) {
    c.set(logX + dx, logY - 4, rgb('#e07a5a'))
    c.set(logX + dx + 1, logY - 4, rgb('#e07a5a'))
    c.set(logX + dx - 1, logY - 3, rgb('#e07a5a'))
    c.set(logX + dx, logY - 3, rgb('#f2e2cf'))
    c.set(logX + dx + 1, logY - 3, rgb('#e07a5a'))
    c.set(logX + dx, logY - 2, rgb('#f2e2cf'))
  }

  // Pinheiros grandes nas bordas, emoldurando a cena.
  const frame = { dark: '#3f6650', mid: '#527a5c', light: '#6f9670', rim: '#dccd8e', trunk: '#5a4632' }
  const edges = tall ? [[0.02, 0.5], [0.98, 0.42]] : [[0.025, 0.7], [0.975, 0.62], [0.075, 0.42]]
  edges.forEach(([x, h], index) => c.pine(Math.round(width * x), height + 2, height * h, frame, { seed: 200 + index, lightFrom: 'right' }))

  // Leve névoa clara na faixa do horizonte.
  const mistTop = horizon - Math.round(height * 0.07)
  for (let y = mistTop; y < horizon + 2; y++) {
    const amount = ((y - mistTop) / (horizon + 2 - mistTop)) * 0.28
    for (let x = 0; x < width; x++) c.set(x, y, mix(c.get(x, y), rgb('#f4e6c8'), amount))
  }

  // Tons suaves, puxados para o creme do tema.
  c.wash('#ece4cc', 0.4)
  return c
}
