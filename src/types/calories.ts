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
  /** When set, use this ISO timestamp (keeps selected-day date + current time). */
  at?: string
}

export interface CalorieUpdateInput {
  name?: string
  kcal?: number
  meal?: MealSlot
  note?: string | null
  at?: string
}

export interface SavedFood {
  id: string
  name: string
  kcal: number
}

export interface CalorieGoals {
  schemaVersion: 1
  /** Daily calorie target (computed from TDEE − weeklyLossRate×500, floor 1000). */
  dailyGoal: number
  maintenanceCalories: number
  weeklyLossRate: number
  currentWeight: number
  goalWeight: number
  updatedAt: string
}

export interface CalorieGoalsInput {
  maintenanceCalories?: number
  weeklyLossRate?: number
  currentWeight?: number
  goalWeight?: number
  dailyGoal?: number
}

export interface WeightEntry {
  id: string
  date: string
  weight: number
  at: string
}

export interface CalorieDayTotal {
  date: string
  totalKcal: number
  entryCount: number
}
