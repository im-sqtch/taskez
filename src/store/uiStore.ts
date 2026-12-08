import { create } from 'zustand'

interface UiState {
  quickCreateOpen: boolean
  searchOpen: boolean
  notificationsOpen: boolean
  // Seletor de workspaces do Início (também aberto ao tocar em Início na tab bar).
  workspaceSwitcherOpen: boolean
  // "Personalizar painel" do Início (aberto pelo menu do seletor de workspaces).
  customizeDashboardOpen: boolean
  openCustomizeDashboard: () => void
  closeCustomizeDashboard: () => void
  openWorkspaceSwitcher: () => void
  closeWorkspaceSwitcher: () => void
  // Painel de notificações "encaixado" ao lado da sidebar no desktop — estado
  // separado do `notificationsOpen` (usado pelo modal mobile) porque as regras
  // de fechamento são diferentes: este só fecha ao clicar em outro item da
  // sidebar, nunca ao navegar para a notificação clicada.
  desktopNotificationsOpen: boolean
  // Prazo sugerido ao criar tarefa pelo "+" global (o calendário informa o dia
  // selecionado enquanto está aberto). Formato "YYYY-MM-DD".
  quickCreateDueDate?: string
  setQuickCreateDueDate: (date: string | undefined) => void
  openQuickCreate: () => void
  closeQuickCreate: () => void
  openSearch: () => void
  closeSearch: () => void
  openNotifications: () => void
  closeNotifications: () => void
  toggleDesktopNotifications: () => void
  closeDesktopNotifications: () => void
  // Toque na cabeça do companheiro (card do modo game): ele entra para conversar.
  companionCall: number
  callCompanion: () => void
}

export const useUiStore = create<UiState>((set) => ({
  quickCreateOpen: false,
  searchOpen: false,
  notificationsOpen: false,
  workspaceSwitcherOpen: false,
  customizeDashboardOpen: false,
  openCustomizeDashboard: () => set({ customizeDashboardOpen: true }),
  closeCustomizeDashboard: () => set({ customizeDashboardOpen: false }),
  openWorkspaceSwitcher: () => set({ workspaceSwitcherOpen: true }),
  closeWorkspaceSwitcher: () => set({ workspaceSwitcherOpen: false }),
  desktopNotificationsOpen: false,
  companionCall: 0,
  callCompanion: () => set((s) => ({ companionCall: s.companionCall + 1 })),
  quickCreateDueDate: undefined,
  setQuickCreateDueDate: (date) => set({ quickCreateDueDate: date }),
  openQuickCreate: () => set({ quickCreateOpen: true }),
  closeQuickCreate: () => set({ quickCreateOpen: false }),
  openSearch: () => set({ searchOpen: true }),
  closeSearch: () => set({ searchOpen: false }),
  openNotifications: () => set({ notificationsOpen: true }),
  closeNotifications: () => set({ notificationsOpen: false }),
  toggleDesktopNotifications: () => set((s) => ({ desktopNotificationsOpen: !s.desktopNotificationsOpen })),
  closeDesktopNotifications: () => set({ desktopNotificationsOpen: false }),
}))
