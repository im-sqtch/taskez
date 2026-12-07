// Companheiro do modo game: aparece sozinho com o bom dia, leva às
// atrasadas, tem tela própria (escolha do modelo, aparições) e some para
// quem não tem o modo ligado.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = process.env.TEST_BASE_URL || 'http://localhost:5174'
const channel = process.env.PLAYWRIGHT_CHANNEL ?? 'msedge'
const browser = await chromium.launch({ ...(channel ? { channel } : {}), headless: true })

const createdAt = '2026-11-20T12:00:00.000Z'
// O app conta os dias no fuso de São Paulo (perfil UTC-3); em UTC, perto da
// meia-noite, "hoje" já seria amanhã.
const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
const task = (id, title, due) => ({ id, workspace_id: 'workspace-1', project_id: null, title, description: null, status: 'todo', not_fulfilled: false, priority: 'high', due_date: due, assignee_ids: [], subtasks: [], comments: [], links: [], created_at: createdAt, updated_at: createdAt, completed_at: null, order: 0, recurrence: null, series_id: null, deleted_at: null, deleted_by: null })
const responses = {
  workspace_members: [{ workspace_id: 'workspace-1', role: 'owner', workspaces: { id: 'workspace-1', name: 'Meu workspace', color: '#7c5cff', default_assignee_id: null, created_by: 'test-user', created_at: createdAt } }],
  team_members: [{ id: 'member-1', workspace_id: 'workspace-1', name: 'Teste', role: 'Organizador', avatar_color: '#123456', avatar_url: null, status: 'online', workload: 0, linked_user_id: 'test-user', created_at: createdAt }],
  tasks: [task('t-late', 'Relatório atrasado', '2026-01-05T00:00:00.000Z'), task('t-today', 'Tarefa de hoje', `${today}T00:00:00.000Z`)],
}

