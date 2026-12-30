import './inspect'
import { expect, test } from 'vitest'
import { generateCabinet } from '../src/lib/cabinets'
import { inspectCabinet } from './inspect'

/**
 * The owner's rule: what was put in first stays whole, the other one is cut.
 * A cabinet 800 wide (764 inside) with a page in the middle and two shelves across it.
 */
const page = { from: 'middle', fromFace: 'right', toFace: 'left', offsetMm: 0, fromPartition: null, gapIndex: 0 }
const shelf = (offsetMm: number) => ({ from: 'bottom', fromFace: 'top', toFace: 'bottom', offsetMm, columnIndex: null, fromShelf: null })
const WHOLE = 764
const HALF = (WHOLE - 18) / 2

function boards(typeId: string, pageSpec: object, heights: number[]) {
  const params = { width: 800, height: 1200, depth: 400, thickness: 18, hasBack: true, topStyle: 'panel', plinthHeight: 60, plinthCount: 1, shelfCount: 0, knee: 'none', fixedShelves: heights.map(shelf), partitions: [{ ...page, ...pageSpec }] }
  expect(inspectCabinet(typeId, params)).toEqual([])
  const { panels } = generateCabinet(typeId, params)
  return {
    shelves: panels.filter((panel) => panel.name.startsWith('Фиксиран рафт')).flatMap((panel) => Array.from({ length: panel.quantity }, () => panel.width)).sort((a, b) => b - a),
    pages: panels.filter((panel) => panel.name === 'Разделителна страница').map((panel) => panel.height),
  }
}

for (const typeId of ['section', 'nightstand', 'box', 'kitchen-wall', 'kitchen-base', 'vanity']) {
  test(`${typeId}: страница до горния рафт, после по-долен рафт`, () => {
    // The page was put in under the shelf at 800; the one at 400 came after it.
    expect(boards(typeId, { stopsAtShelf: 0, afterShelves: 1 }, [800, 400])).toEqual({ shelves: [WHOLE, HALF, HALF], pages: [800] })
    // Saved before the order was kept: the same.
    expect(boards(typeId, { stopsAtShelf: 0 }, [800, 400])).toEqual({ shelves: [WHOLE, HALF, HALF], pages: [800] })
  })
  test(`${typeId}: двата рафта са отпреди страницата`, () => {
    expect(boards(typeId, { stopsAtShelf: 1, afterShelves: 2 }, [800, 400])).toEqual({ shelves: [WHOLE, WHOLE], pages: [400] })
    // The second was moved under the first later: it is still from before the page.
    expect(boards(typeId, { stopsAtShelf: 0, afterShelves: 2 }, [800, 400])).toEqual({ shelves: [WHOLE, WHOLE], pages: [400] })
    expect(boards(typeId, { startsAtShelf: 0, afterShelves: 2 }, [400, 800])).toEqual({ shelves: [WHOLE, WHOLE], pages: [382] })
  })
  test(`${typeId}: страница над рафта, после по-горен рафт`, () => {
    const { shelves, pages } = boards(typeId, { startsAtShelf: 0, afterShelves: 1 }, [400, 800])
    expect(shelves).toEqual([WHOLE, HALF, HALF])
    expect(pages[0]).toBeGreaterThan(600)
  })
}
