import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { DEFAULT_WORKTOP_COLOR, WORKTOP_TYPE_ID } from '@/lib/cabinets/worktop'
import type { WorktopPlan } from '@/lib/worktops'
import type { User } from 'firebase/auth'
import { Sparkles, Layers, Settings, Trash2, BookOpen, RefreshCw, Loader2 } from 'lucide-react'
import { buildLabel, reloadNewestVersion, takeUpdateResult } from '@/lib/app-update'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { SheetsPanel } from '@/components/SheetsPanel'
import { PartsPanel } from '@/components/PartsPanel'
import { CuttingLayout } from '@/components/CuttingLayout'
import { EdgeBandingDialog } from '@/components/EdgeBandingDialog'
import { AuthDialog, HeaderActions, ProjectDialog } from '@/components/AuthDialog'
import { CabinetsPanel } from '@/components/CabinetsPanel'
import { RoomPlanView } from '@/components/RoomPlan'
import { SettingsDialog } from '@/components/SettingsDialog'
import { RulesDialog } from '@/components/RulesDialog'
import { raiseSheetQuantities } from '@/lib/packing/optimizer'
import { packingVariants } from '@/lib/packing/variants'
import { syncEdgeBanding } from '@/lib/edge-banding'
import {
  addCabinetAndLabel,
  removeCabinetAndLabel,
  updateCabinetAndLabel,
  rebuildCabinets,
  saveCabinetGroup,
  switchedOffCabinetIds,
  createHardboardSheet,
  firstSheetOfKind,
  partKind,
  sheetKind,
  normalizeSheet,
} from '@/lib/cabinets'
import { subscribeAuth, saveProject, loadProjects, deleteProject, loadUserSettings, saveUserSettings, getFirebaseInitError } from '@/lib/firebase'
import { saveDraft, readInitialDraft, setOpenProject, getOpenProject, type OpenProjectRef } from '@/lib/draft-storage'
import { loadSettings, saveSettings, resetSettings, type HardwareSettings } from '@/lib/settings'
import { ensurePackingSheets, finishById, type BoardFinish } from '@/lib/board-finishes'
import { movedPricesNote, syncSheets } from '@/lib/sheet-sync'
import { kronospanBoardByFinishId, resolveBoardFinish, withKronospanBoard } from '@/lib/kronospan-color'
import { tryColor, type ColorStart } from '@/lib/project-colors'
import { applyClientChoices, type ClientChoices } from '@/lib/client-room'
import { applyVariant, variantFinishIds, type ColorVariant } from '@/lib/color-variants'
import { projectPriceEur } from '@/lib/project-price'
import { buildShoppingList, printShoppingList } from '@/lib/shopping-list'
import type { Offer } from '@/lib/offer'
import { projectQuote } from '@/lib/project-price'
import {
  loadAssemblyTimeSettings,
  saveAssemblyTimeSettings,
  resetAssemblyTimeSettings,
  type AssemblyTimeSettings,
} from '@/lib/assembly-time'
import { generateId } from '@/lib/utils'
import { formatFirebaseError } from '@/lib/firebase-errors'
import { getMissingClientEnvKeys } from '@/lib/env'
import { DbErrorBanner, type DbErrorDetails } from '@/components/DbErrorBanner'
import type { CabinetInstance, Part, PartEdgeBanding, PackingResult, SavedProject, Sheet } from '@/types'
import { parseRoomPlan, type RoomPiece, type RoomPlan } from '@/lib/room'

