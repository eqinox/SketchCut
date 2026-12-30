export const INK = '#1e293b'
/** What is picked. */
export const PICKED_INK = '#c2410c'
export const FONT = 78

/** The biggest letters with which the words stay this wide. */
export function fitted(label: string, span: number): number {
  let size = FONT
  while (size > 28 && label.length * size * 0.58 > span) size -= 10
  return size
}
