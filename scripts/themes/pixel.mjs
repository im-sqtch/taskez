// Biblioteca mínima de pixel art para gerar os fundos ilustrados dos temas
// do modo game (public/themes/*.png). Sem dependências: desenha numa grade
// RGB e grava PNG com o zlib do Node. Uso: node scripts/themes/build.mjs
import { writeFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'

export const rgb = (hex) => {
  const value = parseInt(hex.replace('#', ''), 16)
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255]
}
export const mix = (a, b, t) => [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * t))

// Matriz de Bayer 4x4: decide o pontilhado entre duas cores vizinhas.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16)
export const bayer = (x, y) => BAYER[(y & 3) * 4 + (x & 3)]

// Gerador pseudoaleatório com semente (mesma imagem a cada build).
export function random(seed) {
  let state = seed >>> 0 || 1
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 4294967296
  }
}

// Ruído suave em 1D (para cristas de montanhas, bordas de nuvens).
export function noise1(seed) {
  const r = random(seed)
  const points = Array.from({ length: 512 }, r)
  return (x) => {
    const i = Math.floor(x)
    const t = x - i
    const a = points[((i % 512) + 512) % 512]
    const b = points[(((i + 1) % 512) + 512) % 512]
    const s = t * t * (3 - 2 * t)
    return a + (b - a) * s
  }
}

export function fbm(seed, octaves = 4) {
  const layers = Array.from({ length: octaves }, (_, i) => noise1(seed + i * 101))
  return (x) => {
    let total = 0
    let amp = 1
    let norm = 0
    let freq = 1
    for (const layer of layers) {
      total += layer(x * freq) * amp
      norm += amp
      amp *= 0.5
      freq *= 2
    }
    return total / norm
  }
}

export class Canvas {
  constructor(width, height) {
    this.width = width
    this.height = height
    this.data = new Uint8Array(width * height * 3)
  }

  get(x, y) {
    const i = (y * this.width + x) * 3
    return [this.data[i], this.data[i + 1], this.data[i + 2]]
  }

  set(x, y, color, alpha = 1) {
    x = Math.round(x)
    y = Math.round(y)
    if (x < 0 || y < 0 || x >= this.width || y >= this.height || alpha <= 0) return
    const i = (y * this.width + x) * 3
    if (alpha >= 1) {
      this.data[i] = color[0]
      this.data[i + 1] = color[1]
      this.data[i + 2] = color[2]
      return
    }
    for (let c = 0; c < 3; c++) this.data[i + c] = Math.round(this.data[i + c] + (color[c] - this.data[i + c]) * alpha)
  }

  // Pinta com pontilhado: "amount" (0 a 1) vira pixels cheios ou vazios.
  dither(x, y, color, amount) {
    if (amount >= 1 || (amount > 0 && amount > bayer(Math.round(x), Math.round(y)))) this.set(x, y, color)
  }

  // Degradê vertical em faixas, com pontilhado entre as cores.
  gradient(stops, y0 = 0, y1 = this.height) {
    const colors = stops.map(rgb)
    for (let y = y0; y < y1; y++) {
      const t = ((y - y0) / Math.max(1, y1 - y0 - 1)) * (colors.length - 1)
      const index = Math.min(colors.length - 2, Math.floor(t))
      const local = t - index
      for (let x = 0; x < this.width; x++) this.set(x, y, local > bayer(x, y) ? colors[index + 1] : colors[index])
    }
  }

  // Brilho redondo (sol, lua, fogueira) em anéis pontilhados.
  glow(cx, cy, radius, color, strength = 0.6) {
    const c = typeof color === 'string' ? rgb(color) : color
    for (let y = Math.floor(cy - radius); y <= cy + radius; y++)
      for (let x = Math.floor(cx - radius); x <= cx + radius; x++) {
        const d = Math.hypot(x - cx, y - cy) / radius
        if (d >= 1) continue
        const amount = (1 - d) ** 1.6 * strength
        // Anéis: arredonda em degraus de 1/6, como pixel art.
        const step = Math.round(amount * 6) / 6
        if (step > 0) this.set(x, y, c, step)
      }
  }

  disc(cx, cy, radius, color) {
    const c = typeof color === 'string' ? rgb(color) : color
    for (let y = Math.floor(cy - radius); y <= cy + radius; y++)
      for (let x = Math.floor(cx - radius); x <= cx + radius; x++) if (Math.hypot(x - cx + 0.5, y - cy + 0.5) <= radius) this.set(x, y, c)
  }

