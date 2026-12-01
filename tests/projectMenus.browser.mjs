// Run against Vite with PLAYWRIGHT_MODULE pointing to an installed playwright package.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:5174'
// PLAYWRIGHT_CHANNEL vazio usa o Chromium do próprio Playwright (padrão: Edge).
const channel = process.env.PLAYWRIGHT_CHANNEL ?? 'msedge'
const browser = await chromium.launch({ ...(channel ? { channel } : {}), headless: true })
const createdAt = '2026-11-16T12:00:00.000Z'
const project = {
  id: 'project-1', workspaceId: 'workspace-1', name: 'Rotina de casa',
  color: '#7c5cff', status: 'active', memberIds: [], links: [], createdAt,
  order: 0, completionAck: false,
}
const task = {
  id: 'task-1', workspaceId: 'workspace-1', projectId: project.id,
  title: 'Ler Escrituras', status: 'todo', priority: 'medium',
  assigneeIds: ['member-1'], subtasks: [], comments: [], links: [],
  createdAt, updatedAt: createdAt, order: 0,
}
const responses = {
  workspace_members: [{
    workspace_id: 'workspace-1', role: 'owner',
    workspaces: { id: 'workspace-1', name: 'Meu workspace', color: '#7c5cff', created_by: 'test-user', created_at: createdAt },
  }],
  team_members: [{ id: 'member-1', workspace_id: 'workspace-1', name: 'Teste', role: 'Organizador', avatar_color: '#123456', status: 'online', workload: 0, linked_user_id: 'test-user', created_at: createdAt }],
  projects: [{
    id: project.id, workspace_id: project.workspaceId, name: project.name,
    color: project.color, status: 'active', member_ids: [], links: [],
    created_at: createdAt, order: 0, completion_ack: false,
  }],
  tasks: [{
    id: task.id, workspace_id: task.workspaceId, project_id: task.projectId,
    title: task.title, status: task.status, priority: task.priority,
    assignee_ids: task.assigneeIds, subtasks: [], comments: [], links: [],
    created_at: createdAt, updated_at: createdAt, order: 0,
  }],
}

