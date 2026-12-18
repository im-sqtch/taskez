import { useState } from 'react'
import { Check, Link2, Pencil, X } from 'lucide-react'
import { displayUrl, toLinkHref } from '@/lib/textLinks'

interface LinkRowProps {
  url: string
  label: string | null
  // Nome vazio tira o nome e volta a mostrar a URL.
  onRename: (label: string) => void
  onRemove?: () => void
}

// Linha de um link com o botão de renomear: usada nos links detectados no texto
// (MentionTextArea) e no campo "Links" do projeto (LinksField).
export function LinkRow({ url, label, onRename, onRemove }: LinkRowProps) {
  const [draft, setDraft] = useState<string | null>(null)

  function save() {
    if (draft === null) return
    if (draft.trim() !== (label ?? '')) onRename(draft)
    setDraft(null)
  }

  if (draft !== null) {
    return (
      <div className="flex min-h-11 items-center gap-1 rounded-xl border border-accent bg-surface pl-3.5 pr-1">
        <Link2 size={14} className="shrink-0 text-text-faint" />
        <input
          autoFocus
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={save}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              save()
            } else if (event.key === 'Escape') {
              event.preventDefault()
              event.stopPropagation()
              setDraft(null)
            }
          }}
          placeholder={displayUrl(url)}
          aria-label="Nome do link"
          className="h-10 min-w-0 flex-1 bg-transparent px-1.5 text-sm text-text outline-none placeholder:text-text-faint"
        />
        {/* mousedown sem foco: o clique não dispara o blur (que salvaria) antes da hora. */}
        <button
          type="button"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => setDraft(null)}
          aria-label="Cancelar"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-text-faint hover:text-danger"
        >
          <X size={15} />
        </button>
        <button
          type="button"
          onMouseDown={(event) => event.preventDefault()}
          onClick={save}
          aria-label="Salvar nome do link"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-accent hover:bg-accent-soft"
        >
          <Check size={16} />
        </button>
      </div>
    )
  }

  return (
    <div className="flex min-h-11 items-center gap-2 rounded-xl bg-surface pl-3.5 pr-1">
      <Link2 size={14} className="shrink-0 text-text-faint" />
      <a
        href={toLinkHref(url)}
        target="_blank"
        rel="noopener noreferrer"
        title={url}
        className="flex min-w-0 flex-1 flex-col py-1.5 hover:text-accent"
      >
        <span className="truncate text-sm text-text">{label ?? url}</span>
        {label && <span className="truncate text-[11px] font-medium text-text-faint">{displayUrl(url)}</span>}
      </a>
      <button
        type="button"
        onClick={() => setDraft(label ?? '')}
        aria-label={label ? `Renomear link ${label}` : 'Dar nome ao link'}
        title="Renomear link"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-text-faint hover:text-accent"
      >
        <Pencil size={14} />
      </button>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label="Remover link"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-text-faint hover:text-danger"
        >
          <X size={15} />
        </button>
      )}
    </div>
  )
}
