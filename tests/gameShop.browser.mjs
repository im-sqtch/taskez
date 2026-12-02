// Loja do modo game: comprar com XP (avisando a queda de nível), itens caros
// trancados, usar e tirar o que foi comprado, e modelos da loja trancados na
// tela do companheiro.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = process.env.TEST_BASE_URL || 'http://localhost:5174'
const channel = process.env.PLAYWRIGHT_CHANNEL ?? 'msedge'
const browser = await chromium.launch({ ...(channel ? { channel } : {}), headless: true })

const createdAt = '2026-11-20T12:00:00.000Z'
const responses = {
  workspace_members: [{ workspace_id: 'workspace-1', role: 'owner', workspaces: { id: 'workspace-1', name: 'Meu workspace', color: '#7c5cff', default_assignee_id: null, created_by: 'test-user', created_at: createdAt } }],
  team_members: [{ id: 'member-1', workspace_id: 'workspace-1', name: 'Teste', role: 'Organizador', avatar_color: '#123456', avatar_url: null, status: 'online', workload: 0, linked_user_id: 'test-user', created_at: createdAt }],
}

try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
  await context.route('**/src/store/authStore.ts*', (route) => route.fulfill({
    contentType: 'application/javascript',
    body: `import { create } from '/node_modules/.vite/deps/zustand.js';
      const user = { id: 'test-user', name: 'Teste', email: 'test@example.com', avatarColor: '#123456', usageMode: 'personal', timezone: 'UTC-3' };
      export const useAuthStore = create((set, get) => ({ currentUserId: user.id, profile: user, authReady: true, hasHydrated: true,
        hasSeenOnboarding: true, currentUser: () => get().profile, updateProfile: async () => {} }));`,
  }))
  let profile = { enabled: true, xp: 300, sound_enabled: false, avatar: 'musgo', accessory: null, palette: 'forest', sound_pack: 'classic', companion_auto: false, streak_current: 0, streak_best: 0, streak_last_day: null, streak_freezes: 0 }
  const purchases = [{ item: 'sound:bell' }]
  const patches = []
  const bought = []
  await context.route('**/*.supabase.co/**', (route) => {
    const request = route.request()
    const url = request.url()
    const json = (body) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })
    if (url.includes('/rpc/game_buy')) {
      const { p_item: item } = request.postDataJSON()
      const price = { 'accessory:mustache': 120 }[item]
      bought.push(item)
      profile = { ...profile, xp: profile.xp - price }
      purchases.push({ item })
      return json({ ok: true, xp: profile.xp })
    }
    if (url.includes('/rest/v1/game_profiles')) {
      if (request.method() === 'PATCH') {
        patches.push(request.postDataJSON())
        profile = { ...profile, ...request.postDataJSON() }
        return json([])
      }
      return json([profile])
    }
    if (url.includes('/rest/v1/game_purchases')) return json(purchases)
    const table = Object.keys(responses).find((name) => url.includes(`/rest/v1/${name}`))
    return json(table && request.method() === 'GET' ? responses[table] : [])
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))

  await page.goto(`${base}/shop`)
  await page.getByRole('heading', { name: 'Loja' }).waitFor()
  await page.locator('[data-shop-balance]').getByText('300 XP').waitFor()

  // Caro demais: trancado, mostrando quanto falta.
  const dungeon = page.locator('[data-shop-item="palette:dungeon"]')
  const locked = dungeon.getByRole('button', { name: 'Faltam 200' })
  await locked.waitFor()
  assert.equal(await locked.isDisabled(), true)
  console.log('PASS item caro fica trancado com quanto falta')

  // Comprar o bigode: avisa que desce do nível 3 para o 2, desconta e já usa.
  await page.locator('[data-shop-item="accessory:mustache"]').getByRole('button', { name: 'Comprar' }).click()
  await page.getByText('Custa 120 XP. Você fica com 180 XP. Você volta para o nível 2 (Aprendiz).').waitFor()
  await page.getByRole('button', { name: 'Comprar', exact: true }).last().click()
  await page.locator('[data-shop-balance]').getByText('180 XP').waitFor()
  assert.deepEqual(bought, ['accessory:mustache'])
  await page.getByRole('status').filter({ hasText: '−120 XP' }).waitFor()
  await page.locator('[data-shop-item="accessory:mustache"]').getByRole('button', { name: 'Tirar' }).waitFor()
  assert.deepEqual(patches.at(-1), { accessory: 'mustache' })
  console.log('PASS compra desconta XP, avisa a queda de nível e já usa o item')

  // Item já comprado: usar e tirar.
  const bell = page.locator('[data-shop-item="sound:bell"]')
  await bell.getByRole('button', { name: 'Usar' }).click()
  assert.deepEqual(patches.at(-1), { sound_pack: 'bell' })
  await bell.getByRole('button', { name: 'Tirar' }).click()
  assert.deepEqual(patches.at(-1), { sound_pack: 'classic' })
  console.log('PASS usar e tirar itens comprados')

  // Modelos da loja trancados na tela do companheiro, levando à loja.
  await page.goto(`${base}/companion`)
  const lume = page.getByRole('button', { name: 'Lume: comprar na loja por 400 XP' })
  await lume.waitFor()
  await lume.click()
  await page.waitForURL('**/shop')
  console.log('PASS modelo da loja trancado na tela do companheiro')

  assert.deepEqual(errors, [])
  await context.close()
} finally {
  await browser.close()
}