  // Nuvem: bolhas com base reta, topo iluminado e sombra embaixo.
  cloud(cx, cy, width, height, { light, mid, shadow }, seed) {
    const r = random(seed)
    const count = Math.max(3, Math.round(width / 9))
    const blobs = Array.from({ length: count }, (_, i) => {
      const t = i / (count - 1)
      const bump = Math.sin(t * Math.PI)
      return { x: cx - width / 2 + t * width, y: cy - bump * height * 0.55 - r() * height * 0.25, radius: height * (0.35 + bump * 0.45 + r() * 0.15) }
    })
    const [L, M, S] = [light, mid, shadow].map(rgb)
    for (let y = Math.floor(cy - height * 1.4); y <= cy + 1; y++)
      for (let x = Math.floor(cx - width / 2 - height); x <= cx + width / 2 + height; x++) {
        let inside = false
        let top = 0
        for (const blob of blobs) {
          const d = Math.hypot(x - blob.x, (y - blob.y) * 1.25)
          if (d <= blob.radius) {
            inside = true
            top = Math.max(top, (blob.y - y) / blob.radius)
          }
        }
        if (!inside) continue
        const fromBottom = (cy - y) / height
        if (fromBottom < 0.28) this.dither(x, y, S, 1)
        else if (fromBottom < 0.42) this.set(x, y, bayer(x, y) < 0.5 ? S : M)
        else this.set(x, y, top > 0.35 ? L : M)
      }
  }

  // Cordilheira/colina: preenche abaixo de uma linha dada por f(x).
  ridge(f, color, { rim, rimFrom = 'left' } = {}) {
    const c = rgb(color)
    for (let x = 0; x < this.width; x++) {
      const top = Math.round(f(x))
      for (let y = Math.max(0, top); y < this.height; y++) this.set(x, y, c)
      if (rim) {
        const slope = f(x + 1) - f(x - 1)
        const lit = rimFrom === 'left' ? slope > 0.15 : slope < -0.15
        if (lit) {
          this.set(x, top, rgb(rim))
          this.set(x, top + 1, rgb(rim), 0.5)
        }
      }
    }
  }

  // Pinheiro em camadas caídas: cada camada é um triângulo de borda
  // irregular, com a parte de baixo na sombra, o lado da luz mais claro e
  // uma borda iluminada no alto desse lado.
  pine(cx, base, height, { dark, mid, light, rim, trunk }, { lightFrom = 'right', seed = 1 } = {}) {
    const r = random(seed)
    const [D, M, L] = [dark, mid, light].map(rgb)
    const R = rim ? rgb(rim) : null
    const sign = lightFrom === 'right' ? 1 : -1
    const tiers = Math.max(3, Math.round(height / 8))
    const top = base - height
    const halfMax = Math.max(1.5, height * 0.24)
    // As camadas se sobrepõem: começam um pouco acima de onde a anterior acaba.
    for (let tier = 0; tier < tiers; tier++) {
      const t0 = top + (tier / tiers) * height * 0.92 - (tier ? height / tiers * 0.35 : 0)
      const t1 = top + ((tier + 1) / tiers) * height * 0.92
      const reach = halfMax * (0.35 + 0.65 * ((tier + 1) / tiers))
      const jag = Array.from({ length: Math.ceil(reach * 2) + 4 }, () => r())
      for (let y = Math.floor(t0); y <= Math.ceil(t1); y++) {
        const v = (y - t0) / Math.max(1, t1 - t0)
        if (v < 0 || v > 1) continue
        const half = reach * (0.15 + 0.85 * v)
        for (let dx = -Math.ceil(half); dx <= Math.ceil(half); dx++) {
          const edge = Math.abs(dx) / Math.max(0.5, half)
          // Pontas caídas: a borda de baixo sobe e desce de pixel em pixel.
          const droop = v > 0.8 && jag[(dx + Math.ceil(reach) + 2) % jag.length] < 0.45 && edge > 0.3
          if (edge > 1 || droop) continue
          const lit = dx * sign
          let color = M
          if (v > 0.78) color = D
          else if (lit > half * 0.35) color = L
          else if (lit < -half * 0.55) color = D
          if (color === M && r() < 0.08) color = lit > 0 ? L : D
          this.set(cx + dx, y, color)
          if (R && lit > 0 && edge > 0.7 && v < 0.6) this.set(cx + dx, y, R, 0.9)
        }
      }
    }
    if (trunk) for (let y = 0; y < Math.max(2, height / 9); y++) this.set(cx, base - y, rgb(trunk))
  }

