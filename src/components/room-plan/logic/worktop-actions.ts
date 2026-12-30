import type { RoomBase } from '@/components/room-plan/logic/room-base'
import { isCombinationType } from '@/lib/cabinets/compose'
import { isDishwasherType, isRoomMadeType } from '@/lib/cabinets/dishwasher'
import type { FillerSide } from '@/lib/cabinets/filler'
import { isKickType } from '@/lib/cabinets/kick'
import { hoodDrop } from '@/lib/cabinets/kitchen-wall'
import { isWorktopType, ownsSplash, parseWorktopParams, type WorktopParams } from '@/lib/cabinets/worktop'
import { itemName, type WorktopHob, type WorktopItem, type WorktopSink } from '@/lib/cabinets/worktop-items'
import { changeFiller } from '@/lib/room-filler'
import { planKicks } from '@/lib/room-kick'
import { columnOf } from '@/lib/room-place'
import { backOnWall } from '@/lib/splash'
import { formatMm, generateId } from '@/lib/utils'
import { placeItem } from '@/lib/worktop-place'
import { planWorktops, type StandingCabinet, type WorktopPlan } from '@/lib/worktops'

/** The worktop where it lies, with the cabinets under it. */
function topOf(row: StandingCabinet | undefined, standing: StandingCabinet[]) {
  if (!row || !isWorktopType(row.typeId)) return null
  const params = parseWorktopParams(row.params)
  return {
    row,
    params,
    seat: { x: row.x, y: row.y, turn: row.turn, length: params.width },
    under: standing.filter((base) => params.over.includes(base.id)),
  }
}
export type Top = NonNullable<ReturnType<typeof topOf>>

/** Types that can have a board between them and the wall. */
export const canHaveFiller = (typeId: string) => typeId !== 'bed' && !isRoomMadeType(typeId) && !isCombinationType(typeId)

