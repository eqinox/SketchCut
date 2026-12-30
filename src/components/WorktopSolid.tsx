import { shopStrip, stripPaint, stripProfile } from '@/lib/cabinets/strip-stock'
import { ownsSplash, splashBehind, splashLength, splashThickness, stripLengths, type WorktopParams } from '@/lib/cabinets/worktop'
import { isSteelSink, itemFront, itemSize, SINK_DEPTH_MM, sinkBowl, type WorktopItem } from '@/lib/cabinets/worktop-items'
import { useCaptureSolid, type SceneSolid } from '@/lib/cabinets/scene-solids'

type BoxSolid = Extract<SceneSolid, { kind: 'box' }>

function Part(solid: Omit<BoxSolid, 'kind'>) {
  useCaptureSolid({ kind: 'box', ...solid })
  return null
}

const CHROME = '#d5dadd'

/** Glass with a ring for each burner and the touch controls along the front. */
function Hob({ item, x, z, w, d }: { item: Extract<WorktopItem, { kind: 'hob' }>; x: number; z: number; w: number; d: number }) {
  const piece = `top:${item.id}`
  const rows = [
    { z: 0.37, dia: [180, 210] },
    { z: 0.76, dia: [210, 160] },
  ]
  const columns = item.burners === 4 ? [0.27, 0.73] : [0.5]
  return (
    <>
      <Part x={x} y={-6} z={z} w={w} h={6} d={d} color="#101113" glass piece={piece} />
      {rows.flatMap((row, i) =>
        columns.map((column, j) => {
          const dia = row.dia[j]!
          const ring = (size: number, h: number, color: string) => (
            <Part key={`${i}-${j}-${size}`} x={x + w * column - size / 2} y={-6 - h} z={z + d * row.z - size / 2} w={size} h={h} d={size} color={color} round="y" glass piece={piece} />
          )
          return [ring(dia, 0.8, '#8d9094'), ring(dia - 8, 1.6, '#17181b'), ring(dia / 2, 2.4, '#5d6064'), ring(dia / 2 - 6, 3.2, '#17181b')]
        }),
      )}
      {[-60, -30, 0, 30, 60].map((shift) => (
        <Part key={shift} x={x + w / 2 + shift - 5} y={-7} z={z + 28} w={10} h={1} d={10} color="#b9bcc0" round="y" piece={piece} />
      ))}
    </>
  )
}

/** The rim lies on the worktop, the bowl goes through it, the tap is behind the bowl. */
function Sink({ item, x, z, w, d }: { item: Extract<WorktopItem, { kind: 'sink' }>; x: number; z: number; w: number; d: number }) {
  const piece = `top:${item.id}`
  const metal = isSteelSink(item.color)
  const bowl = sinkBowl(item)
  const [bx, bz] = [x + bowl.x, z + bowl.z]
  const own = { color: item.color, piece, metal }
  const RIM = 5
  const WALL = 4
  const wall = { y: -RIM + 1, h: SINK_DEPTH_MM, hangs: true, ...own }
  const ribs = item.drainer === 'none' ? null : { x: item.drainer === 'left' ? x + 45 : bx + bowl.w + 45, w: w - bowl.w - 50 - 90 }
  const tap = { x: bx + bowl.w / 2, z: bz + bowl.d + 38 }
  return (
    <>
      <Part x={x} y={-RIM} z={z} w={w} h={RIM} d={bowl.z} {...own} />
      <Part x={x} y={-RIM} z={bz + bowl.d} w={w} h={RIM} d={d - bowl.z - bowl.d} {...own} />
      <Part x={x} y={-RIM} z={bz} w={bowl.x} h={RIM} d={bowl.d} {...own} />
      <Part x={bx + bowl.w} y={-RIM} z={bz} w={w - bowl.x - bowl.w} h={RIM} d={bowl.d} {...own} />
      <Part x={bx - WALL} z={bz - WALL} w={WALL} d={bowl.d + 2 * WALL} {...wall} />
      <Part x={bx + bowl.w} z={bz - WALL} w={WALL} d={bowl.d + 2 * WALL} {...wall} />
      <Part x={bx} z={bz - WALL} w={bowl.w} d={WALL} {...wall} />
      <Part x={bx} z={bz + bowl.d} w={bowl.w} d={WALL} {...wall} />
      <Part x={bx} y={SINK_DEPTH_MM - RIM - 3} z={bz} w={bowl.w} h={4} d={bowl.d} hangs {...own} />
      <Part x={bx + bowl.w / 2 - 45} y={SINK_DEPTH_MM - RIM - 6} z={bz + bowl.d / 2 - 45} w={90} h={3} d={90} color="#8f959a" metal round="y" hangs piece={piece} />
      <Part x={bx + bowl.w / 2 - 28} y={SINK_DEPTH_MM - RIM - 7} z={bz + bowl.d / 2 - 28} w={56} h={2} d={56} color="#2e3134" round="y" hangs piece={piece} />
      {ribs &&
        Array.from({ length: 9 }, (_, i) => (
          <Part key={i} x={ribs.x} y={-RIM - 3} z={bz + 20 + (i * (bowl.d - 48)) / 8} w={ribs.w} h={3} d={8} {...own} />
        ))}
      <Part x={tap.x - 26} y={-RIM - 8} z={tap.z - 26} w={52} h={8} d={52} color={CHROME} metal round="y" piece={piece} />
      <Part x={tap.x - 13} y={-RIM - 290} z={tap.z - 13} w={26} h={284} d={26} color={CHROME} metal round="y" piece={piece} />
      <Part x={tap.x - 11} y={-RIM - 290} z={tap.z - 200} w={22} h={22} d={208} color={CHROME} metal round="z" piece={piece} />
      <Part x={tap.x - 11} y={-RIM - 280} z={tap.z - 203} w={22} h={45} d={22} color={CHROME} metal round="y" piece={piece} />
      <Part x={tap.x + 10} y={-RIM - 95} z={tap.z - 6} w={60} h={10} d={12} color={CHROME} metal piece={piece} />
    </>
  )
}

