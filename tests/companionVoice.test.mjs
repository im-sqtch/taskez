// Voz do dia do companheiro (IA): modelos com marcadores, validação do que a
// IA devolve e falas preenchidas com os dados só no aparelho.
import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { VOICE_TEMPLATES, chestMessage, cleanVoicePack, overdueMessage, setCompanionVoice, validVoiceLine, xpMessage } from '../src/lib/companionLines.ts'
import { cleanTemplates, validLine, voicePrompt } from '../supabase/functions/companion-voice/voice.ts'

afterEach(() => setCompanionVoice(null))

test('os modelos padrão passam na própria validação, no app e na função', () => {
  assert.ok(cleanTemplates(VOICE_TEMPLATES))
  for (const [key, options] of Object.entries(VOICE_TEMPLATES)) {
    for (const option of options) {
      assert.ok(validVoiceLine(key, option), `${key}: ${option}`)
      assert.ok(validLine([...options], option), `${key}: ${option}`)
    }
  }
})

test('variações da IA: só marcadores certos, sem repetir a palavra do marcador', () => {
  assert.ok(validVoiceLine('overdue_many', 'Vejo {atrasadas} na névoa. Começamos por {tarefa}?'))
  assert.ok(!validVoiceLine('overdue_many', 'Vejo {atrasadas} na névoa.'), 'faltou {tarefa}')
  assert.ok(!validVoiceLine('overdue_many', 'Vejo {atrasadas}. Começamos por {tarefa} hoje, {nome}?'), 'marcador inventado')
  assert.ok(!validVoiceLine('streak_risk', 'Seus {dias} dias acabam hoje.'), '"3 dias dias"')
  assert.ok(!validVoiceLine('tip_focus', 'Linha um\nlinha dois'))
  assert.ok(validVoiceLine('xp', 'Mais {xp} XP no cajado.'), 'xp: {faltam} e {nivel} são opcionais')
  const pack = cleanVoicePack({ xp: ['Mais {xp} XP no cajado.', 42, 'Sem marcador nenhum {x}'], inventada: ['oi'] })
  assert.deepEqual(pack, { xp: ['Mais {xp} XP no cajado.'] })
})

test('com a voz do dia, os dados entram só no aparelho', () => {
  setCompanionVoice({ xp: ['Mais {xp} XP no cajado, faltam {faltam}.'], chest: ['Achei um {bau} na trilha.'] })
  assert.equal(xpMessage(25, 40, 3, 7).text, 'Mais 25 XP no cajado, faltam 40.')
  assert.equal(chestMessage('rare').text, 'Achei um baú raro na trilha.')
  assert.equal(chestMessage('legendary').text, 'Um baú lendário! Isso é raríssimo. Guardei aqui comigo.')
  const now = new Date(2026, 11, 4, 10)
  const tasks = [{ id: 't1', title: 'Relatório', status: 'todo', priority: 'high', dueDate: '2026-11-20' }]
  setCompanionVoice({ overdue_one_late: ['{tarefa} ficou na maré. Quer abrir?'] })
  assert.equal(overdueMessage({ now, firstName: '', tasks }).text, '"Relatório" ficou na maré. Quer abrir?')
})

test('o pedido à IA não leva dados do usuário', () => {
  const sent = JSON.stringify(VOICE_TEMPLATES) + voicePrompt('coral')
  assert.ok(sent.includes('{tarefa}'))
  assert.ok(!/Relatório|@|user_id/.test(sent))
  assert.equal(cleanTemplates({ 'Chave Ruim': ['x'] }), null)
  assert.equal(cleanTemplates({ ok: ['x'.repeat(201)] }), null)
})
