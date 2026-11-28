import assert from 'node:assert/strict'
import { test } from 'node:test'
import { calcGroups, computeCalc } from '../src/lib/tableCalc.ts'

const calc = (type, calc, values, extra = {}) => computeCalc({ id: 'c', title: 'C', type, calc, ...extra }, values)

test('funções comuns: contar e porcentagem', () => {
  const values = ['Ana', 'ana', '', 'Bia', '  ']
  assert.equal(calc('text', 'countAll', values), '5')
  assert.equal(calc('text', 'countValues', values), '3')
  assert.equal(calc('text', 'countUnique', values), '2')
  assert.equal(calc('text', 'countEmpty', values), '2')
  assert.equal(calc('text', 'countNotEmpty', values), '3')
  assert.equal(calc('text', 'percentEmpty', values), '40%')
  assert.equal(calc('text', 'percentNotEmpty', [...values, 'x']), '66,7%')
})

test('listas contam os itens em "valores"', () => {
  const values = [['a', 'b'], [], ['a']]
  assert.equal(calc('multiSelect', 'countValues', values), '3')
  assert.equal(calc('person', 'countUnique', values), '2')
  assert.equal(calc('files', 'countNotEmpty', values), '2')
})

test('números: soma, média, mediana, mínimo, máximo e intervalo', () => {
  const values = ['10', '2.5', '', '7.5']
  assert.equal(calc('brl', 'sum', values), 'R$ 20,00')
  assert.equal(calc('number', 'average', values), '6,67')
  assert.equal(calc('number', 'median', values), '7,5')
  assert.equal(calc('usd', 'min', values), 'US$ 2.50')
  assert.equal(calc('number', 'max', values), '10')
  assert.equal(calc('number', 'range', values), '7,5')
  assert.equal(calc('number', 'average', ['']), '—')
  assert.equal(calc('number', 'sum', ['']), '0')
})

test('datas: mais antiga, mais recente e intervalo', () => {
  const values = ['2026-12-01', '', '2026-11-20', '2026-11-28']
  assert.equal(calc('date', 'earliest', values), '20/11/2026')
  assert.equal(calc('date', 'latest', values), '01/12/2026')
  assert.equal(calc('date', 'dateRange', values), '11 dias')
})

test('checkbox: marcados, com X e desmarcados', () => {
  const values = ['done', 'failed', '', 'done']
  assert.equal(calc('checkbox', 'checked', values), '2')
  assert.equal(calc('checkbox', 'failed', values), '1')
  assert.equal(calc('checkbox', 'unchecked', values), '1')
  assert.equal(calc('checkbox', 'percentChecked', values), '50%')
  assert.equal(calc('checkbox', 'countEmpty', values), null, 'checkbox não tem contar vazios')
})

test('cada tipo tem suas funções; cálculo de outro tipo é ignorado', () => {
  assert.deepEqual(calcGroups('text').more, [])
  assert.ok(calcGroups('brl').more.includes('sum'))
  assert.ok(calcGroups('date').more.includes('dateRange'))
  assert.equal(calc('text', 'sum', ['1']), null)
})
