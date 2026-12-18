import { useEffect, useState } from 'react'
import { invoke, isTauri } from '@tauri-apps/api/core'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { Maximize, Minimize, X } from 'lucide-react'
import { persist } from '../core/storage'
import type { Simulator } from '../core/simulator'

/** A native window can close itself. A browser tab only controls its fullscreen session. */
export default function WindowActions({ sim }: { sim: Simulator }) {
  const native = isTauri()
  const [full, setFull] = useState(!!document.fullscreenElement)
  const [closing, setClosing] = useState(false)

  useEffect(() => {
    const sync = () => setFull(!!document.fullscreenElement)
    const toggle = async (e: KeyboardEvent) => {
      if (!native || e.key !== 'F11' || e.ctrlKey || e.altKey || e.metaKey) return
      e.preventDefault()
      if (e.repeat) return
      try {
        const win = getCurrentWindow()
        await win.setFullscreen(!(await win.isFullscreen()))
      } catch {
        sim.notify('窗口切换失败，可用右上角退出')
      }
    }
    document.addEventListener('fullscreenchange', sync)
    window.addEventListener('keydown', toggle)
    return () => {
      document.removeEventListener('fullscreenchange', sync)
      window.removeEventListener('keydown', toggle)
    }
  }, [native, sim])

  async function exit() {
    if (closing) return
    if (!persist(sim) && !window.confirm('无法保存这次进度，仍然退出？')) return
    setClosing(true)
    try {
      await invoke('cancel_listening').catch(() => {})
      await invoke('cancel_npc').catch(() => {})
      await getCurrentWindow().close()
    } catch {
      setClosing(false)
      sim.notify('请按 Alt + F4 退出程序')
    }
  }

  async function toggleWeb() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      sim.notify('当前浏览器不支持全屏')
    }
  }

  if (native)
    return (
      <button
        className="glass window-action window-exit"
        title="保存并退出 · Alt + F4"
        aria-label="退出程序"
        onClick={exit}
        disabled={closing}
      >
        <X size={19} />
        <span>退出</span>
      </button>
    )

  if (!document.fullscreenEnabled) return null
  const label = full ? '退出全屏' : '进入全屏'
  return (
    <button className="glass window-action" title={label} aria-label={label} onClick={toggleWeb}>
      {full ? <Minimize size={18} /> : <Maximize size={18} />}
      <span>{full ? '退出' : '全屏'}</span>
    </button>
  )
}
