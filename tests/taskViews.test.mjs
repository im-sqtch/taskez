import assert from 'node:assert/strict'
import { test } from 'node:test'
import { activeFilterCount, allTasksView, applyTaskView, newTaskView } from '../src/lib/taskViews.ts'

const base = { workspaceId: 'w', status: 'todo', priority: 'medium', assigneeIds: [], subtasks: [], comments: [], links: [], createdAt: '2026-11-01T12:00:00.000Z', updatedAt: '2026-11-01T12:00:00.000Z' }
const today = new Date(2026, 10, 28, 12)
const tasks = [
  { ...base, id: 'a', title: 'Banana', order: 0, priority: 'low', dueDate: '2026-11-30T00:00:00.000Z', assigneeIds: ['m1'] },
  { ...base, id: 'b', title: 'abacate', order: 1, priority: 'urgent', dueDate: '2026-11-20T00:00:00.000Z' },
  { ...base, id: 'c', title: 'Caqui', order: 2, priority: 'high', status: 'done', dueDate: '2026-11-20T00:00:00.000Z' },
  { ...base, id: 'd', title: 'Damasco', order: 3, priority: 'medium' },
  { ...base, id: 'e', title: 'Erva', order: 4, priority: 'high', dueDate: '2026-11-28T00:00:00.000Z', dueTime: '09:00', assigneeIds: ['m2'] },
]
const ids = (list) => list.map((t) => t.id)
const view = (filters = {}, sort = {}) => {
  const v = newTaskView('v')
  return { ...v, filters: { ...v.filters, ...filters }, sort: { ...v.sort, ...sort } }
}

test('sem filtros, o padrão é prazo crescente (sem prazo no fim)', () => {
  assert.deepEqual(ids(applyTaskView(tasks, view(), today)), ['b', 'c', 'e', 'a', 'd'])
  assert.equal(activeFilterCount(view()), 0)
})

test('visualização antiga com ordenação manual usa o padrão', () => {
  assert.deepEqual(ids(applyTaskView(tasks, view({}, { field: 'manual', direction: 'asc' }), today)), ['b', 'c', 'e', 'a', 'd'])
})

test('a Todas usa a ordenação guardada no projeto', () => {
  assert.deepEqual(ids(applyTaskView(tasks, allTasksView({}), today)), ['b', 'c', 'e', 'a', 'd'])
  assert.deepEqual(ids(applyTaskView(tasks, allTasksView({ allTasksSort: { field: 'title', direction: 'desc' } }), today)), ['e', 'd', 'c', 'a', 'b'])
})

test('filtra por status, prioridade e responsável', () => {
  assert.deepEqual(ids(applyTaskView(tasks, view({ statuses: ['done'] }), today)), ['c'])
  assert.deepEqual(ids(applyTaskView(tasks, view({ priorities: ['high', 'urgent'] }), today)), ['b', 'c', 'e'])
  assert.deepEqual(ids(applyTaskView(tasks, view({ assigneeIds: ['m1', 'm2'] }), today)), ['e', 'a'])
  assert.equal(activeFilterCount(view({ statuses: ['done'], due: 'today' })), 2)
})

test('filtra por prazo', () => {
  assert.deepEqual(ids(applyTaskView(tasks, view({ due: 'overdue' }), today)), ['b'])
  assert.deepEqual(ids(applyTaskView(tasks, view({ due: 'today' }), today)), ['e'])
  assert.deepEqual(ids(applyTaskView(tasks, view({ due: 'week' }), today)), ['e', 'a'])
  assert.deepEqual(ids(applyTaskView(tasks, view({ due: 'none' }), today)), ['d'])
})

test('ordena por prazo (sem prazo no fim), prioridade e título', () => {
  assert.deepEqual(ids(applyTaskView(tasks, view({}, { field: 'dueDate', direction: 'asc' }), today)), ['b', 'c', 'e', 'a', 'd'])
  assert.deepEqual(ids(applyTaskView(tasks, view({}, { field: 'dueDate', direction: 'desc' }), today)), ['a', 'e', 'b', 'c', 'd'])
  assert.deepEqual(ids(applyTaskView(tasks, view({}, { field: 'priority', direction: 'desc' }), today)), ['b', 'c', 'e', 'd', 'a'])
  assert.deepEqual(ids(applyTaskView(tasks, view({}, { field: 'title', direction: 'asc' }), today)), ['b', 'a', 'c', 'd', 'e'])
})
