import type { SceneSolid } from '@/lib/cabinets/scene-solids'

export type SolidBox = Extract<SceneSolid, { kind: 'box' }>

/** The runner starts this far behind the front edge of the sides. */
export const SLIDE_FRONT_INSET = 28
/** How high it is on the drawing, and how thick its lines. */
export const SLIDE_PROFILE_H = 18
export const SLIDE_STROKE = 10

/** Colours of the slides: the cream epoxy of roller slides, the zinc of the concealed soft-close ones. */
const ROLLER_EPOXY = '#eeebe2'
const ROLLER_NYLON = '#fbfaf7'
export const SOFT_STEEL = '#c3c7cc'
const SOFT_STEEL_DARK = '#9aa0a7'
const SOFT_PLASTIC = '#3b3e43'

/** One side of an opening with a slide on it. */
type SlideSide = {
  soft: boolean
  /** The carcass side's inner face. */
  sideX: number
  /** 1: the opening is to the right of the side; -1: to its left. */
  inward: 1 | -1
  /** Lower edge of the drawer box's sides. */
  yBot: number
  /** The front end. */
  z: number
  length: number
}

/** Draws one bar of a slide: `u` runs from the carcass side into the opening. */
function barsOn({ sideX, inward }: SlideSide, common: Partial<SolidBox>) {
  return (u0: number, u1: number, y: number, h: number, z: number, d: number, color: string, extra: Partial<SolidBox> = {}): SolidBox => ({
    kind: 'box',
    x: inward > 0 ? sideX + u0 : sideX - u1,
    w: u1 - u0,
    y,
    h,
    z,
    d,
    color,
    assembly: 'detail',
    ...common,
    ...extra,
  })
}

/**
 * The cabinet half of one slide, as it looks.
 *
 * Roller (epoxy): a cream L-profile on the side with a lip below and a white roller at the front.
 * Soft-close (concealed): a zinc profile under the drawer box, a plastic damper at the back.
 */
export function slideCabinetParts(side: SlideSide): SolidBox[] {
  const { soft, yBot, z, length } = side
  const bar = barsOn(side, {})
  if (!soft) {
    return [
      // The web on the side (the bench line is its lower edge), the bent lip at the top,
      // the channel at the bottom the drawer's runner rides in, and the roller at the front.
      bar(0, 2, yBot - 28, 28, z, length, ROLLER_EPOXY, { assembly: 'slide' }),
      bar(0, 7, yBot - 28, 2, z, length, ROLLER_EPOXY),
      bar(0, 10, yBot - 2, 2, z, length, ROLLER_EPOXY),
      bar(2, 10, yBot - 20, 17, z + 8, 18, ROLLER_NYLON),
      bar(4, 8, yBot - 13, 4, z + 13, 8, '#c9c6bd'),
    ]
  }
  // Concealed: the bracket on the side (its lower edge is the bench line), the channel under the
  // drawer box, and the damper at the back.
  return [
    bar(0, 2, yBot - 18, 18, z, length, SOFT_STEEL, { assembly: 'slide', metal: true }),
    bar(0, 30, yBot + 8, 2, z, length, SOFT_STEEL, { metal: true }),
    bar(24, 30, yBot + 2, 8, z, length, SOFT_STEEL, { metal: true }),
    bar(6, 24, yBot + 10, 7, z + Math.max(0, length - 110), 90, SOFT_PLASTIC),
  ]
}

/** The drawer half of the slide, which comes out with the drawer. The box's side starts at `gap`. */
export function slideDrawerParts(side: SlideSide, gap: number, thickness: number, slide: SolidBox['slide']): SolidBox[] {
  const { soft, yBot, z, length } = side
  const bar = barsOn(side, { slide })
  if (!soft) {
    // An L under the box's side: the flange under it, a short web up its outside, and the roller at the back.
    return [
      bar(gap - 1.5, gap + thickness, yBot, 1.5, z, length, ROLLER_EPOXY),
      bar(gap - 1.5, gap, yBot - 16, 16, z, length, ROLLER_EPOXY),
      bar(gap - 9, gap - 1.5, yBot - 16, 14, z + length - 24, 18, ROLLER_NYLON),
    ]
  }
  // The inner runner the box sits on, and the locking clip under the front.
  return [
    bar(4, 24, yBot + 2, 6, z, length, SOFT_STEEL_DARK, { metal: true }),
    bar(2, 34, yBot, 10, z + 15, 32, SOFT_PLASTIC),
  ]
}