  // Árvore de copa redonda/arbusto: bolhas desenhadas de trás para a frente,
  // cada uma sombreada pela luz que vem do alto (do lado escolhido), com
  // tufinhos de folhas na borda e pontilhado entre os tons.
  bush(cx, base, radius, { dark, mid, light }, { lightFrom = 'right', seed = 3 } = {}) {
    const r = random(seed)
    const [D, M, L] = [dark, mid, light].map(rgb)
    const count = 3 + Math.round(radius / 2.5)
    const blobs = Array.from({ length: count }, (_, i) => {
      const t = count === 1 ? 0.5 : i / (count - 1)
      const arc = Math.sin(t * Math.PI)
      return {
        x: cx + (t - 0.5) * radius * 1.6 + (r() - 0.5) * radius * 0.3,
        y: base - radius * (0.35 + arc * 0.55 + r() * 0.2),
        radius: radius * (0.42 + arc * 0.3 + r() * 0.12),
        bumps: Array.from({ length: 12 }, () => r()),
      }
    }).sort((a, b) => a.y - b.y)
    const lx = lightFrom === 'right' ? 0.55 : -0.55
    for (const blob of blobs)
      for (let y = Math.floor(blob.y - blob.radius - 1); y <= Math.min(base, blob.y + blob.radius); y++)
        for (let x = Math.floor(blob.x - blob.radius - 1); x <= blob.x + blob.radius + 1; x++) {
          const nx = (x - blob.x) / blob.radius
          const ny = (y - blob.y) / blob.radius
          // Borda recortada em tufinhos.
          const angle = Math.floor(((Math.atan2(ny, nx) + Math.PI) / (2 * Math.PI)) * 12) % 12
          const limit = 1 + (blob.bumps[angle] - 0.5) * 0.28
          if (nx * nx + ny * ny > limit * limit) continue
          const value = nx * lx - ny * 0.85 + (bayer(x, y) - 0.5) * 0.35
          this.set(x, y, value > 0.38 ? L : value > -0.28 ? M : D)
        }
  }

  // Espelho d'água: reflete as linhas acima de y0, escurece, puxa para a
  // cor da água e quebra em faixas horizontais.
  water(y0, y1, tint, amount, seed = 5) {
    const t = rgb(tint)
    const r = random(seed)
    const shift = Array.from({ length: y1 - y0 }, () => Math.round((r() - 0.5) * 2))
    for (let y = y0; y < y1; y++) {
      const source = y0 - (y - y0) - 1
      if (source < 0) break
      for (let x = 0; x < this.width; x++) {
        const sx = Math.min(this.width - 1, Math.max(0, x + shift[y - y0]))
        const color = mix(this.get(sx, source), t, amount + (y - y0) / (y1 - y0) * 0.15)
        this.set(x, y, color)
      }
    }
  }

  // Leva toda a imagem em direção a uma cor (deixa tons suaves para texto).
  wash(color, amount) {
    const c = rgb(color)
    for (let y = 0; y < this.height; y++) for (let x = 0; x < this.width; x++) this.set(x, y, mix(this.get(x, y), c, amount))
  }

  savePng(path) {
    const { width, height, data } = this
    const raw = Buffer.alloc((width * 3 + 1) * height)
    for (let y = 0; y < height; y++) {
      raw[y * (width * 3 + 1)] = 0
      Buffer.from(data.buffer, y * width * 3, width * 3).copy(raw, y * (width * 3 + 1) + 1)
    }
    const crcTable = Array.from({ length: 256 }, (_, n) => {
      let c = n
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
      return c >>> 0
    })
    const crc = (buffer) => {
      let c = 0xffffffff
      for (const byte of buffer) c = crcTable[(c ^ byte) & 255] ^ (c >>> 8)
      return (c ^ 0xffffffff) >>> 0
    }
    const chunk = (type, body) => {
      const length = Buffer.alloc(4)
      length.writeUInt32BE(body.length)
      const typed = Buffer.concat([Buffer.from(type), body])
      const sum = Buffer.alloc(4)
      sum.writeUInt32BE(crc(typed))
      return Buffer.concat([length, typed, sum])
    }
    const header = Buffer.alloc(13)
    header.writeUInt32BE(width, 0)
    header.writeUInt32BE(height, 4)
    header[8] = 8
    header[9] = 2
    writeFileSync(
      path,
      Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]),
    )
  }
}
