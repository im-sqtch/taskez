import { motion, useAnimationControls, useReducedMotion } from 'framer-motion'
import { Bell, CalendarClock, Clock, GlassWater, Minus, Plus, Settings2, Target, Undo2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { PixelArtView } from '@/components/game/ItemIcon'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DropdownMenu, MenuItem } from '@/components/ui/DropdownMenu'
import { Sheet } from '@/components/ui/Sheet'
import { Switch } from '@/components/ui/Switch'
import { dateKey } from '@/lib/calendar'
import { liveStreak } from '@/lib/gameAchievements'
import { DROP_ART } from '@/lib/gameItemArt'
import {
  canDrink,
  CUP_MAX,
  CUP_MIN,
  CUP_SIZES,
  CUP_STEP,
  cupsDrunk,
  formatWater,
  goalCups,
  hourLabel,
  waterCap,
  WATER_GOAL_MAX,
  WATER_GOAL_MIN,
  WATER_GOAL_STEP,
  WATER_XP,
} from '@/lib/gameWater'
import { cn } from '@/lib/utils'
import { useGameStore, type WaterResult } from '@/store/gameStore'

// Rastreador de água do modo game: o cantil enche a cada copo. O chip fica no
// HUD (um toque = um copo) e a seção completa, na tela do companheiro.

// Gota pixelada; apagada (cinza) quando ainda não conta.
export function WaterDrop({ scale = 1, muted }: { scale?: number; muted?: boolean }) {
  return <PixelArtView art={DROP_ART} scale={scale} bob={!muted} className={cn('shrink-0', muted && 'opacity-50 grayscale')} />
}

