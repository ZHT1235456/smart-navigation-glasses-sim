import { Channel, invoke, isTauri } from '@tauri-apps/api/core'
import type { Decode } from './protocol'
export async function openNative(progress: (p: number) => void): Promise<Decode | undefined> {
  if (!isTauri()) return
  try {
    const channel = new Channel<number>()
    channel.onmessage = progress
    if (await invoke<boolean>('offline_prepare', { progress: channel })) {
      return (pcm) => invoke<string>('offline_frame', pcm.buffer)
    }
  } catch {
    // A read-only cache or a different platform can still use the local WASM engine.
  }
}
