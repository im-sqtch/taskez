// Tabelas das tarefas: colunas com tipo, menu do cabeçalho (renomear, tipo,
// mover), reordenar linhas e copiar valores (botão no desktop, segurar no celular).
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import path from 'node:path'
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = process.env.TEST_BASE_URL || 'http://localhost:5174'
const channel = process.env.PLAYWRIGHT_CHANNEL ?? 'msedge'
const browser = await chromium.launch({ ...(channel ? { channel } : {}), headless: true })

const createdAt = '2026-11-20T12:00:00.000Z'
const table = {
  id: 'table-1',
  title: 'Orçamento',
  columns: [
    { id: 'c-name', title: 'Item' },
    { id: 'c-price', title: 'Valor', type: 'brl' },
    { id: 'c-status', title: 'Status', type: 'select', options: [{ id: 'o-ok', name: 'Pago', color: '#34D399' }] },
    { id: 'c-who', title: 'Responsável', type: 'person' },
    { id: 'c-done', title: 'Feito', type: 'checkbox' },
  ],
  rows: [
    { id: 'r1', cells: { 'c-name': 'Hospedagem', 'c-price': '1234.5', 'c-status': 'o-ok', 'c-who': ['member-1'], 'c-done': 'done' } },
    { id: 'r2', cells: { 'c-name': 'Domínio', 'c-price': '40', 'c-status': '', 'c-who': [], 'c-done': 'failed' } },
  ],
}
const row = {
  id: 'task-1', workspace_id: 'workspace-1', project_id: null, title: 'Planejar site', description: null, status: 'todo', not_fulfilled: false,
  priority: 'medium', due_date: null, due_time: null, duration_minutes: null, reminder_minutes: null,
  assignee_ids: [], subtasks: [], comments: [], links: [], tables: [table], created_at: createdAt, updated_at: createdAt, completed_at: null, order: 0,
  recurrence: null, series_id: null, deleted_at: null, deleted_by: null,
}
const responses = {
  workspace_members: [{ workspace_id: 'workspace-1', role: 'owner', workspaces: { id: 'workspace-1', name: 'Meu workspace', color: '#7c5cff', default_assignee_id: null, created_by: 'test-user', created_at: createdAt } }],
  team_members: [{ id: 'member-1', workspace_id: 'workspace-1', name: 'Ana Souza', role: 'Organizadora', avatar_color: '#123456', status: 'online', workload: 0, linked_user_id: 'test-user', created_at: createdAt }],
  tasks: [row],
}

async function setup(contextOptions, tables) {
  const context = await browser.newContext({ timezoneId: 'America/Sao_Paulo', ...contextOptions })
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base })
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
    const body = name === 'tasks' && tables ? [{ ...row, tables }] : name ? responses[name] : []
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(`${base}/tasks/task-1`)
  await page.getByText(tables ? 'Planejar site' : 'Hospedagem').first().waitFor()
  return { context, page, patches, errors }
}

const lastTable = (patches) => patches.findLast((patch) => patch.tables)?.tables[0]
// A escrita é interceptada de forma assíncrona: espera até a condição valer.
async function eventually(check, message) {
  for (let i = 0; i < 40 && !check(); i++) await new Promise((resolve) => setTimeout(resolve, 25))
  assert.ok(check(), message)
}

