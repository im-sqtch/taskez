import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { COMPANION_MODELS } from '../src/lib/companionSprites.ts'
import { ARMOR_STYLES, HELMET_ART, ICON_ART, SHIELD_ART, WEAPON_ART, armorIcon, cassetteArt, chestArt } from '../src/lib/gameItemArt.ts'
import { CHEST_ODDS, GAME_ITEMS, SHOP_ITEMS, dismantleValue, equipmentPower, groupLoot, isSoundPack, itemByCode } from '../src/lib/gameShop.ts'
import { FOCUS_TRACKS, GAME_FOCUS_TRACKS, availableFocusTracks, nextFocusTrack } from '../src/lib/focusMusic.ts'

const dir = new URL('../supabase/migrations/', import.meta.url)
const sql = readdirSync(dir).filter((file) => file.includes('game')).sort().map((file) => readFileSync(new URL(file, dir), 'utf8')).join('\n')

test('catálogo igual ao do banco', () => {
  const rows = [...sql.matchAll(/\('([a-z0-9_:-]+)', '([a-z]+)', '([a-z]+)', (null|\d+), (\d+), (\d+)\)/g)].map((m) => ({
    code: m[1], category: m[2], rarity: m[3], price: m[4] === 'null' ? null : Number(m[4]), value: Number(m[5]), power: Number(m[6]),
  }))
  // Categorias tiradas do catálogo por uma migration posterior.
  const removed = [...sql.matchAll(/delete from public\.game_items where category = '([a-z]+)'/g)].map((m) => m[1])
  const current = rows.filter((row) => !removed.includes(row.category))
  assert.ok(current.length >= 40)
  const byCode = (a, b) => a.code.localeCompare(b.code)
  assert.deepEqual(
    GAME_ITEMS.map(({ code, category, rarity, price, value, power }) => ({ code, category, rarity, price, value, power })).sort(byCode),
    current.sort(byCode),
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
      : entry.category === 'music' ? cassetteArt(entry.rarity)
      : true
    assert.ok(art, `sem arte: ${entry.code}`)
    if (art !== true) grids.push([entry.code, art])
    if (entry.category === 'companion') assert.ok(COMPANION_MODELS.includes(entry.value_key), entry.code)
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

test('itens iguais dos baús são somados, do mais raro para o mais comum', () => {
  const loot = groupLoot(['weapon:short_sword', 'shield:wooden', 'weapon:rune_blade', 'weapon:short_sword', 'item:desconhecido', 'weapon:short_sword'])
  assert.deepEqual(loot.map(({ item, quantity }) => [item.code, quantity]), [['weapon:rune_blade', 1], ['shield:wooden', 1], ['weapon:short_sword', 3]])
  assert.deepEqual(groupLoot([]), [])
})

test('músicas da loja têm arquivo e só entram no foco depois de compradas', () => {
  const music = GAME_ITEMS.filter((entry) => entry.category === 'music')
  assert.equal(music.length, GAME_FOCUS_TRACKS.length)
  for (const entry of music) {
    assert.ok(existsSync(new URL(`../public/audio/lofi/${entry.value_key}.mp3`, import.meta.url)), entry.code)
    assert.ok(!FOCUS_TRACKS.some((track) => track.id === entry.value_key), `${entry.code} já é grátis`)
  }
  assert.deepEqual(availableFocusTracks(() => false), FOCUS_TRACKS)
  const owned = availableFocusTracks((code) => code === 'music:cafe-da-tarde')
  assert.equal(owned.length, FOCUS_TRACKS.length + 1)
  assert.equal(nextFocusTrack(FOCUS_TRACKS.at(-1).id, 1, owned), 'cafe-da-tarde')
  assert.equal(nextFocusTrack('cafe-da-tarde', 1, owned), FOCUS_TRACKS[0].id)
})

test('todo pacote de som da loja tem timbre', () => {
  for (const entry of GAME_ITEMS.filter((item) => item.category === 'sound')) assert.ok(isSoundPack(entry.value_key), entry.code)
})

test('decoração do tema: passarinho, plantas, trepadeiras e folhas são grades retangulares com cores', async () => {
  const { BIRD, PLANT_SPROUT, NIGHT_FERN, leafArt, vineArt, leafDataUri } = await import('../src/lib/themeDecorArt.ts')
  const arts = [BIRD, ...BIRD.frames.map((rows) => ({ ...BIRD, rows })), PLANT_SPROUT, NIGHT_FERN, vineArt(46, 1), vineArt(34, 4), vineArt(26, 2), ...[0, 1, 2, 3, 4].map(leafArt)]
  for (const art of arts) {
    const width = art.rows[0].length
    for (const row of art.rows) {
      assert.equal(row.length, width, row)
      for (const char of row) assert.ok(char === '.' || art.palette[char], `cor "${char}"`)
    }
  }
  assert.match(leafDataUri(2), /^url\("data:image\/svg\+xml,/)
})

test('decoração da floresta à noite: cogumelos, coruja, folhagem e trepadeira são grades com cores', async () => {
  const art = await import('../src/lib/themeDecorArt.ts')
  const arts = [art.NIGHT_FERN, art.NIGHT_SPROUT, art.NIGHT_LEAF, art.MUSHROOM_TEAL, art.MUSHROOM_LILAC, art.MUSHROOM_SMALL_TEAL, art.MUSHROOM_SMALL_LILAC, art.OWL, art.OWL_BLINK, art.vineArt(46, 1, art.NIGHT_VINE)]
  for (const item of arts) {
    const width = item.rows[0].length
    for (const row of item.rows) {
      assert.equal(row.length, width, row)
      for (const char of row) assert.ok(char === '.' || item.palette[char], `cor "${char}"`)
    }
  }
  assert.equal(art.OWL_BLINK.rows.length, art.OWL.rows.length)
  assert.notDeepEqual(art.OWL_BLINK.rows, art.OWL.rows)
  assert.match(art.artDataUri(art.MUSHROOM_SMALL_TEAL), /viewBox%3D'0%200%205%205'|viewBox='0 0 5 5'/)
})
