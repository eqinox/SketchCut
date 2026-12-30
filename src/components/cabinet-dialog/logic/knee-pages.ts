import { mergeKneePartitions, vanityOpening } from '@/lib/cabinets/vanity'
import type { CabinetFields } from '@/components/cabinet-dialog/logic/fields'
import { partitionToUi, samePartitionUi, uiToPartition } from '@/components/cabinet-dialog/logic/partitions'

/** What the opening for the legs goes by. */
const KNEE_FIELDS = ['typeId', 'knee', 'kneeWidth', 'width', 'thickness', 'legSide'] as const

/**
 * Тоалетка: the pages beside the opening for the legs come and move with it by themselves, in the
 * same step as the change. Without `was` the cabinet is just opened.
 */
export function withKneePages(was: CabinetFields | null, next: CabinetFields): CabinetFields {
  const { typeId, knee, kneeWidth, width, thickness, legSide, partitions } = next
  if (typeId !== 'vanity' || (was && KNEE_FIELDS.every((key) => was[key] === next[key]))) return next
  if (knee === 'none') {
    if (was?.typeId !== 'vanity' || was.knee === 'none') return next
    return { ...next, partitions: partitions.filter((row) => row.stopsAtShelf != null || row.startsAtShelf != null || !!row.splitsPath) }
  }
  const opening = vanityOpening({
    width: Number(width) || 0,
    thickness: Number(thickness) || 18,
    knee,
    kneeWidth: Number(kneeWidth) || 0,
    legSide,
  })
  if (!opening || opening.error) return next
  const pages = mergeKneePartitions(partitions.map(uiToPartition), opening.dividers).map(partitionToUi)
  return samePartitionUi(partitions, pages) ? next : { ...next, partitions: pages }
}
