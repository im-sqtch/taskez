// Círculo de conclusão: o clique só alterna entre pendente e concluída; o X
// (não cumprida) vem do menu, aberto com o botão direito (desktop) ou
// segurando o dedo (celular, com vibração), sem passar pela conclusão.
// Run against Vite with PLAYWRIGHT_MODULE pointing to an installed playwright package.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = process.env.TEST_BASE_URL || 'http://localhost:5174'
// PLAYWRIGHT_CHANNEL vazio usa o Chromium do próprio Playwright (padrão: Edge).
const channel = process.env.PLAYWRIGHT_CHANNEL ?? 'msedge'
const browser = await chromium.launch({ ...(channel ? { channel } : {}), headless: true })

const createdAt = '2026-09-26T12:00:00.000Z'
const task = (id, title, subtasks = []) => ({ id, workspace_id: 'workspace-1', project_id: null, title, description: null, status: 'todo', not_fulfilled: false, priority: 'medium', due_date: null, due_time: null, assignee_ids: [], subtasks, comments: [], links: [], created_at: createdAt, updated_at: createdAt, completed_at: null, order: 0, recurrence: null, series_id: null, deleted_at: null, deleted_by: null })
const responses = {
  workspace_members: [{ workspace_id: 'workspace-1', role: 'owner', workspaces: { id: 'workspace-1', name: 'Meu workspace', color: '#7c5cff', default_assignee_id: null, created_by: 'test-user', created_at: createdAt } }],
  team_members: [{ id: 'member-1', workspace_id: 'workspace-1', name: 'Teste', role: 'Organizador', avatar_color: '#123456', status: 'online', workload: 0, linked_user_id: 'test-user', created_at: createdAt }],
  tasks: [task('task-1', 'Primeira tarefa', [{ id: 'sub-1', title: 'Passo um', done: false, notFulfilled: false }]), task('task-2', 'Segunda tarefa')],
}

async function setup(options) {
  const context = await browser.newContext({ timezoneId: 'America/Sao_Paulo', reducedMotion: 'reduce', ...options })
  await context.route('**/src/store/authStore.ts*', (route) => route.fulfill({
    contentType: 'application/javascript',
    body: `import { create } from '/node_modules/.vite/deps/zustand.js';
      const user = { id: 'test-user', name: 'Teste', email: 'test@example.com', avatarColor: '#123456' };
      export const useAuthStore = create((set, get) => ({ currentUserId: user.id, profile: user, authReady: true, hasHydrated: true,
        hasSeenOnboarding: true, currentUser: () => get().profile }));`,
  }))
  // Registra as vibrações pedidas pela página.
  await context.addInitScript(() => {
    window.__vibrations = []
    navigator.vibrate = (pattern) => { window.__vibrations.push(pattern); return true }
  })
  const writes = []
  await context.route('**/*.supabase.co/**', (route) => {
    const request = route.request()
    const url = request.url()
    if (request.method() === 'PATCH' && url.includes('/rest/v1/tasks')) {
      writes.push({ kind: 'task', id: new URL(url).searchParams.get('id'), data: request.postDataJSON() })
      return route.fulfill({ status: 204, body: '' })
    }
    if (url.includes('/rest/v1/rpc/task_set_subtask') || url.includes('/rest/v1/rpc/task_toggle_subtask')) {
      writes.push({ kind: url.includes('task_set_subtask') ? 'subtask' : 'old-subtask', data: request.postDataJSON() })
      return route.fulfill({ status: 204, body: '' })
    }
    const table = Object.keys(responses).find((name) => url.includes(`/rest/v1/${name}`))
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(table ? responses[table] : []) })
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  return { context, page, writes, errors }
}

// Círculo da linha da tarefa na lista.
const rowCircle = (page, title) => page.getByText(title, { exact: true }).locator('xpath=ancestor::button[1]/..').getByRole('button', { name: 'Alternar conclusão' })
const taskWrites = (writes, id) => writes.filter((w) => w.kind === 'task' && w.id === `eq.${id}`).map((w) => `${w.data.status}${w.data.not_fulfilled ? ':x' : ''}`)

