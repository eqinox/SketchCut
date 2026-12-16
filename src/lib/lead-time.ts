import { WORK_HOURS_PER_DAY } from '@/lib/cabinets/types'

/** Monday first, as the week goes in Bulgaria. */
export const WEEK_DAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'] as const
const WEEK_DAY_NAMES = ['понеделник', 'вторник', 'сряда', 'четвъртък', 'петък', 'събота', 'неделя'] as const

/** Work days of WORK_HOURS_PER_DAY hours the work takes (the same day as the day rate). */
export function workDaysNeeded(laborMinutes: number): number {
  if (!(laborMinutes > 0)) return 0
  return Math.max(1, Math.ceil(laborMinutes / (WORK_HOURS_PER_DAY * 60) - 1e-9))
}

/** Monday 0 … Sunday 6. */
function weekDay(date: Date): number {
  return (date.getDay() + 6) % 7
}

/** Days nobody works on, whatever the week day: 1 January, after New Year's Eve. */
function dayOff(date: Date): boolean {
  return date.getMonth() === 0 && date.getDate() === 1
}

/**
 * The day the work is done, when it starts the day after the deposit and goes on only on the
 * workshop's work days.
 */
export function finishDate(deposit: Date, days: number, workDays: number[]): Date | null {
  const open = new Set(workDays)
  if (days <= 0 || open.size === 0) return null
  const day = new Date(deposit.getFullYear(), deposit.getMonth(), deposit.getDate())
  let left = days
  for (let guard = 0; guard < 3660; guard++) {
    day.setDate(day.getDate() + 1)
    if (open.has(weekDay(day)) && !dayOff(day)) left -= 1
    if (left === 0) return day
  }
  return null
}

/** „събота и неделя“, „понеделник – петък“ … */
export function workDaysLabel(workDays: number[]): string {
  const days = [...new Set(workDays)].sort()
  if (days.length === 7) return 'всеки ден'
  if (days.length === 5 && days.every((day, i) => day === i)) return 'понеделник – петък'
  const names = days.map((day) => WEEK_DAY_NAMES[day]!)
  return names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} и ${names[names.length - 1]}`
}

/** About how many weeks from the deposit to the finished work. */
export function weeksLabel(deposit: Date, finish: Date): string {
  const days = Math.round((finish.getTime() - deposit.getTime()) / 86_400_000)
  const weeks = Math.max(1, Math.ceil(days / 7))
  return weeks === 1 ? 'около 1 седмица' : `около ${weeks} седмици`
}

export function formatDate(date: Date): string {
  return date.toLocaleDateString('bg-BG', { day: 'numeric', month: 'long', year: 'numeric' })
}