// Recarrega o dia ao voltar para o app (pode ter virado o dia, ou outro aparelho registrou).
function useWaterRefresh() {
  const loadWater = useGameStore((s) => s.loadWater)
  useEffect(() => {
    function onVisible() {
      if (document.visibilityState === 'visible') void loadWater()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [loadWater])
}

export function WaterChip({ size = 'sm' }: { size?: 'sm' | 'md' }) {
  const today = useGameStore((s) => s.waterToday)
  const settings = useGameStore((s) => s.profile?.water?.settings)
  const drinkWater = useGameStore((s) => s.drinkWater)
  const askYesterday = useGameStore((s) => Boolean(s.waterYesterday?.ask))
  const [yesterdayOpen, setYesterdayOpen] = useState(false)
  const reduceMotion = useReducedMotion()
  const controls = useAnimationControls()
  useWaterRefresh()
  if (!today || !settings) return null
  const goal = goalCups(settings)
  const cups = cupsDrunk(today.ml, settings.cupMl)
  const met = today.ml >= settings.goalMl
  const full = !canDrink(today.ml, settings)

  return (
    <>
      <motion.button
        type="button"
        onClick={() => {
          // Ontem ficou abaixo da meta: antes do primeiro copo, pergunta se faltou marcar.
          if (askYesterday) {
            setYesterdayOpen(true)
            return
          }
          if (full) return
          if (!reduceMotion) void controls.start({ scale: [1, 1.18, 1], transition: { duration: 0.25, ease: 'easeOut' } })
          void drinkWater()
        }}
        animate={controls}
        aria-label={`Bebi um copo · ${cups} de ${goal} copos de água`}
        title={full ? 'Limite de hoje atingido' : `Bebi um copo (${formatWater(settings.cupMl)})`}
        data-water-chip
        className={cn(
          'flex shrink-0 items-center gap-0.5 rounded-md px-1 py-0.5 font-bold transition-colors hover:bg-surface-alt',
          size === 'md' ? 'text-sm' : 'text-xs',
          met ? 'text-game-water' : 'text-text-muted',
        )}
      >
        <WaterDrop scale={size === 'md' ? 1.2 : 1} />
        {cups}/{goal}
      </motion.button>
      <YesterdaySheet open={yesterdayOpen} onClose={() => setYesterdayOpen(false)} />
    </>
  )
}

// Água de ontem: quem bebeu mas não marcou a tempo lança os copos no dia
// seguinte. Primeiro pergunta; depois mostra o cantil de ontem com +1/desfazer.
function YesterdaySheet({ open, onClose, startEditing = false }: { open: boolean; onClose: () => void; startEditing?: boolean }) {
  const yesterday = useGameStore((s) => s.waterYesterday)
  const settings = useGameStore((s) => s.profile?.water?.settings)
  const drink = useGameStore((s) => s.drinkWaterYesterday)
  const undo = useGameStore((s) => s.undoWaterYesterday)
  const startDay = useGameStore((s) => s.startWaterDay)
  const [editing, setEditing] = useState(startEditing)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // Cada abertura começa do passo pedido, sem aviso antigo.
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setEditing(startEditing)
      setNotice(null)
    }
  }

  if (!yesterday || !settings) return null
  const goal = goalCups({ goalMl: yesterday.goalMl, cupMl: settings.cupMl })
  const cups = cupsDrunk(yesterday.ml, settings.cupMl)
  const met = yesterday.ml >= yesterday.goalMl
  const full = yesterday.ml + settings.cupMl > waterCap(yesterday.goalMl)

  async function run(action: () => Promise<WaterResult>) {
    setBusy(true)
    const result = await action()
    setBusy(false)
    setNotice(
      result === 'cap'
        ? 'Limite de ontem atingido: 1,5× a meta.'
        : result === 'closed'
          ? 'Ontem já foi fechado.'
          : result === 'error'
            ? 'Não foi possível registrar. Tente de novo.'
            : null,
    )
  }

  function finish() {
    void startDay()
    onClose()
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Água de ontem"
      footer={
        editing ? (
          <Button fullWidth onClick={finish}>
            Pronto, começar o novo dia
          </Button>
        ) : (
          <div className="flex flex-col gap-2">
            <Button fullWidth icon={<CalendarClock size={16} />} onClick={() => setEditing(true)}>
              Marcar copos de ontem
            </Button>
            <Button fullWidth variant="secondary" onClick={finish}>
              Começar o novo dia
            </Button>
          </div>
        )
      }
    >
      <div className="flex flex-col gap-4" data-water-yesterday>
        <div className="flex items-center gap-4">
          <WaterFlask ratio={yesterday.ml / yesterday.goalMl} scale={5} />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <p className="text-lg font-bold text-text">
              {cups} de {goal} copos
            </p>
            <p className="text-xs text-text-muted">
              {formatWater(yesterday.ml)} de {formatWater(yesterday.goalMl)} ontem
            </p>
            {met && <p className="text-xs font-semibold text-success">Meta de ontem batida! +{WATER_XP} XP</p>}
          </div>
        </div>
        {editing ? (
          <div className="flex gap-2">
            <Button fullWidth icon={<GlassWater size={16} />} onClick={() => void run(drink)} disabled={busy || full}>
              +1 copo
            </Button>
            <Button variant="secondary" icon={<Undo2 size={16} />} onClick={() => void run(undo)} disabled={busy || yesterday.ml === 0} aria-label="Desfazer o último copo de ontem">
              Desfazer
            </Button>
          </div>
        ) : (
          <p className="text-sm text-text-muted">Ontem ficou faltando água. Você bebeu mais e esqueceu de marcar?</p>
        )}
        {notice && (
          <p className="text-xs text-danger" role="status">
            {notice}
          </p>
        )}
      </div>
    </Sheet>
  )
}

// Cantil em pixel art: `i` é o interior, que enche de baixo para cima.
const FLASK = [
  '....####....',
  '....#ii#....',
  '....#ii#....',
  '...######...',
  '...#iiii#...',
  '..#iiiiii#..',
  '.#iiiiiiii#.',
  '#iiiiiiiiii#',
  '#iiiiiiiiii#',
  '#iiiiiiiiii#',
  '#iiiiiiiiii#',
  '#iiiiiiiiii#',
  '#iiiiiiiiii#',
  '#iiiiiiiiii#',
  '.#iiiiiiii#.',
  '..########..',
]
const INTERIOR_ROWS = FLASK.map((row, y) => (row.includes('i') ? y : -1)).filter((y) => y >= 0)