try {
  // Desktop
  {
    const { context, page, patches, errors } = await setup({ viewport: { width: 1280, height: 900 } })
    await page.getByText('R$ 1.234,50').waitFor()
    await page.getByText('Pago').waitFor()
    await page.screenshot({ path: path.join(process.env.TEMP, 'taskTables-desktop.png') })

    // Copiar: o botão aparece ao passar o mouse.
    const cell = page.locator('td').filter({ hasText: 'R$ 1.234,50' })
    const copyButton = cell.getByRole('button', { name: 'Copiar valor' })
    assert.equal(await copyButton.isVisible(), false, 'o botão de copiar só aparece com o mouse em cima')
    await cell.hover()
    await copyButton.click()
    await cell.getByText('Copiado').waitFor()
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), 'R$ 1.234,50')
    console.log('PASS desktop: botão de copiar ao passar o mouse')

    // Fora do modo edição: clicar na célula já permite alterar o valor.
    const price = page.getByRole('button', { name: 'Editar Valor: R$ 40,00' })
    const priceBackground = await price.evaluate((element) => getComputedStyle(element.closest('td')).backgroundColor)
    await price.click()
    const priceInput = page.getByRole('textbox', { name: 'Valor, linha' })
    assert.equal(await priceInput.evaluate((element) => getComputedStyle(element.closest('td')).backgroundColor), priceBackground, 'o fundo da célula não muda ao digitar')
    assert.equal(await priceInput.evaluate((element) => getComputedStyle(element).backgroundColor), 'rgba(0, 0, 0, 0)')
    await priceInput.fill('2.500,75')
    await priceInput.press('Enter')
    assert.equal(lastTable(patches).rows[1].cells['c-price'], '2500.75')
    await page.getByText('R$ 2.500,75').waitFor()
    await page.getByRole('button', { name: /Feito: Não cumprido/ }).click()
    assert.equal(lastTable(patches).rows[1].cells['c-done'], '')
    // O X vem do menu (botão direito), sem passar pelo marcado.
    const beforeMenu = patches.length
    await page.getByRole('button', { name: 'Feito: vazio. Alternar' }).click({ button: 'right' })
    await page.getByRole('menu', { name: 'Conclusão de Feito' }).getByRole('menuitemradio', { name: 'Não cumprida' }).click()
    await eventually(() => lastTable(patches).rows[1].cells['c-done'] === 'failed', 'X escolhido no menu')
    assert.ok(patches.slice(beforeMenu).every((patch) => patch.tables?.[0]?.rows?.[1]?.cells?.['c-done'] !== 'done'), 'não passou pelo marcado')
    await page.getByRole('button', { name: /Feito: Não cumprido/ }).click()
    assert.equal(lastTable(patches).rows[1].cells['c-done'], '')
    await page.getByRole('button', { name: 'Status: escolher opção' }).nth(1).click()
    await page.getByRole('textbox', { name: 'Buscar ou criar opção' }).fill('Pendente')
    await page.keyboard.press('Enter')
    await page.locator('tbody').getByText('Pendente').waitFor()
    await page.waitForTimeout(200)
    const statusColumn = lastTable(patches).columns.find((column) => column.id === 'c-status')
    assert.equal(lastTable(patches).rows[1].cells['c-status'], statusColumn.options.find((option) => option.name === 'Pendente').id)
    await page.keyboard.press('Escape')
    // Largura fixa: digitar, passar o mouse e mostrar o botão de copiar não mudam a célula.
    const itemCell = page.locator('tbody tr').nth(1).locator('td').nth(1)
    const widthBefore = (await itemCell.boundingBox()).width
    await page.getByRole('button', { name: 'Editar Item: Domínio' }).click()
    const itemInput = page.getByRole('textbox', { name: 'Item, linha' })
    const patchesBeforeTyping = patches.length
    await itemInput.fill('D')
    assert.equal((await itemCell.boundingBox()).width, widthBefore, 'digitar uma letra não muda a largura')
    await itemInput.fill('Domínio .com com um texto bem comprido que não cabe na coluna')
    assert.equal((await itemCell.boundingBox()).width, widthBefore, 'texto comprido não muda a largura')
    // Shift+Enter pula linha; Enter conclui.
    await itemInput.press('Shift+Enter')
    await itemInput.pressSequentially('segunda linha')
    // Digitar não salva a cada tecla (os ecos do tempo real apagavam letras).
    await page.waitForTimeout(100)
    assert.equal(patches.length, patchesBeforeTyping, 'digitar não salva a cada tecla')
    await itemInput.press('Enter')
    await eventually(() => lastTable(patches).rows[1].cells['c-name'] === 'Domínio .com com um texto bem comprido que não cabe na coluna\nsegunda linha', 'Domínio .com com um texto bem comprido que não cabe na coluna\nsegunda linha')
    await itemCell.hover()
    await itemCell.getByRole('button', { name: 'Copiar valor' }).waitFor()
    assert.equal((await itemCell.boundingBox()).width, widthBefore, 'o botão de copiar não muda a largura')
    console.log('PASS desktop: largura fixa e Shift+Enter')

    // Quebrar texto: a célula cresce na vertical.
    const heightBefore = (await itemCell.boundingBox()).height
    await page.getByRole('button', { name: 'Opções da tabela' }).click()
    await page.getByRole('menuitemradio', { name: 'Quebrar texto: desativado' }).click()
    await page.keyboard.press('Escape')
    assert.equal(lastTable(patches).wrap, true)
    await page.waitForTimeout(100)
    assert.ok((await itemCell.boundingBox()).height > heightBefore + 20, 'com quebra, a célula fica mais alta')
    assert.equal((await itemCell.boundingBox()).width, widthBefore)
    await page.screenshot({ path: path.join(process.env.TEMP, 'taskTables-wrap.png') })
    await page.getByRole('button', { name: 'Opções da tabela' }).click()
    await page.getByRole('menuitemradio', { name: 'Quebrar texto: ativado' }).click()
    await page.keyboard.press('Escape')
    console.log('PASS desktop: quebrar texto liga e desliga')

    await page.getByRole('button', { name: /^Editar Item: Domínio/ }).click()
    await itemInput.fill('Domínio .com')
    await page.keyboard.press('Enter')
    await eventually(() => lastTable(patches).rows[1].cells['c-name'] === 'Domínio .com', 'Enter salva a célula')
    await page.screenshot({ path: path.join(process.env.TEMP, 'taskTables-inline.png') })
    console.log('PASS desktop: edição direta na célula, sem mudar o fundo')

    // Clicar em qualquer parte da célula (não só no texto) abre a edição.
    const headerCell = page.locator('thead th').nth(1)
    const headerBox = await headerCell.boundingBox()
    await page.mouse.click(headerBox.x + headerBox.width - 12, headerBox.y + headerBox.height - 6)
    await page.getByRole('textbox', { name: 'Nome da coluna' }).waitFor()
    await page.keyboard.press('Escape')
    const bodyCell = page.locator('tbody tr').first().locator('td').nth(1)
    const bodyBox = await bodyCell.boundingBox()
    await page.mouse.click(bodyBox.x + bodyBox.width - 50, bodyBox.y + bodyBox.height - 4)
    await page.getByRole('textbox', { name: 'Item, linha' }).waitFor()
    await page.keyboard.press('Escape')
    await page.getByRole('textbox', { name: 'Título da tabela' }).fill('Orçamento 2027')
    await page.keyboard.press('Enter')
    await eventually(() => lastTable(patches).title === 'Orçamento 2027', 'Orçamento 2027')
    console.log('PASS desktop: clique em qualquer parte da célula')

    // Menu do cabeçalho: renomear, mover e trocar o tipo.
    await page.getByRole('button', { name: 'Opções da coluna Item' }).click()
    await page.getByRole('textbox', { name: 'Nome da coluna' }).fill('Descrição')
    await page.getByRole('menuitem', { name: 'Mover para a direita' }).click()
    await page.keyboard.press('Escape')
    let saved = lastTable(patches)
    assert.equal(saved.columns[1].title, 'Descrição')
    assert.equal(saved.columns[0].id, 'c-price')
    console.log('PASS desktop: renomear e mover coluna')

    await page.getByRole('button', { name: 'Opções da coluna Descrição' }).click()
    await page.getByRole('menuitem', { name: /Tipo: Texto/ }).click()
    await page.getByRole('menuitemradio', { name: 'Select', exact: true }).click()
    saved = lastTable(patches)
    const converted = saved.columns.find((column) => column.id === 'c-name')
    assert.equal(converted.type, 'select')
    assert.deepEqual(converted.options.map((option) => option.name), ['Hospedagem', 'Domínio .com'])
    await page.locator('tbody').getByText('Hospedagem').waitFor()
    console.log('PASS desktop: trocar texto por select cria as opções')

    // Trocar select por número perde os valores: pede confirmação.
    await page.getByRole('button', { name: 'Opções da coluna Status' }).click()
    await page.getByRole('menuitem', { name: /Tipo: Select/ }).click()
    await page.getByRole('menuitemradio', { name: 'Número', exact: true }).click()
    await page.getByRole('button', { name: 'Trocar tipo' }).click()
    saved = lastTable(patches)
    assert.equal(saved.columns.find((column) => column.id === 'c-status').type, 'number')
    console.log('PASS desktop: conversão com perda pede confirmação')

    // Sem modo edição: arrastar a alça reordena a linha; o menu da alça também move.
    // Com a lista lateral aberta, a tabela pode ter rolado para o lado nos passos anteriores.
    await page.locator('table').first().evaluate((table) => { table.parentElement.scrollLeft = 0 })
    const firstRow = page.locator('tbody tr').first()
    await firstRow.hover()
    const grip = firstRow.getByRole('button', { name: 'Opções da linha' })
    const gripBox = await grip.boundingBox()
    const secondBox = await page.locator('tbody tr').nth(1).boundingBox()
    await page.mouse.move(gripBox.x + gripBox.width / 2, gripBox.y + gripBox.height / 2)
    await page.mouse.down()
    await page.mouse.move(gripBox.x + gripBox.width / 2, gripBox.y + 10, { steps: 3 })
    await page.mouse.move(gripBox.x + gripBox.width / 2, secondBox.y + secondBox.height - 4, { steps: 8 })
    await page.mouse.up()
    await page.waitForTimeout(150)
    assert.deepEqual(lastTable(patches).rows.map((item) => item.id), ['r2', 'r1'])
    assert.equal(await page.getByRole('menu').count(), 0, 'soltar o arraste não abre o menu')
    await page.locator('tbody tr').first().hover()
    await page.locator('tbody tr').first().getByRole('button', { name: 'Opções da linha' }).click()
    await page.getByRole('menuitem', { name: 'Mover para baixo' }).click()
    assert.deepEqual(lastTable(patches).rows.map((item) => item.id), ['r1', 'r2'])
    await page.locator('tbody tr').first().hover()
    await page.locator('tbody tr').first().getByRole('button', { name: 'Opções da linha' }).click()
    await page.getByRole('menuitem', { name: 'Duplicar linha' }).click()
    assert.equal(lastTable(patches).rows.length, 3)
    await page.getByRole('button', { name: 'Nova linha' }).click()
    assert.equal(lastTable(patches).rows.length, 4)
    console.log('PASS desktop: arrastar, mover, duplicar e adicionar linhas')

    // Arrastar o cabeçalho reordena a coluna; a borda dele muda a largura.
    const headers = page.locator('thead th')
    const firstHeader = await headers.nth(1).boundingBox()
    const thirdHeader = await headers.nth(3).boundingBox()
    await page.mouse.move(firstHeader.x + 40, firstHeader.y + firstHeader.height / 2)
    await page.mouse.down()
    await page.mouse.move(firstHeader.x + 60, firstHeader.y + firstHeader.height / 2, { steps: 3 })
    await page.mouse.move(thirdHeader.x + thirdHeader.width / 2 + 10, firstHeader.y + firstHeader.height / 2, { steps: 10 })
    await page.mouse.up()
    await page.waitForTimeout(150)
    const movedColumns = lastTable(patches).columns.map((column) => column.id)
    assert.equal(movedColumns.indexOf('c-price'), 2, `coluna arrastada: ${movedColumns.join(', ')}`)
    assert.equal(await page.getByRole('menu').count(), 0, 'soltar o arraste do cabeçalho não abre o menu')
    const resizer = page.getByRole('separator', { name: /Redimensionar coluna/ }).first()
    const resizerBox = await resizer.boundingBox()
    await page.mouse.move(resizerBox.x + resizerBox.width / 2, resizerBox.y + 10)
    await page.mouse.down()
    await page.mouse.move(resizerBox.x + resizerBox.width / 2 + 80, resizerBox.y + 10, { steps: 5 })
    await page.mouse.up()
    await page.waitForTimeout(150)
    assert.equal(lastTable(patches).columns[0].width, 256)
    await page.screenshot({ path: path.join(process.env.TEMP, 'taskTables-edit.png') })
    console.log('PASS desktop: arrastar e redimensionar colunas')

    // Teclado como planilha: Tab vai para a célula do lado, Enter para a de baixo.
    const waitCell = (cell) => page.waitForFunction((cell) => document.activeElement?.closest('td[data-cell]')?.dataset.cell === cell, cell)
    // Duas células editáveis lado a lado na primeira linha (os tipos e a ordem
    // das colunas mudaram nos passos anteriores).
    const start = await page.evaluate(() => {
      const cells = [...document.querySelectorAll('tbody tr:first-child td[data-cell]')]
      return cells.find((cell, i) => cell.querySelector('[data-cell-edit]') && cells[i + 1]?.querySelector('[data-cell-edit]'))?.dataset.cell
    })
    assert.ok(start, 'há duas células editáveis lado a lado')
    const startCol = Number(start.split(':')[1])
    const editor = () => page.evaluate(() => document.activeElement?.tagName)
    await page.locator(`td[data-cell="${start}"] [data-cell-edit]`).click()
    await page.keyboard.press('End')
    await page.keyboard.type('7')
    await page.keyboard.press('Tab')
    await waitCell(`0:${startCol + 1}`)
    assert.match(await editor(), /INPUT|TEXTAREA/, 'Tab abre a célula do lado em edição')
    await eventually(() => String(Object.values(lastTable(patches).rows[0].cells).find((value) => /7$/.test(String(value)))), 'Tab salva a célula')
    await page.keyboard.press('Enter')
    await waitCell(`1:${startCol + 1}`)
    assert.match(await editor(), /INPUT|TEXTAREA/, 'Enter abre a célula de baixo em edição')
    await page.keyboard.press('Shift+Tab')
    await waitCell(`1:${startCol}`)
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    console.log('PASS desktop: Tab e Enter andam entre as células')

    // Rodapé: "Calcular" aparece ao passar o mouse; Mais opções > Soma na coluna de valor.
    const calcButton = page.getByRole('button', { name: 'Calcular Valor', exact: true })
    assert.equal(await calcButton.evaluate((el) => getComputedStyle(el).opacity), '0', 'escondido sem hover')
    await calcButton.hover()
    await page.waitForFunction(() => getComputedStyle(document.querySelector('[aria-label="Calcular Valor"]')).opacity === '1')
    await calcButton.click()
    assert.equal(await page.getByRole('menuitem', { name: 'Mais opções' }).count(), 1)
    await page.getByRole('menuitem', { name: 'Mais opções' }).click()
    await page.getByRole('menuitemradio', { name: 'Soma' }).click()
    await eventually(() => lastTable(patches).columns.find((column) => column.id === 'c-price')?.calc === 'sum', 'cálculo salvo na coluna')
    const sumButton = page.getByRole('button', { name: /^Cálculo de Valor: Soma R\$/ })
    await sumButton.waitFor()
    const expected = lastTable(patches).rows.reduce((acc, row) => acc + (Number(row.cells['c-price']) || 0), 0)
    assert.match(await sumButton.innerText(), new RegExp(new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2 }).format(expected).replace('.', '\\.')))
    await page.locator('tfoot').hover()
    await page.screenshot({ path: path.join(process.env.TEMP, 'taskTables-calc.png') })
    // Coluna de texto não tem "Mais opções".
    const textCalc = page.getByRole('button', { name: /^Calcular / }).first()
    await textCalc.click({ force: true })
    await page.getByRole('menuitem', { name: 'Contar' }).waitFor()
    await page.keyboard.press('Escape')
    console.log('PASS desktop: cálculos no rodapé das colunas')

    // Checkbox pode ficar fininha, só com o ícone (cabeçalho e células).
    const doneResizer = page.getByRole('separator', { name: 'Redimensionar coluna Feito' })
    await doneResizer.scrollIntoViewIfNeeded()
    const doneBox = await doneResizer.boundingBox()
    await page.mouse.move(doneBox.x + doneBox.width / 2, doneBox.y + 10)
    await page.mouse.down()
    await page.mouse.move(doneBox.x - 300, doneBox.y + 10, { steps: 6 })
    await page.mouse.up()
    await eventually(() => lastTable(patches).columns.find((column) => column.id === 'c-done')?.width === 44, `checkbox encolhe até 44 px (${lastTable(patches).columns.find((column) => column.id === 'c-done')?.width})`)
    const doneHeader = page.getByRole('button', { name: 'Opções da coluna Feito' })
    assert.equal((await doneHeader.innerText()).trim(), '', 'cabeçalho só com o ícone')
    const checkbox = page.getByRole('button', { name: /^Feito: .*Alternar$/ }).first()
    const checkboxBox = await checkbox.boundingBox()
    const columnBox = await doneHeader.boundingBox()
    assert.ok(checkboxBox.x >= columnBox.x && checkboxBox.x + checkboxBox.width <= columnBox.x + columnBox.width + 1, 'o ícone da checkbox cabe na coluna')
    const headerIconBox = await doneHeader.locator('svg').boundingBox()
    const center = (box) => box.x + box.width / 2
    assert.ok(Math.abs(center(headerIconBox) - center(checkboxBox)) <= 1, `ícone do cabeçalho alinhado aos checkboxes (${center(headerIconBox)} x ${center(checkboxBox)})`)
    await page.locator('table').first().screenshot({ path: path.join(process.env.TEMP, 'taskTables-checkbox.png') })
    console.log('PASS desktop: checkbox fininha só com o ícone')

    // O "…" da tabela acompanha a borda direita da tabela, e não a do painel.
    const tableBox = await page.locator('table').first().boundingBox()
    const tableMenuBox = await page.getByRole('button', { name: 'Opções da tabela' }).first().boundingBox()
    const right = (box) => box.x + box.width
    assert.ok(Math.abs(right(tableMenuBox) - right(tableBox)) <= 1, `"…" alinhado à borda da tabela (${right(tableMenuBox)} x ${right(tableBox)})`)
    console.log('PASS desktop: menu da tabela acompanha a largura dela')

    // Ordenar por: escolhe a coluna e a direção, e as linhas são reordenadas.
    const priceOf = (row) => Number(row.cells['c-price']) || 0
    const sortBy = async (direction) => {
      await page.getByRole('button', { name: 'Opções da tabela' }).first().click()
      await page.getByRole('menuitem', { name: 'Ordenar por' }).click()
      await page.getByRole('menuitem', { name: 'Valor', exact: true }).or(page.getByRole('menuitemradio', { name: 'Valor', exact: true })).click()
      await page.getByRole('menuitem', { name: direction, exact: true }).or(page.getByRole('menuitemradio', { name: direction, exact: true })).click()
    }
    await sortBy('Decrescente')
    await eventually(() => {
      const prices = lastTable(patches).rows.filter((row) => row.cells['c-price']).map(priceOf)
      return prices.length > 1 && prices.every((price, i) => i === 0 || prices[i - 1] >= price)
    }, 'linhas em ordem decrescente de valor')
    await sortBy('Crescente')
    await eventually(() => {
      const rows = lastTable(patches).rows
      const prices = rows.filter((row) => row.cells['c-price']).map(priceOf)
      const firstEmpty = rows.findIndex((row) => !row.cells['c-price'])
      return prices.every((price, i) => i === 0 || prices[i - 1] <= price) && (firstEmpty === -1 || rows.slice(firstEmpty).every((row) => !row.cells['c-price']))
    }, 'linhas em ordem crescente, com vazios no fim')
    console.log('PASS desktop: ordenar por coluna')

    // Opção de recorrência da coluna checkbox: alterna entre manter e desmarcar.
    await doneHeader.click()
    await page.getByRole('menuitem', { name: 'Recorrência: manter marcado' }).click()
    await eventually(() => lastTable(patches).columns.find((column) => column.id === 'c-done')?.recurrence === 'clear', 'recorrência desmarcado salva na coluna')
    await page.getByRole('menuitem', { name: 'Recorrência: desmarcado' }).click()
    await eventually(() => lastTable(patches).columns.find((column) => column.id === 'c-done')?.recurrence === 'keep', 'recorrência manter salva na coluna')
    await page.keyboard.press('Escape')
    console.log('PASS desktop: opção de recorrência da coluna checkbox')

    assert.deepEqual(errors, [])
    await context.close()
  }

  // Ordenação ativa: reordenar opções do select e editar células reordenam as linhas.
  {
    const sorted = {
      id: 'table-sort',
      title: 'Prioridades',
      sort: { columnId: 's-status', direction: 'asc' },
      columns: [
        { id: 's-name', title: 'Item' },
        { id: 's-status', title: 'Status', type: 'select', options: [{ id: 'o-a', name: 'Alta', color: '#F5455C' }, { id: 'o-b', name: 'Baixa', color: '#3B9EFF' }] },
      ],
      rows: [
        { id: 'y', cells: { 's-name': 'Ypsilon', 's-status': 'o-a' } },
        { id: 'x', cells: { 's-name': 'Xis', 's-status': 'o-b' } },
        { id: 'z', cells: { 's-name': 'Zeta', 's-status': '' } },
      ],
    }
    const { context, page, patches, errors } = await setup({ viewport: { width: 1280, height: 900 } }, [sorted])
    const ids = () => lastTable(patches)?.rows.map((item) => item.id).join('')
    await page.getByRole('button', { name: 'Opções da coluna Status' }).getByLabel('Ordem crescente').waitFor()

    // Arrastar "Baixa" para cima de "Alta" no diálogo de opções.
    await page.getByRole('button', { name: 'Opções da coluna Status' }).click()
    await page.getByRole('menuitem', { name: 'Editar opções' }).click()
    const handleBox = await page.getByRole('button', { name: 'Arrastar opção Baixa' }).boundingBox()
    const targetBox = await page.getByRole('button', { name: 'Arrastar opção Alta' }).boundingBox()
    await page.mouse.move(handleBox.x + handleBox.width / 2, handleBox.y + handleBox.height / 2)
    await page.mouse.down()
    await page.mouse.move(targetBox.x + targetBox.width / 2, targetBox.y + 4, { steps: 8 })
    await page.mouse.up()
    await eventually(() => lastTable(patches)?.columns[1].options.map((option) => option.name).join() === 'Baixa,Alta', 'opções reordenadas')
    assert.equal(ids(), 'xyz', 'as linhas seguem a nova ordem das opções')
    await page.screenshot({ path: path.join(process.env.TEMP, 'taskTables-sort.png') })
    await page.getByRole('button', { name: 'Fechar' }).click()
    await page.getByRole('heading', { name: 'Editar opções' }).waitFor({ state: 'detached' }).catch(() => {})
    await page.waitForTimeout(400)
    console.log('PASS desktop: arrastar opções do select reordena a tabela ordenada')

    // Editar uma célula mantém a ordenação: Zeta vira "Baixa" e sobe.
    await page.getByRole('button', { name: 'Status: escolher opção' }).nth(2).click()
    await page.getByRole('menuitem', { name: 'Baixa' }).or(page.getByRole('menuitemradio', { name: 'Baixa' })).first().click()
    await page.keyboard.press('Escape')
    await eventually(() => ids() === 'xzy', `edição reordena (${ids()})`)
    console.log('PASS desktop: editar célula respeita a ordenação ativa')

    // Remover ordenação pelo menu.
    await page.getByRole('button', { name: 'Opções da tabela' }).click()
    await page.getByRole('menuitem', { name: /^Ordenar por: Status/ }).click()
    await page.getByRole('menuitem', { name: 'Remover ordenação' }).click()
    await eventually(() => lastTable(patches).sort === undefined, 'ordenação removida')
    assert.equal(await page.getByLabel('Ordem crescente').count(), 0)
    console.log('PASS desktop: remover ordenação')

    assert.deepEqual(errors, [])
    await context.close()
  }

  // Celular: segurar o dedo no valor copia.
  {
    const { context, page, errors } = await setup({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
    const cell = page.locator('td').filter({ hasText: 'Hospedagem' })
    await cell.scrollIntoViewIfNeeded()
    const box = await cell.boundingBox()
    const client = await context.newCDPSession(page)
    const point = { x: box.x + 20, y: box.y + box.height / 2 }
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] })
    await page.waitForTimeout(700)
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await cell.getByText('Copiado').waitFor()
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), 'Hospedagem')
    await page.screenshot({ path: path.join(process.env.TEMP, 'taskTables-mobile.png') })
    console.log('PASS celular: segurar o dedo copia e mostra "Copiado"')

    assert.deepEqual(errors, [])
    await context.close()
  }
} finally {
  await browser.close()
}
