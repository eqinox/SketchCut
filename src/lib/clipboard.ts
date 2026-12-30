import { useState } from 'react'

/** Puts the text in the clipboard. False when the browser does not let it. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // Browsers without the clipboard: the old way, through a field.
    const area = document.createElement('textarea')
    area.value = text
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    try {
      return document.execCommand('copy')
    } catch {
      return false
    } finally {
      area.remove()
    }
  }
}

/** For a „Копирай“ button: `copied` is true for two seconds after the text was copied. */
export function useCopy() {
  const [copied, setCopied] = useState(false)
  const copy = async (text: string) => {
    if (!(await copyText(text))) return false
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2000)
    return true
  }
  return { copied, copy }
}
