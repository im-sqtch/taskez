import assert from 'node:assert/strict'
import { test } from 'node:test'
import { findTextLinks, formatStoredLink, parseStoredLink, renameTextLink, splitTextLinks } from '../src/lib/textLinks.ts'

test('detecta URLs soltas e tira a pontuação da frase', () => {
  const text = 'Veja https://exemplo.com/a?b=1. E também www.site.com.br, (ou https://x.dev/y) ok'
  const links = findTextLinks(text)
  assert.deepEqual(links.map((link) => link.url), ['https://exemplo.com/a?b=1', 'www.site.com.br', 'https://x.dev/y'])
  assert.equal(splitTextLinks(text).map((s) => (s.kind === 'text' ? s.value : `<${s.url}>`)).join(''), 'Veja <https://exemplo.com/a?b=1>. E também <www.site.com.br>, (ou <https://x.dev/y>) ok')
})

test('mantém parênteses que fazem parte da URL', () => {
  assert.equal(findTextLinks('https://pt.wikipedia.org/wiki/Java_(linguagem)')[0].url, 'https://pt.wikipedia.org/wiki/Java_(linguagem)')
})

test('ignora o que não é link', () => {
  for (const text of ['email@www.site.com', 'abc.www.site.com', 'só www. e nada', 'javascript:alert(1)', 'ftp://arquivo.com', 'https://']) {
    assert.deepEqual(findTextLinks(text), [], text)
  }
})

test('lê links com nome no formato [nome](url)', () => {
  const links = findTextLinks('Proposta: [Contrato final](https://docs.com/abc) e https://b.com')
  assert.deepEqual(links.map(({ url, label }) => ({ url, label })), [
    { url: 'https://docs.com/abc', label: 'Contrato final' },
    { url: 'https://b.com', label: null },
  ])
})

test('renomeia, troca o nome e tira o nome de um link', () => {
  const text = 'Ver https://a.com hoje'
  const named = renameTextLink(text, findTextLinks(text)[0], 'Planilha [v2]')
  assert.equal(named, 'Ver [Planilha v2](https://a.com) hoje')
  const renamed = renameTextLink(named, findTextLinks(named)[0], 'Planilha')
  assert.equal(renamed, 'Ver [Planilha](https://a.com) hoje')
  assert.equal(renameTextLink(renamed, findTextLinks(renamed)[0], '  '), text)
})

test('links guardados em lista aceitam nome', () => {
  assert.deepEqual(parseStoredLink('[Figma](https://figma.com/x)'), { url: 'https://figma.com/x', label: 'Figma' })
  assert.deepEqual(parseStoredLink('figma.com/x'), { url: 'figma.com/x', label: null })
  assert.equal(formatStoredLink('https://a.com', 'Site'), '[Site](https://a.com)')
  assert.equal(formatStoredLink('https://a.com', ''), 'https://a.com')
})
