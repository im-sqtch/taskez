import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { COMPANION_MODELS, ACCESSORIES } from '../src/lib/companionSprites.ts'
import { SHOP_ITEMS, purchaseOutcome } from '../src/lib/gameShop.ts'

test('catálogo igual ao do banco (códigos e preços)', () => {
  const sql = readFileSync(new URL('../supabase/migrations/20261202140000_game_shop.sql', import.meta.url), 'utf8')
  const prices = Object.fromEntries([...sql.matchAll(/when '([a-z:]+)' then (\d+)/g)].map((m) => [m[1], Number(m[2])]))
  assert.deepEqual(Object.fromEntries(SHOP_ITEMS.map((item) => [item.code, item.price])), prices)
})

test('todo item da loja existe no jogo', () => {
  for (const item of SHOP_ITEMS) {
    if (item.category === 'companion') assert.ok(COMPANION_MODELS.includes(item.value), item.code)
    if (item.category === 'accessory') assert.ok(item.value in ACCESSORIES, item.code)
  }
})

test('comprar pode descer o nível', () => {
  assert.deepEqual(purchaseOutcome(250, 200), { affordable: true, missing: 0, after: 50, levelBefore: 3, levelAfter: 1, levelName: 'Rascunho', dropsLevel: true })
  assert.equal(purchaseOutcome(150, 200).affordable, false)
  assert.equal(purchaseOutcome(150, 200).missing, 50)
  assert.equal(purchaseOutcome(150, 40).dropsLevel, false)
})
