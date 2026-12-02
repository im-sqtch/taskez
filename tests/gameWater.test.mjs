import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { behindSchedule, canDrink, cupsDrunk, DEFAULT_WATER, expectedMl, formatWater, goalCups, waterCap, WATER_XP } from '../src/lib/gameWater.ts'
import { waterReminderMessage } from '../src/lib/companionLines.ts'

const at = (hour, minute = 0) => new Date(2026, 11, 2, hour, minute)

test('copos da meta e copos bebidos', () => {
  assert.equal(goalCups(DEFAULT_WATER), 8)
  assert.equal(goalCups({ goalMl: 2000, cupMl: 300 }), 7)
  assert.equal(cupsDrunk(1250, 250), 5)
  assert.equal(cupsDrunk(1250, 500), 2)
})

test('limite de 1,5× a meta, igual ao banco', () => {
  assert.equal(waterCap(2000), 3000)
  assert.equal(canDrink(2750, DEFAULT_WATER), true)
  assert.equal(canDrink(3000, DEFAULT_WATER), false)
  const sql = readFileSync(new URL('../supabase/migrations/20261205130000_game_water.sql', import.meta.url), 'utf8')
  assert.match(sql, /water_goal_ml \* 3 \/ 2/)
  assert.match(sql, new RegExp(`'water', null, ${WATER_XP}, 'Meta de água'`))
})

test('ritmo esperado dentro da janela do dia', () => {
  const settings = { ...DEFAULT_WATER, startHour: 8, endHour: 22 }
  assert.equal(expectedMl(at(7), settings), 0)
  assert.equal(expectedMl(at(15), settings), 1000)
  assert.equal(expectedMl(at(23), settings), 2000)
  // Às 15h o esperado é 1 L: com 750 ml está um copo atrás.
  assert.equal(behindSchedule(at(15), 750, settings), true)
  assert.equal(behindSchedule(at(15), 800, settings), false)
  // Fora da janela ou com a meta batida, nada de lembrete.
  assert.equal(behindSchedule(at(7), 0, settings), false)
  assert.equal(behindSchedule(at(22), 0, settings), false)
  assert.equal(behindSchedule(at(21), 2000, settings), false)
  // Janela configurada pelo usuário.
  assert.equal(behindSchedule(at(9), 0, { ...settings, startHour: 10, endHour: 18 }), false)
  assert.equal(behindSchedule(at(14), 0, { ...settings, startHour: 10, endHour: 18 }), true)
})

test('formato em ml e litros', () => {
  assert.equal(formatWater(750), '750 ml')
  assert.equal(formatWater(1250), '1,25 L')
  assert.equal(formatWater(2000), '2 L')
})

test('fala do lembrete com o atalho de beber', () => {
  const message = waterReminderMessage(3, 8, 1)
  assert.equal(message.topic, 'water')
  assert.match(message.text, /3 de 8 copos/)
  assert.deepEqual(message.actions, [{ kind: 'drink', label: 'Bebi um copo' }])
})
