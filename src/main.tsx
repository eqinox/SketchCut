import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { RoomPreviewPage, RoomSharePage } from '@/components/RoomSharePage'
import { isPreviewLocation, shareIdFromLocation } from '@/lib/room-share'
import { watchForUpdates } from '@/lib/app-update'

watchForUpdates()

function Root() {
  const [shareId, setShareId] = useState(shareIdFromLocation)
  const [preview, setPreview] = useState(isPreviewLocation)
  useEffect(() => {
    const sync = () => {
      setShareId(shareIdFromLocation())
      setPreview(isPreviewLocation())
    }
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])
  if (shareId) return <RoomSharePage id={shareId} />
  if (preview) return <RoomPreviewPage />
  return <App />
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
