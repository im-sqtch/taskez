// Rastreador de água do modo game. O banco registra os copos e paga o XP e o baú
// (20261205130000_game_water.sql e 20261206120000_game_water_chest.sql); aqui ficam as contas para a interface e
// para os lembretes do companheiro.

export interface WaterSettings {
  goalMl: number
  cupMl: number
  reminders: boolean
  // Janela do dia em que o companheiro lembra (horas locais, fim exclusivo).
  startHour: number
  endHour: number
}

export const DEFAULT_WATER: WaterSettings = { goalMl: 2000, cupMl: 250, reminders: true, startHour: 8, endHour: 22 }

// Atalhos do tamanho do copo; o ajuste fino vai de 50 em 50 ml, de 100 ml a 1 L (mesma faixa do banco).
export const CUP_SIZES = [250, 500, 750, 1000] as const
export const CUP_MIN = 100
export const CUP_MAX = 1000
export const CUP_STEP = 50
export const WATER_GOAL_MIN = 500
export const WATER_GOAL_MAX = 6000
export const WATER_GOAL_STEP = 250
// O total do dia para em 1,5× a meta (mesma regra do banco).
export const WATER_CAP_RATIO = 1.5
export const WATER_XP = 15

// Copos da meta (arredonda para cima: 2 L em copos de 300 ml = 7 copos).
export function goalCups(settings: Pick<WaterSettings, 'goalMl' | 'cupMl'>): number {
  return Math.max(1, Math.ceil(settings.goalMl / settings.cupMl))
}

// Copos já bebidos, no tamanho de copo atual.
export function cupsDrunk(ml: number, cupMl: number): number {
  return Math.floor(ml / cupMl)
}

export function waterCap(goalMl: number): number {
  return Math.floor((goalMl * 3) / 2)
}

export function canDrink(ml: number, settings: Pick<WaterSettings, 'goalMl' | 'cupMl'>): boolean {
  return ml + settings.cupMl <= waterCap(settings.goalMl)
}

// "1,25 L", "750 ml".
export function formatWater(ml: number): string {
  if (ml < 1000) return `${ml} ml`
  const liters = ml / 1000
  return `${liters.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} L`
}

// Quanto já devia ter sido bebido até agora, num ritmo constante dentro da janela.
export function expectedMl(now: Date, settings: WaterSettings): number {
  const hours = now.getHours() + now.getMinutes() / 60
  if (hours <= settings.startHour) return 0
  if (hours >= settings.endHour) return settings.goalMl
  return Math.round((settings.goalMl * (hours - settings.startHour)) / (settings.endHour - settings.startHour))
}

// Atrasado em pelo menos um copo, dentro da janela e sem a meta batida.
export function behindSchedule(now: Date, ml: number, settings: WaterSettings): boolean {
  const hour = now.getHours()
  if (hour < settings.startHour || hour >= settings.endHour || ml >= settings.goalMl) return false
  return expectedMl(now, settings) - ml >= settings.cupMl
}

// "08:00"
export function hourLabel(hour: number): string {
  return `${String(hour).padStart(2, '0')}:00`
}
