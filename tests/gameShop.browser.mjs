// Task coins, loja, baús, equipamento e coleção do modo game.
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
const PRICES = { 'sound:marimba': 60, 'music:fireplace-loop': 80 }

try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
  await context.route('**/src/store/authStore.ts*', (route) => route.fulfill({
    contentType: 'application/javascript',
    body: `import { create } from '/node_modules/.vite/deps/zustand.js';
      const user = { id: 'test-user', name: 'Teste', email: 'test@example.com', avatarColor: '#123456', usageMode: 'personal', timezone: 'UTC-3' };
      export const useAuthStore = create((set, get) => ({ currentUserId: user.id, profile: user, authReady: true, hasHydrated: true,
        hasSeenOnboarding: true, currentUser: () => get().profile, updateProfile: async () => {} }));`,
  }))
  let profile = { enabled: true, xp: 300, coins: 300, sound_enabled: false, avatar: 'broto', palette: 'forest', sound_pack: 'classic', companion_auto: false, streak_current: 0, streak_best: 0, streak_last_day: null, streak_freezes: 0, equip_weapon: null, equip_shield: null, equip_helmet: null, equip_armor: null }
  const inventory = { 'sound:bell': 1, 'weapon:short_sword': 2 }
  let chests = [{ id: 'chest-1', rarity: 'rare', source: 'task', created_at: createdAt, opened_at: null }]
  let failOpenAll = false
  const patches = []
  const calls = []
  await context.route('**/*.supabase.co/**', (route) => {
    const request = route.request()
    const url = request.url()
    const json = (body) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })
    const rpc = url.match(/\/rpc\/(\w+)/)?.[1]
    if (rpc) calls.push({ rpc, body: request.postDataJSON() })
    if (rpc === 'game_today_offers') return json([{ item: 'helmet:iron', price: 112 }, { item: 'relic:moon_amulet', price: 126 }, { item: 'freeze', price: 53 }])
    if (rpc === 'game_buy') {
      const { p_item: item } = request.postDataJSON()
      profile = { ...profile, coins: profile.coins - PRICES[item] }
      inventory[item] = 1
      return json({ ok: true, coins: profile.coins })
    }
    if (rpc === 'game_open_chest') {
      chests = []
      profile = { ...profile, coins: profile.coins + 30 }
      inventory['shield:wooden'] = 1
      return json({ ok: true, rarity: 'rare', coins: 30, item: 'shield:wooden' })
    }
    if (rpc === 'game_open_all_chests') {
      if (failOpenAll) return json({ ok: false, error: 'unknown' })
      const count = chests.length
      chests = []
      profile = { ...profile, coins: profile.coins + 214 }
      inventory['armor:leather'] = 3
      inventory['shield:griffin'] = 1
      return json({ ok: true, count, coins: 214, items: ['armor:leather', 'shield:griffin', 'armor:leather', 'armor:leather'] })
    }
    if (rpc === 'game_equip') {
      const { p_slot: slot, p_item: item } = request.postDataJSON()
      profile = { ...profile, [`equip_${slot}`]: item }
      return json({ ok: true })
    }
    if (rpc === 'game_dismantle') {
      inventory['weapon:short_sword'] -= 1
      profile = { ...profile, coins: profile.coins + 6 }
      return json({ ok: true, coins: 6 })
    }
    if (url.includes('/rest/v1/game_profiles')) {
      if (request.method() === 'PATCH') {
        patches.push(request.postDataJSON())
        profile = { ...profile, ...request.postDataJSON() }
        return json([])
      }
      return json([profile])
    }
    if (url.includes('/rest/v1/game_inventory')) return json(Object.entries(inventory).map(([item, quantity]) => ({ item, quantity })))
    if (url.includes('/rest/v1/game_chests')) return json(chests)
    const table = Object.keys(responses).find((name) => url.includes(`/rest/v1/${name}`))
    return json(table && request.method() === 'GET' ? responses[table] : [])
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))

  // Loja em task coins, com ofertas do dia.
  await page.goto(`${base}/shop`)
  await page.getByRole('heading', { name: 'Loja' }).waitFor()
  await page.locator('[data-shop-balance]').getByText('300').waitFor()
  assert.equal(await page.locator('[data-offer="true"]').count(), 3)
  await page.locator('[data-offer="true"][data-shop-item="helmet:iron"]').getByText('112').waitFor()
  const plate = page.locator('[data-shop-item="armor:plate"]').getByRole('button', { name: 'Faltam 250' })
  assert.equal(await plate.isDisabled(), true)
  assert.equal(await page.locator('[data-shop-item="weapon:rune_blade"]').count(), 0, 'lendário não está à venda')
  assert.equal(await page.locator('[data-shop-item^="accessory:"]').count(), 0, 'acessórios saíram da loja')
  console.log('PASS loja em TC, ofertas do dia e lendários fora da venda')

  await page.locator('[data-shop-item="sound:marimba"]').getByRole('button', { name: 'Comprar' }).click()
  await page.getByText('Custa 60 TC. Você fica com 240 TC. Ele já entra em uso.').waitFor()
  await page.getByRole('button', { name: 'Comprar', exact: true }).last().click()
  await page.locator('[data-shop-balance]').getByText('240').waitFor()
  await page.locator('[data-shop-item="sound:marimba"]').getByRole('button', { name: 'Tirar' }).waitFor()
  assert.deepEqual(patches.at(-1), { sound_pack: 'marimba' })
  assert.equal(profile.xp, 300, 'o XP não é gasto')
  console.log('PASS compra com TC, sem tocar no XP, e já usa o item')

  // Música do modo foco: comprar põe a faixa na lista e já escolhe ela.
  const playable = () => page.evaluate(async () => (await import('/src/store/pomodoroStore.ts')).playableTracks().map((track) => track.id))
  assert.ok(!(await playable()).includes('fireplace-loop'))
  const music = page.locator('[data-shop-item="music:fireplace-loop"]')
  await music.getByRole('button', { name: 'Ouvir um trecho de Fireplace Loop' }).waitFor()
  await music.getByRole('button', { name: 'Comprar' }).click()
  await page.getByText('Custa 80 TC. Você fica com 160 TC. Ela entra na lista de músicas do modo foco.').waitFor()
  await page.getByRole('button', { name: 'Comprar', exact: true }).last().click()
  await music.getByText('No foco').waitFor()
  assert.ok((await playable()).includes('fireplace-loop'))
  assert.equal(await page.evaluate(async () => (await import('/src/store/pomodoroStore.ts')).usePomodoroStore.getState().trackId), 'fireplace-loop')
  await page.locator('[data-shop-item="sound:harp"]').getByRole('button', { name: 'Ouvir Harpa' }).waitFor()
  console.log('PASS música do foco comprada na loja e sons novos')

  // Baú guardado no companheiro: um toque já abre, guarda e mostra o que saiu.
  await page.goto(`${base}/companion`)
  assert.equal(await page.getByRole('button', { name: 'Abrir todos' }).count(), 0, 'com um baú só não há "Abrir todos"')
  await page.locator('[data-chest="rare"]').click()
  await page.locator('[data-chest-coins]').getByText('30').waitFor()
  const loot = page.locator('[data-chest-item="shield:wooden"]')
  await loot.getByText('Escudo de madeira').waitFor()
  await loot.getByRole('button', { name: 'Equipar' }).click()
  assert.deepEqual(calls.filter((call) => call.rpc === 'game_equip').at(-1).body, { p_slot: 'shield', p_item: 'shield:wooden' })
  assert.equal(calls.filter((call) => call.rpc === 'game_open_chest').length, 1, 'abre uma vez só')
  await page.mouse.click(5, 5)
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  await page.getByRole('button', { name: 'Escudo: Escudo de madeira' }).waitFor()
  assert.equal(await page.locator('[data-chest]').count(), 0)
  await page.locator('[data-power]').getByText('Poder 5').waitFor()
  console.log('PASS abrir baú, equipar o item e somar o poder')

  // Abrir todos: um pedido só, com itens iguais somados e o total de moedas.
  chests = ['common', 'legendary', 'common', 'mystic', 'rare'].map((rarity, index) => ({ id: `all-${index}`, rarity, source: 'task', created_at: createdAt, opened_at: null }))
  failOpenAll = true
  await page.reload()
  await page.getByRole('button', { name: 'Abrir todos' }).click()
  await page.getByText('Não foi possível abrir os baús.').waitFor()
  assert.equal(await page.locator('[data-chest]').count(), 5, 'com erro, os baús voltam')
  failOpenAll = false
  await page.getByRole('button', { name: 'Tentar de novo' }).click()
  await page.getByRole('heading', { name: '5 baús abertos' }).waitFor()
  await page.locator('[data-chest-coins]').getByText('214').waitFor()
  await page.locator('[data-chest-total]').getByText('Itens · 4').waitFor()
  assert.deepEqual(await page.locator('[data-chest-item]').evaluateAll((rows) => rows.map((row) => row.dataset.chestItem)), ['shield:griffin', 'armor:leather'])
  assert.equal(await page.locator('[data-chest-item="armor:leather"] [data-chest-quantity]').innerText(), '×3')
  await page.mouse.click(5, 5)
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  assert.equal(await page.locator('[data-chest]').count(), 0)
  console.log('PASS abrir todos os baús, com itens somados')

  // Aviso na tela quando um baú chega.
  await page.evaluate(async () => {
    const { useGameStore } = await import('/src/store/gameStore.ts')
    useGameStore.setState({ lastChest: { id: 999, rarity: 'mystic' } })
  })
  await page.getByRole('status').filter({ hasText: 'Você ganhou um baú místico!' }).waitFor()
  console.log('PASS aviso de baú ganho')

  // Coleção: o que falta e desmontar repetidos.
  await page.goto(`${base}/collection`)
  await page.getByRole('heading', { name: 'Coleção' }).waitFor()
  assert.equal(await page.locator('[data-collection-item="weapon:short_sword"]').getAttribute('data-owned'), 'true')
  assert.equal(await page.locator('[data-collection-item="weapon:rune_blade"]').getAttribute('data-owned'), 'false')
  await page.getByRole('button', { name: 'Desmontar Espada curta de ferro por 6 task coins' }).click()
  await page.getByRole('button', { name: 'Desmontar', exact: true }).click()
  await page.waitForFunction(() => !document.querySelector('[aria-label="Desmontar Espada curta de ferro por 6 task coins"]'))
  assert.ok(calls.some((call) => call.rpc === 'game_dismantle'))
  console.log('PASS coleção com faltantes e desmonte de repetido')

  assert.deepEqual(errors, [])
  await context.close()
} finally {
  await browser.close()
}
