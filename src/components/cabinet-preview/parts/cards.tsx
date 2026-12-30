import React, { type ReactNode } from 'react'
import { GroupedPreviewContext, usePicture } from '@/components/cabinet-preview/contexts'
import { drawerViewTitle, uniqueDrawerViews } from '@/components/cabinet-preview/logic/drawers'
import { ZoomableView } from '@/components/cabinet-preview/parts/ZoomableView'
import { Drawer3DView } from '@/components/cabinet-preview/views/Drawer'
import { CapturedModel } from '@/components/CabinetModel'
import type { InteriorLayout } from '@/lib/cabinets'
import { cn } from '@/lib/utils'

/** All the drawings of one cabinet, under each other: the front one, every different drawer, and the legend. */
export function CabinetDrawings({ className, p, layout, legend, children }: {
  className?: string
  p: Parameters<typeof uniqueDrawerViews>[0] & React.ComponentProps<typeof Drawer3DView>['p']
  layout: InteriorLayout
  legend: ReactNode
  /** The front drawing. */
  children: ReactNode
}) {
  return (
    <div className={cn('flex flex-col gap-3', className)}>
      <FrontDrawing>{children}</FrontDrawing>
      <DrawerDrawings p={p} layout={layout} />
      {legend}
    </div>
  )
}

export function FrontDrawing({ children }: { children: ReactNode }) {
  const { part, solidsOnly, model } = usePicture()
  const grouped = React.useContext(GroupedPreviewContext)
  if (part === 'extras') return null
  if (grouped || solidsOnly) return <>{children}</>
  return (
    <ViewCard title={model ? '3D' : '3D Изглед отпред'}>
      {model ? <CapturedModel>{children}</CapturedModel> : <ZoomableView>{children}</ZoomableView>}
    </ViewCard>
  )
}

/** Each different drawer on its own, with its sizes. */
function DrawerDrawings({ p, layout }: Pick<React.ComponentProps<typeof CabinetDrawings>, 'p' | 'layout'>) {
  const { part, model } = usePicture()
  if (model || part === 'main') return null
  const views = uniqueDrawerViews(p, layout)
  return views.map((view, index) => (
    <ViewCard key={`${view.frontHeight}-${Math.round(view.box.drawerOuterW)}-${view.label}`} title={drawerViewTitle(view, views.length)}>
      <ZoomableView>
        <Drawer3DView p={p} box={view.box} boxKey={`${view.label}-${index}`} />
      </ZoomableView>
    </ViewCard>
  ))
}

function ViewCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col rounded-md border border-neutral-300 bg-white p-2" data-drawing-title={title}>
      <p className="mb-1 text-center text-[11px] font-medium text-neutral-700">{title}</p>
      <div className="flex flex-1 items-center justify-center overflow-hidden bg-white">{children}</div>
    </div>
  )
}
