import { create } from 'zustand'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { fireAndForget, supabase } from '@/lib/supabase'
import { useThemeStore } from '@/store/themeStore'
import { isCompanionAccessory, isCompanionModel, type CompanionAccessory, type CompanionEquipment, type CompanionModel } from '@/lib/companionSprites'
import { isGamePalette, isSoundPack, type EquipSlot, type GamePalette, type ItemRarity, type SoundPack } from '@/lib/gameShop'
import type { StreakState } from '@/lib/gameAchievements'
import { DEFAULT_WATER, type WaterSettings } from '@/lib/gameWater'
import { dateKey } from '@/lib/calendar'
import { cleanVoicePack, setCompanionVoice, VOICE_TEMPLATES } from '@/lib/companionLines'

// Modo game: só existe para quem o ativou. O XP é pago pelo banco (gatilhos
// em tarefas, projetos e timers de foco); aqui só se lê o perfil e se avisa a
// interface quando o XP muda, para mostrar o "+25 XP" e a subida de nível.

interface GameProfileRow {
  enabled: boolean
  xp: number
  // Colunas mais novas: podem faltar enquanto a migration não foi aplicada.
  sound_enabled?: boolean
  ai_chat?: boolean
  theme_effects?: boolean
  theme_background?: boolean
  bg_veil?: number | null
  avatar?: string
  companion_auto?: boolean
  streak_current?: number
  streak_best?: number
  streak_last_day?: string | null
  streak_freezes?: number
  accessory?: string | null
  palette?: string
  sound_pack?: string
  coins?: number
  equip_weapon?: string | null
  equip_shield?: string | null
  equip_helmet?: string | null
  equip_armor?: string | null
  water_goal_ml?: number
  water_cup_ml?: number
  water_reminders?: boolean
  water_start_hour?: number
  water_end_hour?: number
  water_streak_current?: number
  water_streak_best?: number
  water_streak_last_day?: string | null
}

export interface WaterDay {
  // "AAAA-MM-DD" no fuso do perfil.
  day: string
  ml: number
  goalMl: number
}

interface WaterDayRow {
  day: string
  ml: number
  goal_ml: number
}

export type WaterResult = 'ok' | 'cap' | 'empty' | 'closed' | 'error'

export interface GameChest {
  id: string
  rarity: ItemRarity
  source: string
  createdAt: string
}

interface ChestRow {
  id: string
  rarity: ItemRarity
  source: string
  created_at: string
  opened_at: string | null
}

// O que saiu de um baú ou de vários (um código por item, com repetidos).
export interface ChestLoot {
  count: number
  coins: number
  items: string[]
}

export interface ShopOffer {
  item: string
  price: number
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
  accessory: CompanionAccessory | null
  palette: GamePalette
  soundPack: SoundPack
  // Task coins: a moeda da loja (vem dos baús).
  coins: number
  equipment: CompanionEquipment
  // Rastreador de água: configurações e sequência própria (sem congelamentos).
  water: { settings: WaterSettings; streak: StreakState }
  // Conversa livre com o companheiro (IA), ligada só no banco para quem aceitou.
  aiChat: boolean
  // Tema game: decoração animada e fundo ilustrado (ver ThemeDecor).
  themeEffects: boolean
  themeBackground: boolean
  // Véu do fundo ilustrado (0 a 100); nulo usa o padrão da paleta.
  bgVeil: number | null
}

export type BuyResult = { ok: true } | { ok: false; error: 'unknown' | 'owned' | 'insufficient' | 'max_freezes' | 'network' }

export interface XpChange {
  id: number
  from: number
  to: number
}

export interface CoinChange {
  id: number
  delta: number
}

