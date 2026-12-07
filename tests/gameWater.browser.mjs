// Rastreador de água do modo game: chip no HUD, cantil na tela do
// companheiro, desfazer, configurações salvas na conta, lembrete do
// companheiro e nenhum rastro para quem não usa o modo.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = process.env.TEST_BASE_URL || 'http://localhost:5174'
const channel = process.env.PLAYWRIGHT_CHANNEL ?? 'msedge'
const browser = await chromium.launch({ ...(channel ? { channel } : {}), headless: true })

const createdAt = '2026-11-20T12:00:00.000Z'
const pad = (n) => String(n).padStart(2, '0')
const key = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
// Relógio fixo às 15h: o ritmo esperado é 1 L (janela 8h–22h).
const fixed = new Date()
fixed.setHours(15, 0, 0, 0)
const today = key(fixed)
const yesterday = key(new Date(fixed.getTime() - 86_400_000))

function baseResponses(gameProfile) {
  return {
    workspace_members: [{ workspace_id: 'workspace-1', role: 'owner', workspaces: { id: 'workspace-1', name: 'Meu workspace', color: '#7c5cff', default_assignee_id: null, created_by: 'test-user', created_at: createdAt } }],
    team_members: [{ id: 'member-1', workspace_id: 'workspace-1', name: 'Teste', role: 'Organizador', avatar_color: '#123456', avatar_url: null, status: 'online', workload: 0, linked_user_id: 'test-user', created_at: createdAt }],
    game_profiles: gameProfile ? [gameProfile] : [],
    game_water_days: [{ day: yesterday, ml: 2000, goal_ml: 2000 }],
  }
}

async function setup({ gameProfile, memory, yesterdayMl }) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' })
  await context.route('**/src/store/authStore.ts*', (route) => route.fulfill({
    contentType: 'application/javascript',
    body: `import { create } from '/node_modules/.vite/deps/zustand.js';
      const user = { id: 'test-user', name: 'Teste', email: 'test@example.com', avatarColor: '#123456', usageMode: 'personal', timezone: 'UTC-3' };
      export const useAuthStore = create((set, get) => ({ currentUserId: user.id, profile: user, authReady: true, hasHydrated: true,
        hasSeenOnboarding: true, currentUser: () => get().profile, updateProfile: async () => {} }));`,
  }))
  if (memory) await context.addInitScript((value) => localStorage.setItem('taskez-companion:test-user', JSON.stringify(value)), memory)
  const responses = baseResponses(gameProfile)
  // Estado de hoje, como o banco guardaria.
  const water = { ml: 0, cups: [] }
  // Ontem (só quando o teste pede): abaixo da meta e ainda aberto.
  const prev = yesterdayMl === undefined ? null : { ml: yesterdayMl, open: true }
  const yesterdayJson = () => (prev ? { yesterday: { day: yesterday, ml: prev.ml, goal_ml: 2000 }, yesterday_open: prev.open, ask_yesterday: prev.open && prev.ml < 2000 } : {})
  const calls = []
  const patches = []
  await context.route('**/*.supabase.co/**', (route) => {
    const request = route.request()
    const url = request.url()
    const rpc = /\/rpc\/(game_water_\w+)/.exec(url)?.[1]
    if (rpc) {
      calls.push(rpc)
      const cup = gameProfile.water_cup_ml ?? 250
      let result = { ok: true }
      if (rpc === 'game_water_drink') {
        if (water.ml + cup > 3000) result = { ok: false, error: 'cap' }
        else { water.ml += cup; water.cups.push(cup) }
      }
      if (rpc === 'game_water_drink_yesterday') prev.ml += cup
      if (rpc === 'game_water_start_day') prev.open = false
      if (rpc === 'game_water_undo') {
        if (water.cups.length === 0) result = { ok: false, error: 'empty' }
        else water.ml -= water.cups.pop()
      }
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ...result, day: today, ml: water.ml, ...yesterdayJson() }) })
    }
    if (request.method() === 'PATCH' && url.includes('/rest/v1/game_profiles')) {
      patches.push(request.postDataJSON())
      return route.fulfill({ status: 204, body: '' })
    }
    const table = Object.keys(responses).find((name) => url.includes(`/rest/v1/${name}`))
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(table && request.method() === 'GET' ? responses[table] : []) })
  })
  const page = await context.newPage()
  await page.clock.setFixedTime(fixed)
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  return { context, page, calls, patches, errors }
}

