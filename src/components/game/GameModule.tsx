import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Blend, Gamepad2, Image as ImageIcon, Leaf, MessageCircle, Volume2, VolumeX } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { CompanionLayer } from '@/components/game/CompanionLayer'
import { ThemeDecor } from '@/components/game/ThemeDecor'
import { CompanionSprite } from '@/components/game/CompanionSprite'
import { PixelIcon } from '@/components/game/PixelIcon'
import { WaterChip } from '@/components/game/WaterTracker'
import { dateKey } from '@/lib/calendar'
import { achievementByCode, liveStreak } from '@/lib/gameAchievements'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Switch } from '@/components/ui/Switch'
import { LiquidXpBar } from '@/components/game/LiquidXpBar'
import { levelForXp, levelName, levelProgress, levelTier, XP_BY_PRIORITY } from '@/lib/game'
import { playAchievement, playChest, playLevelUp, playXpGain, playXpLoss, setSoundPack } from '@/lib/gameSound'
import { CoinAmount } from '@/components/game/CoinAmount'
import { PixelArtView, StreakFlame } from '@/components/game/ItemIcon'
import { chestArt } from '@/lib/gameItemArt'
import { CHEST_LABELS, paletteVeil, type ItemRarity } from '@/lib/gameShop'
import { cn } from '@/lib/utils'
import { useGameStore } from '@/store/gameStore'
import { useUiStore } from '@/store/uiStore'

// Tudo o que é visual do modo game mora neste módulo, carregado sob demanda
// (ver ./index.tsx): quem não ativou o modo nunca baixa este código.

// Borda pixelada (cantos em degrau) feita só com sombras.
const PIXEL_FRAME = [
  '0 -3px 0 0 var(--color-game-ink)',
  '0 3px 0 0 var(--color-game-ink)',
  '-3px 0 0 0 var(--color-game-ink)',
  '3px 0 0 0 var(--color-game-ink)',
  '0 9px 0 0 rgb(0 0 0 / 0.25)',
].join(', ')

export const NOTCHED = 'polygon(0 3px, 3px 3px, 3px 0, calc(100% - 3px) 0, calc(100% - 3px) 3px, 100% 3px, 100% calc(100% - 3px), calc(100% - 3px) calc(100% - 3px), calc(100% - 3px) 100%, 3px 100%, 3px calc(100% - 3px), 0 calc(100% - 3px))'

export function LevelBadge({ level, size = 'md' }: { level: number; size?: 'sm' | 'md' }) {
  const tier = levelTier(level)
  return (
    <span
      className={cn(
        'relative flex shrink-0 flex-col items-center justify-center bg-game-ink font-bold leading-none text-game-cream',
        size === 'md' ? 'h-11 w-11 gap-0.5' : 'h-9 w-9 gap-px',
      )}
      style={{ clipPath: NOTCHED }}
      title={`Nível ${level}`}
    >
      <span className={cn('uppercase tracking-wider opacity-70', size === 'md' ? 'text-[8px]' : 'text-[7px]')}>Nv</span>
      <span className={size === 'md' ? 'text-[16px]' : 'text-sm'}>{level}</span>
      <span className="absolute inset-x-[3px] bottom-0 h-[3px]" style={{ backgroundColor: `var(--color-game-${tier})` }} />
    </span>
  )
}

interface GameHudProps {
  // lobby: placa do jogador na própria tela do companheiro (sem a cabeça
  // dele e sem levar de volta à mesma tela).
  variant: 'card' | 'compact' | 'sidebar' | 'lobby'
  collapsed?: boolean
}