try {
  {
    const { context, page, writes, errors } = await setup({ viewport: { width: 1440, height: 900 } })
    await page.goto(`${base}/tasks`)
    await page.getByText('Primeira tarefa', { exact: true }).waitFor()

    // Clique: pendente -> concluída -> pendente (nunca passa pelo X).
    await rowCircle(page, 'Primeira tarefa').click()
    await page.waitForTimeout(100)
    await rowCircle(page, 'Primeira tarefa').click()
    await page.waitForTimeout(150)
    assert.deepEqual(taskWrites(writes, 'task-1'), ['done', 'todo'])

    // Botão direito: menu com os três estados; "Não cumprida" vai direto ao X.
    await rowCircle(page, 'Segunda tarefa').click({ button: 'right' })
    const menu = page.getByRole('menu', { name: 'Conclusão de Segunda tarefa' })
    await menu.waitFor()
    assert.equal(await menu.getByRole('menuitemradio', { name: 'Pendente' }).getAttribute('aria-checked'), 'true')
    await menu.getByRole('menuitemradio', { name: 'Não cumprida' }).click()
    await menu.waitFor({ state: 'detached' })
    await page.waitForTimeout(150)
    assert.deepEqual(taskWrites(writes, 'task-2'), ['done:x'])
    // Sem notificação de "Tarefa concluída" para quem não cumpriu.
    assert.equal(await page.evaluate(() => JSON.stringify(localStorage).includes('\\"Segunda tarefa\\" foi concluída')), false)

    // Clique num X volta para pendente.
    await rowCircle(page, 'Segunda tarefa').click()
    await page.waitForTimeout(150)
    assert.deepEqual(taskWrites(writes, 'task-2'), ['done:x', 'todo'])

    // Esc fecha o menu sem mudar nada.
    await rowCircle(page, 'Segunda tarefa').click({ button: 'right' })
    await menu.waitFor()
    await page.keyboard.press('Escape')
    await menu.waitFor({ state: 'detached' })
    assert.equal(taskWrites(writes, 'task-2').length, 2)
    assert.deepEqual(await page.evaluate(() => window.__vibrations), [], 'o botão direito não vibra')
    console.log('PASS desktop: clique alterna, botão direito leva direto ao X')

    // Subtarefa: o mesmo menu, salvo pela RPC nova.
    await page.goto(`${base}/tasks/task-1`)
    const subCircle = page.getByText('Passo um', { exact: true }).locator('xpath=ancestor::div[contains(@class,"items-start")][1]').getByRole('button', { name: 'Alternar conclusão' })
    await subCircle.click({ button: 'right' })
    await page.getByRole('menu', { name: 'Conclusão de Passo um' }).getByRole('menuitemradio', { name: 'Não cumprida' }).click()
    await subCircle.click()
    await subCircle.click()
    await page.waitForTimeout(150)
    const subWrites = writes.filter((w) => w.kind !== 'task')
    assert.deepEqual(subWrites.map((w) => w.kind), ['subtask', 'subtask', 'subtask'])
    assert.deepEqual(subWrites.map((w) => w.data.p_state), ['not_fulfilled', 'pending', 'done'])
    assert.deepEqual(errors, [])
    console.log('PASS subtarefa: menu e clique simples pela RPC task_set_subtask')
    await context.close()
  }

  {
    const { context, page, writes, errors } = await setup({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true })
    await page.goto(`${base}/tasks`)
    await page.getByText('Segunda tarefa', { exact: true }).waitFor()
    const circle = rowCircle(page, 'Segunda tarefa')
    // A lista reordena ao concluir: mede o círculo de novo antes de cada gesto.
    const center = async () => { const box = await circle.boundingBox(); return { x: box.x + box.width / 2, y: box.y + box.height / 2 } }
    let point = await center()
    const cdp = await context.newCDPSession(page)
    const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points })

    // Toque rápido conclui.
    await touch('touchStart', [point])
    await touch('touchEnd', [])
    await page.waitForTimeout(150)
    assert.deepEqual(taskWrites(writes, 'task-2'), ['done'])

    // Segurar o dedo: vibra e abre o menu; soltar não conta como toque.
    point = await center()
    await touch('touchStart', [point])
    await page.waitForTimeout(650)
    await touch('touchEnd', [])
    const menu = page.getByRole('menu', { name: 'Conclusão de Segunda tarefa' })
    await menu.waitFor()
    assert.equal((await page.evaluate(() => window.__vibrations)).length, 1)
    await page.waitForTimeout(150)
    assert.deepEqual(taskWrites(writes, 'task-2'), ['done'], 'soltar o dedo depois do toque longo não alterna')
    await menu.getByRole('menuitemradio', { name: 'Não cumprida' }).click()
    await page.waitForTimeout(150)
    assert.deepEqual(taskWrites(writes, 'task-2'), ['done', 'done:x'])

    // Arrastar o dedo (rolagem) cancela o toque longo.
    point = await center()
    await touch('touchStart', [point])
    await touch('touchMove', [{ x: point.x, y: point.y + 40 }])
    await page.waitForTimeout(650)
    await touch('touchEnd', [])
    await page.waitForTimeout(150)
    assert.equal(await menu.count(), 0)
    assert.equal((await page.evaluate(() => window.__vibrations)).length, 1)
    assert.deepEqual(errors, [])
    console.log('PASS celular: segurar o dedo vibra e abre o menu; rolar não abre')
    await context.close()
  }
} finally {
  await browser.close()
}
