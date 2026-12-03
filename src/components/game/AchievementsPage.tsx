import { ArrowLeft } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { StreakFlame } from '@/components/game/ItemIcon'
import { PixelIcon } from '@/components/game/PixelIcon'
import { Card } from '@/components/ui/Card'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { dateKey } from '@/lib/calendar'
import { levelForXp } from '@/lib/game'
import {
  ACHIEVEMENTS,
  achievementProgress,
  CATEGORY_LABELS,
  liveStreak,
  statsFromEvents,
  utcOffsetHours,
  type AchievementCategory,
  type AchievementStats,
  type XpEventRow,
} from '@/lib/gameAchievements'
import { supabase } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/store/authStore'
import { useGameStore } from '@/store/gameStore'

// Tela de conquistas: a sequência de dias (com congelamentos) e todas as
// conquistas, liberadas ou com o progresso que falta.

// Cor da medalha por categoria (faixas do líquido da barra de XP).
const CATEGORY_COLOR: Record<AchievementCategory, string> = {
  tasks: 'var(--color-game-verdant)',
  priority: 'var(--color-game-ember)',
  focus: 'var(--color-game-arcane)',
  habits: 'var(--color-game-verdant-dark)',
  streak: 'var(--color-game-gold-dark)',
  water: 'var(--color-game-water)',
  level: 'var(--color-game-arcane-dark)',
}

const CATEGORIES = Object.keys(CATEGORY_LABELS) as AchievementCategory[]

export function AchievementsPage() {
  const navigate = useNavigate()
  const profile = useGameStore((s) => s.profile)
  const unlocked = useGameStore((s) => s.achievements)
  const userId = useAuthStore((s) => s.currentUserId)
  const timezone = useAuthStore((s) => s.currentUser()?.timezone)
  const [events, setEvents] = useState<XpEventRow[] | null>(null)

  useEffect(() => {
    if (!userId) return
    let cancelled = false
    void supabase
      .from('game_xp_events')
      .select('source, detail, created_at')
      .eq('user_id', userId)
      .then(({ data }) => {
        if (!cancelled) setEvents((data ?? []) as XpEventRow[])
      })
    return () => {
      cancelled = true
    }
  }, [userId, profile?.xp])

  if (!profile) return null
  const streak = liveStreak(profile.streak, dateKey(new Date()))
  const stats: AchievementStats = statsFromEvents(events ?? [], utcOffsetHours(timezone), profile.streak.best, levelForXp(profile.xp), profile.water?.streak.best ?? 0)
  const unlockedAt = new Map(unlocked.map((item) => [item.code, item.unlockedAt]))

  const streakStatus = streak.doneToday
    ? 'Hoje já contou. Volte amanhã para mais um dia.'
    : streak.atRisk && streak.freezesNeeded > 0
      ? `Um congelamento cobre o dia perdido. Conclua uma tarefa no prazo hoje.`
      : streak.atRisk
        ? 'Conclua uma tarefa no prazo hoje para manter a sequência.'
        : 'Conclua uma tarefa no prazo para começar uma sequência.'

  return (
    <div className="flex flex-col gap-6 pb-6 lg:mx-auto lg:w-full lg:max-w-3xl">
      <header className="sticky top-0 z-20 -mb-4 flex items-center gap-3 bg-base px-5 pt-[calc(env(safe-area-inset-top)+16px)] pb-4">
        <button onClick={() => navigate(-1)} aria-label="Voltar" className="flex h-10 w-10 items-center justify-center rounded-full bg-surface text-text-muted">
          <ArrowLeft size={19} />
        </button>
        <h1 className="text-2xl font-bold text-text">Conquistas</h1>
      </header>

      <div className="px-5">
        <Card className="flex items-center gap-4">
          <span className={cn('flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-surface-alt', streak.count > 0 ? 'text-warning' : 'text-text-faint')}>
            <StreakFlame scale={2.4} muted={streak.count === 0} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-lg font-bold text-text" aria-label={`Sequência de ${streak.count} dias`}>
              {streak.count} {streak.count === 1 ? 'dia seguido' : 'dias seguidos'}
            </p>
            <p className="text-xs text-text-muted">{streakStatus}</p>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-medium text-text-faint">
              <span>Recorde: {profile.streak.best} {profile.streak.best === 1 ? 'dia' : 'dias'}</span>
              <span className="flex items-center gap-1" title="Cada congelamento cobre um dia perdido. Você ganha um a cada 7 dias seguidos.">
                <PixelIcon name="snow" size={11} />
                {profile.streak.freezes} {profile.streak.freezes === 1 ? 'congelamento' : 'congelamentos'}
              </span>
            </div>
          </div>
        </Card>
      </div>

      <p className="-mb-3 px-6 text-sm font-semibold text-text-muted">
        {unlocked.length} de {ACHIEVEMENTS.length} conquistas
      </p>

      {CATEGORIES.map((category) => (
        <section key={category} className="flex flex-col gap-3 px-5">
          <h2 className="px-1 text-xs font-bold uppercase tracking-wide text-text-faint">{CATEGORY_LABELS[category]}</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {ACHIEVEMENTS.filter((achievement) => achievement.category === category).map((achievement) => {
              const done = unlockedAt.get(achievement.code)
              const progress = achievementProgress(achievement, stats)
              return (
                <Card key={achievement.code} className={cn('flex items-start gap-3', !done && 'opacity-75')} data-achievement={achievement.code} data-unlocked={done ? 'true' : 'false'}>
                  <span
                    className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-surface-alt', !done && 'text-text-faint')}
                    style={done ? { color: CATEGORY_COLOR[category] } : undefined}
                  >
                    <PixelIcon name="medal" size={22} filled={Boolean(done)} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-text">{achievement.name}</p>
                    <p className="text-xs text-text-muted">{achievement.description}</p>
                    {done ? (
                      <p className="mt-1.5 text-[11px] font-medium text-accent">
                        Liberada em {new Date(done).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })}
                      </p>
                    ) : achievement.target && achievement.target > 1 ? (
                      <div className="mt-2 flex items-center gap-2">
                        <ProgressBar value={progress.ratio * 100} className="flex-1" />
                        <span className="text-[11px] font-medium text-text-faint">
                          {progress.value}/{progress.target}
                        </span>
                      </div>
                    ) : (
                      <p className="mt-1.5 text-[11px] font-medium text-text-faint">Ainda não liberada</p>
                    )}
                  </div>
                </Card>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}
