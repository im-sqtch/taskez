// Pintura em tons contínuos (float) e depois redução a uma paleta fechada,
// que dá as faixas de cor da pixel art. Base dos fundos ilustrados.
import { writeFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'

export const hex = (value) => {
  const n = parseInt(value.replace('#', ''), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
export const lerp = (a, b, t) => a + (b - a) * t
export const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]
export const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v))
export const smooth = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0))
  return t * t * (3 - 2 * t)
}

export function rng(seed) {
  let s = seed >>> 0 || 1
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

// Ruído de valor 2D com interpolação suave, e soma de oitavas.
export function noise2(seed) {
  const size = 256
  const r = rng(seed)
  const table = Array.from({ length: size * size }, r)
  const at = (x, y) => table[(((y % size) + size) % size) * size + (((x % size) + size) % size)]
  return (x, y) => {
    const xi = Math.floor(x)
    const yi = Math.floor(y)
    const tx = x - xi
    const ty = y - yi
    const sx = tx * tx * (3 - 2 * tx)
    const sy = ty * ty * (3 - 2 * ty)
    const a = lerp(at(xi, yi), at(xi + 1, yi), sx)
    const b = lerp(at(xi, yi + 1), at(xi + 1, yi + 1), sx)
    return lerp(a, b, sy)
  }
}
export function fbm2(seed, octaves = 4) {
  const layers = Array.from({ length: octaves }, (_, i) => noise2(seed + i * 977))
  return (x, y) => {
    let total = 0
    let amp = 1
    let norm = 0
    let f = 1
    for (const layer of layers) {
      total += layer(x * f, y * f) * amp
      norm += amp
      amp *= 0.5
      f *= 2
    }
    return total / norm
  }
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16 - 0.5)

export class Paint {
  constructor(width, height) {
    this.width = width
    this.height = height
    this.px = Array.from({ length: width * height }, () => [0, 0, 0])
  }
  get(x, y) {
    return this.px[clamp(Math.round(y), 0, this.height - 1) * this.width + clamp(Math.round(x), 0, this.width - 1)]
  }
  set(x, y, color, alpha = 1) {
    x = Math.round(x)
    y = Math.round(y)
    if (x < 0 || y < 0 || x >= this.width || y >= this.height || alpha <= 0) return
    const i = y * this.width + x
    this.px[i] = alpha >= 1 ? [...color] : mixc(this.px[i], color, alpha)
  }
  each(fn) {
    for (let y = 0; y < this.height; y++) for (let x = 0; x < this.width; x++) fn(x, y)
  }

  // Reduz à paleta: cor mais próxima (peso perceptual), com um leve
  // pontilhado só onde duas cores da paleta se encontram.
  quantize(palette, ditherAmount = 10) {
    const colors = palette.map(hex)
    const near = (c) => {
      let best = colors[0]
      let bestD = Infinity
      for (const p of colors) {
        const dr = c[0] - p[0]
        const dg = c[1] - p[1]
        const db = c[2] - p[2]
        const d = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11
        if (d < bestD) {
          bestD = d
          best = p
        }
      }
      return best
    }
    this.each((x, y) => {
      const c = this.get(x, y)
      const n = BAYER[(y & 3) * 4 + (x & 3)] * ditherAmount
      this.px[y * this.width + x] = near([c[0] + n, c[1] + n, c[2] + n])
    })
  }

  // Véu de uma cor por cima (para a versão do app, mais clara).
  veil(color, amount) {
    const c = hex(color)
    this.px = this.px.map((p) => mixc(p, c, amount))
  }

  savePng(path) {
    const { width, height } = this
    const raw = Buffer.alloc((width * 3 + 1) * height)
    for (let y = 0; y < height; y++) {
      raw[y * (width * 3 + 1)] = 0
      for (let x = 0; x < width; x++) {
        const p = this.px[y * width + x]
        const o = y * (width * 3 + 1) + 1 + x * 3
        raw[o] = clamp(Math.round(p[0]), 0, 255)
        raw[o + 1] = clamp(Math.round(p[1]), 0, 255)
        raw[o + 2] = clamp(Math.round(p[2]), 0, 255)
      }
    }
    const table = Array.from({ length: 256 }, (_, n) => {
      let c = n
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
      return c >>> 0
    })
    const crc = (buf) => {
      let c = 0xffffffff
      for (const b of buf) c = table[(c ^ b) & 255] ^ (c >>> 8)
      return (c ^ 0xffffffff) >>> 0
    }
    const chunk = (type, body) => {
      const len = Buffer.alloc(4)
      len.writeUInt32BE(body.length)
      const typed = Buffer.concat([Buffer.from(type), body])
      const sum = Buffer.alloc(4)
      sum.writeUInt32BE(crc(typed))
      return Buffer.concat([len, typed, sum])
    }
    const head = Buffer.alloc(13)
    head.writeUInt32BE(width, 0)
    head.writeUInt32BE(height, 4)
    head[8] = 8
    head[9] = 2
    writeFileSync(path, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]))
  }
}
