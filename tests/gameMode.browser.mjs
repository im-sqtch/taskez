// Modo game: escondido até digitar o código em "Adicionar contato"; depois
// mostra nível e barra de XP, anima o ganho e pode ser desligado.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { join } from 'node:path'
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = process.env.TEST_BASE_URL || 'http://localhost:5174'
const channel = process.env.PLAYWRIGHT_CHANNEL ?? 'msedge'
const browser = await chromium.launch({ ...(channel ? { channel } : {}), headless: true })

const createdAt = '2026-09-26T12:00:00.000Z'
const responses = {
  workspace_members: [{ workspace_id: 'workspace-1', role: 'owner', workspaces: { id: 'workspace-1', name: 'Meu workspace', color: '#7c5cff', default_assignee_id: null, created_by: 'test-user', created_at: createdAt } }],
  team_members: [{ id: 'member-1', workspace_id: 'workspace-1', name: 'Teste', role: 'Organizador', avatar_color: '#123456', avatar_url: null, status: 'online', workload: 0, linked_user_id: 'test-user', created_at: createdAt }],
}

try {
  for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 800 }]) {
    const desktop = viewport.width > 1000
    const context = await browser.newContext({ viewport })
    await context.route('**/src/store/authStore.ts*', (route) => route.fulfill({
      contentType: 'application/javascript',
      body: `import { create } from '/node_modules/.vite/deps/zustand.js';
        const user = { id: 'test-user', name: 'Teste', email: 'test@example.com', avatarColor: '#123456', usageMode: 'personal', timezone: 'UTC-3' };
        export const useAuthStore = create((set, get) => ({ currentUserId: user.id, profile: user, authReady: true, hasHydrated: true,
          hasSeenOnboarding: true, currentUser: () => get().profile,
          updateProfile: async (patch) => set((s) => ({ profile: { ...s.profile, ...patch } })) }));`,
    }))
    let gameProfile = null
    const rpcCalls = []
    const gamePatches = []
    await context.route('**/*.supabase.co/**', (route) => {
      const request = route.request()
      const url = request.url()
      const json = (body) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })
      if (url.includes('/rpc/check_invite_code')) {
        rpcCalls.push(request.postDataJSON())
        return json(request.postDataJSON().p_code.trim().toLowerCase() === 'hacknslash' ? "you wanna hack n' slash?" : null)
      }
      if (url.includes('/rpc/redeem_invite_code')) {
        gameProfile = { enabled: true, xp: 0 }
        return json(true)
      }
      if (url.includes('/rest/v1/game_profiles')) {
        if (request.method() === 'PATCH') {
          gamePatches.push(request.postDataJSON())
          gameProfile = { ...gameProfile, ...request.postDataJSON() }
          return json([])
        }
        return json(gameProfile ? [gameProfile] : [])
      }
      const table = Object.keys(responses).find((name) => url.includes(`/rest/v1/${name}`))
      return json(table && request.method() === 'GET' ? responses[table] : [])
    })
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))

    const theme = () => page.evaluate(() => document.documentElement.getAttribute('data-theme'))

    // Sem ativar: nada do modo aparece, nem nas configurações.
    await page.goto(`${base}/settings`)
    await page.getByRole('heading', { name: 'Configurações' }).waitFor()
    assert.equal(await page.getByText('Modo game').count(), 0)
    assert.equal(await page.getByRole('button', { name: 'Game', exact: true }).count(), 0, 'sem o tema Game para quem não ativou')
    // Tema game salvo de outra conta no mesmo aparelho não vale aqui.
    await page.evaluate(() => localStorage.setItem('taskez-theme', JSON.stringify({ state: { theme: 'game' }, version: 0 })))
    await page.reload()
    await page.getByRole('heading', { name: 'Configurações' }).waitFor()
    await page.waitForFunction(() => document.documentElement.getAttribute('data-theme') === 'dark')
    await page.evaluate(() => localStorage.setItem('taskez-theme', JSON.stringify({ state: { theme: 'dark' }, version: 0 })))
    await page.goto(`${base}/profile`)
    await page.getByRole('heading', { name: 'Perfil' }).waitFor()
    assert.equal(await page.getByRole('progressbar').count(), 0)
    const gameChunk = await page.evaluate(() => performance.getEntriesByType('resource').some((entry) => entry.name.includes('GameModule')))
    assert.equal(gameChunk, false, 'quem não ativou não baixa o módulo do jogo')

    // Ativar pelo campo de e-mail de "Adicionar contato".
    await page.getByRole('button', { name: /Adicionar contato|Contato/ }).first().click()
    const dialog = page.getByRole('dialog', { name: 'Adicionar contato' })
    await dialog.getByPlaceholder('colega@email.com').fill('hacknslash')
    await dialog.getByRole('button', { name: 'Enviar convite' }).click()
    await page.getByText("you wanna hack n' slash?").waitFor()
    await page.getByRole('button', { name: 'Sim' }).click()
    await page.getByRole('dialog', { name: 'Modo game ativado' }).waitFor()
    await page.getByRole('button', { name: 'Bora!' }).click()
    await page.getByRole('dialog', { name: 'Modo game ativado' }).waitFor({ state: 'detached' })
    assert.equal(await dialog.count(), 0, 'a sheet fecha depois de ativar')
    assert.equal(await theme(), 'game', 'ativar veste o tema game')
    console.log(`PASS ${desktop ? 'desktop' : 'celular'}: código no "Adicionar contato" ativa o modo`)

    // Nível e barra no perfil.
    await page.getByText('Rascunho').filter({ visible: true }).first().waitFor()
    await page.getByRole('progressbar', { name: 'Nível 1: 0 de 100 XP' }).filter({ visible: true }).first().waitFor()

    // Ganho de XP (como o realtime faria): "+25 XP" e a barra anda.
    await page.evaluate(async () => {
      const { useGameStore } = await import('/src/store/gameStore.ts')
      useGameStore.setState({ profile: { enabled: true, xp: 25 }, lastChange: { id: 1, from: 0, to: 25 } })
    })
    await page.getByRole('status').filter({ hasText: '+25 XP' }).waitFor()
    await page.getByRole('progressbar', { name: 'Nível 1: 25 de 100 XP' }).filter({ visible: true }).first().waitFor()

    // Hover mostra quanto falta.
    if (desktop) {
      await page.getByRole('progressbar', { name: 'Nível 1: 25 de 100 XP' }).filter({ visible: true }).first().hover()
      await page.getByText('25 / 100 XP · faltam 75').waitFor()
    }

    // Subir de nível abre a comemoração.
    await page.evaluate(async () => {
      const { useGameStore } = await import('/src/store/gameStore.ts')
      useGameStore.setState({ profile: { enabled: true, xp: 120 }, lastChange: { id: 2, from: 25, to: 120 } })
    })
    await page.getByRole('dialog', { name: 'Nível 2' }).waitFor()
    await page.getByRole('dialog', { name: 'Nível 2' }).getByText('Aprendiz').waitFor()
    await page.waitForTimeout(500)
    await page.screenshot({ path: join(process.env.TEMP ?? '/tmp', `game-levelup-${desktop ? 'desktop' : 'mobile'}.png`) })
    await page.keyboard.press('Escape')
    await page.getByRole('dialog', { name: 'Nível 2' }).waitFor({ state: 'detached' })
    await page.waitForTimeout(1400)
    await page.screenshot({ path: join(process.env.TEMP ?? '/tmp', `game-profile-${desktop ? 'desktop' : 'mobile'}.png`) })
    console.log(`PASS ${desktop ? 'desktop' : 'celular'}: +XP, barra e subida de nível`)

    // Tema e sons em Configurações.
    await page.goto(`${base}/settings`)
    await page.getByRole('button', { name: 'Claro', exact: true }).click()
    assert.equal(await theme(), 'light')
    await page.getByRole('button', { name: 'Game', exact: true }).click()
    assert.equal(await theme(), 'game')
    await page.getByRole('switch', { name: 'Sons do jogo' }).click()
    assert.deepEqual(gamePatches.at(-1), { sound_enabled: false })
    console.log(`PASS ${desktop ? 'desktop' : 'celular'}: tema game e sons nas configurações`)

    // Desligar em Configurações esconde tudo, mas mantém a opção para religar.
    const toggle = page.getByRole('switch', { name: 'Modo game' })
    await toggle.waitFor()
    await toggle.click()
    await page.getByText('Desligado. Seu XP e seu nível ficam guardados.').waitFor()
    assert.deepEqual(gamePatches.at(-1), { enabled: false })
    assert.equal(await theme(), 'dark', 'desligar volta ao tema escuro')
    assert.equal(await page.getByRole('button', { name: 'Game', exact: true }).count(), 0)
    await page.goto(`${base}/profile`)
    await page.getByRole('heading', { name: 'Perfil' }).waitFor()
    assert.equal(await page.getByRole('progressbar').filter({ visible: true }).count(), 0)
    console.log(`PASS ${desktop ? 'desktop' : 'celular'}: desligar esconde o modo e guarda o progresso`)

    // Um e-mail comum continua sendo só um convite.
    assert.equal(rpcCalls.length, 1)
    assert.deepEqual(errors, [])
    await context.close()
  }
} finally {
  await browser.close()
}
