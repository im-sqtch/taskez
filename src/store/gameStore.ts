import { create } from 'zustand'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { fireAndForget, supabase } from '@/lib/supabase'
import { useThemeStore } from '@/store/themeStore'
import { isCompanionModel, type CompanionModel } from '@/lib/companionSprites'
import type { StreakState } from '@/lib/gameAchievements'

// Modo game: só existe para quem o ativou. O XP é pago pelo banco (gatilhos
// em tarefas, projetos e timers de foco); aqui só se lê o perfil e se avisa a
// interface quando o XP muda, para mostrar o "+25 XP" e a subida de nível.

interface GameProfileRow {
  enabled: boolean
  xp: number
  // Colunas mais novas: podem faltar enquanto a migration não foi aplicada.
  sound_enabled?: boolean
  avatar?: string
  companion_auto?: boolean
  streak_current?: number
  streak_best?: number
  streak_last_day?: string | null
  streak_freezes?: number
}

export interface UnlockedAchievement {
  code: string
  unlockedAt: string
}

export interface GameProfile {
  enabled: boolean
  xp: number
  soundEnabled: boolean
  avatar: CompanionModel
  // O companheiro aparece sozinho de vez em quando.
  companionAuto: boolean
  streak: StreakState
}

export interface XpChange {
  id: number
  from: number
  to: number
}

interface GameState {
  userId: string | null
  // Já se sabe se a conta tem o modo (o perfil do jogo foi lido).
  loaded: boolean
  // null: a conta nunca ativou o modo.
  profile: GameProfile | null
  lastChange: XpChange | null
  achievements: UnlockedAchievement[]
  // Conquista que acabou de ser liberada (para o aviso e o companheiro).
  lastAchievement: { id: number; code: string } | null
  // Mostra a boas-vindas logo depois de ativar.
  justActivated: boolean
  load: (userId: string | null) => Promise<void>
  refresh: () => Promise<void>
  setEnabled: (enabled: boolean) => void
  setSoundEnabled: (enabled: boolean) => void
  setAvatar: (avatar: CompanionModel) => void
  setCompanionAuto: (enabled: boolean) => void
  checkCode: (code: string) => Promise<string | null>
  redeemCode: (code: string) => Promise<boolean>
  dismissWelcome: () => void
}

let channel: RealtimeChannel | null = null
let changeId = 0

function mapProfile(row: GameProfileRow): GameProfile {
  return {
    enabled: row.enabled,
    xp: row.xp,
    soundEnabled: row.sound_enabled ?? true,
    avatar: isCompanionModel(row.avatar) ? row.avatar : 'musgo',
    companionAuto: row.companion_auto ?? true,
    streak: {
      current: row.streak_current ?? 0,
      best: row.streak_best ?? 0,
      lastDay: row.streak_last_day ?? null,
      freezes: row.streak_freezes ?? 0,
    },
  }
}

