// Visualizações da aba Tarefas do projeto: criar com filtro e ordenação,
// alternar entre abas e salvar no projeto.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = process.env.TEST_BASE_URL || 'http://localhost:5174'
const channel = process.env.PLAYWRIGHT_CHANNEL ?? 'msedge'
const browser = await chromium.launch({ ...(channel ? { channel } : {}), headless: true })

const createdAt = '2026-09-26T12:00:00.000Z'
const task = (id, title, priority, order, status = 'todo') => ({ id, workspace_id: 'workspace-1', project_id: 'project-1', title, description: null, status, not_fulfilled: false, priority, due_date: null, assignee_ids: [], subtasks: [], comments: [], links: [], created_at: createdAt, updated_at: createdAt, completed_at: null, order, recurrence: null, series_id: null, deleted_at: null, deleted_by: null })
const responses = {
  workspace_members: [{ workspace_id: 'workspace-1', role: 'owner', workspaces: { id: 'workspace-1', name: 'Meu workspace', color: '#7c5cff', default_assignee_id: null, created_by: 'test-user', created_at: createdAt } }],
  team_members: [{ id: 'member-1', workspace_id: 'workspace-1', name: 'Teste', role: 'Organizador', avatar_color: '#123456', status: 'online', workload: 0, linked_user_id: 'test-user', created_at: createdAt }],
  projects: [{ id: 'project-1', workspace_id: 'workspace-1', name: 'Projeto teste', description: null, color: '#7c5cff', icon: null, status: 'active', due_date: null, member_ids: [], links: [], created_at: createdAt, order: 0, completion_ack: false, recurrence: null, series_id: null, deleted_at: null, deleted_by: null }],
  tasks: [task('t1', 'Baixa pendente', 'low', 0), task('t2', 'Urgente pendente', 'urgent', 1), task('t3', 'Alta feita', 'high', 2, 'done')],
}

try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  await context.route('**/src/store/authStore.ts', (route) => route.fulfill({
    contentType: 'application/javascript',
    body: `const user = { id: 'test-user', name: 'Teste', email: 'test@example.com', avatarColor: '#123456' };
      const state = { currentUserId: user.id, profile: user, authReady: true, hasHydrated: true,
        hasSeenOnboarding: true, currentUser: () => user };
      export const useAuthStore = (selector) => selector(state);
      useAuthStore.getState = () => state;`,
  }))
  const writes = []
  await context.route('**/*.supabase.co/**', (route) => {
    const request = route.request()
    const url = request.url()
    if (request.method() === 'PATCH') writes.push({ url, data: request.postDataJSON() })
    const table = Object.keys(responses).find((name) => url.includes(`/rest/v1/${name}`))
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(request.method() === 'GET' && table ? responses[table] : []) })
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(`${base}/projects/project-1?tab=tasks`)
  const detail = page.locator('[data-scroll-pane="projects-detail"]')
  const titles = () => detail.locator('button').filter({ hasText: /^(Baixa|Urgente|Alta) / }).allInnerTexts()
  await detail.getByText('Baixa pendente').waitFor()

  await detail.getByRole('button', { name: 'Nova visualização' }).click()
  const sheet = page.getByRole('dialog', { name: 'Nova visualização' })
  await sheet.getByLabel('Nome').fill('Pendentes por prioridade')
  await sheet.getByRole('button', { name: 'A fazer', exact: true }).click()
  await sheet.getByRole('button', { name: 'Prioridade', exact: true }).click()
  await sheet.getByRole('button', { name: 'Criar visualização' }).click()

  const viewTab = detail.getByRole('tab', { name: 'Pendentes por prioridade' })
  await detail.locator('[role="tab"][aria-selected="true"]', { hasText: 'Pendentes por prioridade' }).waitFor()
  await page.waitForFunction(() => !document.body.textContent.includes('Alta feita'))
  const shown = (await titles()).map((text) => text.split('\n')[0])
  assert.deepEqual(shown, ['Urgente pendente', 'Baixa pendente'])
  const saved = writes.find((w) => w.url.includes('/projects') && w.data.task_views)
  assert.ok(saved, 'visualização salva no projeto')
  assert.equal(saved.data.task_views[0].sort.field, 'priority')
  assert.deepEqual(saved.data.task_views[0].filters.statuses, ['todo'])
  console.log('PASS criar visualização com filtro e ordenação')

  await detail.getByRole('tab', { name: 'Todas', exact: true }).click()
  await detail.getByText('Alta feita').waitFor()
  await viewTab.click()
  await page.waitForFunction(() => !document.body.textContent.includes('Alta feita'))
  // Clicar na aba ativa abre o menu da visualização.
  await viewTab.click()
  await page.getByRole('menuitem', { name: 'Excluir' }).waitFor()
  console.log('PASS alternar visualizações e abrir o menu')

  // Setas do detalhe seguem a lista da visualização em que a tarefa foi aberta.
  await page.keyboard.press('Escape')
  await detail.getByText('Urgente pendente').click()
  await page.getByRole('heading', { name: 'Urgente pendente', level: 1 }).waitFor()
  assert.equal(await page.getByRole('button', { name: 'Tarefa anterior' }).isDisabled(), true)
  await page.getByRole('button', { name: 'Próxima tarefa' }).click()
  await page.getByRole('heading', { name: 'Baixa pendente', level: 1 }).waitFor()
  assert.equal(await page.getByRole('button', { name: 'Próxima tarefa' }).isDisabled(), true)
  await page.getByRole('button', { name: 'Tarefa anterior' }).click()
  await page.getByRole('heading', { name: 'Urgente pendente', level: 1 }).waitFor()
  console.log('PASS setas anterior/próxima seguem a visualização')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
