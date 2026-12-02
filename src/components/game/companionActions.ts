import { useNavigate } from 'react-router-dom'
import type { CompanionAction } from '@/lib/companionLines'
import { useGameStore } from '@/store/gameStore'
import { useUiStore } from '@/store/uiStore'

// Executa o atalho de uma fala: criar tarefa, ver atrasadas, abrir tarefa…
export function useCompanionAction() {
  const navigate = useNavigate()
  const openQuickCreate = useUiStore((s) => s.openQuickCreate)
  return (action: CompanionAction) => {
    switch (action.kind) {
      case 'create':
        openQuickCreate()
        break
      case 'overdue':
        navigate('/tasks', { state: { filter: 'overdue' } })
        break
      case 'today':
        navigate('/tasks', { state: { filter: 'today' } })
        break
      case 'openTask':
        navigate(`/tasks/${action.taskId}`)
        break
      case 'focus':
        navigate('/dashboard')
        break
      case 'achievements':
        navigate('/achievements')
        break
      case 'chests':
        navigate('/companion')
        break
      case 'drink':
        void useGameStore.getState().drinkWater()
        break
    }
  }
}