try {
  for (const enabled of [true, false]) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
    await context.route('**/src/store/authStore.ts*', (route) => route.fulfill({
      contentType: 'application/javascript',
      body: `import { create } from '/node_modules/.vite/deps/zustand.js';
        const user = { id: 'test-user', name: 'Teste Silva', email: 'test@example.com', avatarColor: '#123456', usageMode: 'personal', timezone: 'UTC-3' };
        export const useAuthStore = create((set, get) => ({ currentUserId: user.id, profile: user, authReady: true, hasHydrated: true,
          hasSeenOnboarding: true, currentUser: () => get().profile, updateProfile: async () => {} }));`,
    }))
    let gameProfile = enabled ? { enabled: true, xp: 40, sound_enabled: false, avatar: 'broto', companion_auto: true } : null
    const patches = []
    const voiceCalls = []
    await context.route('**/*.supabase.co/**', (route) => {
      const request = route.request()
      const url = request.url()
      const json = (body) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })
      // Voz do dia (IA): o app manda só os modelos, e a resposta troca as falas.
      if (url.includes('/functions/v1/companion-voice')) {
        voiceCalls.push(request.postData() ?? '')
        return json({ avatar: 'broto', lines: { tip_focus: ['Broto aqui: uma sessão de foco agora faria bem?'], xp: ['Mais {xp} XP para as raízes.'] } })
      }
      if (url.includes('/rest/v1/game_profiles')) {
        if (request.method() === 'PATCH') {
          patches.push(request.postDataJSON())
          gameProfile = { ...gameProfile, ...request.postDataJSON() }
          return json([])
        }
        return json(gameProfile ? [gameProfile] : [])
      }
      // Ferro foi comprado; Musgo e Brasa ainda não.
      if (url.includes('/rest/v1/game_inventory')) return json(enabled ? [{ item: 'companion:ferro', quantity: 1 }] : [])
      const table = Object.keys(responses).find((name) => url.includes(`/rest/v1/${name}`))
      return json(table && request.method() === 'GET' ? responses[table] : [])
    })
    const page = await context.newPage()
    const expectVoice = async () => {
      for (let i = 0; i < 50 && voiceCalls.length === 0; i++) await page.waitForTimeout(100)
      assert.equal(voiceCalls.length, 1)
      const sent = JSON.parse(voiceCalls[0])
      assert.equal(sent.day.length, 10)
      assert.ok(sent.templates.overdue_many[0].includes('{tarefa}'))
      assert.ok(!voiceCalls[0].includes('Relatório') && !voiceCalls[0].includes('Teste'), 'sem títulos nem nome')
      const texts = await page.evaluate(async () => {
        const lines = await import('/src/lib/companionLines.ts')
        return [lines.tipMessage(0).text, lines.xpMessage(10, 30, 2, 0).text]
      })
      assert.deepEqual(texts, ['Broto aqui: uma sessão de foco agora faria bem?', 'Mais 10 XP para as raízes.'])
      console.log('PASS voz do dia: pedida sem dados das tarefas e usada nas falas')
    }
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))

    if (!enabled) {
      await page.goto(`${base}/companion`)
      await page.waitForURL('**/dashboard')
      await page.waitForTimeout(3500)
      assert.equal(await page.locator('[data-companion]').count(), 0)
      assert.equal(voiceCalls.length, 0, 'sem o modo, nada de IA')
      console.log('PASS sem o modo: nada de companheiro, e a tela dele volta ao Início')
      assert.deepEqual(errors, [])
      await context.close()
      continue
    }

    // Bom dia com o resumo e o atalho para as atrasadas.
    await page.goto(`${base}/dashboard`)
    const companion = page.locator('[data-companion]')
    await companion.getByText(/^(Bom dia|Boa tarde|Boa noite), Teste\. Hoje você tem 1 tarefa\. E 1 atrasada também\./).waitFor({ timeout: 10000 })
    // A voz do dia é pedida uma vez, sem nenhum dado das tarefas.
    await expectVoice()
    await companion.getByRole('button', { name: 'Ver atrasadas' }).click()
    await page.waitForURL('**/tasks')
    const chip = page.getByRole('button', { name: 'Atrasadas', exact: true })
    await chip.waitFor()
    assert.match(await chip.getAttribute('class'), /bg-accent/)
    await page.getByText('Relatório atrasado').first().waitFor()
    // O Início ainda pode estar saindo de cena (transição entre abas).
    await page.waitForTimeout(600)
    assert.equal(await page.getByText('Tarefa de hoje').filter({ visible: true }).count(), 0, 'a lista abre já filtrada')
    await companion.waitFor({ state: 'detached' })
    console.log('PASS bom dia com resumo e "Ver atrasadas" abre a lista filtrada')

    // No mesmo dia, não cumprimenta de novo ao recarregar.
    await page.goto(`${base}/dashboard`)
    await page.waitForTimeout(3500)
    assert.equal(await companion.count(), 0)
    console.log('PASS não repete o bom dia no mesmo dia')

    // Tela própria: escolher o modelo e desligar as aparições.
    await page.goto(`${base}/companion`)
    await page.getByRole('heading', { name: 'Companheiro' }).waitFor()
    await page.getByRole('heading', { name: 'Broto' }).waitFor()
    // Só o Broto é grátis: Musgo fica trancado e leva à loja.
    await page.getByRole('button', { name: 'Musgo: comprar na loja por 100 TC' }).waitFor()
    await page.getByText('"Relatório atrasado" ficou para trás.', { exact: false }).waitFor()
    await page.getByRole('button', { name: 'Ferro', exact: true }).click()
    assert.deepEqual(patches.at(-1), { avatar: 'ferro' })
    assert.equal(await page.getByRole('button', { name: 'Ferro', exact: true }).getAttribute('aria-pressed'), 'true')
    await page.getByRole('heading', { name: 'Ferro' }).waitFor()
    await page.getByRole('switch', { name: 'Aparecer sozinho' }).click()
    assert.deepEqual(patches.at(-1), { companion_auto: false })
    assert.equal(await page.locator('[data-companion-chat]').count(), 0, 'sem ai_chat, nada de conversa')
    console.log('PASS tela do companheiro: troca de modelo e aparições salvas na conta')

    // Desligado, não aparece nem num dia novo.
    await page.evaluate(() => localStorage.removeItem('taskez-companion:test-user'))
    await page.goto(`${base}/dashboard`)
    await page.waitForTimeout(3500)
    assert.equal(await companion.count(), 0)
    console.log('PASS com "Aparecer sozinho" desligado, ele fica quieto')

    // Pelo HUD do perfil dá para abrir a tela dele.
    await page.goto(`${base}/profile`)
    await page.getByRole('button', { name: 'Abrir companheiro' }).filter({ visible: true }).first().click()
    await page.waitForURL('**/companion')
    assert.deepEqual(errors, [])
    await context.close()
  }
  {
    // Conversa livre (só com ai_chat): sugestão enviada, resposta na tela e salva.
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
    await context.route('**/src/store/authStore.ts*', (route) => route.fulfill({
      contentType: 'application/javascript',
      body: `import { create } from '/node_modules/.vite/deps/zustand.js';
        const user = { id: 'test-user', name: 'Teste Silva', email: 'test@example.com', avatarColor: '#123456', usageMode: 'personal', timezone: 'UTC-3' };
        export const useAuthStore = create((set, get) => ({ currentUserId: user.id, profile: user, authReady: true, hasHydrated: true,
          hasSeenOnboarding: true, currentUser: () => get().profile, updateProfile: async () => {} }));`,
    }))
    const sent = []
    await context.route('**/*.supabase.co/**', (route) => {
      const request = route.request()
      const url = request.url()
      const json = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
      if (url.includes('/functions/v1/companion-chat')) {
        const body = request.postDataJSON()
        sent.push(body)
        if (sent.length === 1) return json({ error: 'ai' }, 502)
        return json({ reply: 'Comece pela proposta, ela vence hoje.', messages: [{ id: 'm1', role: 'user', text: body.message }, { id: 'm2', role: 'companion', text: 'Comece pela proposta, ela vence hoje.' }] })
      }
      if (url.includes('/rest/v1/game_profiles')) return json([{ enabled: true, ai_chat: true, xp: 40, sound_enabled: false, avatar: 'broto', companion_auto: false }])
      const table = Object.keys(responses).find((name) => url.includes(`/rest/v1/${name}`))
      return json(table && request.method() === 'GET' ? responses[table] : [])
    })
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.goto(`${base}/companion`)
    const chat = page.locator('[data-companion-chat]')
    await chat.getByText('Conversar com Broto').waitFor()
    await chat.getByRole('button', { name: 'O que faço agora?' }).click()
    // Primeira tentativa falha: aviso e o texto volta para o campo.
    await chat.getByRole('alert').getByText('Broto não conseguiu responder agora.', { exact: false }).waitFor()
    assert.equal(await chat.getByRole('textbox').inputValue(), 'O que faço agora?')
    await chat.getByRole('textbox').press('Enter')
    await chat.locator('[data-chat-role="companion"]').getByText('Comece pela proposta, ela vence hoje.').waitFor()
    assert.equal(sent.at(-1).message, 'O que faço agora?')
    assert.match(sent.at(-1).today, /^\d{4}-\d{2}-\d{2}$/)
    assert.equal(await chat.locator('[data-chat-role]').count(), 2)
    assert.deepEqual(errors, [])
    console.log('PASS conversa livre: pergunta, erro com nova tentativa e resposta')
    await context.close()
  }
  {
    // Áudio no chat: grava de verdade (microfone falso do Chromium, um bipe),
    // converte para WAV, a função transcreve e o texto entra no campo para
    // revisar; nada é enviado sozinho.
    const micBrowser = await chromium.launch({ ...(channel ? { channel } : {}), headless: true, args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] })
    const context = await micBrowser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', permissions: ['microphone'] })
    await context.addInitScript(() => {
      // Conta quantas trilhas do microfone foram soltas.
      window.__stoppedTracks = []
      const getUserMedia = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
      navigator.mediaDevices.getUserMedia = async (constraints) => {
        const stream = await getUserMedia(constraints)
        for (const track of stream.getTracks()) {
          const stop = track.stop.bind(track)
          track.stop = () => {
            window.__stoppedTracks.push(true)
            stop()
          }
        }
        return stream
      }
    })
    await context.route('**/src/store/authStore.ts*', (route) => route.fulfill({
      contentType: 'application/javascript',
      body: `import { create } from '/node_modules/.vite/deps/zustand.js';
        const user = { id: 'test-user', name: 'Teste Silva', email: 'test@example.com', avatarColor: '#123456', usageMode: 'personal', timezone: 'UTC-3' };
        export const useAuthStore = create((set, get) => ({ currentUserId: user.id, profile: user, authReady: true, hasHydrated: true,
          hasSeenOnboarding: true, currentUser: () => get().profile, updateProfile: async () => {} }));`,
    }))
    const sent = []
    await context.route('**/*.supabase.co/**', (route) => {
      const request = route.request()
      const url = request.url()
      const json = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
      if (url.includes('/functions/v1/companion-chat')) {
        const body = request.postDataJSON()
        sent.push(body)
        if (body.audio) return json({ text: 'Qual tarefa eu faço primeiro?' })
        return json({ reply: 'A proposta.', messages: [] })
      }
      if (url.includes('/rest/v1/game_profiles')) return json([{ enabled: true, ai_chat: true, xp: 40, sound_enabled: false, avatar: 'broto', companion_auto: false }])
      const table = Object.keys(responses).find((name) => url.includes(`/rest/v1/${name}`))
      return json(table && request.method() === 'GET' ? responses[table] : [])
    })
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.goto(`${base}/companion`)
    const chat = page.locator('[data-companion-chat]')
    await chat.getByText('Conversar com Broto').waitFor()
    await chat.getByRole('textbox').fill('Oi!')
    await chat.getByRole('button', { name: 'Gravar áudio' }).click()
    await chat.getByText('Gravando 0:01', { exact: false }).waitFor()
    assert.ok(await chat.getByRole('textbox').isDisabled(), 'campo travado durante a gravação')
    await chat.getByRole('button', { name: 'Parar gravação' }).click()
    await page.waitForFunction(() => document.querySelector('[data-companion-chat] textarea')?.value === 'Oi! Qual tarefa eu faço primeiro?')
    assert.equal(sent.length, 1, 'só transcreveu, não enviou a mensagem')
    assert.equal(sent[0].mimeType, 'audio/wav')
    const wav = Buffer.from(sent[0].audio, 'base64')
    assert.equal(wav.toString('ascii', 0, 4), 'RIFF')
    assert.equal(wav.readUInt32LE(24), 16000, 'WAV de 16 kHz')
    assert.ok(wav.length > 16000, 'pelo menos ~0,5 s de áudio')
    assert.equal(await page.evaluate(() => window.__stoppedTracks.length), 1, 'microfone liberado')
    assert.equal(await chat.locator('[data-chat-role]').count(), 0)
    assert.deepEqual(errors, [])
    console.log('PASS áudio no chat: grava, transcreve e o texto vai para o campo')
    await context.close()
    await micBrowser.close()
  }
} finally {
  await browser.close()
}
