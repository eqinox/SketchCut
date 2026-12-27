import { useEffect, useMemo, useState } from 'react'
import type { BoardFinish } from '@/lib/board-finishes'
import type { SceneSolid } from '@/lib/cabinets/scene-solids'
import { decorSheetFor, type DecorSheet } from '@/lib/finish-photo'
import { worktopPictureByColor } from '@/lib/worktop-decors'
import { loadDecorPicture } from '@/lib/view3d/materials'

/**
 * The last content that was all there. While the next one is still being made (a new decor, a new
 * cabinet) the picture keeps showing this one instead of being covered or half drawn.
 */
export function useSteady<T>(next: T, ready: boolean): T | null {
  const [shown, setShown] = useState<T | null>(null)
  if (ready && shown !== next) setShown(next)
  return shown
}

/** True until the first whole picture has been shown; after that the cover never comes back. */
export function useFirstLoad(drawn: boolean, texturesLoading: boolean): boolean {
  const [first, setFirst] = useState(true)
  useEffect(() => {
    if (!first || !drawn || texturesLoading) return
    // A moment, so the pictures the first drawing asks for are counted too.
    const timer = window.setTimeout(() => setFirst(false), 150)
    return () => window.clearTimeout(timer)
  }, [first, drawn, texturesLoading])
  return first
}

/** Whether the pictures of these decors are loaded, ready to be put on a board at once. */
export function useDecorPictures(sheets: ReadonlyMap<string, DecorSheet>): boolean {
  const [done, setDone] = useState<ReadonlyMap<string, DecorSheet> | null>(null)
  useEffect(() => {
    let off = false
    void Promise.all([...sheets.values()].map((sheet) => loadDecorPicture(sheet.url))).then(() => {
      if (!off) setDone(sheets)
    })
    return () => {
      off = true
    }
  }, [sheets])
  return sheets.size === 0 || done === sheets
}

const NO_SHEETS: ReadonlyMap<string, DecorSheet> = new Map()

/** The decors of the boards in the picture: only of the colours that are in it, not of every saved one. */
export function useDecorSheets(finishes: BoardFinish[], packs: Iterable<SceneSolid[]>): { sheets: ReadonlyMap<string, DecorSheet>; ready: boolean } {
  const wanted = useMemo(() => {
    const used = new Set<string>()
    for (const solids of packs) for (const solid of solids) if (solid.kind === 'box' || solid.kind === 'door') used.add(solid.color.toLowerCase())
    const images = new Map<string, string>()
    for (const finish of finishes) {
      const color = finish.color?.toLowerCase()
      if (color && finish.image && used.has(color)) images.set(color, finish.image)
    }
    // A worktop has no saved colour: its decor is known by the catalogue.
    for (const color of used) {
      const picture = images.has(color) ? undefined : worktopPictureByColor(color)
      if (picture) images.set(color, picture)
    }
    return [...images.entries()].sort(([a], [b]) => (a < b ? -1 : 1))
  }, [finishes, packs])
  const key = wanted.map(([color, image]) => `${color}\n${image}`).join('|')
  const [made, setMade] = useState<{ key: string; sheets: ReadonlyMap<string, DecorSheet> }>({ key: '', sheets: NO_SHEETS })
  useEffect(() => {
    if (made.key === key) return
    let off = false
    void Promise.all(
      wanted.map(async ([color, image]): Promise<[string, DecorSheet][]> => {
        try {
          return [[color, await decorSheetFor(image)]]
        } catch {
          // Without its photo the board is in its plain colour.
          return []
        }
      }),
    ).then((pairs) => {
      if (!off) setMade({ key, sheets: new Map(pairs.flat()) })
    })
    return () => {
      off = true
    }
  }, [key, wanted, made.key])
  return { sheets: made.sheets, ready: made.key === key }
}