export function GameHud({ variant, collapsed }: GameHudProps) {
  const xp = useGameStore((s) => s.profile?.xp ?? 0)
  const avatar = useGameStore((s) => s.profile?.avatar ?? 'broto')
  const accessory = useGameStore((s) => s.profile?.accessory)
  const equipment = useGameStore((s) => s.profile?.equipment)
  const coins = useGameStore((s) => s.profile?.coins ?? 0)
  const streakState = useGameStore((s) => s.profile?.streak)
  const navigate = useNavigate()
  const callCompanion = useUiStore((s) => s.callCompanion)
  const progress = levelProgress(xp)
  // O card todo leva à tela do game; os botões dentro dele (loja, conquistas,
  // água, a cabeça do companheiro) fazem o que é deles.
  const openGame = (event: React.MouseEvent) => {
    if (variant === 'lobby' || (event.target as HTMLElement).closest('button, a')) return
    navigate('/companion')
  }
  const streak = streakState ? liveStreak(streakState, dateKey(new Date())) : null

  if (variant === 'sidebar' && collapsed) {
    return (
      <div className="mb-2 flex justify-center">
        <button type="button" onClick={() => navigate('/companion')} aria-label="Abrir companheiro" title={`Nível ${progress.level} · Abrir companheiro`}>
          <LevelBadge level={progress.level} size="sm" />
        </button>
      </div>
    )
  }

  // A cabeça do companheiro chama ele para conversar, na mesma tela.
  const companionButton = (
    <button
      type="button"
      onClick={callCompanion}
      aria-label="Chamar o companheiro para conversar"
      title="Conversar com o companheiro"
      data-companion-call
      className="-my-2 -mr-1 shrink-0 rounded-lg outline-none transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-accent"
    >
      <CompanionSprite model={avatar} anim="idle" accessory={accessory} equipment={equipment} scale={variant === 'card' ? 2 : variant === 'sidebar' ? 2.2 : 1.5} portrait />
    </button>
  )

  const streakButton = streak && (
    <button
      type="button"
      onClick={() => navigate('/achievements')}
      aria-label={`Sequência de ${streak.count} dias · ver conquistas`}
      title={streak.atRisk ? 'Conclua uma tarefa no prazo hoje para manter a sequência' : `Sequência de ${streak.count} dias`}
      className={cn(
        'flex shrink-0 items-center gap-0.5 rounded-md px-1 py-0.5 text-xs font-bold transition-colors hover:bg-surface-alt',
        streak.count === 0 ? 'text-text-faint' : streak.doneToday ? 'text-warning' : 'text-text-muted',
      )}
    >
      <StreakFlame muted={!streak.doneToday} />
      {streak.count}
    </button>
  )

  const coinsButton = (
    <button
      type="button"
      onClick={() => navigate('/shop')}
      aria-label={`${coins} task coins · abrir a loja`}
      title="Task coins · abrir a loja"
      className="-my-0.5 flex shrink-0 items-center rounded-md px-1 py-0.5 text-[11px] text-text-muted transition-colors hover:bg-surface-alt"
    >
      <CoinAmount value={coins} />
    </button>
  )

  // Na sidebar, estreita, cada informação ganha a própria linha:
  // identidade, barra, XP e, por último, sequência, moedas e água.
  if (variant === 'sidebar') {
    return (
      <div onClick={openGame} className="mb-2 flex cursor-pointer flex-col gap-1.5 rounded-xl bg-surface px-3 pb-2 pt-2">
        <div className="flex items-center gap-2.5">
          <LevelBadge level={progress.level} size="sm" />
          <p title={progress.name} className="min-w-0 flex-1 truncate text-sm font-bold text-text">{progress.name}</p>
          {companionButton}
        </div>
        <div className="flex flex-col gap-1">
          <LiquidXpBar xp={xp} size="sm" />
          <div className="flex items-center justify-between text-[11px] font-medium text-text-faint">
            <span>{xp} XP</span>
            <span>{progress.max ? 'nível máximo' : `faltam ${progress.toNext}`}</span>
          </div>
        </div>
        <div className="flex items-center justify-between">
          {streakButton ?? <span />}
          {coinsButton}
          <WaterChip />
        </div>
      </div>
    )
  }

  const big = variant === 'card' || variant === 'lobby'
  const body = (
    <div onClick={openGame} className={cn('flex flex-col', variant !== 'lobby' && 'cursor-pointer', big ? 'gap-3.5' : 'gap-2.5')}>
      <div className="flex items-center gap-2.5">
        <LevelBadge level={progress.level} size={big ? 'md' : 'sm'} />
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-2">
            <p className={cn('truncate font-bold text-text', big ? 'text-[16px]' : 'text-sm')}>{progress.name}</p>
            {streakButton}
            <WaterChip />
          </div>
          <div className="flex items-center gap-1.5">
            <p className="min-w-0 truncate text-[11px] font-medium text-text-faint">
              {progress.max ? `${xp} XP · nível máximo` : big ? `${xp} XP · faltam ${progress.toNext} para o nível ${progress.level + 1}` : `${xp} XP · faltam ${progress.toNext}`}
            </p>
            {variant !== 'lobby' && coinsButton}
          </div>
        </div>
        {variant !== 'lobby' && companionButton}
      </div>
      <LiquidXpBar xp={xp} size={big ? 'md' : 'sm'} />
    </div>
  )

  if (variant === 'card') return <Card>{body}</Card>
  return body
}