/** The board on the wall behind the worktop, cut out around the windows and the sockets. */
function Splash({ params: p }: { params: WorktopParams }) {
  const cuts = p.splashCuts.map((cut) => ({ x: cut.x, y: p.splashHeight - cut.up - cut.h, w: cut.w, h: cut.h }))
  return (
    <Part
      x={-p.splashLeft}
      y={-p.splashUp - p.splashHeight}
      z={p.depth - splashThickness(p)}
      w={splashLength(p)}
      h={p.splashHeight}
      d={splashThickness(p)}
      color={p.splashFinishId && p.splashColor ? p.splashColor : p.color}
      piece="splash"
      {...(cuts.length > 0 ? { faceHoles: cuts } : {})}
    />
  )
}

/** The water strip along the wall, on the sides that were chosen. In a corner the two run into each other. */
function Strips({ params: p }: { params: WorktopParams }) {
  const strip = shopStrip(p.stripId)
  const { deep, high } = strip
  const long = stripLengths(p)
  const back = p.depth - splashBehind(p)
  const outline = stripProfile(strip)
  const across = (from: (out: number) => number) => outline.map(([out, up]): [number, number] => [from(out), high - up])
  const own = { y: -high, h: high, ...stripPaint(strip), piece: 'strip' }
  const turn = (side: 'left' | 'right') => (p.stripEnds[side].at === 'turn' ? deep : 0)
  const side = { z: 0, w: deep, d: back }
  return (
    <>
      {long.stripBack != null && (
        <Part
          x={-p.stripEnds.left.past - turn('left')}
          z={back - deep}
          w={long.stripBack + turn('left') + turn('right')}
          d={deep}
          profile={{ along: 'x', points: across((out) => deep - out) }}
          {...own}
        />
      )}
      {long.stripLeft != null && <Part x={0} {...side} profile={{ along: 'z', points: across((out) => out) }} {...own} />}
      {long.stripRight != null && <Part x={p.width - deep} {...side} profile={{ along: 'z', points: across((out) => deep - out) }} {...own} />}
    </>
  )
}

/** The worktop in 3D: one board with its hobs and sinks. It has no drawing of its own. */
export function WorktopSolid({ params }: { params: WorktopParams }) {
  const placed = params.items.map((item) => {
    const size = itemSize(item)
    return { item, x: item.at - size.w / 2, z: itemFront(item, params.depth), ...size }
  })
  const holes = placed.flatMap(({ item, x, z }) => {
    if (item.kind !== 'sink') return []
    const bowl = sinkBowl(item)
    return [{ x: x + bowl.x - 4, z: z + bowl.z - 4, w: bowl.w + 8, d: bowl.d + 8 }]
  })
  useCaptureSolid({ kind: 'box', x: 0, y: 0, z: 0, w: params.width, h: params.height, d: params.depth, color: params.color, piece: 'worktop', ...(holes.length > 0 ? { holes } : {}) })
  return (
    <>
      {ownsSplash(params) && <Splash params={params} />}
      <Strips params={params} />
      {placed.map(({ item, ...at }) => (item.kind === 'hob' ? <Hob key={item.id} item={item} {...at} /> : <Sink key={item.id} item={item} {...at} />))}
    </>
  )
}
