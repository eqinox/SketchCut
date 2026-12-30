import { balkanPull } from '@/lib/cabinets/balkanyug'
import { isKickType, kickCost, parseKickParams } from '@/lib/cabinets/kick'
import { stripPriceKey } from '@/lib/cabinets/strip-stock'
import { isWorktopType, parseWorktopParams, stripCost, worktopCosts } from '@/lib/cabinets/worktop'
import type { HardwareSettings } from '@/lib/settings'

type Item = { typeId: string; params: Record<string, unknown> }

/** Today's shop prices of what these cabinets use. They go with a client's link: the app's own change every week. */
export function usedShopPrices(cabinets: readonly Item[], hardware: HardwareSettings): Record<string, number> {
  const out: Record<string, number> = {}
  for (const { typeId, params } of cabinets) {
    if (isWorktopType(typeId)) {
      const p = parseWorktopParams(params)
      const { top, splash } = worktopCosts(p, hardware)
      for (const shop of [top.shop, splash?.shop]) if (shop?.eur) out[`gstroy-${shop.id}`] = shop.eur
      const strip = stripCost(p, hardware)
      for (const item of strip ? [strip.strip, ...strip.parts.map((row) => row.part)] : []) out[stripPriceKey(item)] = item.eur
    } else if (isKickType(typeId)) {
      const { size, parts } = kickCost(parseKickParams(params), hardware)
      for (const item of [size, ...parts.map((row) => row.part)]) out[`balkan-${item.code}`] = item.eur
    }
    // The handles, wherever they are written: on the cabinet or on a single door.
    for (const [, code] of JSON.stringify(params).matchAll(/"by-(\d{4,8})"/g)) {
      const pull = balkanPull(code!)
      if (pull) out[`balkan-${code}`] = pull.priceEur
    }
  }
  return out
}
