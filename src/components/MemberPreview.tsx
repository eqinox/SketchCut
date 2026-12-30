import { CabinetPreview } from '@/components/CabinetPreview'
import { type BoardFinish, finishOf } from '@/lib/board-finishes'
import type { CabinetInstance } from '@/types'

/** One cabinet drawn off screen in its own colours: the 3D takes its pieces from here. */
export function MemberPreview({ cabinet, finishes, hideDoors }: { cabinet: CabinetInstance; finishes: BoardFinish[]; hideDoors: boolean }) {
  const { typeId, params } = cabinet
  const carcass = finishOf(finishes, params.carcassFinishId)
  const front = finishOf(finishes, params.frontFinishId) ?? carcass
  const back = finishOf(finishes, params.backFinishId)
  return (
    <CabinetPreview
      typeId={typeId}
      params={params}
      part="main"
      captureSolids
      showFronts
      hideDoors={hideDoors}
      doorView="closed"
      carcassColor={carcass?.color}
      carcassImage={carcass?.image}
      frontColor={front?.color}
      frontImage={front?.image}
      backColor={back?.color}
      backImage={back?.image}
      finishes={finishes}
    />
  )
}
