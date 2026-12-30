import { useState } from 'react'

/** The name of a number in the settings: `shelfPinEur`, `slidingUpperTrackEur.white`, `slidingHandleSkus.2.priceEur`. */
export type NumberPath<T> = {
  [K in keyof T & string]: T[K] extends number
    ? K
    : T[K] extends readonly (infer Item)[]
      ? `${K}.${number}.${NumberPath<Item>}`
      : T[K] extends object
        ? `${K}.${NumberPath<T[K]>}`
        : never
}[keyof T & string]

type Node = Record<string, unknown>

const at = (root: unknown, path: string) => path.split('.').reduce<unknown>((node, key) => (node as Node | undefined)?.[key], root)

/** `root` with one value changed; what is not on the way to it stays the same object. */
function put<T>(root: T, [key, ...rest]: string[], value: unknown): T {
  const copy = (Array.isArray(root) ? [...root] : { ...root }) as Node
  copy[key!] = rest.length > 0 ? put(copy[key!], rest, value) : value
  return copy as T
}

/**
 * What the owner changes before pressing „Запази“. Numbers are kept as they are typed, so that „1.“ can become „1.5“.
 * When the saved settings change, the edits are forgotten.
 *
 * A new number needs only its field on the screen: `<NumberField edits={…} name="…" />`.
 */
export function useEdits<T extends object>(
  saved: T,
  /** What an empty field, or a 0, is saved as. */
  whenEmpty: (name: string, standard: number, saved: number) => number,
  standard: T,
) {
  const [edits, setEdits] = useState({ of: saved, patch: {} as Partial<T>, typed: {} as Record<string, string> })
  if (edits.of !== saved) setEdits({ of: saved, patch: {}, typed: {} })
  const { patch, typed } = edits
  const now: T = { ...saved, ...patch }

  /** The number a field will be saved as. A size (`…Mm`) is in whole millimetres. */
  const number = (name: NumberPath<T>): number => {
    const was = at(now, name) as number
    if (typed[name] === undefined) return was
    const value = Number.parseFloat(typed[name])
    if (!(value > 0)) return whenEmpty(name, (at(standard, name) as number | undefined) ?? was, was)
    return name.endsWith('Mm') ? Math.round(value) : value
  }

  return {
    /** The settings with the switches and the lists changed, but still without the typed numbers. */
    now,
    /** With a function when it comes later, after a photo is read: other things may have changed meanwhile. */
    set: (part: Partial<T> | ((now: T) => Partial<T>)) =>
      setEdits((all) => ({ ...all, patch: { ...all.patch, ...(typeof part === 'function' ? part({ ...all.of, ...all.patch }) : part) } })),
    text: (name: NumberPath<T>) => typed[name] ?? String(at(now, name)),
    type: (name: NumberPath<T>, text: string) => setEdits((all) => ({ ...all, typed: { ...all.typed, [name]: text } })),
    number,
    /** The number on the screen: 0 while the field is empty. */
    shown: (name: NumberPath<T>) => Number.parseFloat(typed[name] ?? String(at(now, name))) || 0,
    /** Everything, as it will be saved. */
    result: (): T => Object.keys(typed).reduce((all, name) => put(all, name.split('.'), number(name as NumberPath<T>)), now),
  }
}

export type Edits<T extends object> = ReturnType<typeof useEdits<T>>
