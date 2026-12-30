/** The list with one row changed: some of its fields, or all of it by a function. */
export function changeRow<T>(rows: readonly T[], index: number, change: Partial<T> | ((row: T) => T)): T[] {
  return rows.map((row, i) => (i !== index ? row : typeof change === 'function' ? change(row) : { ...row, ...change }))
}

export const withoutRow = <T>(rows: readonly T[], index: number): T[] => rows.filter((_, i) => i !== index)
