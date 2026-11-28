import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyGain, levelCost, levelFloor, levelForXp, levelName, levelProgress, levelTier } from '../src/lib/game.ts'

test('cada nível custa 10% a mais, começando em 100', () => {
  assert.deepEqual([1, 2, 3, 4, 5].map(levelCost), [100, 110, 121, 133, 146])
  assert.equal(levelFloor(1), 0)
  assert.equal(levelFloor(2), 100)
  assert.equal(levelFloor(3), 210)
})

test('o arredondamento bate com o do banco (numeric exato)', () => {
  for (let k = 0; k < 120; k++) {
    const exact = (100n * 11n ** BigInt(k) * 2n + 10n ** BigInt(k)) / (2n * 10n ** BigInt(k))
    assert.equal(BigInt(levelCost(k + 1)), exact, `nível ${k + 1}`)
  }
})

test('nível sai do XP total', () => {
  assert.equal(levelForXp(0), 1)
  assert.equal(levelForXp(99), 1)
  assert.equal(levelForXp(100), 2)
  assert.equal(levelForXp(209), 2)
  assert.equal(levelForXp(210), 3)
})

test('um ganho sobe no máximo um nível', () => {
  assert.equal(applyGain(90, 100), 190)
  assert.equal(applyGain(99, 1000), 209)
  assert.equal(applyGain(205, 100), 305)
  assert.equal(levelForXp(applyGain(0, 100000)), 2)
})

test('nomes e faixas', () => {
  assert.equal(levelName(1), 'Rascunho')
  assert.equal(levelName(20), 'Imortal')
  assert.equal(levelName(22), 'Imortal 3')
  assert.equal(levelTier(5), 'verdant')
  assert.equal(levelTier(6), 'arcane')
  assert.equal(levelTier(15), 'ember')
  assert.equal(levelTier(16), 'gold')
  assert.deepEqual(levelProgress(150), { level: 2, name: 'Aprendiz', tier: 'verdant', into: 50, span: 110, toNext: 60, ratio: 50 / 110 })
})
