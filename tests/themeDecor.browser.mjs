// Decoração do tema game por paleta: Floresta, Floresta à noite, Masmorra, Oceano, Moonlight e Espaço sideral com
// animações presas à paisagem do fundo e enfeites (TEMAS.md); com "reduzir movimento", tudo parado;
// nas demais paletas, nada de decoração. Com DECOR_SHOTS=pasta, salva prints.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { join } from 'node:path'
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = process.env.TEST_BASE_URL || 'http://localhost:5174'
const channel = process.env.PLAYWRIGHT_CHANNEL ?? 'msedge'
const shots = process.env.DECOR_SHOTS
const browser = await chromium.launch({ ...(channel ? { channel } : {}), headless: true })

const createdAt = '2026-11-20T12:00:00.000Z'
const today = new Date().toISOString().slice(0, 10)
const task = (id, title) => ({ id, workspace_id: 'workspace-1', project_id: null, title, description: null, status: 'todo', not_fulfilled: false, priority: 'medium', due_date: `${today}T00:00:00.000Z`, assignee_ids: [], subtasks: [], comments: [], links: [], created_at: createdAt, updated_at: createdAt, completed_at: null, order: 0, recurrence: null, series_id: null, deleted_at: null, deleted_by: null })
const responses = {
  workspace_members: [{ workspace_id: 'workspace-1', role: 'owner', workspaces: { id: 'workspace-1', name: 'Meu workspace', color: '#7c5cff', default_assignee_id: null, created_by: 'test-user', created_at: createdAt } }],
  team_members: [{ id: 'member-1', workspace_id: 'workspace-1', name: 'Teste', role: 'Organizador', avatar_color: '#123456', avatar_url: null, status: 'online', workload: 0, linked_user_id: 'test-user', created_at: createdAt }],
  tasks: ['Revisar proposta', 'Responder e-mails', 'Planejar a semana', 'Comprar café', 'Ligar para o banco', 'Organizar arquivos', 'Treino', 'Ler capítulo 3'].map((title, index) => task(`t${index}`, title)),
}

async function open({ palette, viewport, reducedMotion = 'no-preference', path = '/tasks', effects = true, veil = null }) {
  const context = await browser.newContext({ viewport, reducedMotion })
  await context.route('**/src/store/authStore.ts*', (route) => route.fulfill({
    contentType: 'application/javascript',
    body: `import { create } from '/node_modules/.vite/deps/zustand.js';
      const user = { id: 'test-user', name: 'Teste Silva', email: 'test@example.com', avatarColor: '#123456', usageMode: 'personal', timezone: 'UTC-3' };
      export const useAuthStore = create((set, get) => ({ currentUserId: user.id, profile: user, authReady: true, hasHydrated: true,
        hasSeenOnboarding: true, currentUser: () => get().profile, updateProfile: async () => {} }));`,
  }))
  await context.route('**/*.supabase.co/**', (route) => {
    const request = route.request()
    const url = request.url()
    const json = (body) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })
    if (url.includes('/functions/v1/')) return json({})
    if (url.includes('/rest/v1/game_profiles')) {
      return json([{ enabled: true, xp: 120, sound_enabled: false, avatar: 'broto', companion_auto: false, palette, theme_effects: effects, theme_background: true, bg_veil: veil }])
    }
    const table = Object.keys(responses).find((name) => url.includes(`/rest/v1/${name}`))
    return json(table && request.method() === 'GET' ? responses[table] : [])
  })
  await context.addInitScript(() => localStorage.setItem('taskez-theme', JSON.stringify({ state: { theme: 'game' }, version: 0 })))
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(`${base}${path}`)
  if (path === '/tasks') await page.getByText('Revisar proposta').first().waitFor()
  else await page.waitForLoadState('networkidle')
  return { context, page, errors }
}