export function WaterFlask({ ratio, scale = 6 }: { ratio: number; scale?: number }) {
  const filledRows = Math.round(Math.min(1, Math.max(0, ratio)) * INTERIOR_ROWS.length)
  const firstFilled = INTERIOR_ROWS.length - filledRows
  const width = FLASK[0]!.length
  return (
    <svg width={width * scale} height={FLASK.length * scale} viewBox={`0 0 ${width} ${FLASK.length}`} shapeRendering="crispEdges" aria-hidden>
      {FLASK.flatMap((row, y) =>
        [...row].map((char, x) => {
          if (char === '.') return null
          if (char === '#') return <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill="var(--color-game-ink)" />
          const index = INTERIOR_ROWS.indexOf(y)
          const filled = index >= firstFilled
          const surface = filled && index === firstFilled
          // Brilho na lateral esquerda do vidro.
          const shine = x === 1 || (x === 2 && y < 7)
          const fill = filled ? (surface || shine ? 'var(--color-game-water-light)' : 'var(--color-game-water)') : shine ? 'var(--color-game-cream-shade)' : 'var(--color-game-cream)'
          return <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={fill} />
        }),
      )}
    </svg>
  )
}

const WEEKDAY = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']

export function WaterSection() {
  const today = useGameStore((s) => s.waterToday)
  const water = useGameStore((s) => s.profile?.water)
  const days = useGameStore((s) => s.waterDays)
  const drinkWater = useGameStore((s) => s.drinkWater)
  const undoWater = useGameStore((s) => s.undoWater)
  const yesterday = useGameStore((s) => s.waterYesterday)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [yesterdaySheet, setYesterdaySheet] = useState<'ask' | 'edit' | null>(null)
  const [askedYesterday, setAskedYesterday] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  useWaterRefresh()
  // Ao entrar na hidratação com ontem abaixo da meta, pergunta uma vez.
  if (yesterday?.ask && !askedYesterday) {
    setAskedYesterday(true)
    setYesterdaySheet('ask')
  }
  if (!water) return null
  const { settings } = water
  const ml = today?.ml ?? 0
  const goal = goalCups(settings)
  const cups = cupsDrunk(ml, settings.cupMl)
  const met = ml >= settings.goalMl
  const streak = liveStreak(water.streak, dateKey(new Date()))

  async function drink() {
    const result = await drinkWater()
    setNotice(result === 'cap' ? 'Limite de hoje atingido: 1,5× a meta.' : result === 'error' ? 'Não foi possível registrar. Tente de novo.' : null)
  }

  async function undo() {
    const result = await undoWater()
    setNotice(result === 'error' ? 'Não foi possível desfazer. Tente de novo.' : null)
  }

  // Últimos 7 dias, terminando hoje.
  const week = Array.from({ length: 7 }, (_, index) => {
    const date = new Date()
    date.setDate(date.getDate() - (6 - index))
    const key = dateKey(date)
    const entry = key === today?.day ? { ml, goalMl: settings.goalMl } : days.find((item) => item.day === key)
    return { key, label: WEEKDAY[date.getDay()]!, ratio: entry ? Math.min(1, entry.ml / entry.goalMl) : 0, met: entry ? entry.ml >= entry.goalMl : false }
  })

  return (
    <div className="flex flex-col gap-3 px-5" data-water-section>
      <div className="flex items-center justify-between px-1">
        <p className="text-xs font-bold uppercase tracking-wide text-text-faint">Hidratação</p>
        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          aria-label="Ajustar hidratação"
          title="Ajustar meta, copo e lembretes"
          className="flex h-9 w-9 items-center justify-center rounded-full text-text-faint hover:text-accent"
        >
          <Settings2 size={16} />
        </button>
      </div>
      <Card className="flex flex-col gap-4">
        <div className="flex items-center gap-4">
          <WaterFlask ratio={ml / settings.goalMl} scale={6} />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <p className="text-lg font-bold text-text" data-water-count>
              {cups} de {goal} copos
            </p>
            <p className="text-xs text-text-muted">
              {formatWater(ml)} de {formatWater(settings.goalMl)} · copo de {formatWater(settings.cupMl)}
            </p>
            <p className={cn('text-xs font-semibold', met ? 'text-success' : 'text-text-faint')}>
              {met ? `Meta batida! +${WATER_XP} XP` : `Bata a meta: ${WATER_XP} XP e chance de baú`}
            </p>
            <p className={cn('flex items-center gap-1 text-xs font-bold', streak.count > 0 ? 'text-game-water' : 'text-text-faint')}>
              <WaterDrop muted={!streak.doneToday} />
              {streak.count === 1 ? '1 dia seguido' : `${streak.count} dias seguidos`}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button fullWidth icon={<GlassWater size={16} />} onClick={() => void drink()} disabled={!today || !canDrink(ml, settings)}>
            +1 copo
          </Button>
          <Button variant="secondary" icon={<Undo2 size={16} />} onClick={() => void undo()} disabled={!today || ml === 0} aria-label="Desfazer o último copo">
            Desfazer
          </Button>
        </div>
        {notice && <p className="text-xs text-danger" role="status">{notice}</p>}
        {yesterday?.open && (
          <button type="button" onClick={() => setYesterdaySheet('edit')} className="-mt-1 self-start text-xs font-semibold text-text-muted hover:text-accent">
            Esqueceu de marcar ontem?
          </button>
        )}
        <div className="flex items-end justify-between gap-1.5 border-t border-border-soft pt-3" aria-label="Últimos 7 dias" role="img">
          {week.map((day) => (
            <div key={day.key} className="flex flex-1 flex-col items-center gap-1" title={day.met ? 'Meta batida' : undefined}>
              <div className="flex h-12 w-full max-w-6 items-end overflow-hidden rounded-md bg-surface-alt">
                <div className="w-full rounded-md" style={{ height: `${day.ratio * 100}%`, backgroundColor: day.met ? 'var(--color-game-water)' : 'var(--color-game-water-light)' }} />
              </div>
              <span className={cn('text-[11px] font-medium', day.key === today?.day ? 'text-accent' : 'text-text-faint')}>{day.label}</span>
            </div>
          ))}
        </div>
      </Card>
      <WaterSettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <YesterdaySheet open={yesterdaySheet !== null} startEditing={yesterdaySheet === 'edit'} onClose={() => setYesterdaySheet(null)} />
    </div>
  )
}

