import type { ReactNode } from 'react'
import { CabinetSizeBadge } from '@/components/CabinetSizeBadge'
import { AssemblyFilmContext } from '@/lib/assembly-context'
import { type PieceColorChoice, PieceColorChoiceContext } from '@/lib/piece-color-choice'
import { type ProjectRoom, ProjectRoomContext } from '@/lib/project-room'
import { formatMm } from '@/lib/utils'
import { pieceColorLabel } from '@/components/cabinet-dialog/logic/piece-names'
import { type CabinetForm, useCabinetForm } from '@/components/cabinet-dialog/logic/use-cabinet-form'
import type { CabinetDialogFormProps } from '@/components/cabinet-dialog/props'
import { AppliancesSection } from '@/components/cabinet-dialog/sections/AppliancesSection'
import { BackSection } from '@/components/cabinet-dialog/sections/BackSection'
import { BoxBaseSection, BoxPanelsSection, HangersSection } from '@/components/cabinet-dialog/sections/BoxSections'
import { Help } from '@/components/cabinet-dialog/parts/FormSection'
import { CabinetPicture } from '@/components/cabinet-dialog/sections/CabinetPicture'
import { ColorsSection } from '@/components/cabinet-dialog/sections/ColorsSection'
import { DoorsSection } from '@/components/cabinet-dialog/sections/DoorsSection'
import { DrawersSection } from '@/components/cabinet-dialog/sections/DrawersSection'
import { FixedShelvesSection } from '@/components/cabinet-dialog/sections/FixedShelvesSection'
import { FormIntro } from '@/components/cabinet-dialog/sections/FormIntro'
import {
  CuttingSection, HingesSection, SlidesSection,
} from '@/components/cabinet-dialog/sections/FrontHardwareSections'
import { JoinSection } from '@/components/cabinet-dialog/sections/JoinSection'
import {
  BottleRackSection, KitchenLegsSection, WorktopGapSection,
} from '@/components/cabinet-dialog/sections/KitchenBaseSections'
import { HoodSection, LedSection } from '@/components/cabinet-dialog/sections/KitchenWallSections'
import { MovableShelvesSection } from '@/components/cabinet-dialog/sections/MovableShelvesSection'
import { PartitionsSection } from '@/components/cabinet-dialog/sections/PartitionsSection'
import { BaseSection, PlinthSection } from '@/components/cabinet-dialog/sections/PlinthSections'
import { PriceSection } from '@/components/cabinet-dialog/sections/PriceSection'
import { RailsSection } from '@/components/cabinet-dialog/sections/RailsSection'
import { SaveSection } from '@/components/cabinet-dialog/sections/SaveSection'
import { SizeSection } from '@/components/cabinet-dialog/sections/SizeSection'
import { TopSection } from '@/components/cabinet-dialog/sections/TopSection'
import { TypeSection } from '@/components/cabinet-dialog/sections/TypeSection'
import { BoardMirrorSection, KneeSection } from '@/components/cabinet-dialog/sections/VanitySections'
import { ViewBar } from '@/components/cabinet-dialog/sections/ViewBar'

/**
 * One cabinet in the dialog: the picture above, everything that can be changed below it, the parts and
 * the price at the end. Each section is a file of its own in `sections/`, in the order they are here;
 * `useCabinetForm` holds what is typed and what comes out of it.
 */
export function CabinetDialogForm(props: CabinetDialogFormProps) {
  const form = useCabinetForm(props)
  const { params, settings, hasFittings, isPlinthBox, hasSplit, layout, error } = form
  return (
    <PictureContexts form={form}>
      <FormIntro form={form} />
      <ViewBar form={form} />
      <CabinetPicture form={form} />

      <TypeSection form={form} />
      <SizeSection form={form} />
      <CabinetSizeBadge
        width={params.width}
        height={params.height}
        depth={params.depth}
        settings={settings.assemblyTime}
        showInlineDetail
      />

      {hasFittings && (
        <>
          <BottleRackSection form={form} />
          <KitchenLegsSection form={form} />
          <WorktopGapSection form={form} />
          <TopSection form={form} />
          <AppliancesSection form={form} />
          <LedSection form={form} />
          <HoodSection form={form} />
          <FixedShelvesSection form={form} />
          <PartitionsSection form={form} />
          {hasSplit && !layout.error && (
            <Help className="mt-0" title={`Шкафът е разделен на ${layout.zones.length} части`}>
              {layout.zones.map((z) => `${z.label} ${formatMm(z.innerW)}×${formatMm(z.innerH)} мм`).join(' · ')}
              . При рафт, врата или чекмедже се пита в коя част.
            </Help>
          )}
          <MovableShelvesSection form={form} />
          <BackSection form={form} />
          <RailsSection form={form} />
          <DoorsSection form={form} />
          <DrawersSection form={form} />
          <CuttingSection form={form} />
          <HingesSection form={form} />
          <SlidesSection form={form} />
        </>
      )}
      {isPlinthBox && (
        <>
          <KneeSection form={form} />
          <BoardMirrorSection form={form} />
          <BoxPanelsSection form={form} />
          <HangersSection form={form} />
          <BoxBaseSection form={form} />
          <BaseSection form={form} />
          <PlinthSection form={form} />
        </>
      )}
      <ColorsSection form={form} />
      <JoinSection form={form} />

      {error && <p className="text-sm text-[var(--color-destructive)]">{error}</p>}
      <PriceSection form={form} />
      <SaveSection form={form} />
    </PictureContexts>
  )
}

/** What the 3D picture takes from the form: the room, the assembly film and the colour of a single piece. */
function PictureContexts({ form, children }: { form: CabinetForm; children: ReactNode }) {
  const {
    room, projectCabinets, settings, roomPieceIds, editing, attached, typeId, pieceFinishes, setPieceFinishes,
    rememberKronospan, withRoom, assemblyFilm, drawStyle, filmSteps, dailyRateEur, slideKind,
  } = form
  const inRoom = [...roomPieceIds, ...(editing?.id ? [editing.id] : []), ...attached.map((row) => row.cabinetId)]
  // Without a room the picture is the cabinet alone, where doors and handles can be clicked.
  const projectRoom: ProjectRoom = {
    room,
    cabinets: projectCabinets,
    finishes: settings.hardware.boardFinishes,
    replaceIds: inRoom,
    anchorIds: inRoom,
    group: attached.length > 0 || roomPieceIds.length > 0,
    typeId,
  }
  // Right click on a piece in 3D gives it its own board. It keeps it when the carcass or doors change.
  const pieceColorChoice: PieceColorChoice = {
    finishes: settings.hardware.boardFinishes,
    current: (piece) => pieceFinishes[piece] ?? '',
    choose: (piece, id) => {
      if (id) rememberKronospan(id)
      setPieceFinishes((now) => {
        const next = { ...now }
        if (id) next[piece] = id
        else delete next[piece]
        return next
      })
    },
    label: pieceColorLabel,
  }
  return (
    <PieceColorChoiceContext.Provider value={pieceColorChoice}>
      <ProjectRoomContext.Provider value={withRoom && !assemblyFilm ? projectRoom : null}>
        <AssemblyFilmContext.Provider
          value={assemblyFilm && drawStyle === 'model' ? { steps: filmSteps, dailyRateEur, slideKind } : null}
        >
          {children}
        </AssemblyFilmContext.Provider>
      </ProjectRoomContext.Provider>
    </PieceColorChoiceContext.Provider>
  )
}