try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'America/Sao_Paulo' })
  const writes = []
  // All authentication and database access is mocked; no real user data is changed.
  await context.route('**/src/store/authStore.ts', (route) => route.fulfill({
    contentType: 'application/javascript',
    body: `const user = { id: 'test-user', name: 'Teste', email: 'test@example.com', avatarColor: '#123456' };
      const state = { currentUserId: user.id, profile: user, authReady: true, hasHydrated: true,
        hasSeenOnboarding: true, currentUser: () => user };
      export const useAuthStore = (selector) => selector(state);
      useAuthStore.getState = () => state;`,
  }))
  await context.route('**/*.supabase.co/**', (route) => {
    const request = route.request()
    const table = new URL(request.url()).pathname.split('/rest/v1/')[1]?.split('/')[0]
    if (request.method() !== 'GET') writes.push({ table, method: request.method(), body: request.postDataJSON() })
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(responses[table] || []) })
  })
  const page = await context.newPage()
  const shot = (name) => process.env.TEMP ? page.screenshot({ path: `${process.env.TEMP}/${name}.png` }) : null

  // Lista de projetos: um botão "…" no lugar de ordenar e arquivos.
  await page.goto(`${base}/projects`)
  await page.getByRole('heading', { name: 'Projetos', exact: true }).waitFor()
  assert.equal(await page.getByRole('button', { name: 'Ordenar projetos', exact: true }).count(), 0)
  await page.getByRole('button', { name: 'Mais ações', exact: true }).click()
  const listMenu = page.getByRole('menu', { name: 'Ações dos projetos' })
  await listMenu.getByRole('menuitem', { name: 'Ordenar projetos' }).waitFor()
  await listMenu.getByRole('menuitem', { name: 'Arquivos' }).waitFor()
  await shot('projetos-menu')
  await listMenu.getByRole('menuitem', { name: 'Arquivos' }).click()
  await page.waitForURL('**/files')
  console.log('PASS lista: ordenar e arquivos ficam no menu "…"')

  // Detalhe do projeto: editar, arquivar e excluir num só menu.
  await page.goto(`${base}/projects/${project.id}`)
  await page.getByRole('heading', { name: project.name, exact: true }).first().waitFor()
  assert.equal(await page.getByRole('button', { name: 'Arquivar projeto', exact: true }).count(), 0)
  await page.getByRole('button', { name: 'Ações do projeto', exact: true }).click()
  const detailMenu = page.getByRole('menu', { name: 'Ações do projeto' })
  for (const name of ['Editar projeto', 'Arquivar projeto', 'Excluir projeto']) await detailMenu.getByRole('menuitem', { name }).waitFor()
  await shot('projeto-menu')
  await detailMenu.getByRole('menuitem', { name: 'Editar projeto' }).click()
  await page.getByRole('heading', { name: 'Editar projeto' }).waitFor()
  console.log('PASS detalhe: editar, arquivar e excluir ficam no menu "…"')

  // Aba Tarefas: "+" só com o ícone e menu na visualização Todas ativa.
  await page.goto(`${base}/projects/${project.id}?tab=tasks`)
  await page.keyboard.press('Escape')
  const plus = page.getByRole('button', { name: 'Nova tarefa', exact: true })
  await plus.waitFor()
  assert.equal((await plus.innerText()).trim(), '')
  await page.getByRole('tab', { name: 'Todas', exact: true }).click()
  const allMenu = page.getByRole('menu', { name: 'Opções da visualização Todas' })
  await allMenu.getByRole('menuitem', { name: 'Editar ordenação' }).waitFor()
  await shot('todas-menu')
  await allMenu.getByRole('menuitem', { name: 'Duplicar' }).click()
  // A cópia é criada e em seguida selecionada: espera ela ficar ativa.
  const copy = page.getByRole('tab', { name: 'Todas (cópia)', exact: true, selected: true })
  await copy.waitFor()
  assert.equal(await copy.locator('svg').count(), 0, 'a aba ativa não mostra mais a setinha')
  await page.getByRole('tab', { name: 'Todas', exact: true }).click()
  // Só abre o menu depois que a Todas virou a aba ativa.
  await page.getByRole('tab', { name: 'Todas', exact: true, selected: true }).click()
  assert.equal(await page.getByRole('button', { name: 'Agrupar tarefas concluídas no fim' }).count(), 0)
  await allMenu.getByRole('menuitem', { name: 'Editar ordenação' }).click()
  await page.getByRole('heading', { name: 'Editar ordenação' }).waitFor()
  assert.equal(await page.getByRole('button', { name: 'Manual', exact: true }).count(), 0, 'sem ordenação manual')
  assert.equal(await page.getByLabel('Nome').count(), 0, 'só a ordenação, sem nome nem filtros')
  await page.getByRole('button', { name: 'Título', exact: true }).click()
  await page.getByRole('radio', { name: 'Decrescente' }).click()
  const saved = page.waitForRequest((request) => request.method() === 'PATCH' && request.postDataJSON()?.all_tasks_sort)
  await page.getByRole('button', { name: 'Salvar ordenação', exact: true }).click()
  assert.deepEqual((await saved).postDataJSON().all_tasks_sort, { field: 'title', direction: 'desc' })

  // "Tornar padrão": a aba Tarefas passa a abrir na visualização escolhida.
  await page.getByRole('tab', { name: 'Todas (cópia)', exact: true }).click()
  await page.getByRole('tab', { name: 'Todas (cópia)', exact: true, selected: true }).click()
  const viewsSaved = page.waitForRequest((request) => request.method() === 'PATCH' && request.postDataJSON()?.task_views)
  await page.getByRole('menuitem', { name: 'Tornar padrão' }).click()
  const savedViews = (await viewsSaved).postDataJSON().task_views
  assert.deepEqual(savedViews.map((view) => Boolean(view.isDefault)), [true])
  responses.projects[0].task_views = savedViews
  await page.goto(`${base}/projects/${project.id}?tab=tasks`)
  await page.getByRole('tab', { name: 'Todas (cópia)', exact: true, selected: true }).waitFor()
  // A "Todas" continua acessível e pode voltar a ser a padrão.
  await page.getByRole('tab', { name: 'Todas', exact: true }).click()
  await page.getByRole('tab', { name: 'Todas', exact: true, selected: true }).click()
  await page.getByRole('menuitem', { name: 'Tornar padrão' }).click()
  await page.waitForFunction(async () => !(await import('/src/store/dataStore.ts')).useDataStore.getState().projects[0].taskViews.some((view) => view.isDefault))
  responses.projects[0].task_views = []
  console.log('PASS tarefas: "+" só com ícone, menu da Todas (ordenação igual às visualizações, sem manual) e sem setinha')

  // Arquivos: os dois botões lado a lado.
  await page.goto(`${base}/projects/${project.id}?tab=files`)
  const send = page.getByRole('button', { name: 'Enviar arquivo', exact: true })
  await send.waitFor()
  const findBox = await page.getByRole('button', { name: 'Encontrar arquivo', exact: true }).boundingBox()
  assert.equal(Math.round((await send.boundingBox()).y), Math.round(findBox.y))

  // Chat: caixa de mensagem perto do fundo, com margem de pelo menos a altura dela.
  await page.goto(`${base}/projects/${project.id}?tab=chat`)
  const composer = page.getByPlaceholder('Escreva uma mensagem... Use @ para mencionar')
  await composer.waitFor()
  await page.waitForTimeout(400)
  const box = await composer.boundingBox()
  const gap = 800 - (box.y + box.height)
  assert.ok(gap >= box.height && gap <= box.height + 24, `margem do chat: ${gap}px`)
  console.log('PASS arquivos lado a lado e chat perto do fundo')

  // Celular: tocar em Início já estando no Início abre o seletor de workspaces.
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto(`${base}/projects`)
  const home = page.locator('[data-tab-bar]').getByRole('link', { name: 'Início' })
  await home.click()
  await page.waitForURL('**/dashboard')
  await page.waitForTimeout(300)
  assert.equal(await page.getByRole('heading', { name: 'Workspaces', exact: true }).count(), 0, 'o primeiro toque só navega')
  await home.click()
  await page.getByRole('heading', { name: 'Workspaces', exact: true }).waitFor()
  console.log('PASS celular: Início ativo abre o seletor de workspaces')

  // Seletor de workspaces: editar, personalizar painel e excluir no menu "…".
  assert.equal(await page.getByRole('button', { name: 'Personalizar painel' }).count(), 0, 'sem o botão no Início')
  await page.getByRole('button', { name: 'Opções de Meu workspace', exact: true }).click()
  const wsMenu = page.getByRole('menu', { name: 'Opções de Meu workspace' })
  await wsMenu.getByRole('menuitem', { name: 'Editar workspace' }).waitFor()
  await wsMenu.getByRole('menuitem', { name: 'Personalizar painel' }).click()
  await page.getByRole('heading', { name: 'Workspaces', exact: true }).waitFor({ state: 'hidden' })
  await page.getByRole('heading', { name: 'Personalizar Painel' }).waitFor()
  assert.ok(page.url().endsWith('/dashboard'))
  console.log('PASS workspaces: menu "…" com editar e personalizar painel')

  // Tela da tarefa aberta direto (app recém-carregado): setas de navegação
  // presentes, e editar, reordenar subtarefas e excluir ficam no menu "…".
  responses.tasks[0].subtasks = [{ id: 's1', title: 'Um', done: false }, { id: 's2', title: 'Dois', done: false }]
  responses.tasks.push({ ...responses.tasks[0], id: 'task-2', title: 'Segunda tarefa', subtasks: [], order: 1 })
  await page.goto(`${base}/tasks/${task.id}`)
  await page.getByRole('button', { name: 'Próxima tarefa', exact: true }).waitFor()
  await page.getByRole('button', { name: 'Tarefa anterior', exact: true }).waitFor()
  assert.equal(await page.getByRole('button', { name: 'Reordenar subtarefa' }).count(), 0)
  await page.getByRole('button', { name: 'Ações da tarefa', exact: true }).click()
  const taskMenu = page.getByRole('menu', { name: 'Ações da tarefa' })
  await taskMenu.getByRole('menuitem', { name: 'Editar tarefa' }).waitFor()
  await taskMenu.getByRole('menuitem', { name: 'Reordenar subtarefas' }).waitFor()
  await taskMenu.getByRole('menuitem', { name: 'Excluir tarefa' }).waitFor()
  assert.equal(await page.getByRole('button', { name: 'Excluir tarefa', exact: true }).count(), 0)
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Próxima tarefa', exact: true }).click()
  await page.waitForURL('**/tasks/task-2')
  console.log('PASS tarefa: setas sem passar pela lista; editar, reordenar e excluir no menu "…"')

  // Pular uma ocorrência prevista pede confirmação.
  Object.assign(responses.tasks[0], { due_date: '2026-12-01T00:00:00.000Z', recurrence: { frequency: 'daily' }, series_id: task.id })
  await page.clock.setFixedTime(new Date('2026-12-01T15:00:00.000Z'))
  await page.goto(`${base}/calendar?view=agenda&date=2026-12-01`)
  await page.getByRole('button', { name: `Pular esta ocorrência de ${task.title}` }).first().click()
  const confirmTitle = page.getByText('Pular ocorrência', { exact: true })
  await confirmTitle.waitFor()
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click()
  await confirmTitle.waitFor({ state: 'hidden' })
  assert.equal(await page.evaluate(async () => (await import('/src/store/dataStore.ts')).useDataStore.getState().tasks[0].recurrence.skip), undefined, 'cancelar não pula')
  await page.getByRole('button', { name: `Pular esta ocorrência de ${task.title}` }).first().click()
  await confirmTitle.waitFor()
  await page.getByRole('button', { name: 'Pular', exact: true }).click()
  await confirmTitle.waitFor({ state: 'hidden' })
  assert.deepEqual(await page.evaluate(async () => (await import('/src/store/dataStore.ts')).useDataStore.getState().tasks[0].recurrence.skip), ['2026-12-02'])
  console.log('PASS calendário: pular ocorrência pede confirmação')
  await context.close()
} finally {
  await browser.close()
}