const profile = { enabled: true, xp: 40, sound_enabled: false, avatar: 'broto', companion_auto: false, streak_current: 0, streak_best: 0, streak_last_day: null, streak_freezes: 0, water_goal_ml: 2000, water_cup_ml: 250, water_reminders: true, water_start_hour: 8, water_end_hour: 22, water_streak_current: 1, water_streak_best: 4, water_streak_last_day: yesterday }

try {
  {
    const { context, page, calls, patches, errors } = await setup({ gameProfile: { ...profile } })
    await page.goto(`${base}/companion`)
    const section = page.locator('[data-water-section]')
    await section.getByText('0 de 8 copos').waitFor()
    await section.getByText('1 dia seguido').waitFor()
    await section.getByRole('button', { name: /\+1 copo/ }).click()
    await section.getByText('1 de 8 copos').waitFor()
    await section.getByText('250 ml de 2 L · copo de 250 ml').waitFor()
    // Chip do HUD: um toque, mais um copo.
    const chip = page.getByRole('button', { name: /^Bebi um copo · \d+ de 8 copos de água$/ }).filter({ visible: true }).first()
    await chip.click()
    await section.getByText('2 de 8 copos').waitFor()
    await page.getByRole('button', { name: 'Bebi um copo · 2 de 8 copos de água' }).filter({ visible: true }).first().waitFor()
    await section.getByRole('button', { name: 'Desfazer o último copo' }).click()
    await section.getByText('1 de 8 copos').waitFor()
    assert.deepEqual(calls.filter((name) => name !== 'game_water_status'), ['game_water_drink', 'game_water_drink', 'game_water_undo'])
    console.log('PASS cantil: +1 copo, chip do HUD e desfazer')

    // Configurações salvas na conta.
    await section.getByRole('button', { name: 'Ajustar hidratação' }).click()
    const sheet = page.getByRole('dialog')
    await sheet.getByRole('button', { name: 'Aumentar a meta' }).click()
    await sheet.getByText('2,25 L').waitFor()
    await sheet.getByRole('radio', { name: '500 ml' }).click()
    await sheet.getByRole('button', { name: 'Aumentar o copo' }).click()
    await sheet.getByRole('radio', { name: '1 L' }).click()
    await sheet.getByRole('button', { name: 'Aumentar o copo' }).isDisabled().then((disabled) => assert.ok(disabled))
    await sheet.getByRole('button', { name: 'Começa às: 08:00' }).click()
    await page.getByRole('menuitemradio', { name: '10:00' }).click()
    await sheet.getByRole('switch', { name: 'Lembretes de água' }).click()
    await page.waitForTimeout(200)
    assert.deepEqual(patches, [{ water_goal_ml: 2250 }, { water_cup_ml: 500 }, { water_cup_ml: 550 }, { water_cup_ml: 1000 }, { water_start_hour: 10 }, { water_reminders: false }])
    await sheet.getByText('3 copos').waitFor()
    assert.deepEqual(errors, [])
    console.log('PASS configurações de meta, copo, horário e lembretes')
    await context.close()
  }

  {
    // Às 15h com 0 copos: o companheiro lembra e o atalho registra o copo.
    const { context, page, calls, errors } = await setup({
      gameProfile: { ...profile, companion_auto: true },
      memory: { greetedOn: today, day: today, shownToday: 1, lastShownAt: 0 },
    })
    await page.goto(`${base}/tasks`)
    const bubble = page.locator('[data-companion]')
    await bubble.getByText(/0 de 8 copos/).waitFor({ timeout: 10000 })
    await bubble.getByRole('button', { name: 'Bebi um copo' }).click()
    await page.waitForTimeout(300)
    assert.ok(calls.includes('game_water_drink'))
    await page.getByRole('button', { name: 'Bebi um copo · 1 de 8 copos de água' }).filter({ visible: true }).first().waitFor()
    assert.deepEqual(errors, [])
    console.log('PASS lembrete do companheiro com "Bebi um copo"')
    await context.close()
  }

  {
    // Sem o modo: nada de água, nem chamadas.
    const { context, page, calls, errors } = await setup({ gameProfile: null })
    await page.goto(`${base}/tasks`)
    await page.getByRole('heading', { name: 'Tarefas' }).first().waitFor()
    await page.waitForTimeout(500)
    assert.equal(await page.locator('[data-water-chip]').count(), 0)
    assert.deepEqual(calls, [])
    assert.deepEqual(errors, [])
    console.log('PASS sem o modo: nenhum rastro da água')
    await context.close()
  }

  {
    // Ontem ficou em 1,5 L: o chip pergunta antes do primeiro copo de hoje.
    const { context, page, calls, errors } = await setup({ gameProfile: { ...profile }, yesterdayMl: 1500 })
    await page.goto(`${base}/tasks`)
    const chip = page.getByRole('button', { name: /^Bebi um copo · 0 de 8 copos de água$/ }).filter({ visible: true }).first()
    await chip.click()
    const sheet = page.getByRole('dialog')
    await sheet.getByText('Ontem ficou faltando água. Você bebeu mais e esqueceu de marcar?').waitFor()
    await sheet.getByText('6 de 8 copos').waitFor()
    await sheet.getByRole('button', { name: 'Marcar copos de ontem' }).click()
    await sheet.getByRole('button', { name: /\+1 copo/ }).click()
    await sheet.getByText('7 de 8 copos').waitFor()
    await sheet.getByRole('button', { name: /\+1 copo/ }).click()
    await sheet.getByText('Meta de ontem batida! +15 XP').waitFor()
    await sheet.getByRole('button', { name: 'Pronto, começar o novo dia' }).click()
    await sheet.waitFor({ state: 'hidden' })
    // Depois de começar o dia, o chip volta a registrar copos de hoje.
    await chip.click()
    await page.getByRole('button', { name: 'Bebi um copo · 1 de 8 copos de água' }).filter({ visible: true }).first().waitFor()
    assert.deepEqual(calls.filter((name) => name !== 'game_water_status'), ['game_water_drink_yesterday', 'game_water_drink_yesterday', 'game_water_start_day', 'game_water_drink'])
    assert.deepEqual(errors, [])
    console.log('PASS água de ontem: perguntar, marcar e começar o novo dia')
    await context.close()
  }

  {
    // Na tela do companheiro, a pergunta aparece ao entrar; "Começar o novo dia" fecha ontem.
    const { context, page, calls, errors } = await setup({ gameProfile: { ...profile }, yesterdayMl: 0 })
    await page.goto(`${base}/companion`)
    const sheet = page.getByRole('dialog')
    await sheet.getByText('Ontem ficou faltando água. Você bebeu mais e esqueceu de marcar?').waitFor()
    await sheet.getByRole('button', { name: 'Começar o novo dia' }).click()
    await sheet.waitFor({ state: 'hidden' })
    await page.waitForTimeout(200)
    assert.equal(await page.getByText('Esqueceu de marcar ontem?').count(), 0)
    assert.ok(calls.includes('game_water_start_day'))
    assert.deepEqual(errors, [])
    console.log('PASS água de ontem: perguntar ao entrar e começar o novo dia')
    await context.close()
  }
} finally {
  await browser.close()
}
