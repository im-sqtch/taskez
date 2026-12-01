import assert from 'node:assert/strict'
import { test } from 'node:test'
import { dueTaskCycle, taskCycleAnchor } from '../src/lib/recurrence.ts'
import { dateKey } from '../src/lib/calendar.ts'

const weekdays = { frequency: 'weekly', weekdays: [1, 2, 3, 4, 5] }
// Criada no sábado (28/11) para começar na segunda (30/11), de segunda a sexta.
const task = { id: 't', createdAt: '2026-11-28T17:04:10.000Z', startDate: '2026-11-30T00:00:00.000Z', dueDate: '2026-11-30T00:00:00.000Z', recurrence: weekdays }
const at = (day) => new Date(2026, 11, day, 9)

test('o ciclo nasce no dia de início, e não dias antes', () => {
  const cycle = taskCycleAnchor(task)
  assert.equal(dateKey(cycle.anchor), '2026-11-30')
  assert.equal(cycle.startOffset, 0)
  assert.equal(cycle.dueOffset, 0)
  // Terça, 01/12: nasce a tarefa de hoje, com início e prazo hoje.
  assert.equal(dateKey(dueTaskCycle(weekdays, cycle, at(1))), '2026-12-01')
})

test('nada nasce antes do dia de início', () => {
  const future = { ...task, createdAt: '2026-12-01T12:00:00.000Z', startDate: '2026-12-03T00:00:00.000Z', dueDate: '2026-12-05T00:00:00.000Z' }
  const cycle = taskCycleAnchor(future)
  assert.equal(dateKey(cycle.anchor), '2026-12-03')
  assert.equal(cycle.dueOffset, 2)
  assert.equal(dueTaskCycle(weekdays, cycle, at(3)), null)
  // Sexta, 04/12 é o próximo dia útil depois do início: nasce nele, com prazo 2 dias depois.
  assert.equal(dateKey(dueTaskCycle(weekdays, cycle, at(4))), '2026-12-04')
})

test('sem data de início, a série segue o prazo', () => {
  const noStart = { ...task, startDate: undefined }
  const cycle = taskCycleAnchor(noStart)
  assert.equal(dateKey(cycle.anchor), '2026-11-30')
  assert.equal(dueTaskCycle(weekdays, cycle, new Date(2026, 10, 30, 23)), null)
  assert.equal(dateKey(dueTaskCycle(weekdays, cycle, at(1))), '2026-12-01')
})
