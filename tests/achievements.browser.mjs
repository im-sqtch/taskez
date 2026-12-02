// Sequência e conquistas do modo game: chip no HUD, tela de conquistas com
// progresso e aviso quando uma conquista é liberada.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = process.env.TEST_BASE_URL || 'http://localhost:5174'
const channel = process.env.PLAYWRIGHT_CHANNEL ?? 'msedge'
const browser = await chromium.launch({ ...(channel ? { channel } : {}), headless: true })

const createdAt = '2026-11-20T12:00:00.000Z'
const pad = (n) => String(n).padStart(2, '0')
const now = new Date()
const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
const responses = {
  workspace_members: [{ workspace_id: 'workspace-1', role: 'owner', workspaces: { id: 'workspace-1', name: 'Meu workspace', color: '#7c5cff', default_assignee_id: null, created_by: 'test-user', created_at: createdAt } }],
  team_members: [{ id: 'member-1', workspace_id: 'workspace-1', name: 'Teste', role: 'Organizador', avatar_color: '#123456', avatar_url: null, status: 'online', workload: 0, linked_user_id: 'test-user', created_at: createdAt }],
  game_profiles: [{ enabled: true, xp: 165, sound_enabled: false, avatar: 'ferro', companion_auto: false, streak_current: 5, streak_best: 9, streak_last_day: today, streak_freezes: 1 }],
  game_achievements: [{ code: 'first_task', unlocked_at: '2026-11-28T12:00:00Z' }, { code: 'streak_3', unlocked_at: '2026-11-30T12:00:00Z' }],
  game_xp_events: [
    { source: 'task', detail: 'urgent', created_at: '2026-11-28T12:00:00Z' },
    { source: 'task', detail: 'high', created_at: '2026-11-30T12:00:00Z' },
    { source: 'focus', detail: null, created_at: '2026-11-29T12:00:00Z' },
  ],
}

try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' })
  await context.route('**/src/store/authStore.ts*', (route) => route.fulfill({
    contentType: 'application/javascript',
    body: `import { create } from '/node_modules/.vite/deps/zustand.js';
      const user = { id: 'test-user', name: 'Teste', email: 'test@example.com', avatarColor: '#123456', usageMode: 'personal', timezone: 'UTC-3' };
      export const useAuthStore = create((set, get) => ({ currentUserId: user.id, profile: user, authReady: true, hasHydrated: true,
        hasSeenOnboarding: true, currentUser: () => get().profile, updateProfile: async () => {} }));`,
  }))
  await context.route('**/*.supabase.co/**', (route) => {
    const request = route.request()
    const table = Object.keys(responses).find((name) => request.url().includes(`/rest/v1/${name}`))
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(table && request.method() === 'GET' ? responses[table] : []) })
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))

  // Chip da sequência no HUD da sidebar leva às conquistas.
  await page.goto(`${base}/profile`)
  const chip = page.getByRole('button', { name: 'Sequência de 5 dias · ver conquistas' }).filter({ visible: true }).first()
  await chip.click()
  await page.waitForURL('**/achievements')
  await page.getByRole('heading', { name: 'Conquistas' }).waitFor()
  await page.getByText('5 dias seguidos').waitFor()
  await page.getByText('Hoje já contou.', { exact: false }).waitFor()
  await page.getByText('Recorde: 9 dias').waitFor()
  await page.getByText('1 congelamento').waitFor()
  await page.getByText('2 de 25 conquistas').waitFor()
  assert.equal(await page.locator('[data-achievement="first_task"]').getAttribute('data-unlocked'), 'true')
  assert.equal(await page.locator('[data-achievement="tasks_10"]').getAttribute('data-unlocked'), 'false')
  await page.locator('[data-achievement="tasks_10"]').getByText('2/10').waitFor()
  await page.locator('[data-achievement="focus_25"]').getByText('1/25').waitFor()
  console.log('PASS chip da sequência e tela de conquistas com progresso')

  // Conquista liberada (como o realtime faria): aviso no topo e contagem atualizada.
  await page.evaluate(async () => {
    const { useGameStore } = await import('/src/store/gameStore.ts')
    useGameStore.setState((s) => ({ achievements: [...s.achievements, { code: 'urgent_1', unlockedAt: new Date().toISOString() }], lastAchievement: { id: 99, code: 'urgent_1' } }))
  })
  await page.getByRole('status').filter({ hasText: 'Conquista: Apagando incêndio' }).waitFor()
  await page.getByText('3 de 25 conquistas').waitFor()
  assert.equal(await page.locator('[data-achievement="urgent_1"]').getAttribute('data-unlocked'), 'true')
  console.log('PASS conquista nova aparece no topo e na lista')

  // Sequência quebrada (último dia há muito tempo, sem congelamentos): mostra 0.
  await page.evaluate(async () => {
    const { useGameStore } = await import('/src/store/gameStore.ts')
    useGameStore.setState((s) => ({ profile: { ...s.profile, streak: { current: 5, best: 9, lastDay: '2026-01-01', freezes: 0 } } }))
  })
  await page.getByText('0 dias seguidos', { exact: true }).waitFor()
  console.log('PASS sequência quebrada aparece zerada')
  assert.deepEqual(errors, [])
  await context.close()
} finally {
  await browser.close()
}
