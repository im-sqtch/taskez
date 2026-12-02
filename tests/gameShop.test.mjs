import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { ACCESSORIES, COMPANION_MODELS } from '../src/lib/companionSprites.ts'
import { ARMOR_STYLES, HELMET_ART, ICON_ART, SHIELD_ART, WEAPON_ART, armorIcon, chestArt } from '../src/lib/gameItemArt.ts'
import { CHEST_ODDS, GAME_ITEMS, SHOP_ITEMS, dismantleValue, equipmentPower, itemByCode } from '../src/lib/gameShop.ts'

const dir = new URL('../supabase/migrations/', import.meta.url)
const sql = readdirSync(dir).filter((file) => file.includes('game')).sort().map((file) => readFileSync(new URL(file, dir), 'utf8')).join('\n')

test('catálogo igual ao do banco', () => {
  const rows = [...sql.matchAll(/\('([a-z_:]+)', '([a-z]+)', '([a-z]+)', (null|\d+), (\d+), (\d+)\)/g)].map((m) => ({
    code: m[1], category: m[2], rarity: m[3], price: m[4] === 'null' ? null : Number(m[4]), value: Number(m[5]), power: Number(m[6]),
  }))
  assert.ok(rows.length >= 40)
  const byCode = (a, b) => a.code.localeCompare(b.code)
  assert.deepEqual(
    GAME_ITEMS.map(({ code, category, rarity, price, value, power }) => ({ code, category, rarity, price, value, power })).sort(byCode),
    rows.sort(byCode),
  )
})

test('lendários só saem de baú', () => {
  for (const entry of GAME_ITEMS) assert.equal(entry.rarity === 'legendary', entry.price === null, entry.code)
  assert.ok(SHOP_ITEMS.every((entry) => entry.price !== null))
})

test('todo item tem arte, e as artes são grades retangulares', () => {
  const grids = []
  for (const entry of GAME_ITEMS) {
    const art =
      entry.category === 'weapon' ? WEAPON_ART[entry.code]
      : entry.category === 'shield' ? SHIELD_ART[entry.code]
      : entry.category === 'helmet' ? HELMET_ART[entry.code]
      : entry.category === 'armor' ? (ARMOR_STYLES[entry.code] && armorIcon(ARMOR_STYLES[entry.code]))
      : ['relic', 'utility', 'consumable'].includes(entry.category) ? ICON_ART[entry.code]
      : true
    assert.ok(art, `sem arte: ${entry.code}`)
    if (art !== true) grids.push([entry.code, art])
    if (entry.category === 'companion') assert.ok(COMPANION_MODELS.includes(entry.value_key), entry.code)
    if (entry.category === 'accessory') assert.ok(entry.value_key in ACCESSORIES, entry.code)
  }
  for (const rarity of ['common', 'rare', 'mystic', 'legendary']) grids.push([rarity, chestArt(rarity)], [rarity, chestArt(rarity, true)])
  for (const [code, art] of grids) {
    const width = art.rows[0].length
    for (const row of art.rows) {
      assert.equal(row.length, width, `${code}: ${row}`)
      for (const char of row) assert.ok(char === '.' || char === 'H' || (char === 'h' && code.startsWith('helmet:')) || art.palette[char], `${code}: cor "${char}"`)
    }
    if (code.startsWith('weapon:') || code.startsWith('shield:')) assert.ok(art.rows.join('').includes('H'), `${code} sem pegada`)
    if (code.startsWith('helmet:')) assert.deepEqual([art.rows.length, width], [8, 16], code)
  }
})

test('chances somam 100% e desmontar devolve 10%', () => {
  for (const odds of Object.values(CHEST_ODDS)) assert.equal(Object.values(odds).reduce((a, b) => a + b, 0), 100)
  assert.equal(dismantleValue(itemByCode('weapon:short_sword')), 6)
  assert.equal(dismantleValue(itemByCode('weapon:rune_blade')), 150)
  assert.equal(equipmentPower({ weapon: 'weapon:short_sword', shield: 'shield:wooden', helmet: null }), 13)
})
