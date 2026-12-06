// Gera os fundos ilustrados do tema game em public/themes/: uma versão
// horizontal (computador) e uma vertical (celular) de cada tema, já com o
// véu do app. Com --arte, grava também a arte pura (sem véu) em ./arte/.
// Uso: node scripts/themes/build.mjs [tema] [--arte]
import { mkdirSync } from 'node:fs'
import { forest } from './forest.mjs'

const SCENES = { forest }
const WIDE = [400, 225]
const TALL = [200, 356]

const args = process.argv.slice(2)
const only = args.find((arg) => !arg.startsWith('--'))
const art = args.includes('--arte')
if (art) mkdirSync('arte', { recursive: true })
for (const [name, scene] of Object.entries(SCENES)) {
  if (only && name !== only) continue
  scene(...WIDE, { app: true }).savePng(`public/themes/${name}-wide.png`)
  scene(...TALL, { app: true }).savePng(`public/themes/${name}-tall.png`)
  if (art) {
    scene(...WIDE).savePng(`arte/${name}-wide.png`)
    scene(...TALL).savePng(`arte/${name}-tall.png`)
  }
  console.log(`${name}: ok`)
}
