import { DEFAULT_HARDWARE_SETTINGS, type HardwareSettings } from '@/lib/settings'
import { stampPanelFinishes } from '@/lib/board-finishes'
import { shelfPinColor } from './shelf-pins'
import { SHELF_PIN } from './hardware'
import { applyCabinetMirrors } from './mirror'
import { COMBINATION_TYPE } from './compose'
import { combinationResult, type CombinationMemberCabinet } from './combination'
import { kitchenBaseType } from './kitchen-base'
import { kitchenWallType } from './kitchen-wall'
import { nightstandType } from './nightstand'
import { sectionType } from './section'
import { boxType } from './box'
import { bedType } from './bed'
import { vanityType } from './vanity'
import { wardrobeType } from './wardrobe'
import { worktopType } from './worktop'
import { DISHWASHER_TYPE_ID, dishwasherOpening, dishwasherType } from './dishwasher'
import { fridgeType } from './fridge'
import { kickType } from './kick'
import { fillerType } from './filler'
import { applyAppliances } from './appliances'
import type { CabinetGeneratorResult, CabinetTypeDefinition } from './types'
import {
  assemblyMinutesFromSteps,
  rescaleProjectScopedStep,
  replaceShelfPinMarking,
  replaceSlideMarking,
  shelfPinMarkingSteps,
  slideMarkingSteps,
  type AssemblyStep,
} from '@/lib/assembly-time'

/**
 * Register new cabinet / wardrobe types here. Each type owns its default
 * params and a generate() that returns panels, joinery, hardware and notes.
 */
export const CABINET_TYPES: CabinetTypeDefinition[] = [kitchenBaseType, kitchenWallType, nightstandType, vanityType, bedType, sectionType, boxType, wardrobeType]

export function getCabinetType(id: string): CabinetTypeDefinition | undefined {
  // The worktop and the dishwasher's place are made in the room, not picked as a new cabinet.
  if (id === dishwasherType.id) return dishwasherType
  if (id === fridgeType.id) return fridgeType
  if (id === fillerType.id) return fillerType
  if (id === kickType.id) return kickType
  return id === worktopType.id ? worktopType : CABINET_TYPES.find((t) => t.id === id)
}

/**
 * `cabinets` are the project's cabinets. Only a combination needs them: it prices the doors over
 * two of its cabinets, and without them it adds nothing.
 */
/** The settings with this cabinet's own hinge kind, when it has one. */
function withHingeKind(settings: unknown, kind: unknown): unknown {
  if (kind !== 'soft' && kind !== 'normal') return settings
  const own = (settings ?? {}) as { hardware?: HardwareSettings }
  return { ...own, hardware: { ...(own.hardware ?? DEFAULT_HARDWARE_SETTINGS), useNormalHinge: kind === 'normal' } }
}

export function generateCabinet(
  typeId: string,
  params: Record<string, unknown>,
  settings?: unknown,
  cabinets?: readonly CombinationMemberCabinet[],
): CabinetGeneratorResult {
  if (typeId === COMBINATION_TYPE) return combinationResult(params, cabinets, settings)
  const type = getCabinetType(typeId)
  if (!type) {
    throw new Error(`Непознат тип шкаф: ${typeId}`)
  }
  // A cabinet may have its own kind of hinge (the client chose it); else the workshop's setting.
  settings = withHingeKind(settings, params.hingeKind)
  const result = type.generate({ ...type.defaultParams, ...params }, settings, cabinets)
  // The shop needs the colour of the shelf pins.
  const pinColor = shelfPinColor(params.shelfPinColor).label.toLowerCase()
  const mirrored = applyCabinetMirrors(
    {
      ...result,
      hardware: result.hardware.map((item) =>
        item.id === SHELF_PIN.id ? { ...item, name: `${SHELF_PIN.name} · ${pinColor}` } : item,
      ),
      panels: stampPanelFinishes(
        result.panels,
        params.carcassFinishId,
        params.frontFinishId,
        params.pieceFinishes,
      ),
    },
    params,
    settings,
  )
  return applyAppliances(mirrored, typeId, params, settings)
}

