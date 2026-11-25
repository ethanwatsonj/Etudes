export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack' | null

export interface CalorieEntry {
  id: string
  at: string
  name: string
  kcal: number
  meal: MealSlot
  note: string | null
}

export interface CalorieDayLog {
  date: string
  path: string
  entries: CalorieEntry[]
  totalKcal: number
}

export interface CalorieQuickAdd {
  name: string
  kcal: number
  meal?: MealSlot
  note?: string | null
}
