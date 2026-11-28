import { useEffect } from 'react'
import { create } from 'zustand'

// Lista (na ordem da tela) de onde a tarefa aberta veio, para as setas
// "anterior/próxima" do detalhe. Só em memória: é a lista que está na tela.
// `context` identifica a lista: 'tasks' (tela Tarefas) ou 'project:<id>'.
interface TaskNavState {
  context: string | null
  ids: string[]
  setList: (context: string, ids: string[]) => void
}

export const useTaskNavStore = create<TaskNavState>()((set) => ({
  context: null,
  ids: [],
  setList: (context, ids) => set({ context, ids }),
}))

// Registra a lista exibida sempre que a ordem muda.
export function useRegisterTaskNav(context: string, ids: string[]) {
  const key = ids.join(',')
  useEffect(() => {
    useTaskNavStore.getState().setList(context, key ? key.split(',') : [])
  }, [context, key])
}