export const useGameStore = create<GameState>()((set, get) => {
  // Troca o perfil e, se o XP mudou, registra a mudança para a interface animar.
  function applyProfile(next: GameProfile | null) {
    const previous = get().profile
    const changed = previous && next && previous.enabled && next.enabled && previous.xp !== next.xp
    set({
      profile: next,
      ...(changed ? { lastChange: { id: ++changeId, from: previous.xp, to: next.xp } } : {}),
    })
  }

  function subscribe(userId: string) {
    if (channel) void supabase.removeChannel(channel)
    channel = supabase
      .channel(`game:${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'game_profiles', filter: `user_id=eq.${userId}` }, (payload) => {
        if (get().userId !== userId) return
        if (payload.eventType === 'DELETE') applyProfile(null)
        else applyProfile(mapProfile(payload.new as GameProfileRow))
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'game_achievements', filter: `user_id=eq.${userId}` }, (payload) => {
        if (get().userId !== userId) return
        const row = payload.new as { code: string; unlocked_at: string }
        if (get().achievements.some((item) => item.code === row.code)) return
        set((state) => ({
          achievements: [...state.achievements, { code: row.code, unlockedAt: row.unlocked_at }],
          lastAchievement: { id: ++changeId, code: row.code },
        }))
      })
      .subscribe()
  }

  return {
    userId: null,
    loaded: false,
    profile: null,
    lastChange: null,
    achievements: [],
    lastAchievement: null,
    justActivated: false,

    load: async (userId) => {
      if (get().userId === userId) return
      set({ userId, loaded: !userId, profile: null, lastChange: null, achievements: [], lastAchievement: null, justActivated: false })
      if (!userId) {
        if (channel) void supabase.removeChannel(channel)
        channel = null
        return
      }
      subscribe(userId)
      await get().refresh()
    },

    refresh: async () => {
      const userId = get().userId
      if (!userId) return
      const { data, error } = await supabase.from('game_profiles').select('*').eq('user_id', userId).maybeSingle()
      if (get().userId !== userId) return
      // Sem rede, mantém o que já se sabia em vez de "desligar" o jogo.
      if (error && get().loaded) return
      applyProfile(data ? mapProfile(data as GameProfileRow) : null)
      set({ loaded: true })
      if (!data) return
      const { data: unlocked } = await supabase.from('game_achievements').select('code, unlocked_at').eq('user_id', userId)
      if (get().userId !== userId || !unlocked) return
      set({ achievements: (unlocked as { code: string; unlocked_at: string }[]).map((row) => ({ code: row.code, unlockedAt: row.unlocked_at })) })
    },

    setEnabled: (enabled) => {
      const { userId, profile } = get()
      if (!userId || !profile) return
      set({ profile: { ...profile, enabled } })
      fireAndForget(supabase.from('game_profiles').update({ enabled }).eq('user_id', userId))
      // Ligar o modo veste o tema game; desligar volta ao escuro.
      const { theme, setTheme } = useThemeStore.getState()
      if (enabled) setTheme('game')
      else if (theme === 'game') setTheme('dark')
    },

    setSoundEnabled: (soundEnabled) => {
      const { userId, profile } = get()
      if (!userId || !profile) return
      set({ profile: { ...profile, soundEnabled } })
      fireAndForget(supabase.from('game_profiles').update({ sound_enabled: soundEnabled }).eq('user_id', userId))
    },

    setAvatar: (avatar) => {
      const { userId, profile } = get()
      if (!userId || !profile) return
      set({ profile: { ...profile, avatar } })
      fireAndForget(supabase.from('game_profiles').update({ avatar }).eq('user_id', userId))
    },

    setCompanionAuto: (companionAuto) => {
      const { userId, profile } = get()
      if (!userId || !profile) return
      set({ profile: { ...profile, companionAuto } })
      fireAndForget(supabase.from('game_profiles').update({ companion_auto: companionAuto }).eq('user_id', userId))
    },

    checkCode: async (code) => {
      const { data } = await supabase.rpc('check_invite_code', { p_code: code })
      return typeof data === 'string' ? data : null
    },

    redeemCode: async (code) => {
      const { data } = await supabase.rpc('redeem_invite_code', { p_code: code })
      if (data !== true) return false
      await get().refresh()
      useThemeStore.getState().setTheme('game')
      set({ justActivated: true })
      return true
    },

    dismissWelcome: () => set({ justActivated: false }),
  }
})

export function useGameEnabled(): boolean {
  return useGameStore((s) => Boolean(s.profile?.enabled))
}

// O tema game está vestido agora (tema escolhido e modo ligado)? Enquanto o
// perfil do jogo carrega, confia no tema salvo para não piscar.
export function useIsGameTheme(): boolean {
  const theme = useThemeStore((s) => s.theme)
  const enabled = useGameStore((s) => !s.loaded || Boolean(s.profile?.enabled))
  return theme === 'game' && enabled
}
