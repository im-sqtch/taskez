import { create } from 'zustand'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { fireAndForget, supabase } from '@/lib/supabase'

// Modo game: só existe para quem o ativou. O XP é pago pelo banco (gatilhos
// em tarefas, projetos e timers de foco); aqui só se lê o perfil e se avisa a
// interface quando o XP muda, para mostrar o "+25 XP" e a subida de nível.

interface GameProfileRow {
  enabled: boolean
  xp: number
}

export interface GameProfile {
  enabled: boolean
  xp: number
}

export interface XpChange {
  id: number
  from: number
  to: number
}

interface GameState {
  userId: string | null
  // null: a conta nunca ativou o modo.
  profile: GameProfile | null
  lastChange: XpChange | null
  // Mostra a boas-vindas logo depois de ativar.
  justActivated: boolean
  load: (userId: string | null) => Promise<void>
  refresh: () => Promise<void>
  setEnabled: (enabled: boolean) => void
  checkCode: (code: string) => Promise<string | null>
  redeemCode: (code: string) => Promise<boolean>
  dismissWelcome: () => void
}

let channel: RealtimeChannel | null = null
let changeId = 0

function mapProfile(row: GameProfileRow): GameProfile {
  return { enabled: row.enabled, xp: row.xp }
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
      .subscribe()
  }

  return {
    userId: null,
    profile: null,
    lastChange: null,
    justActivated: false,

    load: async (userId) => {
      if (get().userId === userId) return
      set({ userId, profile: null, lastChange: null, justActivated: false })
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
      const { data } = await supabase.from('game_profiles').select('enabled, xp').eq('user_id', userId).maybeSingle()
      if (get().userId !== userId) return
      applyProfile(data ? mapProfile(data as GameProfileRow) : null)
    },

    setEnabled: (enabled) => {
      const { userId, profile } = get()
      if (!userId || !profile) return
      set({ profile: { ...profile, enabled } })
      fireAndForget(supabase.from('game_profiles').update({ enabled }).eq('user_id', userId))
    },

    checkCode: async (code) => {
      const { data } = await supabase.rpc('check_invite_code', { p_code: code })
      return typeof data === 'string' ? data : null
    },

    redeemCode: async (code) => {
      const { data } = await supabase.rpc('redeem_invite_code', { p_code: code })
      if (data !== true) return false
      await get().refresh()
      set({ justActivated: true })
      return true
    },

    dismissWelcome: () => set({ justActivated: false }),
  }
})

export function useGameEnabled(): boolean {
  return useGameStore((s) => Boolean(s.profile?.enabled))
}
