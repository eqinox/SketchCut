/** What was saved, on the device or in the account, can be old, broken or missing. Everything that reads it starts here. */

export type Saved = Record<string, unknown>

export const asRecord = (raw: unknown): Saved => (raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Saved) : {})

/** Any number, or null. */
export const numberOf = (value: unknown): number | null => (isNumber(value) ? value : null)

const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

/** A size: it can not be 0. */
export function positiveOr(value: unknown, fallback: number): number {
  return isNumber(value) && value > 0 ? value : fallback
}

/** A price or a time: 0 is an answer too. */
export function amountOr(value: unknown, fallback: number): number {
  return isNumber(value) && value >= 0 ? value : fallback
}

/**
 * The numbers and the switches of `standard` as they were saved; all else, and what is missing or broken, stays as in `standard`.
 * A new number in the settings needs nothing here. One whose name ends in `Mm` is a size: whole millimetres over 0.
 */
export function readSaved<T extends object>(src: Saved, standard: T): T {
  const out = { ...standard } as Saved
  for (const [key, usual] of Object.entries(standard)) {
    if (typeof usual === 'number') out[key] = key.endsWith('Mm') ? Math.round(positiveOr(src[key], usual)) : amountOr(src[key], usual)
    else if (typeof usual === 'boolean' && typeof src[key] === 'boolean') out[key] = src[key]
  }
  return out as T
}

/** `standard` with the prices that were saved, for the keys it has. */
export function pricesOr<K extends string>(raw: unknown, standard: Record<K, number>): Record<K, number> {
  const src = asRecord(raw)
  return Object.fromEntries(Object.entries<number>(standard).map(([key, usual]) => [key, amountOr(src[key], usual)])) as Record<K, number>
}

/** Work days, Monday 0 … Sunday 6; any other number is dropped, and none at all keeps the usual ones. */
export function workDaysOr(raw: unknown, fallback: number[]): number[] {
  if (!Array.isArray(raw)) return [...fallback]
  const days = [...new Set(raw.filter((day): day is number => Number.isInteger(day) && day >= 0 && day <= 6))].sort()
  return days.length > 0 ? days : [...fallback]
}