/** What lies on the base cabinets, behind and before them: worktops, hobs and sinks, splashback, water strip, plinth, boards to the wall. */
export function worktopActions({
  room, standing, kitchen, pricing, selected, selectedCabinet, pickedStanding, changeCabinets, onLayWorktops, onWorktopBilling, setNote, setSelected, showPiece,
}: RoomBase) {
  const tops = () => standing.flatMap((row) => topOf(row, standing) ?? [])
  const byWall = (top: Top) => backOnWall(room, { params: top.params, piece: top.row })
  /** The picked one of these, or the first. */
  const shownOf = (list: Top[]) => (list.find((top) => top.row.id === selected) ?? list[0]!).row.id
  /** A new thing from a plan, else one that was there. */
  const freshOf = (plan: WorktopPlan | null) => plan?.lay.find((item) => !item.cabinetId)?.piece.id
  const pickedTop = topOf(pickedStanding, standing)

  // ── Hobs and sinks ──
  const setItems = (top: Top, items: WorktopItem[]) => {
    setNote('')
    changeCabinets([{ cabinetId: top.row.cabinetId, params: { ...top.params, items } }])
  }
  const setItem = (top: Top, item: WorktopItem) => setItems(top, top.params.items.map((other) => (other.id === item.id ? item : other)))
  const putItem = (top: Top, what: WorktopHob | WorktopSink, old?: WorktopItem) => {
    const item = placeItem(top.seat, top.under, top.params.items, what, old?.id ?? generateId(), old?.on)
    if (!item) {
      setNote(`${itemName(what)}: няма място на този плот.`)
      return false
    }
    if (old) setItem(top, item)
    else setItems(top, [...top.params.items, item])
    return true
  }
  /** From the menu: on the picked worktop, else on the first one with room for it. */
  const addItem = (what: WorktopHob | WorktopSink) => {
    const list = tops().sort((a, b) => Number(b.row.id === selected) - Number(a.row.id === selected) || b.params.width - a.params.width)
    if (list.length === 0) {
      setNote('Първо сложи плот. Котлоните и мивката стоят върху него.')
      return
    }
    // Already there: its settings are opened instead of a second one.
    const has = list.find((top) => top.params.items.some((item) => item.kind === what.kind))
    const top = has ?? list.find((item) => putItem(item, what))
    if (top) showPiece(top.row.id, what.kind)
  }

  // ── On every worktop at once ──
  /** The same change on these worktops, as one step. */
  const changeTops = (list: Top[], patch: Partial<WorktopParams>) => {
    setNote('')
    if (list.length === 0) return
    const lay = list.map(({ row, params }) => ({
      cabinetId: row.cabinetId,
      params: { ...params, ...patch },
      piece: { id: row.id, x: row.x, y: row.y, lift: row.lift, turn: row.turn },
    }))
    onLayWorktops({ lay, remove: [] }, true)
  }
  /** From the menu: a splashback on the wall behind every worktop. */
  const addSplash = () => {
    const list = tops()
    const walled = list.filter(byWall)
    if (walled.length === 0) {
      setNote(list.length === 0 ? 'Първо сложи плот. Гърбът стъпва върху него.' : 'Плотът не е до стена. Гърбът се лепи на стената зад него.')
      return
    }
    changeTops(walled.filter((top) => !top.params.splash), { splash: true, splashHeight: kitchen.kitchenSplashMm })
    showPiece(shownOf(walled), 'splash')
  }
  /** From the menu: a water strip along the wall on every worktop that has none. The sides are changed in its panel. */
  const addStrip = () => {
    const list = tops()
    if (list.length === 0) {
      setNote('Първо сложи плот. Водобранът е върху него.')
      return
    }
    changeTops(list.filter(({ params }) => !params.stripBack && !params.stripLeft && !params.stripRight), { stripBack: true })
    // Its buttons are low in the worktop's panel: straight to them.
    showPiece(shownOf(list), 'water-strip')
  }

  /** His own price for a whole one from the shop; 0 goes back to the shop's. */
  const setOwnPrice = (key: string, eur: number) => {
    const worktopPricesEur = { ...pricing.hardware.worktopPricesEur }
    if (eur > 0) worktopPricesEur[key] = eur
    else delete worktopPricesEur[key]
    onWorktopBilling({ worktopPricesEur })
  }

  // ── The splashback ──
  /** A wall cabinet that hangs lower than the splashback's top. */
  const splashNote = (top: Top) => {
    const base = top.row.lift + top.row.h + top.params.splashUp
    const along = top.row.turn % 2 === 0 ? 'x' : 'y'
    const len = along === 'x' ? 'w' : 'd'
    // The board goes on behind the worktops beside it.
    const [low, high] = top.row.turn === 0 || top.row.turn === 3 ? [top.params.splashLeft, top.params.splashRight] : [top.params.splashRight, top.params.splashLeft]
    const from = top.row[along] - low
    const to = top.row[along] + top.row[len] + high
    const over = standing.filter((row) => row.typeId === 'kitchen-wall' && row.turn === top.row.turn && row.lift > base - 1 && row[along] < to - 1 && row[along] + row[len] > from + 1)
    const clear = Math.min(...over.map((row) => row.lift - hoodDrop(row.typeId, row.params) - base))
    if (!Number.isFinite(clear) || Math.abs(clear - top.params.splashHeight) < 1) return ''
    return clear < top.params.splashHeight
      ? `Гърбът влиза зад горния шкаф: до него има ${formatMm(clear)} мм.`
      : `До горния шкаф има ${formatMm(clear)} мм, гърбът не стига.`
  }
  /** Changes a worktop. The splashback is one for the whole wall: it is put on and taken away behind the other worktops there too. */
  const patchTop = (top: Top, patch: Partial<WorktopParams>) => {
    setNote('')
    const beside = tops().filter((other) => other.row.id !== top.row.id && other.row.turn === top.row.turn)
    const own = top.params.over[0]
    const along =
      patch.splash === false && ownsSplash(top.params) && own
        ? beside.filter((other) => other.params.splashBy === own)
        : patch.splash && !beside.some((other) => other.params.splash)
          ? beside.filter(byWall)
          : []
    changeCabinets([top, ...along].map((other) => ({ cabinetId: other.row.cabinetId, params: { ...other.params, ...patch } })))
  }
  /** The worktop whose splashback goes behind the picked one. */
  const splashHolder = pickedTop?.params.splash && pickedTop.params.splashBy ? tops().find((top) => top.params.over.includes(pickedTop.params.splashBy))?.row : undefined

  // ── Laid under or on the rows of base cabinets ──
  const layWorktops = () => {
    if (!standing.some((row) => row.typeId === 'kitchen-base' || isDishwasherType(row.typeId))) {
      setNote('Първо сложи долни кухненски шкафове. Плотът ляга върху тях.')
      return
    }
    const plan = planWorktops(room, standing, true, generateId)
    if (!plan) {
      setNote('Всички долни шкафове вече са с плот.')
      return
    }
    setNote('')
    onLayWorktops(plan, true)
    const fresh = freshOf(plan) ?? plan.lay[0]?.piece.id
    // Its thickness, colour and price are in the panel.
    if (fresh) showPiece(fresh)
  }
  /** From the menu: a plinth under every row of base cabinets that has none. */
  const layKicks = () => {
    const plan = planKicks(room, standing, true, generateId)
    const has = standing.find((row) => isKickType(row.typeId))
    if (!plan && !has) {
      setNote('Първо сложи долни кухненски шкафове на крачета. Цокълът е пред крачетата им.')
      return
    }
    setNote('')
    if (plan) onLayWorktops(plan, true)
    const fresh = freshOf(plan) ?? has?.id ?? plan?.lay[0]?.piece.id
    if (fresh) showPiece(fresh)
  }

  // ── A board between a cabinet and the wall ──
  /** From the menu: its choice, for the picked cabinet or for the one nearest to a side wall. */
  const showFiller = () => {
    const toWall = (row: StandingCabinet) => (row.turn % 2 === 0 ? Math.min(row.x, room.width - row.x - row.w) : Math.min(row.y, room.depth - row.y - row.d))
    // An oven's door is the one that meets the skirting, so its column goes first.
    const rank = (row: StandingCabinet) => toWall(row) - (columnOf(row.id, standing).some((mate) => mate.params.appliances) ? 100 : 0)
    const fit = standing.filter((row) => canHaveFiller(row.typeId))
    const row = fit.find((item) => item.id === selected) ?? fit.filter((item) => item.lift < 1).sort((a, b) => rank(a) - rank(b))[0]
    if (!row) {
      setNote('Първо сложи шкаф. Парчето е между него и стената.')
      return
    }
    setNote('')
    showPiece(row.id, 'wall-filler')
  }
  const setFiller = (pieceId: string, side: FillerSide, width: number) => {
    const plan = changeFiller(room, standing, pieceId, side, width, generateId)
    if (typeof plan === 'string') {
      setNote(plan)
      return
    }
    setNote('')
    // The picked board is gone: its cabinet is picked instead.
    if (selected && plan.remove.includes(selectedCabinet?.id ?? '')) setSelected(pieceId)
    onLayWorktops(plan, true)
  }

  return { pickedTop, byWall, setItems, setItem, putItem, addItem, addSplash, addStrip, setOwnPrice, splashNote, patchTop, splashHolder, layWorktops, layKicks, showFiller, setFiller }
}
export type WorktopActions = ReturnType<typeof worktopActions>
