import { useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { ConfirmDialog } from '@/components/layout/ConfirmDialog'
import { LoginPage } from '@/pages/auth/LoginPage'
import { SignupPage } from '@/pages/auth/SignupPage'
import { UsagePickerPage } from '@/pages/auth/UsagePickerPage'
import { DashboardPage } from '@/pages/dashboard/DashboardPage'
import { CalendarPage } from '@/pages/calendar/CalendarPage'
import { FilesPage } from '@/pages/files/FilesPage'
import { NotificationUnavailablePage } from '@/pages/notifications/NotificationUnavailablePage'
import { OnboardingPage } from '@/pages/onboarding/OnboardingPage'
import { ProfilePage } from '@/pages/profile/ProfilePage'
import { ProjectDetailPage } from '@/pages/projects/ProjectDetailPage'
import { ProjectsLayout } from '@/pages/projects/ProjectsLayout'
import { SettingsPage } from '@/pages/settings/SettingsPage'
import { TaskDetailPage } from '@/pages/tasks/TaskDetailPage'
import { TasksLayout } from '@/pages/tasks/TasksLayout'
import { TrashPage } from '@/pages/trash/TrashPage'
import { useAuthStore } from '@/store/authStore'
import { useThemeStore } from '@/store/themeStore'
import { useGameStore } from '@/store/gameStore'
import { getLastScreen } from '@/lib/lastScreen'
import { RestoreLastScreen } from '@/components/layout/RestoreLastScreen'
import { GameRouteSlot } from '@/components/game'

function RootRedirect() {
  const hasSeenOnboarding = useAuthStore((s) => s.hasSeenOnboarding)
  const currentUserId = useAuthStore((s) => s.currentUserId)

  // O sinalizador "já viu o onboarding" mora só no localStorage do aparelho, que o
  // iOS pode apagar de PWAs instalados mesmo com a sessão de login ainda válida.
  // Só é possível ter uma sessão logada tendo passado pelo onboarding antes (é a
  // única porta de entrada pra /login e /signup) — então uma sessão ativa já vale
  // como prova disso, sem depender desse valor ter sobrevivido no dispositivo.
  if (!hasSeenOnboarding && !currentUserId) return <Navigate to="/onboarding" replace />
  if (!currentUserId) return <Navigate to="/login" replace />
  return <Navigate to={getLastScreen(currentUserId)} replace />
}

function RequireAuth({ children }: { children: React.ReactNode }) {
  const currentUserId = useAuthStore((s) => s.currentUserId)
  if (!currentUserId) return <Navigate to="/login" replace />
  return <>{children}</>
}

// Só avalia o estado de autenticação na montagem: como login/cadastro navegam
// para fora desta rota após alterar o estado, reavaliar a cada render criaria uma
// corrida entre a atualização do Zustand e a navegação, jogando o usuário de volta
// para o dashboard no meio da própria transição pós-cadastro.
function RedirectIfAuthed({ children }: { children: React.ReactNode }) {
  const [wasAuthedOnMount] = useState(() => Boolean(useAuthStore.getState().currentUserId))
  if (wasAuthedOnMount) return <Navigate to="/" replace />
  return <>{children}</>
}

export default function App() {
  const savedTheme = useThemeStore((s) => s.theme)
  // O tema game só vale com o modo game ligado. Enquanto o perfil do jogo não
  // carregou, mantém o tema salvo para não piscar o escuro ao abrir o app.
  const gameOff = useGameStore((s) => s.loaded && !s.profile?.enabled)
  const theme = savedTheme === 'game' && gameOff ? 'dark' : savedTheme
  // Paleta do tema game comprada na loja (Masmorra, Oceano…).
  // Enquanto o perfil carrega, usa a última paleta vista (cache), para não piscar.
  const gamePalette = useGameStore((s) => (s.loaded ? s.profile?.palette ?? 'forest' : localStorage.getItem('taskez-game-palette') ?? 'forest'))
  // Fundo ilustrado do tema game (cache como a paleta, para não piscar).
  const themeBackground = useGameStore((s) => (s.loaded ? Boolean(s.profile?.themeBackground) : localStorage.getItem('taskez-game-bg') === 'on'))
  // Véu escolhido na barra (vazio = padrão da paleta), com cache como o fundo.
  const bgVeil = useGameStore((s) => (s.loaded ? s.profile?.bgVeil ?? null : localStorage.getItem('taskez-game-veil') ? Number(localStorage.getItem('taskez-game-veil')) : null))
  const authReady = useAuthStore((s) => s.authReady)
  const hasHydrated = useAuthStore((s) => s.hasHydrated)

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    document.documentElement.setAttribute('data-game-palette', gamePalette)
    localStorage.setItem('taskez-game-palette', gamePalette)
    document.documentElement.setAttribute('data-theme-bg', themeBackground ? 'on' : 'off')
    localStorage.setItem('taskez-game-bg', themeBackground ? 'on' : 'off')
    if (bgVeil === null) {
      document.documentElement.removeAttribute('data-bg-veil')
      document.documentElement.style.removeProperty('--user-veil')
      localStorage.removeItem('taskez-game-veil')
    } else {
      document.documentElement.setAttribute('data-bg-veil', 'custom')
      document.documentElement.style.setProperty('--user-veil', `${bgVeil}%`)
      localStorage.setItem('taskez-game-veil', String(bgVeil))
    }
  }, [theme, gamePalette, themeBackground, bgVeil])

  // Aguarda a sessão do Supabase ser restaurada (assíncrono) antes de decidir para
  // onde navegar — sem isso, um usuário já logado piscaria a tela de login por um
  // instante a cada recarregamento da página. Também aguarda a reidratação do
  // localStorage (hasSeenOnboarding): ela é assíncrona, então sem esperar por ela
  // o app manda o usuário de volta pro onboarding a cada abertura, mesmo já tendo
  // pulado antes.
  if (!authReady || !hasHydrated) return null

  return (
    <BrowserRouter>
      <RestoreLastScreen>
      <ConfirmDialog />
      <Routes>
        <Route path="/" element={<RootRedirect />} />
        <Route path="/onboarding" element={<OnboardingPage />} />
        <Route
          path="/login"
          element={
            <RedirectIfAuthed>
              <LoginPage />
            </RedirectIfAuthed>
          }
        />
        <Route
          path="/signup"
          element={
            <RedirectIfAuthed>
              <SignupPage />
            </RedirectIfAuthed>
          }
        />
        <Route
          path="/usage-picker"
          element={
            <RequireAuth>
              <UsagePickerPage />
            </RequireAuth>
          }
        />

        <Route
          element={
            <RequireAuth>
              <AppShell />
            </RequireAuth>
          }
        >
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/projects" element={<ProjectsLayout />}>
            <Route path=":id" element={<ProjectDetailPage />} />
            <Route path=":projectId/tasks/:taskId" element={<TaskDetailPage />} />
          </Route>
          <Route path="/files" element={<FilesPage />} />
          <Route path="/calendar" element={<CalendarPage />}>
            <Route path=":id" element={<TaskDetailPage />} />
          </Route>
          <Route path="/tasks" element={<TasksLayout />}>
            <Route path=":id" element={<TaskDetailPage />} />
          </Route>
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/trash" element={<TrashPage />} />
          <Route path="/companion" element={<GameRouteSlot page="companion" />} />
          <Route path="/achievements" element={<GameRouteSlot page="achievements" />} />
          <Route path="/shop" element={<GameRouteSlot page="shop" />} />
          <Route path="/collection" element={<GameRouteSlot page="collection" />} />
          <Route path="/notifications/unavailable" element={<NotificationUnavailablePage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </RestoreLastScreen>
    </BrowserRouter>
  )
}
