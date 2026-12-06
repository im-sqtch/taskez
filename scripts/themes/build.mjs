// Gera os fundos ilustrados do tema game em public/themes/: uma versão
// horizontal (computador) e uma vertical (celular) de cada tema.
// Uso: node scripts/themes/build.mjs [tema]
import { forest } from './forest.mjs'

const SCENES = { forest }
const WIDE = [456, 256]
const TALL = [150, 324]

const only = process.argv[2]
for (const [name, scene] of Object.entries(SCENES)) {
  if (only && name !== only) continue
  scene(...WIDE).savePng(`public/themes/${name}-wide.png`)
  scene(...TALL).savePng(`public/themes/${name}-tall.png`)
  console.log(`${name}: ok`)
}