interface GameState {
  userId: string | null
  // Já se sabe se a conta tem o modo (o perfil do jogo foi lido).
  loaded: boolean
  // null: a conta nunca ativou o modo.
  profile: GameProfile | null
  lastChange: XpChange | null
  lastCoinChange: CoinChange | null
  achievements: UnlockedAchievement[]
  // Itens que o jogador tem, com a quantidade (repetidos podem ser desmontados).
  inventory: Record<string, number>
  // Baús ainda fechados, guardados na tela do companheiro.
  chests: GameChest[]
  // Baú que acabou de chegar (para o aviso na tela).
  lastChest: { id: number; rarity: ItemRarity } | null
  offers: ShopOffer[]
  // Conquista que acabou de ser liberada (para o aviso e o companheiro).
  lastAchievement: { id: number; code: string } | null
  // Mostra a boas-vindas logo depois de ativar.
  justActivated: boolean
  // Água de hoje (null até carregar).
  waterToday: { day: string; ml: number } | null
  // Ontem, para quem esqueceu de marcar: pode ser corrigido até começar o novo dia.
  waterYesterday: { day: string; ml: number; goalMl: number; open: boolean; ask: boolean } | null
  // Últimos dias com registro (para o histórico da semana).
  waterDays: WaterDay[]
  load: (userId: string | null) => Promise<void>
  refresh: () => Promise<void>
  setEnabled: (enabled: boolean) => void
  setSoundEnabled: (enabled: boolean) => void
  setAvatar: (avatar: CompanionModel) => void
  setCompanionAuto: (enabled: boolean) => void
  setThemeEffects: (enabled: boolean) => void
  setThemeBackground: (enabled: boolean) => void
  setBgVeil: (veil: number | null) => void
  setAccessory: (accessory: CompanionAccessory | null) => void
  setPalette: (palette: GamePalette) => void
  setSoundPack: (pack: SoundPack) => void
  buy: (item: string) => Promise<BuyResult>
  openChest: (id: string) => Promise<ChestLoot | null>
  openAllChests: () => Promise<ChestLoot | null>
  dismantle: (item: string) => Promise<number | null>
  equip: (slot: EquipSlot, item: string | null) => Promise<boolean>
  loadOffers: () => Promise<void>
  // Falas do dia na voz do companheiro, escritas pela IA (uma vez por dia).
  loadCompanionVoice: () => Promise<void>
  checkCode: (code: string) => Promise<string | null>
  redeemCode: (code: string) => Promise<boolean>
  dismissWelcome: () => void
  loadWater: () => Promise<void>
  drinkWater: () => Promise<WaterResult>
  undoWater: () => Promise<WaterResult>
  drinkWaterYesterday: () => Promise<WaterResult>
  undoWaterYesterday: () => Promise<WaterResult>
  startWaterDay: () => Promise<void>
  setWaterSettings: (patch: Partial<WaterSettings>) => void
}

let channel: RealtimeChannel | null = null
// Voz do dia já pedida nesta sessão (usuário, dia e companheiro).
let voiceRequested = ''
let changeId = 0
let veilTimer = 0

function mapProfile(row: GameProfileRow): GameProfile {
  return {
    enabled: row.enabled,
    xp: row.xp,
    soundEnabled: row.sound_enabled ?? true,
    aiChat: row.ai_chat ?? false,
    themeEffects: row.theme_effects ?? true,
    themeBackground: row.theme_background ?? false,
    bgVeil: typeof row.bg_veil === 'number' ? row.bg_veil : null,
    avatar: isCompanionModel(row.avatar) ? row.avatar : 'broto',
    companionAuto: row.companion_auto ?? true,
    streak: {
      current: row.streak_current ?? 0,
      best: row.streak_best ?? 0,
      lastDay: row.streak_last_day ?? null,
      freezes: row.streak_freezes ?? 0,
    },
    accessory: isCompanionAccessory(row.accessory) ? row.accessory : null,
    palette: isGamePalette(row.palette) ? row.palette : 'forest',
    soundPack: isSoundPack(row.sound_pack) ? row.sound_pack : 'classic',
    coins: row.coins ?? 0,
    equipment: { weapon: row.equip_weapon ?? null, shield: row.equip_shield ?? null, helmet: row.equip_helmet ?? null, armor: row.equip_armor ?? null },
    water: {
      settings: {
        goalMl: row.water_goal_ml ?? DEFAULT_WATER.goalMl,
        cupMl: row.water_cup_ml ?? DEFAULT_WATER.cupMl,
        reminders: row.water_reminders ?? DEFAULT_WATER.reminders,
        startHour: row.water_start_hour ?? DEFAULT_WATER.startHour,
        endHour: row.water_end_hour ?? DEFAULT_WATER.endHour,
      },
      streak: { current: row.water_streak_current ?? 0, best: row.water_streak_best ?? 0, lastDay: row.water_streak_last_day ?? null, freezes: 0 },
    },
  }
}

