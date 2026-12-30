import { initializeApp, type FirebaseApp } from 'firebase/app'
import {
  getAuth,
  setPersistence,
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  type User,
  type Auth,
} from 'firebase/auth'
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  deleteDoc,
  addDoc,
  query,
  orderBy,
  type Firestore,
} from 'firebase/firestore'
import type { SavedProject } from '@/types'
import { getClientEnv, getMissingClientEnvKeys } from '@/lib/env'
import { formatFirebaseError } from '@/lib/firebase-errors'
import { parseHardwareSettings, withTodaysPrices, type HardwareSettings } from '@/lib/settings'
import { parseAssemblyTimeSettings, type AssemblyTimeSettings } from '@/lib/assembly-time'

let app: FirebaseApp | null = null
let auth: Auth | null = null
let db: Firestore | null = null
let initError: string | null = null

function initFirebase(): void {
  if (app || initError) return

  const missing = getMissingClientEnvKeys()
  if (missing.length > 0) {
    initError = `Липсват environment variables: ${missing.join(', ')}`
    return
  }

  const env = getClientEnv()
  try {
    app = initializeApp({
      apiKey: env.apiKey,
      authDomain: env.authDomain,
      projectId: env.projectId,
      storageBucket: env.storageBucket,
      messagingSenderId: env.messagingSenderId,
      appId: env.appId,
    })
    auth = getAuth(app)
    db = getFirestore(app)
    setPersistence(auth, browserLocalPersistence).catch((e) => {
      console.error('Firebase persistence error:', e)
    })
  } catch (error) {
    initError = formatFirebaseError(error)
  }
}

initFirebase()

export function getFirebaseInitError(): string | null {
  return initError
}

function requireAuth(): Auth {
  initFirebase()
  if (initError || !auth) throw new Error(initError ?? 'Firebase Auth не е инициализиран')
  return auth
}

function requireDb(): Firestore {
  initFirebase()
  if (initError || !db) throw new Error(initError ?? 'Firestore не е инициализирана')
  return db
}

async function ensureAuthReady(userId: string): Promise<void> {
  const authInstance = requireAuth()
  const user = authInstance.currentUser
  if (!user || user.uid !== userId) {
    throw new Error('Не сте влезли в акаунта — Firestore изисква активен вход.')
  }
  await user.getIdToken()
}

export { auth, db }

export async function register(email: string, password: string): Promise<User> {
  const cred = await createUserWithEmailAndPassword(requireAuth(), email, password)
  return cred.user
}

export async function login(email: string, password: string): Promise<User> {
  const cred = await signInWithEmailAndPassword(requireAuth(), email, password)
  return cred.user
}

export async function logout(): Promise<void> {
  await signOut(requireAuth())
}

export function subscribeAuth(callback: (user: User | null) => void): () => void {
  if (initError || !auth) {
    callback(null)
    return () => {}
  }
  return onAuthStateChanged(auth, callback, (error) => {
    console.error('Auth state error:', error)
    callback(null)
  })
}

export async function saveProject(userId: string, project: SavedProject): Promise<void> {
  await ensureAuthReady(userId)
  const ref = doc(requireDb(), 'users', userId, 'projects', project.id)
  // Firestore refuses a field that is `undefined`, and newer cabinet and room data can carry such
  // fields. The project is plain data, so a JSON round trip drops them.
  const clean = JSON.parse(JSON.stringify({ ...project, updatedAt: Date.now() })) as SavedProject
  // Without a connection setDoc waits for ever and the button would just keep spinning.
  await Promise.race([
    setDoc(ref, clean),
    new Promise<never>((_, reject) =>
      window.setTimeout(() => reject(new Error('Няма връзка със сървъра. Провери интернета и опитай пак.')), 20000),
    ),
  ])
}

export async function loadProjects(userId: string): Promise<SavedProject[]> {
  await ensureAuthReady(userId)
  const q = query(collection(requireDb(), 'users', userId, 'projects'), orderBy('updatedAt', 'desc'))
  const snap = await getDocs(q)
  return snap.docs.map((d) => d.data() as SavedProject)
}

export async function deleteProject(userId: string, projectId: string): Promise<void> {
  await ensureAuthReady(userId)
  await deleteDoc(doc(requireDb(), 'users', userId, 'projects', projectId))
}

export async function saveUserSettings(
  userId: string,
  payload: { hardware: HardwareSettings; assemblyTime: AssemblyTimeSettings },
): Promise<void> {
  await ensureAuthReady(userId)
  await setDoc(doc(requireDb(), 'users', userId, 'settings', 'workshop'), {
    hardware: payload.hardware,
    assemblyTime: payload.assemblyTime,
    updatedAt: Date.now(),
  })
}

export async function savePublicShare(ownerId: string, id: string, data: Record<string, unknown>): Promise<void> {
  await ensureAuthReady(ownerId)
  await setDoc(doc(requireDb(), 'shares', id), data)
}

/**
 * The client's choice from a shared room, sent to the person who made the link. No account is
 * needed: the database checks that the link exists and is theirs.
 */
export async function sendClientReply(ownerId: string, data: Record<string, unknown>): Promise<void> {
  await Promise.race([
    addDoc(collection(requireDb(), 'users', ownerId, 'replies'), data),
    new Promise<never>((_, reject) =>
      window.setTimeout(() => reject(new Error('Няма връзка. Провери интернета и опитай пак.')), 20000),
    ),
  ])
}

/** The choices clients have sent, newest first. */
export async function loadClientReplies(userId: string): Promise<{ id: string; data: Record<string, unknown> }[]> {
  await ensureAuthReady(userId)
  const snap = await getDocs(query(collection(requireDb(), 'users', userId, 'replies'), orderBy('createdAt', 'desc')))
  return snap.docs.map((d) => ({ id: d.id, data: d.data() as Record<string, unknown> }))
}

export async function deleteClientReply(userId: string, id: string): Promise<void> {
  await ensureAuthReady(userId)
  // Without a connection it would wait for ever and say nothing.
  await Promise.race([
    deleteDoc(doc(requireDb(), 'users', userId, 'replies', id)),
    new Promise<never>((_, reject) =>
      window.setTimeout(() => reject(new Error('Няма връзка. Провери интернета и опитай пак.')), 20000),
    ),
  ])
}

export async function loadPublicShare(id: string): Promise<Record<string, unknown> | null> {
  const snap = await getDoc(doc(requireDb(), 'shares', id))
  if (!snap.exists()) return null
  const data = snap.data()
  return data && typeof data === 'object' ? (data as Record<string, unknown>) : null
}

export async function loadUserSettings(
  userId: string,
): Promise<{ hardware: HardwareSettings; assemblyTime: AssemblyTimeSettings } | null> {
  await ensureAuthReady(userId)
  const snap = await getDoc(doc(requireDb(), 'users', userId, 'settings', 'workshop'))
  if (!snap.exists()) return null
  const data = snap.data()
  return {
    hardware: withTodaysPrices(parseHardwareSettings(data.hardware)),
    assemblyTime: parseAssemblyTimeSettings(data.assemblyTime),
  }
}
