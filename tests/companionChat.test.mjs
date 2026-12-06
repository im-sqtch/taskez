// Conversa livre com o companheiro: retrato das tarefas mandado ao Gemini.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { chatPrompt, tasksContext } from '../supabase/functions/companion-chat/chat.ts'

const task = (title, priority, due, extra = {}) => ({ title, description: null, status: 'todo', priority, due_date: due ? `${due}T00:00:00.000Z` : null, due_time: null, completed_at: null, not_fulfilled: null, subtasks: null, project: null, ...extra })

test('tarefas em grupos: atrasadas, hoje, próximas, sem prazo e concluídas na semana', () => {
  const text = tasksContext([
    task('Enviar proposta', 'urgent', '2026-12-04', { due_time: '17:00:00', project: 'Vendas' }),
    task('Revisar contrato', 'high', '2026-12-03', { subtasks: [{ title: 'Ler', done: true }, { title: 'Anotar dúvidas', done: false }] }),
    task('Comprar presente', 'low', '2026-12-10'),
    task('Viagem', 'medium', '2027-02-01'),
    task('Organizar fotos', 'medium', null, { description: 'Separar\npor ano' }),
    task('Pagar boleto', 'high', '2026-12-02', { status: 'done', completed_at: '2026-12-02T15:00:00Z' }),
    task('Coisa antiga', 'high', '2026-11-01', { status: 'done', completed_at: '2026-11-01T15:00:00Z' }),
  ], '2026-12-04')
  assert.match(text, /Atrasadas \(1\):\n- \[alta\] Revisar contrato · prazo 03\/12 · subtarefas 1\/2 \(faltam: Anotar dúvidas\)/)
  assert.match(text, /Para hoje \(1\):\n- \[urgente\] Enviar proposta · projeto Vendas · prazo 04\/12 às 17:00/)
  assert.match(text, /Próximos 14 dias \(1\):\n- \[baixa\] Comprar presente/)
  assert.match(text, /Mais para frente \(1\):\n- \[média\] Viagem/)
  assert.match(text, /Sem prazo \(1\):\n- \[média\] Organizar fotos · nota: Separar por ano/)
  assert.match(text, /Concluídas nos últimos 7 dias \(1\):\n- \[alta\] Pagar boleto/)
  assert.ok(!text.includes('Coisa antiga'))
})

test('prompt na personalidade do companheiro, com o momento e o progresso', () => {
  const prompt = chatPrompt({ firstName: 'Ana', localNow: 'sexta-feira, 04/12/2026, 13:00', today: '2026-12-04', level: 4, levelName: 'Artesão', xp: 310, coins: 70, streak: 3, avatar: 'coral' }, [])
  assert.match(prompt, /^Você é Coral/)
  assert.match(prompt, /Nível 4 \(Artesão\), 310 XP, 70 TC, sequência de 3 dias/)
  assert.match(prompt, /Para hoje: nenhuma\./)
})

test('transcrição: tipo de áudio, tamanho do áudio e limpeza do texto', async () => {
  const { audioMimeType, validAudio, cleanTranscript, MAX_AUDIO_BASE64, TRANSCRIBE_PROMPT } = await import('../supabase/functions/companion-chat/transcribe.ts')
  assert.equal(audioMimeType('audio/webm;codecs=opus'), 'audio/webm')
  assert.equal(audioMimeType('audio/mp4'), 'audio/mp4')
  assert.equal(audioMimeType('video/mp4'), null)
  assert.equal(audioMimeType(undefined), null)
  assert.ok(validAudio('UklGRg=='))
  assert.ok(!validAudio(''))
  assert.ok(!validAudio('não é base64'))
  assert.ok(!validAudio('A'.repeat(MAX_AUDIO_BASE64 + 4)))
  assert.equal(cleanTranscript('  "O que eu faço agora?"  '), 'O que eu faço agora?')
  assert.equal(cleanTranscript('[vazio]'), '')
  assert.equal(cleanTranscript('Vazio.'), '')
  assert.equal(cleanTranscript('**Lembrar** do boleto'), 'Lembrar do boleto')
  assert.match(TRANSCRIBE_PROMPT, /apenas transcreva/)
})
