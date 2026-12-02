import { lazy, Suspense } from 'react'
import { Navigate } from 'react-router-dom'
import { useGameEnabled, useGameStore } from '@/store/gameStore'

// Pontos de entrada do modo game. Só renderizam (e só baixam o módulo visual)
// para quem ativou o modo; para todo o resto do mundo são `null`.

const load = () => import('./GameModule')
const LazyLayer = lazy(() => load().then((m) => ({ default: m.GameLayer })))
const LazyHud = lazy(() => load().then((m) => ({ default: m.GameHud })))
const LazySettings = lazy(() => load().then((m) => ({ default: m.GameSettingsSection })))
const LazyCompanionPage = lazy(() => import('./CompanionPage').then((m) => ({ default: m.CompanionPage })))
const LazyAchievementsPage = lazy(() => import('./AchievementsPage').then((m) => ({ default: m.AchievementsPage })))
const LazyShopPage = lazy(() => import('./ShopPage').then((m) => ({ default: m.ShopPage })))
const LazyCollectionPage = lazy(() => import('./CollectionPage').then((m) => ({ default: m.CollectionPage })))

export function GameLayerSlot() {
  const enabled = useGameEnabled()
  if (!enabled) return null
  return (
    <Suspense fallback={null}>
      <LazyLayer />
    </Suspense>
  )
}

export function GameHudSlot(props: { variant: 'card' | 'compact' | 'sidebar'; collapsed?: boolean; className?: string }) {
  const enabled = useGameEnabled()
  if (!enabled) return null
  return (
    <div className={props.className}>
      <Suspense fallback={null}>
        <LazyHud variant={props.variant} collapsed={props.collapsed} />
      </Suspense>
    </div>
  )
}

export function GameSettingsSlot() {
  const hasProfile = useGameStore((s) => s.profile !== null)
  if (!hasProfile) return null
  return (
    <Suspense fallback={null}>
      <LazySettings />
    </Suspense>
  )
}

// Telas do jogo (companheiro, conquistas): só existem com o modo ligado;
// para os outros, voltam ao Início.
export function GameRouteSlot({ page }: { page: 'companion' | 'achievements' | 'shop' | 'collection' }) {
  const loaded = useGameStore((s) => s.loaded)
  const enabled = useGameEnabled()
  if (!loaded) return null
  if (!enabled) return <Navigate to="/dashboard" replace />
  return (
    <Suspense fallback={null}>
      {page === 'companion' ? (
        <LazyCompanionPage />
      ) : page === 'achievements' ? (
        <LazyAchievementsPage />
      ) : page === 'shop' ? (
        <LazyShopPage />
      ) : (
        <LazyCollectionPage />
      )}
    </Suspense>
  )
}
