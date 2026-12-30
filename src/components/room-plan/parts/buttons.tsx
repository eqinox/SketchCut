import type { LucideIcon } from 'lucide-react'

export const MENU_TILE =
  'flex h-16 flex-col items-center justify-center gap-1 rounded-md border border-[var(--color-border)] px-1 text-center text-xs leading-tight font-medium hover:bg-[var(--color-muted)] disabled:opacity-60'

/** One choice in the design view's menus. */
export function MenuTile({ icon: Icon, label, title, onClick }: { icon: LucideIcon; label: string; title?: string; onClick: () => void }) {
  return (
    <button type="button" className={MENU_TILE} title={title} onClick={onClick}>
      <Icon className="h-5 w-5" />
      {label}
    </button>
  )
}

/** A button in the design view's bar: the picture above the word, so five of them fit on a phone. */
export function BarButton({ icon: Icon, label, on, title, onClick }: { icon: LucideIcon; label: string; on?: boolean; title?: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      title={title}
      className={`flex h-12 max-w-24 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-md text-[11px] font-medium ${
        on ? 'bg-[var(--color-primary)] text-[var(--color-primary-foreground)]' : 'hover:bg-[var(--color-muted)]'
      }`}
      onClick={onClick}
    >
      <Icon className="h-5 w-5" />
      {label}
    </button>
  )
}