const HOURS = Array.from({ length: 25 }, (_, hour) => hour)

function HourPicker({ label, value, options, onChange }: { label: string; value: number; options: number[]; onChange: (hour: number) => void }) {
  return (
    <div className="flex flex-1 flex-col gap-1.5">
      <span className="text-sm font-medium text-text-muted">{label}</span>
      <DropdownMenu
        label={label}
        width="full"
        renderTrigger={({ open, toggle }) => (
          <button
            type="button"
            onClick={toggle}
            aria-haspopup="menu"
            aria-expanded={open}
            aria-label={`${label}: ${hourLabel(value)}`}
            className="ui-field flex h-13 w-full items-center gap-2 rounded-2xl border border-border bg-surface px-4 text-left text-[15px] text-text focus-visible:border-accent focus-visible:outline-none"
          >
            <Clock size={15} className="text-text-faint" />
            {hourLabel(value)}
          </button>
        )}
      >
        {(close) => options.map((hour) => (
          <MenuItem key={hour} icon={<Clock size={14} />} label={hourLabel(hour)} selected={hour === value} onClick={() => { close(); onChange(hour) }} />
        ))}
      </DropdownMenu>
    </div>
  )
}

function WaterSettingsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const settings = useGameStore((s) => s.profile?.water?.settings)
  const setWaterSettings = useGameStore((s) => s.setWaterSettings)
  if (!settings) return null
  const changeGoal = (delta: number) => setWaterSettings({ goalMl: Math.min(WATER_GOAL_MAX, Math.max(WATER_GOAL_MIN, settings.goalMl + delta)) })
  const changeCup = (delta: number) => setWaterSettings({ cupMl: Math.min(CUP_MAX, Math.max(CUP_MIN, settings.cupMl + delta)) })

  return (
    <Sheet open={open} onClose={onClose} title="Hidratação">
      <div className="flex flex-col gap-5 pb-2">
        <div className="flex flex-col gap-1.5">
          <span className="flex items-center gap-1.5 text-sm font-medium text-text-muted">
            <Target size={14} /> Meta do dia
          </span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => changeGoal(-WATER_GOAL_STEP)}
              disabled={settings.goalMl <= WATER_GOAL_MIN}
              aria-label="Diminuir a meta"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-surface text-text-muted disabled:opacity-40"
            >
              <Minus size={16} />
            </button>
            <p className="flex-1 text-center text-lg font-bold text-text" data-water-goal>
              {formatWater(settings.goalMl)} <span className="text-sm font-medium text-text-muted">· {goalCups(settings)} copos</span>
            </p>
            <button
              type="button"
              onClick={() => changeGoal(WATER_GOAL_STEP)}
              disabled={settings.goalMl >= WATER_GOAL_MAX}
              aria-label="Aumentar a meta"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-surface text-text-muted disabled:opacity-40"
            >
              <Plus size={16} />
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="flex items-center gap-1.5 text-sm font-medium text-text-muted">
            <GlassWater size={14} /> Tamanho do copo
          </span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => changeCup(-CUP_STEP)}
              disabled={settings.cupMl <= CUP_MIN}
              aria-label="Diminuir o copo"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-surface text-text-muted disabled:opacity-40"
            >
              <Minus size={16} />
            </button>
            <p className="flex-1 text-center text-lg font-bold text-text" data-water-cup>
              {formatWater(settings.cupMl)}
            </p>
            <button
              type="button"
              onClick={() => changeCup(CUP_STEP)}
              disabled={settings.cupMl >= CUP_MAX}
              aria-label="Aumentar o copo"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-surface text-text-muted disabled:opacity-40"
            >
              <Plus size={16} />
            </button>
          </div>
          <div className="flex gap-1 rounded-full bg-surface p-1" role="radiogroup" aria-label="Tamanho do copo">
            {CUP_SIZES.map((size) => (
              <button
                key={size}
                type="button"
                role="radio"
                aria-checked={settings.cupMl === size}
                onClick={() => setWaterSettings({ cupMl: size })}
                className={cn('h-9 flex-1 rounded-full text-sm font-semibold', settings.cupMl === size ? 'bg-accent text-white' : 'text-text-faint')}
              >
                {formatWater(size)}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-3 rounded-xl bg-surface px-4 py-3.5">
            <Bell size={17} className="text-text-muted" />
            <div className="flex-1">
              <p className="text-sm font-medium text-text">Lembretes do companheiro</p>
              <p className="text-xs text-text-faint">Ele aparece quando você fica para trás no ritmo do dia.</p>
            </div>
            <Switch checked={settings.reminders} onChange={() => setWaterSettings({ reminders: !settings.reminders })} aria-label="Lembretes de água" />
          </div>
          <div className="flex gap-3">
            <HourPicker label="Começa às" value={settings.startHour} options={HOURS.filter((hour) => hour < settings.endHour)} onChange={(startHour) => setWaterSettings({ startHour })} />
            <HourPicker label="Termina às" value={settings.endHour} options={HOURS.filter((hour) => hour > settings.startHour)} onChange={(endHour) => setWaterSettings({ endHour })} />
          </div>
          <p className="px-1 text-xs text-text-faint">O ritmo esperado e os lembretes valem só dentro desse horário.</p>
        </div>
      </div>
    </Sheet>
  )
}
