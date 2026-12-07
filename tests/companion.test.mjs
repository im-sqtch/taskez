import assert from 'node:assert/strict'
import { test } from 'node:test'
import { COMPANIONS, COMPANION_MODELS, SPRITE_HEIGHT, SPRITE_WIDTH, companionFrame } from '../src/lib/companionSprites.ts'
import { greetingMessage, overdueMessage, suggestionMessage, summarizeTasks, weeklyMessage, xpMessage } from '../src/lib/companionLines.ts'

test('todo quadro de todo companheiro é uma grade 16×24 com cores conhecidas', () => {
  for (const model of COMPANION_MODELS) {
    const palette = new Set(['.', 'o', 's', 'S', 'b', 'e', 'w', 'm', ...Object.keys(COMPANIONS[model].palette)])
    for (const anim of ['idle', 'walk', 'celebrate', 'sleep']) {
      for (let frame = 0; frame < 4; frame++) {
        const { rows } = companionFrame(model, anim, frame)
        assert.equal(rows.length, SPRITE_HEIGHT, `${model} ${anim} ${frame}`)
        for (const row of rows) {
          assert.equal(row.length, SPRITE_WIDTH, `${model} ${anim} ${frame}: ${row}`)
          for (const char of row) assert.ok(palette.has(char), `${model}: cor "${char}" sem paleta`)
        }
      }
    }
  }
})

test('idle pisca no último quadro e o sono fecha os olhos', () => {
  const open = companionFrame('musgo', 'idle', 0).rows.join('')
  const blink = companionFrame('musgo', 'idle', 3).rows.join('')
  assert.ok(open.includes('e'))
  assert.ok(!blink.includes('e'))
  assert.ok(!companionFrame('ferro', 'sleep', 1).rows.join('').includes('e'))
  assert.equal(companionFrame('broto', 'sleep', 0).particles[0].kind, 'z')
})

const now = new Date(2026, 11, 2, 9, 30)
const task = (id, title, dueDate, extra = {}) => ({ id, title, status: 'todo', priority: 'medium', dueDate, ...extra })
const tasks = [
  task('a', 'Relatório', '2026-11-30T00:00:00.000Z', { priority: 'high' }),
  task('b', 'Ligar para o banco', '2026-12-02T00:00:00.000Z', { dueTime: '15:00', priority: 'urgent' }),
  task('c', 'Comprar café', '2026-12-02T00:00:00.000Z', { priority: 'low' }),
  task('d', 'Feita', '2026-12-02T00:00:00.000Z', { status: 'done' }),
  task('e', 'Sem prazo'),
]

test('resume atrasadas, hoje e a próxima', () => {
  const summary = summarizeTasks(tasks, now)
  assert.deepEqual(summary.overdue.map((t) => t.id), ['a'])
  assert.deepEqual(summary.today.map((t) => t.id).sort(), ['b', 'c'])
  assert.equal(summary.next.id, 'b', 'com horário vem antes da de dia inteiro')
})

test('falas', () => {
  const hello = greetingMessage({ now, firstName: 'Ana', tasks })
  assert.match(hello.text, /^Bom dia, Ana\. Hoje você tem 2 tarefas\. E 1 atrasada também\./)
  assert.deepEqual(hello.actions.map((a) => a.kind), ['overdue'])
  assert.match(overdueMessage({ now, firstName: '', tasks }).text, /"Relatório" ficou para trás/)
  assert.equal(overdueMessage({ now, firstName: '', tasks: tasks.slice(1) }), null)
  const suggestion = suggestionMessage({ now, firstName: '', tasks })
  assert.equal(suggestion.text, 'Uma sugestão: "Ligar para o banco", para hoje, às 15:00. Vale 100 XP se ficar pronta no prazo.')
  assert.equal(suggestionMessage({ now, firstName: '', tasks: [] }).topic, 'allDone')
  assert.equal(greetingMessage({ now: new Date(2026, 11, 2, 20), firstName: '', tasks: [] }).text.startsWith('Boa noite.'), true)
  assert.match(weeklyMessage(3, 120).text, /3 tarefas concluídas e 120 XP/)
  assert.equal(xpMessage(25, 60, 3, 0).mood, 'celebrate')
})

test('tarefa vencida ontem ainda vale XP até a meia-noite de hoje', () => {
  const yesterday = [task('y', 'Feita ontem', '2026-12-01T00:00:00.000Z')]
  assert.match(overdueMessage({ now, firstName: '', tasks: yesterday }).text, /venceu ontem\. Se você já fez, marque até a meia-noite de hoje/)
})

test('a Broto detalhada usa imagens: um quadro por animação, todos no disco', async () => {
  const { existsSync } = await import('node:fs')
  const { companionArtFrame, hasCompanionArt } = await import('../src/lib/companionArt.ts')
  assert.equal(hasCompanionArt('broto'), true)
  assert.equal(hasCompanionArt('coral'), false)
  assert.equal(companionArtFrame('coral', 'idle', 0), null)
  assert.equal(companionArtFrame('musgo', 'idle', 3).src, '/companions/musgo/idle-blink.png')
  const src = (anim) => [0, 1, 2, 3].map((f) => companionArtFrame('broto', anim, f).src)
  assert.deepEqual(src('idle'), ['/companions/broto/idle.png', '/companions/broto/idle-breath.png', '/companions/broto/idle-breath.png', '/companions/broto/idle-blink.png'])
  assert.deepEqual(src('walk'), [1, 2, 3, 4].map((n) => `/companions/broto/walk-${n}.png`))
  assert.deepEqual(src('sleep'), ['/companions/broto/sleep.png', '/companions/broto/sleep.png', '/companions/broto/sleep-breath.png', '/companions/broto/sleep-breath.png'])
  assert.ok(src('celebrate').every((s) => s === '/companions/broto/celebrate.png'))
  // comemora pulando; anda virada para a esquerda (entra pela direita)
  assert.deepEqual([0, 1, 2, 3].map((f) => companionArtFrame('broto', 'celebrate', f).dy < 0), [false, true, false, true])
  assert.equal(companionArtFrame('broto', 'walk', 0).flip, true)
  assert.equal(companionArtFrame('broto', 'idle', 0).flip, false)
  assert.equal(companionArtFrame('broto', 'walk', 5).src, '/companions/broto/walk-2.png')
  for (const anim of ['idle', 'walk', 'celebrate', 'sleep']) for (const s of src(anim)) assert.ok(existsSync(new URL(`../public${s}`, import.meta.url)), s)
})