interface FloatingChip {
  id: number
  kind: 'xp' | 'coins' | 'achievement' | 'chest'
  delta: number
  // Nome da conquista liberada.
  achievement?: string
  // Raridade do baú ganho.
  chest?: ItemRarity
}

interface Celebration {
  kind: 'welcome' | 'levelUp'
  level: number
}

export function GameLayer() {
  const lastChange = useGameStore((s) => s.lastChange)
  const justActivated = useGameStore((s) => s.justActivated)
  const dismissWelcome = useGameStore((s) => s.dismissWelcome)
  const [chips, setChips] = useState<FloatingChip[]>([])
  const [levelUp, setLevelUp] = useState<number | null>(null)
  const [seenChange, setSeenChange] = useState(lastChange?.id ?? 0)
  const reduceMotion = useReducedMotion()

  // Cada mudança de XP vira um "+25 XP" que sobe e some; subir de nível abre a comemoração.
  if (lastChange && lastChange.id !== seenChange) {
    setSeenChange(lastChange.id)
    setChips((current) => [...current, { id: lastChange.id, kind: 'xp', delta: lastChange.to - lastChange.from }])
    const level = levelForXp(lastChange.to)
    if (level > levelForXp(lastChange.from)) setLevelUp(level)
  }

  // Conquista liberada: aviso no topo, com som.
  const lastAchievement = useGameStore((s) => s.lastAchievement)
  const [seenAchievement, setSeenAchievement] = useState(lastAchievement?.id ?? 0)
  if (lastAchievement && lastAchievement.id !== seenAchievement) {
    setSeenAchievement(lastAchievement.id)
    const achievement = achievementByCode(lastAchievement.code)
    if (achievement) setChips((current) => [...current, { id: lastAchievement.id, kind: 'achievement', delta: 0, achievement: achievement.name }])
  }

  // Moedas que entram ou saem (baú aberto, compra, desmonte).
  const lastCoinChange = useGameStore((s) => s.lastCoinChange)
  const [seenCoins, setSeenCoins] = useState(lastCoinChange?.id ?? 0)
  if (lastCoinChange && lastCoinChange.id !== seenCoins) {
    setSeenCoins(lastCoinChange.id)
    setChips((current) => [...current, { id: lastCoinChange.id, kind: 'coins', delta: lastCoinChange.delta }])
  }

  // Baú ganho: aviso na tela sempre, com som.
  const lastChest = useGameStore((s) => s.lastChest)
  const [seenChest, setSeenChest] = useState(lastChest?.id ?? 0)
  if (lastChest && lastChest.id !== seenChest) {
    setSeenChest(lastChest.id)
    setChips((current) => [...current, { id: lastChest.id, kind: 'chest', delta: 0, chest: lastChest.rarity }])
  }

  // Som de cada mudança (moedinha, perda ou fanfarra de nível), se não estiver silenciado.
  const soundEnabled = useGameStore((s) => s.profile?.soundEnabled ?? true)
  const soundPack = useGameStore((s) => s.profile?.soundPack ?? 'classic')
  useEffect(() => setSoundPack(soundPack), [soundPack])
  const playedChange = useRef(lastChange?.id ?? 0)
  useEffect(() => {
    if (!lastChange || lastChange.id === playedChange.current) return
    playedChange.current = lastChange.id
    if (!soundEnabled) return
    if (levelForXp(lastChange.to) > levelForXp(lastChange.from)) playLevelUp()
    else if (lastChange.to > lastChange.from) playXpGain()
    else playXpLoss()
  }, [lastChange, soundEnabled])

  const playedAchievement = useRef(lastAchievement?.id ?? 0)
  useEffect(() => {
    if (!lastAchievement || lastAchievement.id === playedAchievement.current) return
    playedAchievement.current = lastAchievement.id
    if (soundEnabled) window.setTimeout(playAchievement, 450)
  }, [lastAchievement, soundEnabled])

  const playedChest = useRef(lastChest?.id ?? 0)
  useEffect(() => {
    if (!lastChest || lastChest.id === playedChest.current) return
    playedChest.current = lastChest.id
    if (soundEnabled) window.setTimeout(playChest, 700)
  }, [lastChest, soundEnabled])

  useEffect(() => {
    if (chips.length === 0) return
    const id = window.setTimeout(() => setChips((current) => current.slice(1)), chips[0] && (chips[0].kind === 'achievement' || chips[0].kind === 'chest') ? 3500 : 1800)
    return () => window.clearTimeout(id)
  }, [chips])

  const celebrationOpen = Boolean(justActivated || levelUp)
  const celebration: Celebration | null = justActivated ? { kind: 'welcome', level: 1 } : levelUp ? { kind: 'levelUp', level: levelUp } : null

  function closeCelebration() {
    if (justActivated) dismissWelcome()
    else setLevelUp(null)
  }

  useEffect(() => {
    if (!celebration) return
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && closeCelebration()
    document.addEventListener('keydown', onKey)
    const auto = celebration.kind === 'levelUp' ? window.setTimeout(closeCelebration, 4000) : undefined
    return () => {
      document.removeEventListener('keydown', onKey)
      window.clearTimeout(auto)
    }
  })

  return createPortal(
    <>
      <ThemeDecor />
      <CompanionLayer blocked={celebrationOpen} />
      <div className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+12px)] z-[65] flex flex-col items-center gap-2">
        <AnimatePresence>
          {chips.map((chip) => (
            <motion.div
              key={chip.id}
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -16 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              role="status"
              className={cn(
                'flex items-center gap-2 bg-game-ink px-3.5 py-1.5 text-sm font-bold',
                chip.kind === 'achievement' || chip.kind === 'chest' || chip.kind === 'coins'
                  ? 'text-game-gold-light'
                  : chip.delta > 0
                    ? 'text-game-verdant-light'
                    : 'text-game-ember-light',
              )}
              style={{ clipPath: NOTCHED }}
            >
              {chip.kind === 'achievement' ? (
                <>
                  <PixelIcon name="medal" size={16} filled />
                  Conquista: {chip.achievement}
                </>
              ) : chip.kind === 'chest' ? (
                <>
                  <PixelArtView art={chestArt(chip.chest!)} scale={1.5} />
                  Você ganhou um {CHEST_LABELS[chip.chest!].toLowerCase()}!
                </>
              ) : chip.kind === 'coins' ? (
                <>
                  {chip.delta > 0 ? '+' : '−'}
                  <CoinAmount value={Math.abs(chip.delta)} />
                </>
              ) : (
                <>{chip.delta > 0 ? `+${chip.delta}` : `−${Math.abs(chip.delta)}`} XP</>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {celebration && (
          <motion.div
            key={`${celebration.kind}-${celebration.level}`}
            className="fixed inset-0 z-[70] flex items-center justify-center px-8"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
          >
            <div className="absolute inset-0 bg-black/55 backdrop-blur-sm" onClick={closeCelebration} />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={celebration.kind === 'welcome' ? 'Modo game ativado' : `Nível ${celebration.level}`}
              initial={reduceMotion ? undefined : { scale: 0.8, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 420, damping: 22 }}
              className="relative flex w-full max-w-xs flex-col items-center gap-4 bg-game-cream px-6 pb-6 pt-7 text-center text-game-ink"
              style={{ boxShadow: PIXEL_FRAME }}
            >
              <Sparkles animate={!reduceMotion} />
              <LevelBadge level={celebration.level} />
              {celebration.kind === 'welcome' ? (
                <>
                  <div className="flex flex-col gap-1.5">
                    <p className="text-xl font-black uppercase tracking-wide">Modo game ativado</p>
                    <p className="text-sm leading-relaxed opacity-80">
                      Conclua tarefas com prazo, dentro do prazo (dá para marcar até a meia-noite do dia seguinte), para ganhar XP: {XP_BY_PRIORITY.low} na baixa, {XP_BY_PRIORITY.medium} na média,{' '}
                      {XP_BY_PRIORITY.high} na alta e {XP_BY_PRIORITY.urgent} na urgente.
                    </p>
                    <p className="text-sm font-semibold">Você começa como {levelProgress(0).name}.</p>
                  </div>
                  <Button fullWidth size="md" onClick={closeCelebration}>
                    Bora!
                  </Button>
                </>
              ) : (
                <div className="flex flex-col gap-1">
                  <p className="text-xs font-bold uppercase tracking-[0.2em] opacity-60">Subiu de nível!</p>
                  <p className="text-3xl font-black uppercase">Nível {celebration.level}</p>
                  <p className="text-[16px] font-bold" style={{ color: `var(--color-game-${levelTier(celebration.level)}-dark)` }}>
                    {levelName(celebration.level)}
                  </p>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>,
    document.body,
  )
}

// Estrelinhas pixeladas em volta do cartão de comemoração.
function Sparkles({ animate }: { animate: boolean }) {
  const spots = [
    { left: '8%', top: '10%', delay: 0 },
    { left: '88%', top: '14%', delay: 0.3 },
    { left: '14%', top: '78%', delay: 0.6 },
    { left: '84%', top: '70%', delay: 0.15 },
    { left: '50%', top: '-6%', delay: 0.45 },
  ]
  return (
    <>
      {spots.map((spot, index) => (
        <motion.span
          key={index}
          aria-hidden
          className="pointer-events-none absolute h-3 w-3"
          style={{ left: spot.left, top: spot.top, background: 'var(--color-game-gold)', clipPath: 'polygon(33% 0, 66% 0, 66% 33%, 100% 33%, 100% 66%, 66% 66%, 66% 100%, 33% 100%, 33% 66%, 0 66%, 0 33%, 33% 33%)' }}
          animate={animate ? { opacity: [0, 1, 0], scale: [0.6, 1.2, 0.6] } : undefined}
          transition={animate ? { duration: 1.2, repeat: Infinity, delay: spot.delay, ease: 'easeInOut' } : undefined}
        />
      ))}
    </>
  )
}

// Barra do véu do fundo ilustrado, como a de volume: de 0% (paisagem com as
// cores vivas) a 100% (só a cor do tema). Antes de o usuário mexer, mostra o
// véu padrão da paleta atual; depois, o valor escolhido vale para todas.
function BgVeilControl({ veil, palette, onChange }: { veil: number | null; palette: string; onChange: (veil: number | null) => void }) {
  const value = veil ?? paletteVeil(palette)
  return (
    <div data-bg-veil-control className="flex flex-col gap-2 px-4 py-3.5">
      <div className="flex items-center gap-3">
        <Blend size={17} className="text-text-muted" />
        <div className="flex-1">
          <p className="text-sm font-medium text-text">Véu do fundo</p>
          <p className="text-xs text-text-faint">{veil === null ? 'Padrão do tema. Mexa na barra para usar o mesmo véu em todos.' : 'O mesmo véu em todos os temas.'}</p>
        </div>
        <span className="w-11 text-right text-sm font-semibold tabular-nums text-text">{value}%</span>
      </div>
      <input
        type="range"
        min={0}
        max={100}
        step={1}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        aria-label="Véu do fundo"
        aria-valuetext={`${value}%`}
        className="h-10 w-full cursor-pointer accent-accent focus-visible:outline-2 focus-visible:outline-accent"
      />
      {veil !== null && (
        <button
          type="button"
          onClick={() => onChange(null)}
          className="self-start rounded-full px-1 py-2 text-xs font-semibold text-accent hover:text-accent-hover focus-visible:outline-2 focus-visible:outline-accent"
        >
          Usar o padrão do tema
        </button>
      )}
    </div>
  )
}

export function GameSettingsSection() {
  const profile = useGameStore((s) => s.profile)
  const setEnabled = useGameStore((s) => s.setEnabled)
  const setSoundEnabled = useGameStore((s) => s.setSoundEnabled)
  const setCompanionAuto = useGameStore((s) => s.setCompanionAuto)
  const setThemeEffects = useGameStore((s) => s.setThemeEffects)
  const setThemeBackground = useGameStore((s) => s.setThemeBackground)
  const setBgVeil = useGameStore((s) => s.setBgVeil)
  if (!profile) return null
  const progress = levelProgress(profile.xp)
  return (
    <div className="flex flex-col gap-2 px-5">
      <p className="px-1 text-xs font-bold uppercase tracking-wide text-text-faint">Modo game</p>
      <div className="flex flex-col overflow-hidden rounded-xl bg-surface">
        <div className="flex items-center gap-3 border-b border-border-soft px-4 py-3.5 last:border-b-0">
          <Gamepad2 size={17} className="text-text-muted" />
          <div className="flex-1">
            <p className="text-sm font-medium text-text">Modo game</p>
            <p className="text-xs text-text-faint">
              {profile.enabled
                ? `Nível ${progress.level} · ${progress.name} · ${profile.xp} XP`
                : 'Desligado. Seu XP e seu nível ficam guardados.'}
            </p>
          </div>
          <Switch checked={profile.enabled} onChange={() => setEnabled(!profile.enabled)} aria-label="Modo game" />
        </div>
        {profile.enabled && (
          <div className="flex items-center gap-3 border-b border-border-soft px-4 py-3.5">
            <MessageCircle size={17} className="text-text-muted" />
            <p className="flex-1 text-sm font-medium text-text">Companheiro aparece sozinho</p>
            <Switch checked={profile.companionAuto} onChange={() => setCompanionAuto(!profile.companionAuto)} aria-label="Companheiro aparece sozinho" />
          </div>
        )}
        {profile.enabled && (
          <div className="flex items-center gap-3 border-b border-border-soft px-4 py-3.5">
            {profile.soundEnabled ? <Volume2 size={17} className="text-text-muted" /> : <VolumeX size={17} className="text-text-muted" />}
            <p className="flex-1 text-sm font-medium text-text">Sons do jogo</p>
            <Switch checked={profile.soundEnabled} onChange={() => setSoundEnabled(!profile.soundEnabled)} aria-label="Sons do jogo" />
          </div>
        )}
        {profile.enabled && (
          <div className="flex items-center gap-3 border-b border-border-soft px-4 py-3.5">
            <Leaf size={17} className="text-text-muted" />
            <div className="flex-1">
              <p className="text-sm font-medium text-text">Decoração do tema</p>
              <p className="text-xs text-text-faint">Plantas, folhas caindo, vaga-lumes e outros detalhes animados.</p>
            </div>
            <Switch checked={profile.themeEffects} onChange={() => setThemeEffects(!profile.themeEffects)} aria-label="Decoração do tema" />
          </div>
        )}
        {profile.enabled && (
          <div className="flex items-center gap-3 border-b border-border-soft px-4 py-3.5 last:border-b-0">
            <ImageIcon size={17} className="text-text-muted" />
            <div className="flex-1">
              <p className="text-sm font-medium text-text">Fundo ilustrado</p>
              <p className="text-xs text-text-faint">Troca os quadradinhos do fundo do tema game por uma paisagem.</p>
            </div>
            <Switch checked={profile.themeBackground} onChange={() => setThemeBackground(!profile.themeBackground)} aria-label="Fundo ilustrado" />
          </div>
        )}
        {profile.enabled && profile.themeBackground && (
          <BgVeilControl veil={profile.bgVeil} palette={profile.palette} onChange={setBgVeil} />
        )}
      </div>
    </div>
  )
}
