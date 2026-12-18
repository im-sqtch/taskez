// Links dentro de textos livres (descrição, comentários, chat, subtarefas).
// Uma URL solta vira link clicável. Para dar nome a ela, o texto guarda o link no
// formato do Markdown, `[Nome](url)`, e a tela mostra só o nome. Assim não muda
// nada no banco: o texto continua sendo texto.

export type TextLinkSegment =
  | { kind: 'text'; value: string }
  | { kind: 'link'; url: string; label: string | null; start: number; end: number }

export type TextLink = Extract<TextLinkSegment, { kind: 'link' }>

// `[nome](url)` ou URL solta (http, https ou começando com www.).
const LINK_PATTERN = /\[([^\]\n]+)\]\(((?:https?:\/\/|www\.)[^\s)]+)\)|((?:https?:\/\/|www\.)[^\s<>]+)/gi

// Pontuação colada no fim da URL quase sempre é da frase: "veja https://x.com."
const TRAILING_PUNCTUATION = /[.,;:!?'"…]+$/

function trimUrl(url: string) {
  let result = url.replace(TRAILING_PUNCTUATION, '')
  // Fecha-parêntese no fim só faz parte da URL se ela abriu um: "(ver https://x.com)".
  while (result.endsWith(')') && (result.match(/\(/g)?.length ?? 0) < (result.match(/\)/g)?.length ?? 0)) {
    result = result.slice(0, -1).replace(TRAILING_PUNCTUATION, '')
  }
  return result
}

// A URL solta precisa começar no início do texto ou depois de algo que não seja
// letra ou número: sem isso "abc.www.site" ou "ftp://..." viraria link pela metade.
function startsAtBoundary(text: string, index: number) {
  return index === 0 || !/[\p{L}\p{N}_/@.]/u.test(text[index - 1]!)
}

export function toLinkHref(url: string) {
  return /^https?:\/\//i.test(url) ? url : `https://${url}`
}

// Nome curto para exibir uma URL sem nome: sem protocolo e sem a barra final.
export function displayUrl(url: string) {
  return url.replace(/^https?:\/\//i, '').replace(/\/$/, '')
}

export function splitTextLinks(text: string): TextLinkSegment[] {
  if (!text) return []
  const segments: TextLinkSegment[] = []
  const pattern = new RegExp(LINK_PATTERN.source, 'gi')
  let last = 0
  let match: RegExpExecArray | null
  while ((match = pattern.exec(text))) {
    const start = match.index
    let url: string
    let label: string | null = null
    if (match[1] !== undefined) {
      url = match[2]!
      label = match[1].trim() || null
    } else {
      if (!startsAtBoundary(text, start)) continue
      url = trimUrl(match[3]!)
      // "www." ou "https://" sem domínio não é link.
      if (!/^(?:https?:\/\/[^\s/.]+|www\.[^\s/.]+\.[^\s/.])/i.test(url)) continue
    }
    const end = match[1] !== undefined ? start + match[0].length : start + url.length
    if (start > last) segments.push({ kind: 'text', value: text.slice(last, start) })
    segments.push({ kind: 'link', url, label, start, end })
    last = end
    // Se cortamos pontuação do fim, ela volta como texto comum.
    pattern.lastIndex = end
  }
  if (last < text.length) segments.push({ kind: 'text', value: text.slice(last) })
  return segments
}

export function findTextLinks(text: string): TextLink[] {
  return splitTextLinks(text).filter((segment): segment is TextLink => segment.kind === 'link')
}

// Colchetes e quebras de linha quebrariam o formato `[nome](url)`.
export function cleanLinkLabel(label: string) {
  return label.replace(/[[\]\n\r]+/g, ' ').replace(/\s+/g, ' ').trim()
}

// Troca o link na posição dada pelo mesmo link com o novo nome. Nome vazio (ou
// igual à URL) volta a deixar a URL solta.
export function renameTextLink(text: string, link: Pick<TextLink, 'start' | 'end' | 'url'>, label: string) {
  const name = cleanLinkLabel(label)
  const replacement = name && name !== link.url ? `[${name}](${link.url})` : link.url
  return text.slice(0, link.start) + replacement + text.slice(link.end)
}

// Links guardados numa lista (campo "Links" do projeto, coluna Link das tabelas)
// usam o mesmo formato: `[Nome](url)` ou só a URL.
const NAMED_LINK = /^\[([^\]\n]+)\]\((\S+)\)$/

export function parseStoredLink(value: string): { url: string; label: string | null } {
  const trimmed = value.trim()
  const match = NAMED_LINK.exec(trimmed)
  if (match) return { url: match[2]!, label: match[1]!.trim() || null }
  return { url: trimmed, label: null }
}

export function formatStoredLink(url: string, label: string) {
  const name = cleanLinkLabel(label)
  const cleanUrl = url.trim()
  return name && name !== cleanUrl ? `[${name}](${cleanUrl})` : cleanUrl
}
