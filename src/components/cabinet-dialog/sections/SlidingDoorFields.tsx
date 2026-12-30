import { Fragment } from 'react'
import { Button } from '@/components/ui/button'
import { ButtonChoice, PickButton } from '@/components/ui/choice'
import { Label } from '@/components/ui/label'
import { Hint } from '@/components/ui/texts'
import {
  bothSideSlidingEdges, defaultSlidingEdges, formatEur, layoutSlidingDoors, oneSideSlidingEdges,
  SLIDING_DOOR_BOTTOM_CLEAR_MM, SLIDING_DOOR_TOP_CLEAR_MM, SLIDING_HANDLE_PROFILE_MM, type SlidingEdgeKind,
  slidingEdgeLabel, slidingHandlesOnBothSides, slidingProfileMm, threeDoorSlidingEdges,
} from '@/lib/cabinets'
import {
  pickSlidingSku, SLIDING_TRACK_COLOR_IDS, SLIDING_TRACK_COLOR_LABELS, slidingSkuLabel,
} from '@/lib/sliding-hardware'
import { formatMm } from '@/lib/utils'
import { mmNum } from '@/components/cabinet-dialog/logic/mm'
import type { CabinetForm } from '@/components/cabinet-dialog/logic/use-cabinet-form'
import { SlidingDetails } from '@/components/cabinet-dialog/parts/FormSection'
import { NumField } from '@/components/cabinet-dialog/parts/NumField'
import { DoorSourcePicker } from '@/components/cabinet-dialog/parts/Pickers'

const EDGES = [
  ['left', 'ляво'],
  ['right', 'дясно'],
] as const

