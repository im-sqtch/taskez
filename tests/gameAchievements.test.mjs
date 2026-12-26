import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { ACHIEVEMENTS, achievementProgress, liveStreak, statsFromEvents, utcOffsetHours } from '../src/lib/gameAchievements.ts'

test('o catálogo tem os mesmos códigos que o banco libera', () => {
  const sql = readFileSync(new URL('../supabase/migrations/20261226204606_game_max_level.sql', import.meta.url), 'utf8')
  const codes = [...sql.matchAll(/\('([a-z0-9_]+)', v_/g)].map((m) => m[1])
  assert.deepEqual(ACHIEVEMENTS.map((a) => a.code).sort(), codes.sort())
  assert.equal(new Set(ACHIEVEMENTS.map((a) => a.code)).size, ACHIEVEMENTS.length)
})

test('estatísticas a partir dos eventos, no fuso do perfil', () => {
  const events = [
    { source: 'task', detail: 'urgent', created_at: '2026-12-02T10:30:00Z' }, // 07:30 em UTC-3: madrugador
    { source: 'task', detail: 'high', created_at: '2026-12-03T01:30:00Z' }, // 22:30 do dia 2: coruja
    { source: 'subtask', detail: 'low', created_at: '2026-12-05T15:00:00Z' }, // sábado
    { source: 'focus', detail: null, created_at: '2026-12-02T15:00:00Z' },
  ]
  const stats = statsFromEvents(events, utcOffsetHours('UTC-3'), 4, 3)
  assert.deepEqual(stats, { tasks: 2, urgent: 1, high: 1, subtasks: 1, focus: 1, bestDay: 2, early: true, late: true, weekend: true, bestStreak: 4, level: 3, waterBestStreak: 0 })
  const tenTasks = ACHIEVEMENTS.find((a) => a.code === 'tasks_10')
  assert.deepEqual(achievementProgress(tenTasks, stats), { value: 2, target: 10, ratio: 0.2 })
  assert.equal(utcOffsetHours('America/Sao_Paulo'), 0)
})

test('conquistas de água pela maior sequência de hidratação', () => {
  const stats = statsFromEvents([{ source: 'water', detail: null, created_at: '2026-12-02T15:00:00Z' }], 0, 0, 1, 7)
  assert.equal(stats.tasks, 0, 'meta de água não conta como tarefa')
  assert.equal(achievementProgress(ACHIEVEMENTS.find((a) => a.code === 'water_7'), stats).ratio, 1)
  assert.equal(achievementProgress(ACHIEVEMENTS.find((a) => a.code === 'water_30'), stats).value, 7)
})

test('sequência ao vivo: em dia, em risco, coberta por congelamento ou quebrada', () => {
  const streak = { current: 5, best: 9, lastDay: '2026-12-02', freezes: 1 }
  assert.deepEqual(liveStreak(streak, '2026-12-02'), { count: 5, doneToday: true, atRisk: false, freezesNeeded: 0 })
  assert.deepEqual(liveStreak(streak, '2026-12-03'), { count: 5, doneToday: false, atRisk: true, freezesNeeded: 0 })
  assert.deepEqual(liveStreak(streak, '2026-12-04'), { count: 5, doneToday: false, atRisk: true, freezesNeeded: 1 })
  assert.equal(liveStreak(streak, '2026-12-05').count, 0)
  assert.equal(liveStreak({ current: 0, best: 0, lastDay: null, freezes: 0 }, '2026-12-05').count, 0)
})
