// Links nos textos: URLs na descrição e nos comentários viram links clicáveis,
// o editor lista os links encontrados com o botão de dar nome, e a coluna Link
// das tabelas também aceita nome.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import path from 'node:path'
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = process.env.TEST_BASE_URL || 'http://localhost:5174'
const channel = process.env.PLAYWRIGHT_CHANNEL ?? 'msedge'
const browser = await chromium.launch({ ...(channel ? { channel } : {}), headless: true })
const shots = process.env.LINK_SHOTS

const createdAt = '2026-11-20T12:00:00.000Z'
const table = {
  id: 'table-1',
  title: 'Referências',
  columns: [
    { id: 'c-name', title: 'Item' },
    { id: 'c-link', title: 'Endereço', type: 'link' },
  ],
  rows: [
    { id: 'r1', cells: { 'c-name': 'Site', 'c-link': 'https://exemplo.com/site' } },
    { id: 'r2', cells: { 'c-name': 'Figma', 'c-link': '[Protótipo](https://figma.com/p)' } },
  ],
}
const row = {
  id: 'task-1', workspace_id: 'workspace-1', project_id: null, title: 'Planejar site',
  description: 'Briefing em https://exemplo.com/briefing. Contrato: [Contrato assinado](https://docs.com/contrato)',
  status: 'todo', not_fulfilled: false,
  priority: 'medium', due_date: null, due_time: null, duration_minutes: null, reminder_minutes: null,
  assignee_ids: [], subtasks: [], links: [], tables: [table], created_at: createdAt, updated_at: createdAt, completed_at: null, order: 0,
  comments: [{ id: 'c1', authorId: 'test-user', text: 'Olhei www.referencia.com.br, ficou bom', createdAt }],
  recurrence: null, series_id: null, deleted_at: null, deleted_by: null,
}
const responses = {
  workspace_members: [{ workspace_id: 'workspace-1', role: 'owner', workspaces: { id: 'workspace-1', name: 'Meu workspace', color: '#7c5cff', default_assignee_id: null, created_by: 'test-user', created_at: createdAt } }],
  team_members: [{ id: 'member-1', workspace_id: 'workspace-1', name: 'Ana Souza', role: 'Organizadora', avatar_color: '#123456', status: 'online', workload: 0, linked_user_id: 'test-user', created_at: createdAt }],
  tasks: [row],
}

async function setup(contextOptions) {
  const context = await browser.newContext({ timezoneId: 'America/Sao_Paulo', ...contextOptions })
  await context.route('**/src/store/authStore.ts*', (route) => route.fulfill({
    contentType: 'application/javascript',
    body: `const user = { id: 'test-user', name: 'Ana Souza', email: 'test@example.com', avatarColor: '#123456' };
      const state = { currentUserId: user.id, profile: user, authReady: true, hasHydrated: true, hasSeenOnboarding: true, currentUser: () => user };
      export const useAuthStore = (selector) => selector(state);
      useAuthStore.getState = () => state;`,
  }))
  const patches = []
  await context.route('**/*.supabase.co/**', (route) => {
    const request = route.request()
    if (request.method() === 'PATCH' && request.url().includes('/rest/v1/tasks')) patches.push(request.postDataJSON())
    const name = Object.keys(responses).find((item) => request.url().includes(`/rest/v1/${item}`))
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(name ? responses[name] : []) })
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(`${base}/tasks/task-1`)
  await page.getByText('Briefing em').first().waitFor()
  return { context, page, patches, errors }
}

async function eventually(check, message) {
  for (let i = 0; i < 40 && !check(); i++) await new Promise((resolve) => setTimeout(resolve, 25))
  assert.ok(check(), message)
}

try {
  for (const [name, options] of [['desktop', { viewport: { width: 1366, height: 820 } }], ['celular', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }]]) {
    const { context, page, patches, errors } = await setup(options)

    // Descrição: URL solta e link com nome viram <a> que abrem em outra aba.
    const bare = page.getByRole('link', { name: 'https://exemplo.com/briefing' })
    assert.equal(await bare.getAttribute('href'), 'https://exemplo.com/briefing')
    assert.equal(await bare.getAttribute('target'), '_blank')
    const named = page.getByRole('link', { name: 'Contrato assinado' })
    assert.equal(await named.getAttribute('href'), 'https://docs.com/contrato')
    assert.equal(await page.getByText('[Contrato assinado]').count(), 0, 'o formato [nome](url) não aparece na tela')
    // Comentário com www. vira https.
    assert.equal(await page.getByRole('link', { name: 'www.referencia.com.br' }).getAttribute('href'), 'https://www.referencia.com.br')
    // Coluna Link: mostra o nome quando há.
    await page.getByRole('button', { name: 'Editar Endereço: https://figma.com/p' }).getByText('Protótipo').waitFor()
    if (shots) await page.screenshot({ path: path.join(shots, `links-${name}-detalhe.png`), fullPage: true })
    console.log(`PASS ${name}: links clicáveis na descrição, no comentário e na tabela`)

    // Dar nome a um link na coluna Link.
    await page.getByRole('button', { name: 'Dar nome ao link' }).click()
    const nameInput = page.getByRole('textbox', { name: 'Nome do link, Endereço' })
    await nameInput.fill('Site oficial')
    await nameInput.press('Enter')
    await eventually(() => patches.findLast((patch) => patch.tables)?.tables[0].rows[0].cells['c-link'] === '[Site oficial](https://exemplo.com/site)', 'nome salvo na célula')
    console.log(`PASS ${name}: renomear link da tabela`)

    // Editor: lista os links do texto e permite renomear.
    await page.getByRole('button', { name: 'Ações da tarefa' }).click()
    await page.getByRole('menuitem', { name: 'Editar tarefa' }).click()
    const detected = page.locator('[data-detected-links]')
    await detected.getByText('2 links no texto').waitFor()
    await detected.getByRole('button', { name: 'Dar nome ao link' }).click()
    const input = detected.getByRole('textbox', { name: 'Nome do link' })
    await input.fill('Briefing do cliente')
    if (shots) await page.screenshot({ path: path.join(shots, `links-${name}-editor.png`) })
    await input.press('Enter')
    await detected.getByRole('link', { name: /Briefing do cliente/ }).waitFor()
    // Tirar o nome do outro link.
    await detected.getByRole('button', { name: 'Renomear link Contrato assinado' }).click()
    await detected.getByRole('textbox', { name: 'Nome do link' }).fill('')
    await detected.getByRole('button', { name: 'Salvar nome do link' }).click()
    const description = page.getByRole('textbox').filter({ hasText: 'Briefing em' })
    assert.equal(await description.inputValue(), 'Briefing em [Briefing do cliente](https://exemplo.com/briefing). Contrato: https://docs.com/contrato')
    if (shots) await page.screenshot({ path: path.join(shots, `links-${name}-editor-renomeado.png`) })
    await page.getByRole('button', { name: 'Salvar alterações' }).click()
    await eventually(() => patches.some((patch) => patch.description?.includes('[Briefing do cliente](https://exemplo.com/briefing)')), 'descrição salva com o nome')
    await page.getByRole('link', { name: 'Briefing do cliente', exact: true }).first().waitFor()
    console.log(`PASS ${name}: renomear link no editor de descrição`)

    assert.deepEqual(errors, [])
    await context.close()
  }
} finally {
  await browser.close()
}