function App() {
  // Read each time the app opens: coming back from the client's view must not bring an older room.
  const [initialDraft] = useState(readInitialDraft)
  const [user, setUser] = useState<User | null>(null)
  // Only the boards the parts are cut from, and the фазер. Old unused boards fall away on load.
  const [sheets, setSheets] = useState<Sheet[]>(() =>
    syncSheets(initialDraft.sheets, initialDraft.parts, loadSettings().boardFinishes),
  )
  const [parts, setParts] = useState<Part[]>(initialDraft.parts)
  const [edgeBanding, setEdgeBanding] = useState<PartEdgeBanding[]>(initialDraft.edgeBanding)
  const [cabinets, setCabinets] = useState<CabinetInstance[]>(initialDraft.cabinets)
  const [dailyRateEur, setDailyRateEur] = useState(initialDraft.dailyRateEur)
  const [room, setRoom] = useState<RoomPlan>(initialDraft.room)
  // Cabinets switched off for tests: kept, but out of the cutting, price, room, list and offer.
  const offIds = useMemo(() => switchedOffCabinetIds(cabinets), [cabinets])
  const activeCabinets = useMemo(
    () => (offIds.size > 0 ? cabinets.filter((cabinet) => !offIds.has(cabinet.id)) : cabinets),
    [cabinets, offIds],
  )
  const activeParts = useMemo(
    () => (offIds.size > 0 ? parts.filter((part) => !part.cabinetId || !offIds.has(part.cabinetId)) : parts),
    [parts, offIds],
  )
  const roomInUse = useMemo(
    () => (offIds.size > 0 ? { ...room, pieces: room.pieces.filter((piece) => !offIds.has(piece.cabinetId)) } : room),
    [room, offIds],
  )
  const [editRequest, setEditRequest] = useState<{ cabinetId: string; nonce: number } | null>(null)
  const [packingResult, setPackingResult] = useState<PackingResult | null>(null)
  // Up to six chipboard layouts, all with the fewest sheets. The chosen one is `packingResult`.
  const [chipVariants, setChipVariants] = useState<PackingResult[]>([])
  const [chipVariantIndex, setChipVariantIndex] = useState(0)
  const [hardboardResult, setHardboardResult] = useState<PackingResult | null>(null)
  const saveReadyRef = useRef(false)

  const [authOpen, setAuthOpen] = useState(false)
  const [edgeOpen, setEdgeOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [rulesOpen, setRulesOpen] = useState(false)
  const [projectOpen, setProjectOpen] = useState(false)
  const [projectMode, setProjectMode] = useState<'save' | 'load'>('save')
  const [openProject, setOpenProjectState] = useState<OpenProjectRef | null>(() => getOpenProject())
  const [projectDirty, setProjectDirty] = useState(false)
  const [projectSaving, setProjectSaving] = useState(false)
  const [projectSavedFlash, setProjectSavedFlash] = useState(false)
  // A short line at the bottom of the screen that says a save went through, or why it did not.
  const [notice, setNotice] = useState<{ text: string; ok: boolean | 'news'; id: number } | null>(null)
  const say = useCallback((text: string, ok: boolean | 'news' = true) => {
    const id = Date.now()
    setNotice({ text, ok, id })
    window.setTimeout(() => setNotice((now) => (now?.id === id ? null : now)), ok === true ? 2500 : ok ? 9000 : 6000)
  }, [])
  // After „Обнови“: say whether a newer version came, and which one is running now.
  const [updating, setUpdating] = useState(false)
  useEffect(() => {
    const result = takeUpdateResult()
    if (!result) return
    const timer = window.setTimeout(
      () => say(result.updated ? `Обновено · версия ${result.label}` : `Това е най-новата версия · ${result.label}`),
      300,
    )
    return () => window.clearTimeout(timer)
  }, [say])
  // The boards of the project left open cost something else since last time.
  useEffect(() => {
    const note = movedPricesNote(initialDraft.sheets)
    if (!note) return
    const timer = window.setTimeout(() => say(note, 'news'), 600)
    return () => window.clearTimeout(timer)
  }, [say, initialDraft])
  const projectBaseline = useRef<string | null>(null)
  const [savedProjects, setSavedProjects] = useState<SavedProject[]>([])
  const [dbError, setDbError] = useState<DbErrorDetails | null>(null)
  const [settings, setSettings] = useState<HardwareSettings>(loadSettings())
  const [assemblyTimeSettings, setAssemblyTimeSettings] = useState<AssemblyTimeSettings>(
    loadAssemblyTimeSettings(),
  )

  const showDbError = useCallback((title: string, message: string, source?: string) => {
    setDbError({ title, message, source })
  }, [])

  const workspaceKey = useCallback(
    (data: { sheets: Sheet[]; parts: Part[]; edgeBanding: PartEdgeBanding[]; cabinets: CabinetInstance[]; dailyRateEur: number; room: RoomPlan }) =>
      JSON.stringify(data),
    [],
  )

  const rememberOpenProject = useCallback(
    (project: OpenProjectRef, data: { sheets: Sheet[]; parts: Part[]; edgeBanding: PartEdgeBanding[]; cabinets: CabinetInstance[]; dailyRateEur: number; room: RoomPlan }) => {
      projectBaseline.current = workspaceKey(data)
      setOpenProject(project)
      setOpenProjectState(project)
      setProjectDirty(false)
    },
    [workspaceKey],
  )

  const forgetOpenProject = useCallback(() => {
    projectBaseline.current = null
    setOpenProject(null)
    setOpenProjectState(null)
    setProjectDirty(false)
  }, [])

  const applyProjectData = useCallback((project: SavedProject) => {
    setSheets(syncSheets(project.sheets.map(normalizeSheet), project.parts, loadSettings().boardFinishes))
    setParts(project.parts)
    setEdgeBanding(project.edgeBanding)
    setCabinets(project.cabinets ?? [])
    setDailyRateEur(project.dailyRateEur ?? 0)
    setRoom(parseRoomPlan(project.room))
    setPackingResult(null)
    setChipVariants([])
    setHardboardResult(null)
    const note = movedPricesNote(project.sheets)
    if (note) say(note, 'news')
  }, [say])

  useEffect(() => {
    return subscribeAuth(setUser)
  }, [])

  useEffect(() => {
    const initError = getFirebaseInitError()
    if (initError) {
      showDbError('Firebase не е конфигуриран', initError, 'инициализация')
      return
    }

    const missing = getMissingClientEnvKeys()
    if (missing.length > 0) {
      showDbError(
        'Липсват environment variables',
        missing.join(', '),
        '.env.local',
      )
    }
  }, [showDbError])

  useEffect(() => {
    if (!import.meta.env.DEV) return

    fetch('/api/firebase/status')
      .then((r) => r.json())
      .then((data: {
        client: { ok: boolean; missing: string[] }
        admin: { ok: boolean; error?: string; missing?: string[] }
      }) => {
        if (!data.client.ok) {
          showDbError(
            'Firebase клиент — липсващи променливи',
            data.client.missing.join(', '),
            'VITE_* в .env.local',
          )
        }
        if (!data.admin.ok) {
          const msg =
            data.admin.missing?.length
              ? `Липсват: ${data.admin.missing.join(', ')}`
              : (data.admin.error ?? 'Admin SDK не се свърза')
          showDbError('Firebase Admin / база данни', msg, 'FIREBASE_* в .env.local')
        }
      })
      .catch((e) => {
        showDbError(
          'Неуспешна проверка на Firebase',
          e instanceof Error ? e.message : String(e),
          '/api/firebase/status',
        )
      })
  }, [showDbError])

  // Enable auto-save only after mount so we never overwrite draft with stale initial state
  useEffect(() => {
    saveReadyRef.current = true
  }, [])

  useEffect(() => {
    setEdgeBanding((prev) => {
      const next = syncEdgeBanding(parts, prev)
      if (next.length === prev.length && next.every((item, index) => item === prev[index])) return prev
      return next
    })
  }, [parts])

  useEffect(() => {
    if (!saveReadyRef.current) return
    saveDraft({ sheets, parts, edgeBanding, cabinets, dailyRateEur, room })
  }, [sheets, parts, edgeBanding, cabinets, dailyRateEur, room])

  useEffect(() => {
    if (!openProject) {
      setProjectDirty(false)
      return
    }
    const key = workspaceKey({ sheets, parts, edgeBanding, cabinets, dailyRateEur, room })
    if (projectBaseline.current == null) {
      projectBaseline.current = key
      setProjectDirty(false)
      return
    }
    setProjectDirty(key !== projectBaseline.current)
  }, [openProject, sheets, parts, edgeBanding, cabinets, dailyRateEur, room, workspaceKey])

  const loadUserProjects = useCallback(async () => {
    if (!user) return
    try {
      const projects = await loadProjects(user.uid)
      setSavedProjects(projects)
      setDbError(null)
      return projects
    } catch (e) {
      showDbError('Грешка при зареждане от Firestore', formatFirebaseError(e), 'loadProjects')
      throw e
    }
  }, [user, showDbError])

  useEffect(() => {
    if (!user) return
    loadUserProjects().catch(() => {})
  }, [user, loadUserProjects])

  useEffect(() => {
    if (!user) return
    let cancelled = false
    loadUserSettings(user.uid)
      .then((remote) => {
        if (cancelled) return
        if (remote) {
          setSettings(remote.hardware)
          saveSettings(remote.hardware)
          setAssemblyTimeSettings(remote.assemblyTime)
          saveAssemblyTimeSettings(remote.assemblyTime)
          return
        }
        return saveUserSettings(user.uid, {
          hardware: loadSettings(),
          assemblyTime: loadAssemblyTimeSettings(),
        })
      })
      .catch((e) => {
        if (cancelled) return
        showDbError('Грешка при зареждане на настройките', formatFirebaseError(e), 'loadUserSettings')
      })
    return () => {
      cancelled = true
    }
  }, [user, showDbError])

  const [generating, setGenerating] = useState(false)
  // Bumped after each finished layout; the effect below then scrolls down to it.
  const [layoutReadyTick, setLayoutReadyTick] = useState(0)
  const layoutRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (layoutReadyTick === 0) return
    layoutRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [layoutReadyTick])

  /** Show the loading sign first, let the browser draw it, then cut and scroll down to the layout. */
  const handleGenerate = () => {
    if (activeParts.length === 0 || generating) return
    setGenerating(true)
    const started = Date.now()
    window.setTimeout(() => {
      try {
        generateLayout()
      } finally {
        // Keep the sign up a moment, so a quick cut does not just flicker.
        window.setTimeout(
          () => {
            setGenerating(false)
            setLayoutReadyTick((n) => n + 1)
          },
          Math.max(0, 600 - (Date.now() - started)),
        )
      }
    }, 50)
  }

  const generateLayout = () => {
    const stock = syncSheets(
      ensurePackingSheets(sheets, activeParts, settings.boardFinishes, {
        chipboardPriceEur: settings.chipboardPriceEur,
        hardboardPriceEur: settings.hardboardPriceEur,
      }),
      activeParts,
      settings.boardFinishes,
    )
    const chipboardParts = activeParts.filter((p) => partKind(p) === 'chipboard')
    const hardboardParts = activeParts.filter((p) => partKind(p) === 'hardboard')
    const chipboardSheets = stock.filter((s) => sheetKind(s) === 'chipboard')
    const hardboardSheets = stock.filter((s) => sheetKind(s) === 'hardboard')

    const chipOptions =
      chipboardParts.length > 0 ? packChipboard(chipboardSheets, chipboardParts, settings.boardFinishes) : []
    const chipResult = chipOptions[0] ?? null
    const boardResult =
      hardboardParts.length > 0 ? (packingVariants(hardboardSheets, hardboardParts, 1)[0] ?? null) : null
    setChipVariants(chipOptions)
    setChipVariantIndex(0)

    setSheets(
      raiseSheetQuantities(stock, [...(chipResult?.sheets ?? []), ...(boardResult?.sheets ?? [])]),
    )
    setPackingResult(chipResult)
    setHardboardResult(boardResult)
  }

  const handleHardboardLayoutChange = useCallback((updated: PackingResult) => {
    setHardboardResult(updated)
  }, [])

  const handleLayoutChange = useCallback(
    (updated: PackingResult) => {
      setPackingResult(updated)
      // A hand edit belongs to the layout that is shown, so keep it when switching back to it.
      setChipVariants((prev) => prev.map((v, i) => (i === chipVariantIndex ? updated : v)))
    },
    [chipVariantIndex],
  )

  const handleSaveProject = async (name: string, existingId?: string) => {
    if (!user) return
    setProjectSaving(true)
    setProjectSavedFlash(false)
    try {
      const byId = existingId ? savedProjects.find((p) => p.id === existingId) : undefined
      const byName = savedProjects.find((p) => p.name === name)
      const data = { sheets, parts, edgeBanding, cabinets, dailyRateEur, room }
      const project: SavedProject = {
        id: existingId ?? byId?.id ?? byName?.id ?? generateId(),
        name,
        ...data,
        updatedAt: Date.now(),
      }
      await saveProject(user.uid, project)
      rememberOpenProject({ id: project.id, name: project.name }, data)
      saveDraft(data)
      await loadUserProjects()
      setDbError(null)
      setProjectSavedFlash(true)
      window.setTimeout(() => setProjectSavedFlash(false), 2500)
      say(`Проектът „${name}“ е записан`)
    } catch (e) {
      showDbError('Грешка при запазване в Firestore', formatFirebaseError(e), 'saveProject')
      say(`Проектът не се записа: ${formatFirebaseError(e)}`, false)
      throw e
    } finally {
      setProjectSaving(false)
    }
  }

  const handleSaveOpenProject = () => {
    if (!openProject) {
      setProjectMode('save')
      setProjectOpen(true)
      return
    }
    // The error is already on screen; nothing else waits for this promise.
    handleSaveProject(openProject.name, openProject.id).catch(() => {})
  }

  const handleDeleteProject = async (id: string) => {
    if (!user) return
    try {
      await deleteProject(user.uid, id)
      setSavedProjects((prev) => prev.filter((p) => p.id !== id))
      if (openProject?.id === id) forgetOpenProject()
      setDbError(null)
    } catch (e) {
      showDbError('Грешка при изтриване от Firestore', formatFirebaseError(e), 'deleteProject')
      throw e
    }
  }

  const handleLoadProject = (id: string) => {
    const project = savedProjects.find((p) => p.id === id)
    if (!project) return
    const data = {
      sheets: project.sheets.map(normalizeSheet),
      parts: project.parts,
      edgeBanding: project.edgeBanding,
      cabinets: project.cabinets ?? [],
      dailyRateEur: project.dailyRateEur ?? 0,
      room: parseRoomPlan(project.room),
    }
    applyProjectData(project)
    rememberOpenProject({ id: project.id, name: project.name }, data)
    saveDraft(data)
  }

  const cabinetState = { cabinets, parts, edgeBanding }
  // The whole project's price, shown in the design view next to the project colours.
  const projectPrice = useMemo(
    () => projectPriceEur(activeCabinets, sheets, { hardware: settings, assemblyTime: assemblyTimeSettings }, dailyRateEur),
    [activeCabinets, sheets, settings, assemblyTimeSettings, dailyRateEur],
  )

  const resetPacking = () => {
    setPackingResult(null)
    setChipVariants([])
    setHardboardResult(null)
  }

  // Undo and redo for the design view: moves, new and removed cabinets, edits and colour swaps.
  // Each step keeps the whole room and cabinet list as it was, so going back is exact.
  type Snapshot = { room: RoomPlan; cabinets: CabinetInstance[]; parts: Part[]; edgeBanding: PartEdgeBanding[]; sheets: Sheet[] }
  const [past, setPast] = useState<Snapshot[]>([])
  const [future, setFuture] = useState<Snapshot[]>([])
  // A drag or a held arrow key sends many small changes. They become one step.
  const lastStep = useRef(0)
  const snapshot = (): Snapshot => ({ room, cabinets, parts, edgeBanding, sheets })
  const remember = () => {
    const now = Date.now()
    const joined = now - lastStep.current < 600
    lastStep.current = now
    if (joined) return
    setPast((steps) => [...steps.slice(-99), snapshot()])
    setFuture([])
  }
  const restore = (step: Snapshot) => {
    setRoom(step.room)
    setCabinets(step.cabinets)
    setParts(step.parts)
    setEdgeBanding(step.edgeBanding)
    setSheets(step.sheets)
    resetPacking()
    lastStep.current = 0
  }
  const handleUndo = () => {
    const step = past[past.length - 1]
    if (!step) return
    setPast(past.slice(0, -1))
    setFuture([...future, snapshot()])
    restore(step)
  }
  const handleRedo = () => {
    const step = future[future.length - 1]
    if (!step) return
    setFuture(future.slice(0, -1))
    setPast([...past, snapshot()])
    restore(step)
  }

  const clearChipboardSheets = () => {
    setSheets((prev) => prev.filter((s) => sheetKind(s) !== 'chipboard'))
    setPackingResult(null)
    setChipVariants([])
  }

  const clearHardboardSheets = () => {
    setSheets((prev) => prev.filter((s) => sheetKind(s) !== 'hardboard'))
    setHardboardResult(null)
  }

  const clearParts = () => {
    setParts([])
    setEdgeBanding([])
    setCabinets((prev) => prev.map((c) => ({ ...c, partIds: [] })))
    resetPacking()
  }

  const clearCabinets = () => {
    const keep = parts.filter((p) => !p.cabinetId)
    const keepIds = new Set(keep.map((p) => p.id))
    setCabinets([])
    setParts(keep)
    setEdgeBanding((prev) => prev.filter((b) => keepIds.has(b.partId)))
    resetPacking()
  }

  const clearAll = () => {
    setSheets([])
    setParts([])
    setEdgeBanding([])
    setCabinets([])
    setRoom(parseRoomPlan(undefined))
    resetPacking()
    forgetOpenProject()
  }

  const ensureHardboardSheet = (params: Record<string, unknown>) => {
    if (params.hasBack !== true) return
    setSheets((prev) => {
      if (firstSheetOfKind(prev, 'hardboard')) return prev
      return [...prev, createHardboardSheet(generateId(), settings.hardboardPriceEur)]
    })
  }

  const handleAddCabinet = (input: {
    typeId: string
    params: Record<string, unknown>
    quantity: number
  }) => {
    const next = addCabinetAndLabel(cabinetState, input, { hardware: settings, assemblyTime: assemblyTimeSettings })
    setCabinets(next.cabinets)
    setParts(next.parts)
    setEdgeBanding(next.edgeBanding)
    ensureHardboardSheet(input.params)
    setSheets((prev) => syncSheets(prev, next.parts, settings.boardFinishes))
    resetPacking()
  }

  /** A cabinet drawn on the room plan: add it to the project and stand it where it was drawn. */
  const handleDrawCabinet = (
    input: { typeId: string; params: Record<string, unknown> },
    piece: Omit<RoomPiece, 'cabinetId'>,
    /** The rest of a column: added in the same step. */
    more: { input: { typeId: string; params: Record<string, unknown> }; piece: Omit<RoomPiece, 'cabinetId'> }[] = [],
  ) => {
    remember()
    let next = cabinetState
    const pieces: RoomPiece[] = []
    for (const item of [{ input, piece }, ...more]) {
      const before = new Set(next.cabinets.map((cabinet) => cabinet.id))
      next = addCabinetAndLabel(next, { ...item.input, quantity: 1 }, { hardware: settings, assemblyTime: assemblyTimeSettings })
      const made = next.cabinets.find((cabinet) => !before.has(cabinet.id))
      if (made) pieces.push({ ...item.piece, cabinetId: made.id })
    }
    setCabinets(next.cabinets)
    setParts(next.parts)
    setEdgeBanding(next.edgeBanding)
    ensureHardboardSheet(input.params)
    setSheets((prev) => syncSheets(prev, next.parts, settings.boardFinishes))
    resetPacking()
    setRoom((prev) => ({ ...prev, pieces: [...prev.pieces, ...pieces] }))
  }

  /** A cabinet resized in the room: its new boards and where everything stands, as one step. */
  const handleResizeCabinet = (
    cabinetId: string,
    params: Record<string, unknown>,
    pieces: RoomPiece[],
    /** The other cabinets of its column, changed with it. */
    more: { cabinetId: string; params: Record<string, unknown> }[] = [],
    /** It only follows the step before (a dishwasher's leg after a move): part of that step. */
    follows = false,
  ) => {
    if (!cabinetState.cabinets.some((item) => item.id === cabinetId)) return
    if (!follows) remember()
    let next = cabinetState
    for (const change of [{ cabinetId, params }, ...more]) {
      const cabinet = next.cabinets.find((item) => item.id === change.cabinetId)
      if (!cabinet) continue
      next = updateCabinetAndLabel(
        next,
        cabinet.id,
        { typeId: cabinet.typeId, params: change.params, quantity: cabinet.quantity },
        { hardware: settings, assemblyTime: assemblyTimeSettings },
      )
    }
    setCabinets(next.cabinets)
    setParts(next.parts)
    setEdgeBanding(next.edgeBanding)
    setSheets((prev) => syncSheets(prev, next.parts, settings.boardFinishes))
    resetPacking()
    setRoom((prev) => ({ ...prev, pieces: [...pieces, ...prev.pieces.filter((piece) => offIds.has(piece.cabinetId))] }))
  }

  /** The worktops over the kitchen cabinets. Following a move, they are part of that step. */
  const handleLayWorktops = (plan: WorktopPlan, ownStep: boolean) => {
    if (ownStep) remember()
    const all = { hardware: settings, assemblyTime: assemblyTimeSettings }
    let state = cabinetState
    for (const id of plan.remove) state = removeCabinetAndLabel(state, id, all)
    const pieces: RoomPiece[] = []
    for (const { cabinetId, typeId, params, piece } of plan.lay) {
      const input = { typeId: typeId ?? WORKTOP_TYPE_ID, params: { ...params }, quantity: 1 }
      if (cabinetId) {
        state = updateCabinetAndLabel(state, cabinetId, input, all)
        pieces.push({ ...piece, cabinetId })
        continue
      }
      const before = new Set(state.cabinets.map((cabinet) => cabinet.id))
      state = addCabinetAndLabel(state, input, all)
      const made = state.cabinets.find((cabinet) => !before.has(cabinet.id))
      if (made) pieces.push({ ...piece, cabinetId: made.id })
    }
    setCabinets(state.cabinets)
    setParts(state.parts)
    setEdgeBanding(state.edgeBanding)
    const own = new Set([...plan.remove, ...pieces.map((piece) => piece.cabinetId)])
    // A board to the wall is cut from the sheets, a worktop is not.
    if (JSON.stringify(state.parts) !== JSON.stringify(cabinetState.parts)) {
      setSheets((prev) => syncSheets(prev, state.parts, settings.boardFinishes))
      resetPacking()
    }
    setRoom((prev) => ({
      ...prev,
      pieces: [...prev.pieces.filter((piece) => !own.has(piece.cabinetId)).map((piece) => ({ ...piece, ...plan.spots?.get(piece.id) })), ...pieces],
    }))
  }

  /** Switches a cabinet off for a test, or back on: nothing is deleted. */
  const handleToggleCabinet = (cabinetId: string) => {
    remember()
    // The flag is dropped, not set to undefined: the cloud save refuses undefined fields.
    const next = cabinets.map((cabinet): CabinetInstance => {
      if (cabinet.id !== cabinetId) return cabinet
      if (!cabinet.disabled) return { ...cabinet, disabled: true }
      const back: CabinetInstance = { ...cabinet }
      delete back.disabled
      return back
    })
    setCabinets(next)
    resetPacking()
    const turnedOff = next.find((cabinet) => cabinet.id === cabinetId)?.disabled
    say(turnedOff ? 'Шкафът е изключен: не влиза в разкроя, цената и стаята' : 'Шкафът е включен отново')
  }

  const handleUpdateCabinet = (
    cabinetId: string,
    input: { typeId: string; params: Record<string, unknown>; quantity: number },
  ) => {
    remember()
    const next = updateCabinetAndLabel(cabinetState, cabinetId, input, { hardware: settings, assemblyTime: assemblyTimeSettings })
    setCabinets(next.cabinets)
    setParts(next.parts)
    setEdgeBanding(next.edgeBanding)
    ensureHardboardSheet(input.params)
    setSheets((prev) => syncSheets(prev, next.parts, settings.boardFinishes))
    resetPacking()
    say(openProject ? 'Шкафът е записан. Натисни „Запази“ горе, за да влезе и в проекта.' : 'Шкафът е записан')
  }

  const handleSaveGroup = (group: Parameters<typeof saveCabinetGroup>[1]) => {
    const next = saveCabinetGroup(cabinetState, group, { hardware: settings, assemblyTime: assemblyTimeSettings })
    setCabinets(next.cabinets)
    setParts(next.parts)
    setEdgeBanding(next.edgeBanding)
    ensureHardboardSheet(group.host.params)
    for (const guest of group.guests) ensureHardboardSheet(guest.params)
    setSheets((prev) => syncSheets(prev, next.parts, settings.boardFinishes))
    resetPacking()
  }

  const handleRemoveCabinet = (cabinetId: string) => {
    remember()
    const next = removeCabinetAndLabel(cabinetState, cabinetId, { hardware: settings, assemblyTime: assemblyTimeSettings })
    setCabinets(next.cabinets)
    setParts(next.parts)
    setEdgeBanding(next.edgeBanding)
    resetPacking()
  }

  const persistAccountSettings = useCallback(
    (hardware: HardwareSettings, assemblyTime: AssemblyTimeSettings) => {
      if (!user) return
      saveUserSettings(user.uid, { hardware, assemblyTime }).catch((e) => {
        showDbError('Грешка при запазване на настройките', formatFirebaseError(e), 'saveUserSettings')
      })
    },
    [user, showDbError],
  )

  /**
   * Parts typed in by hand. Each one carries the colour it was given, so a Kronospan board picked
   * from the list joins the saved colours and gets its own sheet.
   */
  const handlePartsChange = (next: Part[]) => {
    let finishes = settings.boardFinishes
    for (const part of next) {
      const board = part.finishId ? kronospanBoardByFinishId(part.finishId) : undefined
      if (board) finishes = withKronospanBoard(finishes, board)
    }
    if (finishes !== settings.boardFinishes) {
      const hardware = { ...settings, boardFinishes: finishes }
      setSettings(hardware)
      saveSettings(hardware)
      persistAccountSettings(hardware, assemblyTimeSettings)
    }
    setParts(next)
    setSheets((prev) => syncSheets(prev, next, finishes))
  }

  /** Puts `to` everywhere the project uses `from`: carcasses, doors and single pieces. */
  const handleSwapColor = (from: string, to: string, start: ColorStart) => {
    putLooks(tryColor(cabinets, start, from, to), [to], 'Цветът е същият.', (count) =>
      count === 1 ? 'Цветът е сменен в 1 шкаф' : `Цветът е сменен в ${count} шкафа`,
    )
  }

  /** One colour for the whole kitchen, its carcasses, its fronts, or for the worktop. */
  const handleSetFinish = (cabinetIds: string[], part: 'all' | 'carcass' | 'front' | 'worktop' | 'splash', finishId: string) => {
    const next = cabinets.map((cabinet): CabinetInstance => {
      if (!cabinetIds.includes(cabinet.id)) return cabinet
      const params: Record<string, unknown> = { ...cabinet.params }
      if (part === 'worktop') {
        params.finishId = finishId
        params.color = resolveBoardFinish(settings.boardFinishes, finishId)?.color ?? DEFAULT_WORKTOP_COLOR
      } else if (part === 'splash') {
        params.splashFinishId = finishId
        params.splashColor = resolveBoardFinish(settings.boardFinishes, finishId)?.color ?? ''
      } else if (part === 'front') params.frontFinishId = finishId
      else {
        // Doors with no colour of their own follow the carcass: they keep the one they had.
        if (part === 'carcass' && !params.frontFinishId && params.carcassFinishId) params.frontFinishId = params.carcassFinishId
        if (part === 'all') delete params.frontFinishId
        params.carcassFinishId = finishId
      }
      if (!params.carcassFinishId) delete params.carcassFinishId
      if (!params.frontFinishId || params.frontFinishId === params.carcassFinishId) delete params.frontFinishId
      return JSON.stringify(params) === JSON.stringify(cabinet.params) ? cabinet : { ...cabinet, params }
    })
    putLooks(next, [finishId], 'Цветът е същият.', (count) =>
      part === 'worktop' ? 'Цветът на плота е сменен' : part === 'splash' ? 'Цветът на гърба е сменен' : count === 1 ? 'Цветът е сменен в 1 шкаф' : `Цветът е сменен в ${count} шкафа`,
    )
  }

  /** A client's choice from the shared room, put on the whole project: every colour group and the handle at once. */
  const handleClientChoices = (choices: ClientChoices) => {
    const variants = room.variants ?? []
    const variant = choices.variant ? variants.find((item) => item.id === choices.variant) : undefined
    if (choices.variant && !variant) say('Вариантът от избора вече го няма в проекта: слагам само смените цветове.', false)
    putLooks(
      applyClientChoices(cabinets, choices, variants),
      [...Object.values(choices.colors), ...(variant ? variantFinishIds(variant) : [])],
      'В този проект няма какво да се смени: цветовете от избора не са в него.',
      (n) => (n === 1 ? 'Изборът на клиента е сложен в 1 шкаф' : `Изборът на клиента е сложен в ${n} шкафа`),
    )
  }

  /** A saved colour variant put back on the project. */
  const handleShowVariant = (variant: ColorVariant) => {
    putLooks(
      applyVariant(cabinets, variant),
      variantFinishIds(variant),
      `Проектът вече е като „${variant.name}“.`,
      () => `Проектът е в цветовете на „${variant.name}“`,
    )
  }

  /** New colours and handles on the cabinets; any Kronospan board among them joins the saved colours. */
  const putLooks = (next: CabinetInstance[], finishIds: string[], nothing: string, done: (count: number) => string) => {
    let hardware = settings
    let boardFinishes = settings.boardFinishes
    for (const to of finishIds) {
      const board = to ? kronospanBoardByFinishId(to) : undefined
      if (board) boardFinishes = withKronospanBoard(boardFinishes, board)
    }
    const changed = next.filter((cabinet, index) => cabinet !== cabinets[index])
    if (changed.length === 0) {
      say(nothing)
      return
    }
    remember()
    if (boardFinishes !== settings.boardFinishes) {
      hardware = { ...settings, boardFinishes }
      setSettings(hardware)
      saveSettings(hardware)
      persistAccountSettings(hardware, assemblyTimeSettings)
    }
    let state = cabinetState
    for (const cabinet of changed) {
      state = updateCabinetAndLabel(
        state,
        cabinet.id,
        { typeId: cabinet.typeId, params: cabinet.params, quantity: cabinet.quantity },
        { hardware, assemblyTime: assemblyTimeSettings },
      )
    }
    setCabinets(state.cabinets)
    setParts(state.parts)
    setEdgeBanding(state.edgeBanding)
    setSheets((prev) => syncSheets(prev, state.parts, hardware.boardFinishes))
    resetPacking()
    say(done(changed.length))
  }

  const applyCabinetRebuild = (
    hardware: HardwareSettings,
    assemblyTime: AssemblyTimeSettings,
  ) => {
    const next = rebuildCabinets(cabinetState, { hardware, assemblyTime })
    setCabinets(next.cabinets)
    setParts(next.parts)
    setEdgeBanding(next.edgeBanding)
    resetPacking()
  }

  const handleSaveSettings = (newSettings: HardwareSettings) => {
    const oldSettings = settings
    setSettings(newSettings)
    saveSettings(newSettings)
    persistAccountSettings(newSettings, assemblyTimeSettings)
    
    // Актуализирай съществуващите плочи ако цената се е променила
    if (newSettings.chipboardPriceEur !== oldSettings.chipboardPriceEur || 
        newSettings.hardboardPriceEur !== oldSettings.hardboardPriceEur) {
      setSheets((prev) => prev.map((sheet) => {
        if (sheet.finishId) {
          const finish = newSettings.boardFinishes.find((item) => item.id === sheet.finishId)
          return finish ? { ...sheet, priceEur: finish.sheetPriceEur } : sheet
        }
        const kind = sheetKind(sheet)
        if (kind === 'chipboard' && sheet.priceEur === oldSettings.chipboardPriceEur) {
          return { ...sheet, priceEur: newSettings.chipboardPriceEur }
        }
        if (kind === 'hardboard' && sheet.priceEur === oldSettings.hardboardPriceEur) {
          return { ...sheet, priceEur: newSettings.hardboardPriceEur }
        }
        return sheet
      }))
    }

    if (newSettings.externalDoors !== oldSettings.externalDoors && cabinets.length > 0) {
      applyCabinetRebuild(newSettings, assemblyTimeSettings)
      return
    }
    
    resetPacking()
  }

  const handleResetSettings = () => {
    const defaults = resetSettings()
    const doorsChanged = defaults.externalDoors !== settings.externalDoors
    setSettings(defaults)
    persistAccountSettings(defaults, assemblyTimeSettings)
    if (doorsChanged && cabinets.length > 0) {
      applyCabinetRebuild(defaults, assemblyTimeSettings)
    } else {
      resetPacking()
    }
    return defaults
  }

  const handleSaveAssemblyTimeSettings = (newSettings: AssemblyTimeSettings) => {
    setAssemblyTimeSettings(newSettings)
    saveAssemblyTimeSettings(newSettings)
    persistAccountSettings(settings, newSettings)
    resetPacking()
  }

  const handleResetAssemblyTimeSettings = () => {
    const defaults = resetAssemblyTimeSettings()
    setAssemblyTimeSettings(defaults)
    persistAccountSettings(settings, defaults)
    resetPacking()
    return defaults
  }

  const canGenerate = activeParts.length > 0

  // The shopping list of the whole project: printed here, or sent with the client's link.
  const makeShoppingList = () =>
    buildShoppingList({
      cabinets: activeCabinets,
      sheets,
      finishes: settings.boardFinishes,
      settings: { hardware: settings, assemblyTime: assemblyTimeSettings },
      chipboard: packingResult,
      hardboard: hardboardResult,
    })

  // The offer for the client: total, deposit, the work's minutes, lead time and the materials.
  const makeOffer = (): Offer | null => {
    const quote = projectQuote(
      activeCabinets,
      sheets,
      { hardware: settings, assemblyTime: assemblyTimeSettings },
      dailyRateEur,
      { chipboard: packingResult, hardboard: hardboardResult },
    )
    if (!quote) return null
    return { createdAt: Date.now(), ...quote, workDays: settings.workDays, shopping: makeShoppingList() }
  }

  /** The days the workshop works on orders: kept with the other settings. */
  const handleWorkDaysChange = (workDays: number[]) => {
    const hardware = { ...settings, workDays }
    setSettings(hardware)
    saveSettings(hardware)
    persistAccountSettings(hardware, assemblyTimeSettings)
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <DbErrorBanner error={dbError} onDismiss={() => setDbError(null)} />
      {notice && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-1/2 z-[60] max-w-[90vw] -translate-x-1/2 rounded-md px-4 py-2 text-sm font-medium shadow-lg ${
            notice.ok === 'news' ? 'bg-amber-500 text-black' : notice.ok ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'
          }`}
          style={{ bottom: 'calc(16px + env(safe-area-inset-bottom))' }}
        >
          {notice.ok === 'news' ? '' : notice.ok ? '✓ ' : '✕ '}
          {notice.text}
        </div>
      )}
      <header className="sticky top-0 z-40 border-b pt-[env(safe-area-inset-top)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] border-[var(--color-border)] bg-[var(--color-background)]/95 backdrop-blur supports-[backdrop-filter]:bg-[var(--color-background)]/80">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex shrink-0 items-center gap-2">
              <Layers className="h-6 w-6 text-[var(--color-primary)]" />
              <h1 className="text-xl font-bold">SketchCut</h1>
            </div>
            {openProject && (
              <p className="truncate text-sm text-[var(--color-muted-foreground)]" title={openProject.name}>
                Отворен: <span className="font-medium text-[var(--color-foreground)]">{openProject.name}</span>
                {projectDirty ? ' · има промени' : ''}
              </p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            className="flex h-8 items-center gap-1.5 rounded-md px-2 text-sm text-[var(--color-muted-foreground)] hover:bg-[var(--color-muted)] hover:text-[var(--color-foreground)] disabled:opacity-60"
            title={`Зареди най-новата версия · сега е ${buildLabel()}`}
            aria-label="Обнови приложението"
            disabled={updating}
            onClick={() => {
              setUpdating(true)
              void reloadNewestVersion()
            }}
          >
            <RefreshCw className={`h-4 w-4 ${updating ? 'animate-spin' : ''}`} />
            <span>Обнови</span>
          </button>
          <HeaderActions
            user={user}
            openProjectName={openProject?.name ?? null}
            projectDirty={projectDirty}
            projectSaving={projectSaving}
            projectSaved={projectSavedFlash}
            onAuthClick={() => setAuthOpen(true)}
            onSaveClick={handleSaveOpenProject}
            onSaveAsClick={() => {
              setProjectMode('save')
              setProjectOpen(true)
            }}
            onLoadClick={() => {
              setProjectMode('load')
              setProjectOpen(true)
            }}
          />
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-4 p-4">
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
          <SheetsPanel 
            sheets={sheets} 
            onChange={setSheets}
            chipboardPriceEur={settings.chipboardPriceEur}
            hardboardPriceEur={settings.hardboardPriceEur}
            finishes={settings.boardFinishes}
            parts={activeParts}
            cabinets={activeCabinets}
            onClearChipboard={clearChipboardSheets}
            onClearHardboard={clearHardboardSheets}
          />
          <PartsPanel
            parts={activeParts}
            onChange={(next) =>
              handlePartsChange(
                offIds.size > 0 ? [...next, ...parts.filter((part) => part.cabinetId && offIds.has(part.cabinetId))] : next,
              )
            }
            onClear={clearParts}
            sheets={sheets}
            finishes={settings.boardFinishes}
          />
        </div>

        <CabinetsPanel
          onPrintShoppingList={(withPrices) => printShoppingList(makeShoppingList(), { withPrices })}
          cuttingPlans={{ chipboard: packingResult, hardboard: hardboardResult }}
          getShoppingCheck={() => ({
            list: makeShoppingList(),
            // The sheet counts come from the cutting plan when it has been made.
            cuttingPlan: {
              chipboard: packingResult
                ? packingResult.sheets.map((sheet) => ({ finishId: sheet.finishId ?? null }))
                : null,
              hardboardSheets: hardboardResult ? hardboardResult.sheets.length : null,
            },
          })}
          cabinets={cabinets}
          sheets={sheets}
          dailyRateEur={dailyRateEur}
          settings={{ hardware: settings, assemblyTime: assemblyTimeSettings }}
          onDailyRateChange={setDailyRateEur}
          onHardwareSettingsChange={(hardware) => {
            const doorsChanged = hardware.externalDoors !== settings.externalDoors
            setSettings(hardware)
            saveSettings(hardware)
            persistAccountSettings(hardware, assemblyTimeSettings)
            if (doorsChanged && cabinets.length > 0) {
              const next = rebuildCabinets(cabinetState, {
                hardware,
                assemblyTime: assemblyTimeSettings,
              })
              setCabinets(next.cabinets)
              setParts(next.parts)
              setEdgeBanding(next.edgeBanding)
            }
            resetPacking()
          }}
          applyAdd={handleAddCabinet}
          applyUpdate={handleUpdateCabinet}
          applyRemove={handleRemoveCabinet}
          onToggleOff={handleToggleCabinet}
          onSaveGroup={handleSaveGroup}
          onClear={clearCabinets}
          room={room}
          editRequest={editRequest}
        />

        <RoomPlanView
          room={roomInUse}
          cabinets={activeCabinets}
          finishes={settings.boardFinishes}
          userId={user?.uid ?? null}
          onChange={(next) => {
            remember()
            // The switched-off cabinets keep their place in the room for when they come back.
            setRoom(offIds.size > 0 ? { ...next, pieces: [...next.pieces, ...room.pieces.filter((piece) => offIds.has(piece.cabinetId))] } : next)
          }}
          onUndo={past.length > 0 ? handleUndo : undefined}
          onRedo={future.length > 0 ? handleRedo : undefined}
          undoCount={past.length}
          onEditCabinet={(cabinetId) => setEditRequest({ cabinetId, nonce: Date.now() })}
          onCreateCabinet={handleDrawCabinet}
          onRemoveCabinet={handleRemoveCabinet}
          onResizeCabinet={handleResizeCabinet}
          onLayWorktops={handleLayWorktops}
          onWorktopPrice={(worktopEurPerM) => handleSaveSettings({ ...settings, worktopEurPerM })}
          onWaterStripPrice={(waterStripEurPerM) => handleSaveSettings({ ...settings, waterStripEurPerM })}
          onSplashPrice={(splashEurPerM) => handleSaveSettings({ ...settings, splashEurPerM })}
          onWorktopBilling={(patch) => handleSaveSettings({ ...settings, ...patch })}
          onLedProfilePrice={(ledProfileEurPerM) => handleSaveSettings({ ...settings, ledProfileEurPerM })}
          onKitchenSizes={(sizes) => {
            // Only for the next ones from the menu: nothing in the project changes.
            const next = { ...settings, ...sizes }
            setSettings(next)
            saveSettings(next)
            persistAccountSettings(next, assemblyTimeSettings)
          }}
          onSwapColor={handleSwapColor}
          onSetFinish={handleSetFinish}
          onApplyClientChoices={handleClientChoices}
          onShowVariant={handleShowVariant}
          projectPriceEur={projectPrice}
          pricing={{ sheets, hardware: settings, assemblyTime: assemblyTimeSettings, dailyRateEur, shoppingList: makeShoppingList, offer: makeOffer }}
          onWorkDaysChange={handleWorkDaysChange}
        />

        <div className="flex flex-wrap gap-3">
          <Button size="lg" onClick={handleGenerate} disabled={!canGenerate || generating} aria-busy={generating}>
            {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {generating ? 'Генерира…' : 'Генерирай разкрой'}
          </Button>

          {activeParts.length > 0 && (
            <Button size="lg" variant="secondary" onClick={() => setEdgeOpen(true)}>
              Кантиране
            </Button>
          )}

          <Button size="lg" variant="outline" onClick={() => setSettingsOpen(true)}>
            <Settings className="h-4 w-4" />
            Настройки
          </Button>

          <Button size="lg" variant="outline" onClick={() => setRulesOpen(true)}>
            <BookOpen className="h-4 w-4" />
            Правила
          </Button>

          <Button
            size="lg"
            variant="outline"
            onClick={resetPacking}
            disabled={!packingResult && !hardboardResult}
          >
            <Trash2 className="h-4 w-4" />
            Изчисти разкроя
          </Button>

          <Button
            size="lg"
            variant="destructive"
            onClick={clearAll}
            disabled={
              sheets.length === 0 &&
              parts.length === 0 &&
              cabinets.length === 0 &&
              !packingResult &&
              !hardboardResult
            }
          >
            <Trash2 className="h-4 w-4" />
            Изчисти всичко
          </Button>

          {packingResult && packingResult.unplacedCount > 0 && (
            <p className="self-center text-sm text-[var(--color-destructive)]">
              {oversizedPartsSentence(packingResult, 'ПДЧ')}
            </p>
          )}
          {hardboardResult && hardboardResult.unplacedCount > 0 && (
            <p className="self-center text-sm text-[var(--color-destructive)]">
              {oversizedPartsSentence(hardboardResult, 'фазер')}
            </p>
          )}
        </div>

        <Separator />

        {generating && (
          <div
            role="status"
            className="flex items-center gap-3 rounded-lg border border-[var(--color-border)] p-4 text-sm"
          >
            <Loader2 className="h-5 w-5 animate-spin text-[var(--color-primary)]" />
            <span>Търся разкроя с най-малко фира…</span>
          </div>
        )}

        <div ref={layoutRef} className="flex scroll-mt-20 flex-col gap-4">
          {packingResult && packingResult.sheets.length > 0 && chipVariants.length > 1 && (
            <section aria-label="Варианти на разкроя" className="flex flex-col gap-2">
              <div>
                <h3 className="text-sm font-semibold">Варианти на разкроя</h3>
                <p className="text-xs text-[var(--color-muted-foreground)]">
                  Всички са с най-малко плочи и фира. Разликата е в подредбата и в това колко голям остатък остава.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {chipVariants.map((variant, i) => (
                  <Button
                    key={variant.variantKey + i}
                    type="button"
                    size="sm"
                    variant={i === chipVariantIndex ? 'default' : 'outline'}
                    aria-pressed={i === chipVariantIndex}
                    className="h-auto min-w-0 flex-col items-start whitespace-normal py-1.5 text-left"
                    onClick={() => {
                      setChipVariantIndex(i)
                      setPackingResult(variant)
                    }}
                  >
                    <span className="font-semibold">Вариант {i + 1}</span>
                    <span className="text-xs font-normal opacity-80">{variantSummary(variant)}</span>
                  </Button>
                ))}
              </div>
            </section>
          )}

          {packingResult && packingResult.sheets.length > 0 && (
            <CuttingLayout
              title="Разкрой ПДЧ"
              result={packingResult}
              finishes={settings.boardFinishes}
              onResultChange={handleLayoutChange}
              onClear={() => {
                setPackingResult(null)
                setChipVariants([])
              }}
            />
          )}

          {hardboardResult && hardboardResult.sheets.length > 0 && (
            <CuttingLayout
              title="Разкрой фазер"
              result={hardboardResult}
              finishes={settings.boardFinishes}
              onResultChange={handleHardboardLayoutChange}
              onClear={() => setHardboardResult(null)}
            />
          )}
        </div>
      </main>

      <EdgeBandingDialog
        open={edgeOpen}
        onOpenChange={setEdgeOpen}
        parts={activeParts}
        edgeBanding={edgeBanding}
        onChange={setEdgeBanding}
      />

      <RulesDialog open={rulesOpen} onOpenChange={setRulesOpen} />

      <SettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        settings={settings}
        onSave={handleSaveSettings}
        onReset={handleResetSettings}
        assemblyTimeSettings={assemblyTimeSettings}
        onSaveAssemblyTime={handleSaveAssemblyTimeSettings}
        onResetAssemblyTime={handleResetAssemblyTimeSettings}
        signedIn={user != null}
      />

      <AuthDialog open={authOpen} onOpenChange={setAuthOpen} user={user} />

      <ProjectDialog
        open={projectOpen}
        onOpenChange={setProjectOpen}
        mode={projectMode}
        projectNames={savedProjects.map((p) => ({
          id: p.id,
          name: p.name,
          updatedAt: p.updatedAt,
        }))}
        onSave={(name) => handleSaveProject(name)}
        onLoad={handleLoadProject}
        openProjectId={openProject?.id ?? null}
        onDelete={handleDeleteProject}
        onError={(msg) => showDbError('Проект', msg, 'ProjectDialog')}
      />
    </div>
  )
}

function stampBoard(
  result: PackingResult,
  board: { name?: string; id?: string },
): PackingResult {
  if (!board.name && !board.id) return result
  return {
    ...result,
    sheets: result.sheets.map((sheet) => ({
      ...sheet,
      ...(board.name ? { boardName: board.name } : {}),
      ...(board.id ? { finishId: board.id } : {}),
    })),
    unplaced: result.unplaced?.map((item) => (board.name ? { ...item, boardName: board.name } : item)),
  }
}

function mergePacked(results: PackingResult[]): PackingResult {
  if (results.length === 1) return results[0]!
  const packed = results.flatMap((result) => result.sheets)
  const unplaced = results.flatMap((result) => result.unplaced ?? [])
  const unplacedCount = results.reduce((sum, result) => sum + result.unplacedCount, 0)
  const used = packed.reduce((sum, sheet) => sum + sheet.usedArea, 0)
  const waste = packed.reduce((sum, sheet) => sum + sheet.wasteArea, 0)
  return {
    success: unplacedCount === 0,
    sheets: packed,
    totalWastePercent: used + waste > 0 ? (waste / (used + waste)) * 100 : 0,
    unplacedCount,
    unplaced,
    variantKey: 'finishes',
  }
}

/**
 * Chipboard layouts, best first, all with the fewest sheets. Each colour is cut on its own boards;
 * layout N puts together the N-th layout of every colour (or its last one, when a colour has fewer).
 */
function packChipboard(sheets: Sheet[], parts: Part[], finishes: BoardFinish[]): PackingResult[] {
  if (!parts.some((part) => part.finishId)) return packingVariants(sheets, parts)
  const keys = [...new Set(parts.map((part) => part.finishId ?? ''))]
  const perColor: PackingResult[][] = []
  for (const key of keys) {
    const group = parts.filter((part) => (part.finishId ?? '') === key)
    const pool = sheets.filter((sheet) => (sheet.finishId ?? '') === key)
    const options = packingVariants(pool, group)
    if (options.length === 0) continue
    const finish = key ? finishById(finishes, key) : undefined
    const board = { name: finish?.name ?? (key ? 'Цвят' : undefined), id: key || undefined }
    perColor.push(options.map((option) => stampBoard(option, board)))
  }
  if (perColor.length === 0) return []
  const count = Math.max(...perColor.map((options) => options.length))
  return Array.from({ length: count }, (_, i) =>
    mergePacked(perColor.map((options) => options[Math.min(i, options.length - 1)]!)),
  )
}

/** Short line for a layout button: sheets, waste, and the biggest offcut left over. */
function variantSummary(result: PackingResult): string {
  const n = result.sheets.length
  const sheetsText = n === 1 ? '1 плоча' : `${n} плочи`
  const waste = result.totalWastePercent.toFixed(1).replace('.', ',')
  let big: { width: number; height: number } | null = null
  for (const sheet of result.sheets) {
    for (const r of sheet.wasteRects) {
      if (!big || r.width * r.height > big.width * big.height) big = r
    }
  }
  const offcut = big ? ` · остатък ${Math.round(big.width)}×${Math.round(big.height)}` : ''
  return `${sheetsText} · фира ${waste}%${offcut}`
}

function oversizedPartsSentence(result: PackingResult, material: string): string {
  const items = result.unplaced ?? []
  const counts = new Map<string, number>()
  for (const item of items) counts.set(item.boardName ?? '', (counts.get(item.boardName ?? '') ?? 0) + 1)
  if (counts.size === 0) {
    const n = result.unplacedCount
    return `${n} ${material} ${n === 1 ? 'детайл е по-голям' : 'детайла са по-големи'} от плочата и ${n === 1 ? 'не може' : 'не могат'} да се ${n === 1 ? 'нареже' : 'нарежат'}.`
  }
  return [...counts.entries()]
    .map(([name, n]) => {
      const color = name ? ` (${name})` : ''
      const piece = n === 1 ? 'детайл е по-голям' : 'детайла са по-големи'
      const verb = n === 1 ? 'не може да се нареже' : 'не могат да се нарежат'
      return `${n} ${material} ${piece} от плочата${color} и ${verb}`
    })
    .join('. ')
}

export default App
