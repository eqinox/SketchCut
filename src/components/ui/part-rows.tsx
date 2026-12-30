import { createContext, type ReactNode, use, useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'

type Rows = {
  /** The one row that is open. */
  open: string | null
  setOpen: (id: string | null) => void
  /** Called by a row when it shows up; what it returns is called when it goes. */
  join: (id: string) => () => void
}

const RowsContext = createContext<Rows | null>(null)

/** A list whose rows are one line each. One is open at a time: the one just added, or the one pressed. */
export function PartRows({ picked, children }: { /** When what is open is kept outside. */ picked?: Pick<Rows, 'open' | 'setOpen'>; children: ReactNode }) {
  const own = useState<string | null>(null)
  const open = picked ? picked.open : own[0]
  const setOpen = picked ? picked.setOpen : own[1]
  const ids = useRef<string[]>([])
  const before = useRef<number | null>(null)
  const join = useCallback((id: string) => {
    ids.current.push(id)
    return () => void (ids.current = ids.current.filter((one) => one !== id))
  }, [])
  // Runs after the rows have joined. More rows than before: one was added. The same number under new
  // names (the openings were divided anew) opens nothing.
  useLayoutEffect(() => {
    const count = ids.current.length
    if (before.current != null && count > before.current) setOpen(ids.current[count - 1]!)
    before.current = count
    // Only another list of rows can bring a new one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [children])
  const rows = useMemo(() => ({ open, setOpen, join }), [open, setOpen, join])
  return <RowsContext value={rows}>{children}</RowsContext>
}

// eslint-disable-next-line react-refresh/only-export-components
export const useRows = () => use(RowsContext)