export function scaleCabinetResult(
  result: CabinetGeneratorResult,
  quantity: number,
): CabinetGeneratorResult {
  const q = Math.max(1, Math.floor(quantity) || 1)
  if (q === 1) return result
  const scaled = (result.labor.assemblySteps ?? []).map((step: AssemblyStep) => {
    // Shelf-pin marking is priced again below: the copies after the first repeat the first.
    if (step.id === 'mark-shelf-pins-calc' || step.pinRows) return step
    if (step.id === 'mark-drawer-fronts' || step.id === 'mark-drawer-try' || step.slideRows) return step
    if (step.projectFirstExtra && step.quantity != null) {
      return rescaleProjectScopedStep(step, step.quantity * q)
    }
    return {
      ...step,
      minutes: Math.round(step.minutes * q * 100) / 100,
      quantity: step.quantity != null ? step.quantity * q : undefined,
      calc: undefined,
    }
  })
  const rows = scaled.find((step) => step.pinRows)?.pinRows
  const withPins = rows ? replaceShelfPinMarking(scaled, shelfPinMarkingSteps(rows, new Set(), q).steps) : scaled
  const slideStep = withPins.find((step) => step.slideRows)
  const assemblySteps = slideStep?.slideRows
    ? replaceSlideMarking(
        withPins,
        slideMarkingSteps(slideStep.slideRows, { level: slideStep.slideLevel ?? 'easy', together: slideStep.slideTogether ?? true, strokes: slideStep.slideStrokes }, new Set(), q).steps,
      )
    : withPins
  return {
    ...result,
    panels: result.panels.map((p) => ({
      ...p,
      quantity: p.quantity * q,
      ...(p.pieceKeys ? { pieceKeys: Array.from({ length: q }, () => p.pieceKeys!).flat() } : {}),
    })),
    hardware: result.hardware.map((h) => ({ ...h, quantity: h.quantity * q })),
    labor: {
      ...result.labor,
      assemblyMinutes: assemblyMinutesFromSteps(assemblySteps),
      assemblySteps,
    },
  }
}

/** The shelf-pin spots a cabinet marks (see `shelfPinMarkingSteps`). */
export function shelfPinSpots(result: CabinetGeneratorResult): string[] {
  const steps = result.labor.assemblySteps ?? []
  const pins = steps.find((step) => step.pinRows)?.pinRows ?? []
  const slides = steps.find((step) => step.slideRows)?.slideRows ?? []
  return [...pins.map((row) => row.key), ...slides.map((row) => row.key)]
}

/**
 * Prices the cabinet's shelf-pin marking again, knowing the spots already marked on cabinets
 * before it in the project: those skip the working-out and are marked 30 seconds quicker.
 */
export function repriceShelfPins(result: CabinetGeneratorResult, known: ReadonlySet<string>): CabinetGeneratorResult {
  if (known.size === 0) return result
  let assemblySteps = result.labor.assemblySteps ?? []
  const mark = assemblySteps.find((step) => step.pinRows)
  if (mark?.pinRows) assemblySteps = replaceShelfPinMarking(assemblySteps, shelfPinMarkingSteps(mark.pinRows, known, mark.pinCopies ?? 1).steps)
  // Drawer slides at spots an earlier cabinet already has: only the lines are drawn.
  const slide = assemblySteps.find((step) => step.slideRows)
  if (slide?.slideRows) {
    assemblySteps = replaceSlideMarking(
      assemblySteps,
      slideMarkingSteps(slide.slideRows, { level: slide.slideLevel ?? 'easy', together: slide.slideTogether ?? true, strokes: slide.slideStrokes }, known, slide.slideCopies ?? 1).steps,
    )
  }
  return {
    ...result,
    labor: { ...result.labor, assemblySteps, assemblyMinutes: assemblyMinutesFromSteps(assemblySteps) },
  }
}

/**
 * Cabinets of a project in list order, each priced with the shelf-pin spots of the ones before it.
 * `stopAt` ends the walk before that cabinet and returns the spots known up to it.
 */
export function walkShelfPinSpots<T extends { id: string; typeId: string; params: Record<string, unknown>; quantity: number }>(
  cabinets: T[],
  settings: unknown,
  stopAt: string | null,
): Set<string> {
  const known = new Set<string>()
  for (const cabinet of cabinets) {
    if (cabinet.id === stopAt) break
    if (cabinet.typeId === COMBINATION_TYPE) continue
    try {
      for (const key of shelfPinSpots(generateCabinet(cabinet.typeId, cabinet.params, settings))) known.add(key)
    } catch {
      // A cabinet that fails to build marks nothing.
    }
  }
  return known
}

export function cabinetDisplayName(typeId: string, params: Record<string, unknown>): string {
  if (typeId === COMBINATION_TYPE) return 'Комбинация'
  const type = getCabinetType(typeId)
  // A dishwasher is known by the place for the machine, without the leg.
  const width = typeId === DISHWASHER_TYPE_ID ? dishwasherOpening(params) : typeof params.width === 'number' ? params.width : undefined
  const base = type?.name ?? 'Шкаф'
  return width ? `${base} ${width}` : base
}