/** Sliding doors: how many, their edges, tracks, handles, and how they are cut. */
export function SlidingDoorFields({ form }: { form: CabinetForm }) {
  const {
    typeId, doorCount, setDoorCount, setPendingAdd, slidingDoorCount, pickSlidingDoors, applySlidingBays,
    setSlidingEdges, threeDoorCheck, partitions, slidingEdges, effectiveExternalDoors, slidingUpperTrackColor,
    setSlidingUpperTrackColor, settings, slidingLowerTrackColor, setSlidingLowerTrackColor, slidingHandleSkuId,
    setSlidingHandleSkuId, slidingCapSkuId, setSlidingCapSkuId, slidingSoftCloseLeft, slidingSoftCloseRight,
    setSlidingSoftCloseLeft, setSlidingSoftCloseRight, nsMeasure, params, layout, projectExternalDoors, setExternalDoors,
  } = form
  const { hardware } = settings
  const tracks = [
    { name: 'Горна релса 3 м', color: slidingUpperTrackColor, setColor: setSlidingUpperTrackColor, prices: hardware.slidingUpperTrackEur },
    { name: 'Долна релса 3 м', color: slidingLowerTrackColor, setColor: setSlidingLowerTrackColor, prices: hardware.slidingLowerTrackEur },
  ]
  const profiles = [
    { id: 'sliding-handle-sku', name: 'Кант дръжка D1L', sku: slidingHandleSkuId, setSku: setSlidingHandleSkuId, all: hardware.slidingHandleSkus },
    { id: 'sliding-cap-sku', name: 'Профил D2 18 мм', sku: slidingCapSkuId, setSku: setSlidingCapSkuId, all: hardware.slidingCapSkus },
  ]
  return (
    <>
      {(typeId === 'section' || typeId === 'wardrobe') && (
        <ButtonChoice<0 | 2 | 3>
          className="mt-2 gap-2"
          label="Плъзгащи врати"
          again
          value={typeId === 'section' && doorCount === 0 ? 0 : slidingDoorCount}
          options={[...(typeId === 'section' ? [[0, 'Без'] as const] : []), [2, '2 врати'], [3, '3 врати']]}
          onPick={(count) => {
            if (count > 0) return pickSlidingDoors(count as 2 | 3)
            setDoorCount(0)
            setPendingAdd(null)
          }}
        />
      )}
      {doorCount === 2 && (
        <>
          {slidingDoorCount === 3 && (
            <div className="mt-3 space-y-2">
              <Hint>
                Трите врати са с еднакъв габарит. Средната, на предната релса, е с кант дръжка отляво и отдясно.
                Лявата задна е с дръжка отляво и профил отдясно. Дясната задна е с дръжка отдясно и профил отляво.
                Страна без чекмедже може да се закрива с до 50 мм. Ако има чекмедже, отворът трябва да е поне с 20 мм
                по-широк от челото, иначе чекмеджето не се отваря.
              </Hint>
              {threeDoorCheck && threeDoorCheck.issues.length > 0 && (
                <div className="rounded-md border border-red-500/60 bg-red-500/10 px-2 py-1.5 text-xs text-red-200">
                  {threeDoorCheck.issues.map((line) => (
                    <p key={line}>{line}</p>
                  ))}
                  {threeDoorCheck.offsets &&
                    partitions.length === 2 &&
                    Math.abs(mmNum(partitions[0]?.offsetMm) - threeDoorCheck.offsets[0]) < 0.26 &&
                    Math.abs(mmNum(partitions[1]?.offsetMm) - threeDoorCheck.offsets[1]) < 0.26 ? (
                    <p className="mt-1">
                      Страните вече са на тези размери
                      {threeDoorCheck.adjustError ? `. ${threeDoorCheck.adjustError}` : '.'}
                    </p>
                  ) : threeDoorCheck.offsets ? (
                    <Button type="button" size="sm" className="mt-2" onClick={() => applySlidingBays(threeDoorCheck.offsets!)}>
                      Нагласи страните
                    </Button>
                  ) : (
                    <p className="mt-1">
                      {threeDoorCheck.adjustError ?? 'Страните не могат да се нагласят за този отвор.'}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
          {slidingDoorCount === 2 && (
            <>
              <div className="mt-3 space-y-1">
                <p className="text-xs font-medium">Кант дръжка</p>
                <ButtonChoice
                  className="gap-2"
                  label="Кант дръжка"
                  again
                  value={slidingHandlesOnBothSides(slidingEdges)}
                  options={[
                    [true, 'От двете страни'],
                    [false, 'Само от едната'],
                  ]}
                  onPick={(both) => setSlidingEdges(both ? bothSideSlidingEdges() : oneSideSlidingEdges())}
                />
                <Hint>
                  D1L е дръжката за отваряне. От другата страна се слага профил D2 — той не увеличава широчината.
                </Hint>
              </div>
              {!effectiveExternalDoors &&
                (['left', 'right'] as const).map((side, i) => {
                  const edges = slidingEdges[i] ?? { left: 'handle' as const, right: 'handle' as const }
                  const title = side === 'left' ? 'Лява врата' : 'Дясна врата'
                  const setEdge = (which: 'left' | 'right', kind: SlidingEdgeKind) => {
                    setSlidingEdges((rows) => {
                      const next = defaultSlidingEdges(2).map((d, j) => rows[j] ?? d)
                      next[i] = { ...next[i], [which]: kind }
                      return next
                    })
                  }
                  return (
                    <div key={side} className="mt-3 space-y-1">
                      <p className="text-xs font-medium">{title}</p>
                      <div className="flex flex-wrap items-center gap-2">
                        {EDGES.map(([edge, name]) => (
                          <Fragment key={edge}>
                            <span className="text-xs text-[var(--color-muted-foreground)]">{name}</span>
                            {(['handle', 'cap'] as const).map((kind) => (
                              <PickButton key={kind} picked={edges[edge] === kind} onClick={() => setEdge(edge, kind)}>
                                {slidingEdgeLabel(kind)}
                              </PickButton>
                            ))}
                          </Fragment>
                        ))}
                      </div>
                    </div>
                  )
                })}
            </>
          )}
          {tracks.map(({ name, color, setColor, prices }) => (
            <div key={name} className="mt-3 space-y-1">
              <p className="text-xs font-medium">{name}</p>
              <ButtonChoice
                className="gap-2"
                label={name}
                value={color}
                options={SLIDING_TRACK_COLOR_IDS.map((id) => [id, SLIDING_TRACK_COLOR_LABELS[id]])}
                onPick={setColor}
              />
              <Hint>{formatEur(prices[color])} за целия прът</Hint>
            </div>
          ))}
          {!effectiveExternalDoors && (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {profiles.map(({ id, name, sku, setSku, all }) => (
                <div key={id}>
                  <Label htmlFor={id}>{name}</Label>
                  <select
                    id={id}
                    className="mt-1 h-9 w-full rounded-md border border-[var(--color-border)] bg-transparent px-2 text-sm"
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                  >
                    <option value="">Автоматично</option>
                    {(all ?? []).map((item) => (
                      <option key={item.id} value={item.id}>
                        {slidingSkuLabel(item)}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          )}
          <div className="mt-3 space-y-1">
            <p className="text-xs font-medium">Плавно прибиране</p>
            <ButtonChoice
              className="gap-2"
              label="Плавно прибиране"
              value={slidingSoftCloseLeft === slidingSoftCloseRight ? slidingSoftCloseLeft : undefined}
              options={[
                ['0', 'Без'],
                ['1', '1+1'],
                ['2', '2+2'],
              ]}
              onPick={(count) => {
                setSlidingSoftCloseLeft(count)
                setSlidingSoftCloseRight(count)
              }}
            />
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              <NumField id="soft-close-left" label="Отляво" value={slidingSoftCloseLeft} onChange={setSlidingSoftCloseLeft} />
              <NumField id="soft-close-right" label="Отдясно" value={slidingSoftCloseRight} onChange={setSlidingSoftCloseRight} />
            </div>
            <Hint>
              {formatEur(hardware.slidingSoftCloseEur)} / бр. · механизъм MVP-005{' '}
              {formatEur(hardware.slidingMvp005KitEur)} на врата
            </Hint>
          </div>
          {nsMeasure && (
            <SlidingDetails title="Формула за рязане D1L / D2">
              {(() => {
                const leaves = layoutSlidingDoors({
                  innerW: nsMeasure.innerW,
                  innerH: nsMeasure.innerH,
                  thickness: params.thickness,
                  partitions: layout.partitions,
                  edges: slidingDoorCount === 3 ? threeDoorSlidingEdges() : slidingEdges,
                })
                type Leaf = (typeof leaves)[number]
                const profile = (leaf: Leaf, edge: 'left' | 'right') =>
                  `${slidingEdgeLabel(leaf.edges[edge])} · ${formatMm(slidingProfileMm(leaf.edges[edge]))} мм`
                const rows: [string, (leaf: Leaf) => string][] = [
                  ['Габарит', (leaf) => `${formatMm(leaf.gabaritW)} × ${formatMm(leaf.gabaritH)} мм`],
                  ['Рязане', (leaf) => `${formatMm(leaf.cutW)} × ${formatMm(leaf.cutH)} мм`],
                  ['Ляв профил', (leaf) => profile(leaf, 'left')],
                  ['Десен профил', (leaf) => profile(leaf, 'right')],
                ]
                const cutH = leaves[0]?.cutH ?? 0
                const handleSku = pickSlidingSku(
                  hardware.slidingHandleSkus ?? [],
                  cutH,
                  slidingHandleSkuId,
                )
                const capSku = pickSlidingSku(hardware.slidingCapSkus ?? [], cutH, slidingCapSkuId)
                return (
                  <>
                    <div className="overflow-x-auto rounded-md border border-[var(--color-border)]">
                      <table className="w-full text-xs">
                        <thead className="bg-[var(--color-muted)]/40">
                          <tr>
                            <th className="px-2 py-1.5 text-left font-medium"> </th>
                            {leaves.map((leaf) => (
                              <th key={leaf.index} className="px-2 py-1.5 text-left font-medium">
                                {leaf.name}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {rows.map(([name, text]) => (
                            <tr key={name} className="border-t border-[var(--color-border)]">
                              <td className="px-2 py-1.5 text-[var(--color-muted-foreground)]">{name}</td>
                              {leaves.map((leaf) => (
                                <td key={leaf.index} className="px-2 py-1.5">
                                  {text(leaf)}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <Hint>
                      Рязане по широчина = габарит − ляв профил − десен профил. D1L добавя {formatMm(SLIDING_HANDLE_PROFILE_MM)} мм;
                      D2 не добавя. Височина на рязане = отвор − {SLIDING_DOOR_BOTTOM_CLEAR_MM} мм отдолу − {SLIDING_DOOR_TOP_CLEAR_MM} мм отгоре. Горе и долу тънък кант 0,5 мм, без да се вади още.
                    </Hint>
                    {handleSku ? (
                      <Hint>
                        D1L в сметката: {slidingSkuLabel(handleSku)} — цял прът.
                      </Hint>
                    ) : null}
                    {capSku ? (
                      <Hint>
                        D2 в сметката: {slidingSkuLabel(capSku)} — цял прът.
                      </Hint>
                    ) : null}
                  </>
                )
              })()}
            </SlidingDetails>
          )}
          <SlidingDetails title="Линкове към механизмите">
            <ul className="space-y-1 text-xs">
              {(
                [
                  ['Кант дръжка D1L', hardware.slidingLinks.d1Handle],
                  ['Профил D2 18 мм', hardware.slidingLinks.d2Profile],
                  ['Система MVP-005 (релси)', hardware.slidingLinks.mvp005System],
                  ['Механизъм MVP-005', hardware.slidingLinks.mvp005Mechanism],
                  ['Плавно прибиране', hardware.slidingLinks.softClose],
                ] as const
              ).map(([label, href]) => (
                <li key={label}>
                  <a
                    href={href}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[var(--color-primary)] underline-offset-2 hover:underline"
                  >
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </SlidingDetails>
          <DoorSourcePicker
            external={effectiveExternalDoors}
            projectForced={projectExternalDoors}
            onChange={setExternalDoors}
          />
        </>
      )}
    </>
  )
}