const WATER_COLUMNS: Record<keyof WaterSettings, string> = {
  goalMl: 'water_goal_ml',
  cupMl: 'water_cup_ml',
  reminders: 'water_reminders',
  startHour: 'water_start_hour',
  endHour: 'water_end_hour',
}

function mapWaterDay(row: WaterDayRow): WaterDay {
  return { day: row.day, ml: row.ml, goalMl: row.goal_ml }
}

function mapChest(row: ChestRow): GameChest {
  return { id: row.id, rarity: row.rarity, source: row.source, createdAt: row.created_at }
}

export const useGameStore = create<GameState>()((set, get) => {
  // Troca o perfil e, se o XP mudou, registra a mudança para a interface animar.
  function applyProfile(next: GameProfile | null) {
    const previous = get().profile
    const changed = previous && next && previous.enabled && next.enabled && previous.xp !== next.xp
    const coinsChanged = previous && next && previous.enabled && next.enabled && previous.coins !== next.coins
    set({
      profile: next,
      ...(changed ? { lastChange: { id: ++changeId, from: previous.xp, to: next.xp } } : {}),
      ...(coinsChanged ? { lastCoinChange: { id: ++changeId, delta: next.coins - previous.coins } } : {}),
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
      .on('postgres_changes', { event: '*', schema: 'public', table: 'game_chests', filter: `user_id=eq.${userId}` }, (payload) => {
        if (get().userId !== userId) return
        if (payload.eventType === 'INSERT') {
          const row = payload.new as ChestRow
          if (row.opened_at || get().chests.some((chest) => chest.id === row.id)) return
          set((state) => ({ chests: [...state.chests, mapChest(row)], lastChest: { id: ++changeId, rarity: row.rarity } }))
        } else {
          // Aberto (UPDATE) ou removido ao desmarcar a tarefa (DELETE).
          const row = (payload.eventType === 'DELETE' ? payload.old : payload.new) as Partial<ChestRow>
          if (payload.eventType === 'UPDATE' && !row.opened_at) return
          set((state) => ({ chests: state.chests.filter((chest) => chest.id !== row.id) }))
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'game_inventory', filter: `user_id=eq.${userId}` }, (payload) => {
        if (get().userId !== userId || payload.eventType === 'DELETE') return
        const row = payload.new as { item: string; quantity: number }
        set((state) => ({ inventory: { ...state.inventory, [row.item]: row.quantity } }))
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'game_water_days', filter: `user_id=eq.${userId}` }, (payload) => {
        if (get().userId !== userId || payload.eventType === 'DELETE') return
        applyWaterDay(mapWaterDay(payload.new as WaterDayRow))
      })
      .subscribe()
  }

  // Tira da tela, na hora, os baús que estão sendo abertos: assim um segundo
  // toque não tenta abrir o mesmo baú.
  function takeChests(match: (chest: GameChest) => boolean): GameChest[] {
    const taken = get().chests.filter(match)
    set((state) => ({ chests: state.chests.filter((chest) => !match(chest)) }))
    return taken
  }

  // Não abriu: devolve os baús e confere com o banco o que ainda está fechado.
  function returnChests(taken: GameChest[]): null {
    set((state) => ({ chests: [...taken.filter((chest) => !state.chests.some((item) => item.id === chest.id)), ...state.chests] }))
    void get().refresh()
    return null
  }

  async function keepLoot(loot: ChestLoot): Promise<ChestLoot> {
    set((state) => {
      const inventory = { ...state.inventory }
      for (const code of loot.items) inventory[code] = (inventory[code] ?? 0) + 1
      return { inventory }
    })
    await get().refresh()
    return loot
  }

  // Um dia de água mudou (por este aparelho ou por outro).
  function applyWaterDay(day: WaterDay) {
    set((state) => ({
      waterToday: state.waterToday && state.waterToday.day === day.day ? { day: day.day, ml: day.ml } : state.waterToday,
      waterYesterday:
        state.waterYesterday && state.waterYesterday.day === day.day ? { ...state.waterYesterday, ml: day.ml, goalMl: day.goalMl } : state.waterYesterday,
      waterDays: [...state.waterDays.filter((item) => item.day !== day.day), day].sort((a, b) => a.day.localeCompare(b.day)).slice(-14),
    }))
  }

  // Resposta das funções de água: { ok, day, ml, yesterday?, yesterday_open?, ask_yesterday?, error? }.
  function applyWaterResult(data: unknown): WaterResult {
    const result = data as {
      ok?: boolean
      day?: string
      ml?: number
      yesterday?: { day: string; ml: number; goal_ml: number }
      yesterday_open?: boolean
      ask_yesterday?: boolean
      error?: string
    } | null
    if (!result?.day) return 'error'
    const goalMl = get().profile?.water?.settings.goalMl ?? DEFAULT_WATER.goalMl
    set({ waterToday: { day: result.day, ml: result.ml ?? 0 } })
    applyWaterDay({ day: result.day, ml: result.ml ?? 0, goalMl: get().waterDays.find((item) => item.day === result.day)?.goalMl ?? goalMl })
    if (result.yesterday) {
      const yesterday = result.yesterday
      set({ waterYesterday: { day: yesterday.day, ml: yesterday.ml, goalMl: yesterday.goal_ml, open: Boolean(result.yesterday_open), ask: Boolean(result.ask_yesterday) } })
      if (yesterday.ml > 0) applyWaterDay({ day: yesterday.day, ml: yesterday.ml, goalMl: yesterday.goal_ml })
    }
    if (result.ok) return 'ok'
    return result.error === 'cap' ? 'cap' : result.error === 'empty' ? 'empty' : result.error === 'closed' ? 'closed' : 'error'
  }

  return {
    userId: null,
    loaded: false,
    profile: null,
    lastChange: null,
    lastCoinChange: null,
    achievements: [],
    inventory: {},
    chests: [],
    lastChest: null,
    offers: [],
    lastAchievement: null,
    justActivated: false,
    waterToday: null,
    waterYesterday: null,
    waterDays: [],

    load: async (userId) => {
      if (get().userId === userId) return
      voiceRequested = ''
      setCompanionVoice(null)
      set({ userId, loaded: !userId, profile: null, lastChange: null, lastCoinChange: null, achievements: [], inventory: {}, chests: [], lastChest: null, offers: [], lastAchievement: null, justActivated: false, waterToday: null, waterYesterday: null, waterDays: [] })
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
      const [{ data: unlocked }, { data: owned }, { data: closed }] = await Promise.all([
        supabase.from('game_achievements').select('code, unlocked_at').eq('user_id', userId),
        supabase.from('game_inventory').select('item, quantity').eq('user_id', userId),
        supabase.from('game_chests').select('id, rarity, source, created_at, opened_at').eq('user_id', userId).is('opened_at', null).order('created_at'),
      ])
      if (get().userId !== userId) return
      if (unlocked) set({ achievements: (unlocked as { code: string; unlocked_at: string }[]).map((row) => ({ code: row.code, unlockedAt: row.unlocked_at })) })
      if (owned) set({ inventory: Object.fromEntries((owned as { item: string; quantity: number }[]).map((row) => [row.item, row.quantity])) })
      if (closed) set({ chests: (closed as ChestRow[]).map(mapChest) })
      void get().loadWater()
    },

    setEnabled: (enabled) => {
      const { userId, profile } = get()
      if (!userId || !profile) return
      set({ profile: { ...profile, enabled } })
      fireAndForget(supabase.from('game_profiles').update({ enabled }).eq('user_id', userId))
      // Ligar o modo veste o tema game; desligar volta ao escuro.
      const { theme, setTheme } = useThemeStore.getState()
      if (enabled) void get().loadWater()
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

    setThemeEffects: (themeEffects) => {
      const { userId, profile } = get()
      if (!userId || !profile) return
      set({ profile: { ...profile, themeEffects } })
      fireAndForget(supabase.from('game_profiles').update({ theme_effects: themeEffects }).eq('user_id', userId))
    },

    setThemeBackground: (themeBackground) => {
      const { userId, profile } = get()
      if (!userId || !profile) return
      set({ profile: { ...profile, themeBackground } })
      fireAndForget(supabase.from('game_profiles').update({ theme_background: themeBackground }).eq('user_id', userId))
    },

    // A barra muda o véu na hora; a conta só é salva quando o valor para de
    // mudar, para não mandar uma escrita a cada passo do arraste.
    setBgVeil: (veil) => {
      const { userId, profile } = get()
      if (!userId || !profile) return
      const bgVeil = veil === null ? null : Math.min(100, Math.max(0, Math.round(veil)))
      set({ profile: { ...profile, bgVeil } })
      window.clearTimeout(veilTimer)
      veilTimer = window.setTimeout(() => {
        fireAndForget(supabase.from('game_profiles').update({ bg_veil: bgVeil }).eq('user_id', userId))
      }, 400)
    },

    setAccessory: (accessory) => {
      const { userId, profile } = get()
      if (!userId || !profile) return
      set({ profile: { ...profile, accessory } })
      fireAndForget(supabase.from('game_profiles').update({ accessory }).eq('user_id', userId))
    },

    setPalette: (palette) => {
      const { userId, profile } = get()
      if (!userId || !profile) return
      set({ profile: { ...profile, palette } })
      fireAndForget(supabase.from('game_profiles').update({ palette }).eq('user_id', userId))
    },

    setSoundPack: (soundPack) => {
      const { userId, profile } = get()
      if (!userId || !profile) return
      set({ profile: { ...profile, soundPack } })
      fireAndForget(supabase.from('game_profiles').update({ sound_pack: soundPack }).eq('user_id', userId))
    },

    // Compra com TC pelo banco (confere saldo, posse e oferta do dia).
    buy: async (item) => {
      const { data, error } = await supabase.rpc('game_buy', { p_item: item })
      if (error || !data) return { ok: false, error: 'network' }
      const result = data as { ok: boolean; error?: BuyResult extends { error: infer E } ? E : never }
      if (!result.ok) return { ok: false, error: result.error ?? 'unknown' }
      if (item !== 'freeze') set((state) => ({ inventory: { ...state.inventory, [item]: (state.inventory[item] ?? 0) + 1 } }))
      await get().refresh()
      void get().loadOffers()
      return { ok: true }
    },

    openChest: async (id) => {
      const taken = takeChests((chest) => chest.id === id)
      const { data, error } = await supabase.rpc('game_open_chest', { p_id: id })
      const result = data as { ok: boolean; coins: number; item: string | null } | null
      if (error || !result?.ok) return returnChests(taken)
      return keepLoot({ count: 1, coins: result.coins, items: result.item ? [result.item] : [] })
    },

    openAllChests: async () => {
      const taken = takeChests(() => true)
      const { data, error } = await supabase.rpc('game_open_all_chests')
      const result = data as { ok: boolean; count: number; coins: number; items: string[] } | null
      if (error || !result?.ok) return returnChests(taken)
      return keepLoot({ count: result.count, coins: result.coins, items: result.items })
    },

    dismantle: async (item) => {
      const { data, error } = await supabase.rpc('game_dismantle', { p_item: item })
      const result = data as { ok: boolean; coins?: number } | null
      if (error || !result?.ok) return null
      set((state) => ({ inventory: { ...state.inventory, [item]: Math.max(0, (state.inventory[item] ?? 1) - 1) } }))
      await get().refresh()
      return result.coins ?? 0
    },

    equip: async (slot, item) => {
      const { profile } = get()
      if (!profile) return false
      const previous = profile.equipment
      set({ profile: { ...profile, equipment: { ...previous, [slot]: item } } })
      const { data, error } = await supabase.rpc('game_equip', { p_slot: slot, p_item: item })
      if (error || !(data as { ok: boolean } | null)?.ok) {
        const current = get().profile
        if (current) set({ profile: { ...current, equipment: previous } })
        return false
      }
      return true
    },

    loadCompanionVoice: async () => {
      const { userId, profile } = get()
      if (!userId || !profile?.enabled) return
      const day = dateKey(new Date())
      const marker = `${userId}:${day}:${profile.avatar}`
      if (voiceRequested === marker) return
      // Outro dia ou outro companheiro: volta às falas padrão até a nova voz chegar.
      setCompanionVoice(null)
      voiceRequested = marker
      const apply = (avatar: unknown, lines: unknown) => {
        if (voiceRequested !== marker || avatar !== get().profile?.avatar) return false
        const pack = cleanVoicePack(lines)
        if (Object.keys(pack).length === 0) return false
        setCompanionVoice(pack)
        return true
      }
      const { data: saved } = await supabase.from('game_companion_voice').select('avatar, lines').eq('user_id', userId).eq('day', day).eq('avatar', profile.avatar).maybeSingle()
      if (saved && apply(saved.avatar, saved.lines)) return
      const { data } = await supabase.functions.invoke('companion-voice', { body: { day, templates: VOICE_TEMPLATES } })
      if (data) apply(data.avatar, data.lines)
    },

    loadOffers: async () => {
      const { data } = await supabase.rpc('game_today_offers')
      if (Array.isArray(data)) set({ offers: data as ShopOffer[] })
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

    loadWater: async () => {
      const userId = get().userId
      if (!userId || !get().profile?.enabled) return
      const [{ data: status }, { data: days }] = await Promise.all([
        supabase.rpc('game_water_status'),
        supabase.from('game_water_days').select('day, ml, goal_ml').eq('user_id', userId).order('day', { ascending: false }).limit(14),
      ])
      if (get().userId !== userId) return
      if (Array.isArray(days)) set({ waterDays: (days as WaterDayRow[]).map(mapWaterDay).reverse() })
      applyWaterResult(status)
    },

    // +1 copo, com o total otimista na hora; o banco confere o limite e paga o XP.
    drinkWater: async () => {
      const { profile, waterToday } = get()
      if (!profile || !waterToday) return 'error'
      set({ waterToday: { ...waterToday, ml: waterToday.ml + (profile.water?.settings.cupMl ?? DEFAULT_WATER.cupMl) } })
      const { data, error } = await supabase.rpc('game_water_drink')
      if (error) {
        set({ waterToday })
        return 'error'
      }
      return applyWaterResult(data)
    },

    undoWater: async () => {
      const { data, error } = await supabase.rpc('game_water_undo')
      if (error) return 'error'
      return applyWaterResult(data)
    },

    drinkWaterYesterday: async () => {
      const { data, error } = await supabase.rpc('game_water_drink_yesterday')
      if (error) return 'error'
      return applyWaterResult(data)
    },

    undoWaterYesterday: async () => {
      const { data, error } = await supabase.rpc('game_water_undo_yesterday')
      if (error) return 'error'
      return applyWaterResult(data)
    },

    // Fecha ontem: para de perguntar hoje (fica salvo na conta).
    startWaterDay: async () => {
      const yesterday = get().waterYesterday
      if (yesterday) set({ waterYesterday: { ...yesterday, open: false, ask: false } })
      const { data, error } = await supabase.rpc('game_water_start_day')
      if (!error) applyWaterResult(data)
    },

    setWaterSettings: (patch) => {
      const { userId, profile } = get()
      if (!userId || !profile) return
      const settings = { ...(profile.water?.settings ?? DEFAULT_WATER), ...patch }
      set({ profile: { ...profile, water: { streak: profile.water?.streak ?? { current: 0, best: 0, lastDay: null, freezes: 0 }, settings } } })
      const row = Object.fromEntries(Object.entries(patch).map(([key, value]) => [WATER_COLUMNS[key as keyof WaterSettings], value]))
      fireAndForget(supabase.from('game_profiles').update(row).eq('user_id', userId))
    },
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