try {
  for (const [name, viewport] of [['desktop', { width: 1366, height: 820 }], ['celular', { width: 390, height: 844 }]]) {
    const { context, page, errors } = await open({ palette: 'night_forest', viewport })
    await page.locator('[data-decor-owl]').first().waitFor({ state: 'attached' })
    assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-theme-decor')), 'night_forest')
    await page.locator('[data-app-bg] > [data-night-forest-scene]').waitFor({ state: 'attached' })
    assert.equal(await page.locator('[data-firefly]').count(), 6, 'vaga-lumes nas árvores da paisagem')
    assert.equal(await page.locator('[data-star]').count(), 26, 'estrelas piscando')
    assert.equal(await page.locator('[data-ember]').count(), 14, 'faíscas da fogueira')
    assert.equal(await page.locator('[data-decor-owl]:visible').count(), 1, 'uma coruja na tela')
    const background = await page.locator('[data-app-bg]').evaluate((element) => getComputedStyle(element).backgroundImage)
    assert.match(background, name === 'desktop' ? /night_forest-wide\.jpg/ : /night_forest-tall\.jpg/)
    if (shots) {
      await page.waitForTimeout(1500)
      await page.screenshot({ path: join(shots, `floresta-noite-${name}.png`) })
    }
    assert.deepEqual(errors, [])
    console.log(`PASS Floresta à noite no ${name}: paisagem, estrelas, fogueira, vaga-lumes e coruja`)
    await context.close()
  }
  {
    const { context, page, errors } = await open({ palette: 'night_forest', viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
    await page.locator('[data-decor-owl]').first().waitFor({ state: 'attached' })
    assert.equal(await page.locator('[data-firefly]').count(), 0, 'sem vaga-lumes com reduzir movimento')
    assert.equal(await page.locator('.decor-blink').count(), 0, 'coruja parada')
    assert.equal(await page.locator('[data-star], [data-ember], [data-shooting-star], [data-fire]').count(), 0, 'céu e fogueira parados')
    assert.deepEqual(errors, [])
    console.log('PASS Floresta à noite com reduzir movimento: tudo parado')
    await context.close()
  }
  for (const [name, viewport] of [['desktop', { width: 1366, height: 820 }], ['celular', { width: 390, height: 844 }]]) {
    const { context, page, errors } = await open({ palette: 'dungeon', viewport })
    const scene = page.locator('[data-app-bg] > [data-dungeon-scene]')
    await scene.waitFor({ state: 'attached' })
    assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-theme-decor')), 'dungeon')
    assert.equal(await page.locator('[data-crystal]').count(), name === 'desktop' ? 8 : 6, 'cristais brilhando na paisagem')
    assert.equal(await page.locator('[data-mote]').count(), 18, 'poeira no feixe de luz')
    assert.equal(await page.locator('[data-glint]').count(), 8, 'brilhos na fonte')
    assert.equal(await page.locator('[data-dungeon-ornaments]').count(), 1, 'teia, hera e cristais')
    const background = await page.locator('[data-app-bg]').evaluate((element) => getComputedStyle(element).backgroundImage)
    assert.match(background, name === 'desktop' ? /dungeon-wide\.jpg/ : /dungeon-tall\.jpg/)
    assert.equal(await scene.evaluate((element) => getComputedStyle(element).pointerEvents), 'none')
    assert.deepEqual(errors, [])
    console.log(`PASS Masmorra no ${name}: paisagem, feixe de luz, cristais e enfeites`)
    await context.close()
  }
  {
    const { context, page, errors } = await open({ palette: 'dungeon', viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
    await page.locator('[data-dungeon-scene]').waitFor({ state: 'attached' })
    assert.equal(await page.locator('[data-crystal], [data-mote], [data-glint], [data-bat], .decor-beam, .decor-vine, .decor-glow').count(), 0, 'masmorra parada')
    assert.deepEqual(errors, [])
    console.log('PASS Masmorra com reduzir movimento: só a luz do teto, parada')
    await context.close()
  }
  for (const [name, viewport] of [['desktop', { width: 1366, height: 820 }], ['celular', { width: 390, height: 844 }]]) {
    const { context, page, errors } = await open({ palette: 'ocean', viewport })
    const scene = page.locator('[data-app-bg] > [data-ocean-scene]')
    await scene.waitFor({ state: 'attached' })
    assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-theme-decor')), 'ocean')
    assert.equal(await page.locator('[data-glint]').count(), 14, 'reflexo da lua no mar')
    assert.equal(await page.locator('[data-foam]').count(), 12, 'espuma das ondas')
    assert.equal(await page.locator('[data-sparkle]').count(), 16, 'brilhos na areia')
    assert.equal(await page.locator('[data-star]').count(), 18, 'estrelas')
    assert.equal(await page.locator('[data-ocean-ornaments]').count(), 1, 'cipó, coqueiro, conchas e estrela-do-mar')
    const background = await page.locator('[data-app-bg]').evaluate((element) => getComputedStyle(element).backgroundImage)
    assert.match(background, name === 'desktop' ? /ocean-wide\.jpg/ : /ocean-tall\.jpg/)
    assert.equal(await scene.evaluate((element) => getComputedStyle(element).pointerEvents), 'none')
    assert.deepEqual(errors, [])
    console.log(`PASS Oceano no ${name}: praia, lua, ondas e enfeites`)
    await context.close()
  }
  {
    const { context, page, errors } = await open({ palette: 'ocean', viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
    await page.locator('[data-ocean-scene]').waitFor({ state: 'attached' })
    assert.equal(await page.locator('[data-glint], [data-foam], [data-sparkle], [data-star], [data-sea-glow], [data-shooting-star], .decor-vine, .decor-plant').count(), 0, 'praia parada')
    assert.deepEqual(errors, [])
    console.log('PASS Oceano com reduzir movimento: só o brilho da lua, parado')
    await context.close()
  }
  for (const [name, viewport] of [['desktop', { width: 1366, height: 820 }], ['celular', { width: 390, height: 844 }]]) {
    const { context, page, errors } = await open({ palette: 'moonlight', viewport })
    const scene = page.locator('[data-app-bg] > [data-moonlight-scene]')
    await scene.waitFor({ state: 'attached' })
    assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-theme-decor')), 'moonlight')
    assert.equal(await page.locator('[data-star]').count(), 22, 'estrelas')
    assert.equal(await page.locator('[data-cloud]').count(), 3, 'nuvenzinhas passando')
    assert.equal(await page.locator('[data-firefly]').count(), 6, 'vaga-lumes no campo')
    assert.equal(await page.locator('[data-zz]').count(), 3, 'o gato dormindo')
    assert.equal(await page.locator('[data-moonlight-ornaments]').count(), 1, 'galho, lampião e flores')
    const background = await page.locator('[data-app-bg]').evaluate((element) => getComputedStyle(element).backgroundImage)
    assert.match(background, name === 'desktop' ? /moonlight-wide\.jpg/ : /moonlight-tall\.jpg/)
    assert.equal(await scene.evaluate((element) => getComputedStyle(element).pointerEvents), 'none')
    assert.deepEqual(errors, [])
    console.log(`PASS Moonlight no ${name}: céu, lua, nuvens, gato e enfeites`)
    await context.close()
  }
  {
    const { context, page, errors } = await open({ palette: 'moonlight', viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
    await page.locator('[data-moonlight-scene]').waitFor({ state: 'attached' })
    assert.equal(await page.locator('[data-star], [data-cloud], [data-firefly], [data-zz], [data-shooting-star], .decor-plant, .decor-glow').count(), 0, 'noite parada')
    assert.deepEqual(errors, [])
    console.log('PASS Moonlight com reduzir movimento: só o brilho da lua, parado')
    await context.close()
  }
  for (const [name, viewport] of [['desktop', { width: 1366, height: 820 }], ['celular', { width: 390, height: 844 }]]) {
    const { context, page, errors } = await open({ palette: 'space', viewport })
    const scene = page.locator('[data-app-bg] > [data-space-scene]')
    await scene.waitFor({ state: 'attached' })
    assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-theme-decor')), 'space')
    assert.equal(await page.locator('[data-sparkle]').count(), name === 'desktop' ? 10 : 6, 'estrelas grandes cintilando')
    assert.equal(await page.locator('[data-star]').count(), 20, 'estrelinhas')
    assert.equal(await page.locator('[data-planet-rim]').count(), 1, 'borda do planeta')
    assert.equal(await page.locator('[data-space-ornaments]').count(), 1, 'satélite, planetinha, foguete e asteroides')
    const background = await page.locator('[data-app-bg]').evaluate((element) => getComputedStyle(element).backgroundImage)
    assert.match(background, name === 'desktop' ? /space-wide\.jpg/ : /space-tall\.jpg/)
    assert.equal(await scene.evaluate((element) => getComputedStyle(element).pointerEvents), 'none')
    assert.deepEqual(errors, [])
    console.log(`PASS Espaço sideral no ${name}: planeta, estrelas, nebulosa e enfeites`)
    await context.close()
  }
  {
    const { context, page, errors } = await open({ palette: 'space', viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
    await page.locator('[data-space-scene]').waitFor({ state: 'attached' })
    assert.equal(await page.locator('[data-sparkle], [data-star], [data-ufo], [data-shooting-star], .decor-milky, .decor-plant').count(), 0, 'espaço parado')
    assert.equal(await page.locator('.decor-rim-still').count(), 1, 'só o brilho do planeta, parado')
    assert.deepEqual(errors, [])
    console.log('PASS Espaço sideral com reduzir movimento: só o brilho do planeta, parado')
    await context.close()
  }
  for (const [name, viewport] of [['desktop', { width: 1366, height: 820 }], ['celular', { width: 390, height: 844 }]]) {
    const { context, page, errors } = await open({ palette: 'dreams', viewport })
    const scene = page.locator('[data-app-bg] > [data-dreams-scene]')
    await scene.waitFor({ state: 'attached' })
    assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-theme-decor')), 'dreams')
    assert.equal(await page.locator('[data-butterfly-glow]').count(), name === 'desktop' ? 10 : 7, 'borboletas de luz brilhando')
    assert.equal(await page.locator('[data-mushroom-glow]').count(), 10, 'cogumelos luminosos')
    assert.equal(await page.locator('[data-glint]').count(), 14, 'caminho cintilando')
    assert.equal(await page.locator('[data-dream-light]').count(), 8, 'luzinhas subindo')
    assert.equal(await page.locator('[data-dreams-ornaments]').count(), 1, 'trepadeira, galho, samambaia e cogumelos')
    const background = await page.locator('[data-app-bg]').evaluate((element) => getComputedStyle(element).backgroundImage)
    assert.match(background, name === 'desktop' ? /dreams-wide\.jpg/ : /dreams-tall\.jpg/)
    assert.equal(await scene.evaluate((element) => getComputedStyle(element).pointerEvents), 'none')
    assert.deepEqual(errors, [])
    console.log(`PASS Sonhos no ${name}: borboletas, cogumelos, caminho e enfeites`)
    await context.close()
  }
  {
    const { context, page, errors } = await open({ palette: 'dreams', viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
    await page.locator('[data-dreams-scene]').waitFor({ state: 'attached' })
    assert.equal(await page.locator('[data-butterfly-glow], [data-mushroom-glow], [data-glint], [data-dream-light], [data-butterfly], .decor-plant, .decor-vine, .decor-glow').count(), 0, 'floresta parada')
    assert.equal(await page.locator('[data-dreams-scene] .decor-sun-still').count(), 1, 'só a luz do caminho, parada')
    assert.deepEqual(errors, [])
    console.log('PASS Sonhos com reduzir movimento: só a luz do caminho, parada')
    await context.close()
  }
  for (const [name, viewport] of [['desktop', { width: 1366, height: 820 }], ['celular', { width: 390, height: 844 }]]) {
    const { context, page, errors } = await open({ palette: 'lofi_garden', viewport })
    const scene = page.locator('[data-app-bg] > [data-lofi-scene]')
    await scene.waitFor({ state: 'attached' })
    assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-theme-decor')), 'lofi_garden')
    assert.equal(await page.locator('[data-lantern-glow]').count(), name === 'desktop' ? 12 : 8, 'lanternas e luzinhas tremeluzindo')
    assert.equal(await page.locator('[data-glint]').count(), 12, 'água das fontes cintilando')
    assert.equal(await page.locator('[data-firefly]').count(), 7, 'vaga-lumes')
    assert.equal(await page.locator('[data-lofi-ornaments]').count(), 1, 'trepadeira, galho, samambaia, vasos e lampião')
    const background = await page.locator('[data-app-bg]').evaluate((element) => getComputedStyle(element).backgroundImage)
    assert.match(background, name === 'desktop' ? /lofi_garden-wide\.jpg/ : /lofi_garden-tall\.jpg/)
    assert.equal(await scene.evaluate((element) => getComputedStyle(element).pointerEvents), 'none')
    assert.deepEqual(errors, [])
    console.log(`PASS Jardim lo-fi no ${name}: janela, lanternas, fontes e enfeites`)
    await context.close()
  }
  {
    const { context, page, errors } = await open({ palette: 'lofi_garden', viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
    await page.locator('[data-lofi-scene]').waitFor({ state: 'attached' })
    assert.equal(await page.locator('[data-lantern-glow], [data-glint], [data-firefly], [data-moth], .decor-plant, .decor-vine, .decor-glow').count(), 0, 'jardim parado')
    assert.equal(await page.locator('[data-lofi-scene] .decor-sun-still').count(), 1, 'só a luz da janela, parada')
    assert.deepEqual(errors, [])
    console.log('PASS Jardim lo-fi com reduzir movimento: só a luz da janela, parada')
    await context.close()
  }
  for (const [name, viewport] of [['desktop', { width: 1366, height: 820 }], ['celular', { width: 390, height: 844 }]]) {
    const { context, page, errors } = await open({ palette: 'dragon_lair', viewport })
    const scene = page.locator('[data-app-bg] > [data-dragon-scene]')
    await scene.waitFor({ state: 'attached' })
    assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-theme-decor')), 'dragon_lair')
    assert.equal(await page.locator('[data-dragon-eye]').count(), 2, 'olhos do dragão')
    assert.equal(await page.locator('[data-firefly-glow]').count(), name === 'desktop' ? 16 : 7, 'vaga-lumes cintilando')
    assert.equal(await page.locator('[data-lair-light]').count(), 9, 'luzinhas subindo')
    assert.equal(await page.locator('[data-dragon-ornaments]').count(), 1, 'trepadeira, galho, samambaia, cogumelos e ovo')
    const background = await page.locator('[data-app-bg]').evaluate((element) => getComputedStyle(element).backgroundImage)
    assert.match(background, name === 'desktop' ? /dragon_lair-wide\.jpg/ : /dragon_lair-tall\.jpg/)
    assert.equal(await scene.evaluate((element) => getComputedStyle(element).pointerEvents), 'none')
    assert.deepEqual(errors, [])
    console.log(`PASS Lar do dragão no ${name}: olhos, vaga-lumes, clareira e enfeites`)
    await context.close()
  }
  {
    const { context, page, errors } = await open({ palette: 'dragon_lair', viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
    await page.locator('[data-dragon-scene]').waitFor({ state: 'attached' })
    assert.equal(await page.locator('[data-dragon-eye], [data-firefly-glow], [data-lair-light], [data-dragonling], .decor-plant, .decor-vine').count(), 0, 'mata parada')
    assert.equal(await page.locator('[data-dragon-scene] .decor-sun-still').count(), 1, 'só a luz da clareira, parada')
    assert.deepEqual(errors, [])
    console.log('PASS Lar do dragão com reduzir movimento: só a luz da clareira, parada')
    await context.close()
  }
  for (const [name, viewport] of [['desktop', { width: 1366, height: 820 }], ['celular', { width: 390, height: 844 }]]) {
    const { context, page, errors } = await open({ palette: 'alchemist_lab', viewport })
    const scene = page.locator('[data-app-bg] > [data-alchemist-scene]')
    await scene.waitFor({ state: 'attached' })
    assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-theme-decor')), 'alchemist_lab')
    assert.equal(await page.locator('[data-lantern-glow]').count(), name === 'desktop' ? 5 : 2, 'lanternas tremeluzindo')
    assert.equal(await page.locator('[data-bottle-glow]').count(), name === 'desktop' ? 18 : 7, 'frascos brilhando')
    assert.equal(await page.locator('[data-steam]').count(), 10, 'vapor dos caldeirões')
    assert.equal(await page.locator('[data-ember]').count(), name === 'desktop' ? 7 : 0, 'faíscas do fogareiro')
    assert.equal(await page.locator('[data-alchemist-ornaments]').count(), 1, 'hera, galho, livros, caldeirão e frascos')
    const background = await page.locator('[data-app-bg]').evaluate((element) => getComputedStyle(element).backgroundImage)
    assert.match(background, name === 'desktop' ? /alchemist_lab-wide\.jpg/ : /alchemist_lab-tall\.jpg/)
    assert.equal(await scene.evaluate((element) => getComputedStyle(element).pointerEvents), 'none')
    assert.deepEqual(errors, [])
    console.log(`PASS Laboratório do alquimista no ${name}: lanternas, vapor, frascos e enfeites`)
    await context.close()
  }
  {
    const { context, page, errors } = await open({ palette: 'alchemist_lab', viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
    await page.locator('[data-alchemist-scene]').waitFor({ state: 'attached' })
    assert.equal(await page.locator('[data-lantern-glow], [data-bottle-glow], [data-steam], [data-ember], [data-wisp], .decor-plant, .decor-vine').count(), 0, 'laboratório parado')
    assert.equal(await page.locator('[data-alchemist-scene] .decor-sun-still').count(), 1, 'só a luz da lanterna, parada')
    assert.deepEqual(errors, [])
    console.log('PASS Laboratório do alquimista com reduzir movimento: só a luz da lanterna, parada')
    await context.close()
  }
  for (const [name, viewport] of [['desktop', { width: 1366, height: 820 }], ['celular', { width: 390, height: 844 }]]) {
    const { context, page, errors } = await open({ palette: 'kingdom_village', viewport })
    const scene = page.locator('[data-app-bg] > [data-village-scene]')
    await scene.waitFor({ state: 'attached' })
    assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-theme-decor')), 'kingdom_village')
    assert.equal(await page.locator('[data-lantern-glow]').count(), name === 'desktop' ? 13 : 7, 'lampiões tremeluzindo')
    assert.equal(await page.locator('[data-window-glow]').count(), name === 'desktop' ? 13 : 9, 'janelas acesas')
    assert.equal(await page.locator('[data-star]').count(), name === 'desktop' ? 16 : 12, 'estrelas cintilando')
    assert.equal(await page.locator('[data-glint]').count(), 12, 'pedras da rua brilhando')
    assert.equal(await page.locator('[data-village-ornaments]').count(), 1, 'hera, galho, moitas, barril e lampião')
    const background = await page.locator('[data-app-bg]').evaluate((element) => getComputedStyle(element).backgroundImage)
    assert.match(background, name === 'desktop' ? /kingdom_village-wide\.jpg/ : /kingdom_village-tall\.jpg/)
    assert.equal(await scene.evaluate((element) => getComputedStyle(element).pointerEvents), 'none')
    assert.deepEqual(errors, [])
    console.log(`PASS Vila do reino no ${name}: lampiões, janelas, estrelas e enfeites`)
    await context.close()
  }
  {
    const { context, page, errors } = await open({ palette: 'kingdom_village', viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
    await page.locator('[data-village-scene]').waitFor({ state: 'attached' })
    assert.equal(await page.locator('[data-lantern-glow], [data-window-glow], [data-star], [data-glint], [data-firefly], [data-shooting-star], .decor-plant, .decor-vine').count(), 0, 'vila parada')
    assert.equal(await page.locator('[data-village-scene] .decor-sun-still').count(), 1, 'só a luz da rua, parada')
    assert.deepEqual(errors, [])
    console.log('PASS Vila do reino com reduzir movimento: só a luz da rua, parada')
    await context.close()
  }
  for (const [name, viewport] of [['desktop', { width: 1366, height: 820 }], ['celular', { width: 390, height: 844 }]]) {
    const { context, page, errors } = await open({ palette: 'forest_train', viewport })
    const scene = page.locator('[data-app-bg] > [data-train-scene]')
    await scene.waitFor({ state: 'attached' })
    assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-theme-decor')), 'forest_train')
    assert.equal(await page.locator('[data-headlight]').count(), 2, 'faróis tremeluzindo')
    assert.equal(await page.locator('[data-signal]').count(), name === 'desktop' ? 10 : 8, 'luzes dos postes')
    assert.equal(await page.locator('[data-fog]').count(), 3, 'neblina passando')
    assert.equal(await page.locator('[data-glint]').count(), 14, 'poça e trilho brilhando')
    assert.equal(await page.locator('[data-train-ornaments]').count(), 1, 'trepadeira, galho, samambaias, troncos e lanterna')
    const background = await page.locator('[data-app-bg]').evaluate((element) => getComputedStyle(element).backgroundImage)
    assert.match(background, name === 'desktop' ? /forest_train-wide\.jpg/ : /forest_train-tall\.jpg/)
    assert.equal(await scene.evaluate((element) => getComputedStyle(element).pointerEvents), 'none')
    assert.deepEqual(errors, [])
    console.log(`PASS Trem na floresta no ${name}: farol, postes, neblina e enfeites`)
    await context.close()
  }
  {
    const { context, page, errors } = await open({ palette: 'forest_train', viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
    await page.locator('[data-train-scene]').waitFor({ state: 'attached' })
    assert.equal(await page.locator('[data-headlight], [data-signal], [data-fog], [data-glint], [data-bird], .decor-plant, .decor-vine').count(), 0, 'mata parada')
    assert.equal(await page.locator('[data-train-scene] .decor-sun-still').count(), 1, 'só a luz do farol, parada')
    assert.deepEqual(errors, [])
    console.log('PASS Trem na floresta com reduzir movimento: só a luz do farol, parada')
    await context.close()
  }
  for (const [name, viewport] of [['desktop', { width: 1366, height: 820 }], ['celular', { width: 390, height: 844 }]]) {
    const { context, page, errors } = await open({ palette: 'wizard_tower', viewport })
    const scene = page.locator('[data-app-bg] > [data-tower-scene]')
    await scene.waitFor({ state: 'attached' })
    assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-theme-decor')), 'wizard_tower')
    assert.equal(await page.locator('[data-window-glow]').count(), 9, 'janelas com luz mágica')
    assert.equal(await page.locator('[data-spark]').count(), 9, 'faíscas lilás')
    assert.equal(await page.locator('[data-flower-twinkle]').count(), 12, 'flores cintilando')
    assert.equal(await page.locator('[data-cloud]').count(), 3, 'nuvenzinhas passando')
    assert.equal(await page.locator('[data-tower-ornaments]').count(), 1, 'trepadeira, galho, samambaias, flores e livro')
    const background = await page.locator('[data-app-bg]').evaluate((element) => getComputedStyle(element).backgroundImage)
    assert.match(background, name === 'desktop' ? /wizard_tower-wide\.jpg/ : /wizard_tower-tall\.jpg/)
    assert.equal(await scene.evaluate((element) => getComputedStyle(element).pointerEvents), 'none')
    assert.deepEqual(errors, [])
    console.log(`PASS Torre do mago no ${name}: aura, janelas, faíscas, nuvens e enfeites`)
    await context.close()
  }
  {
    const { context, page, errors } = await open({ palette: 'wizard_tower', viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
    await page.locator('[data-tower-scene]').waitFor({ state: 'attached' })
    assert.equal(await page.locator('[data-window-glow], [data-spark], [data-flower-twinkle], [data-cloud], [data-glint], [data-bird], .decor-plant, .decor-vine').count(), 0, 'colina parada')
    assert.equal(await page.locator('[data-tower-scene] .decor-sun-still').count(), 1, 'só a aura da torre, parada')
    assert.deepEqual(errors, [])
    console.log('PASS Torre do mago com reduzir movimento: só a aura da torre, parada')
    await context.close()
  }
  for (const [name, viewport] of [['desktop', { width: 1366, height: 820 }], ['celular', { width: 390, height: 844 }]]) {
    const { context, page, errors } = await open({ palette: 'forest', viewport })
    const scene = page.locator('[data-app-bg] > [data-forest-scene]')
    await scene.waitFor({ state: 'attached' })
    assert.equal(await page.locator('[data-glint]').count(), 16, 'brilhos no lago')
    const background = await page.locator('[data-app-bg]').evaluate((element) => getComputedStyle(element).backgroundImage)
    assert.match(background, name === 'desktop' ? /forest-wide\.jpg/ : /forest-tall\.jpg/)
    // A camada fica atrás do conteúdo: clicar numa tarefa continua funcionando.
    assert.equal(await scene.evaluate((element) => getComputedStyle(element).pointerEvents), 'none')
    assert.deepEqual(errors, [])
    console.log(`PASS Floresta no ${name}: fundo e animações presas à paisagem`)
    await context.close()
  }
  {
    const { context, page, errors } = await open({ palette: 'forest', viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
    await page.locator('[data-forest-scene]').waitFor({ state: 'attached' })
    assert.equal(await page.locator('[data-glint]').count(), 0, 'sem brilhos com reduzir movimento')
    assert.equal(await page.locator('[data-falling-leaf], [data-bird]').count(), 0, 'sem folhas nem passarinhos')
    assert.deepEqual(errors, [])
    console.log('PASS Floresta com reduzir movimento: só o brilho do sol, parado')
    await context.close()
  }
  {
    // Véu do fundo: sem escolha, cada paleta usa o seu; com escolha, o mesmo em todas.
    const veilOf = (page) => page.locator('[data-app-bg]').evaluate((element) => getComputedStyle(element).getPropertyValue('--bg-veil'))
    const standard = await open({ palette: 'forest_train', viewport: { width: 390, height: 844 } })
    assert.match(await veilOf(standard.page), /52%/, 'véu padrão do Trem')
    await standard.context.close()
    for (const palette of ['forest_train', 'wizard_tower']) {
      const custom = await open({ palette, viewport: { width: 390, height: 844 }, veil: 25 })
      assert.match(await veilOf(custom.page), /25%/, `véu escolhido em ${palette}`)
      assert.deepEqual(custom.errors, [])
      await custom.context.close()
    }
    const settings = await open({ palette: 'wizard_tower', viewport: { width: 390, height: 844 }, path: '/settings' })
    const slider = settings.page.getByRole('slider', { name: 'Véu do fundo' })
    await slider.waitFor()
    assert.equal(await slider.inputValue(), '0', 'a barra começa no véu padrão da Torre')
    await slider.fill('60')
    assert.equal(await settings.page.evaluate(() => document.documentElement.style.getPropertyValue('--user-veil')), '60%')
    await settings.page.getByRole('button', { name: 'Usar o padrão do tema' }).click()
    assert.equal(await settings.page.evaluate(() => document.documentElement.hasAttribute('data-bg-veil')), false)
    assert.deepEqual(settings.errors, [])
    await settings.context.close()
    console.log('PASS véu do fundo: padrão de cada tema, valor escolhido em todos e barra nas configurações')
  }
  {
    const { context, page, errors } = await open({ palette: 'alchemist_lab', viewport: { width: 1366, height: 820 }, effects: false })
    await page.waitForTimeout(500)
    assert.equal(await page.locator('[data-theme-decor-layer]').count(), 0)
    assert.equal(await page.evaluate(() => document.documentElement.hasAttribute('data-theme-decor')), false)
    assert.deepEqual(errors, [])
    console.log('PASS sem os efeitos do tema, nada de decoração')
    await context.close()
  }
  // Só para conferência visual (DECOR_SHOTS=pasta DECOR_PALETTES=forest,ocean):
  // prints de cada paleta no computador e no celular.
  if (shots) {
    for (const palette of (process.env.DECOR_PALETTES || 'forest').split(',')) {
      for (const [name, viewport] of [['desktop', { width: 1366, height: 820 }], ['celular', { width: 390, height: 844 }]]) {
        for (const path of ['/tasks', '/dashboard']) {
          const { context, page } = await open({ palette, viewport, path })
          await page.waitForTimeout(Number(process.env.DECOR_WAIT || 2500))
          await page.screenshot({ path: join(shots, `${palette}-${name}${path.replace('/', '-')}.png`) })
          await context.close()
        }
      }
    }
  }
} finally {
  await browser.close()
}
