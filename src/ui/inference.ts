import { invoke, isTauri } from '@tauri-apps/api/core'
export async function infer(prompt: string, signal: AbortSignal) {
  if (signal.aborted) throw new Error('已结束')
  if (isTauri()) {
    const cancel = () => {
      void invoke('cancel_npc').catch(() => {})
    }
    signal.addEventListener('abort', cancel, { once: true })
    try {
      return await invoke<string>('npc_reply', { prompt })
    } finally {
      signal.removeEventListener('abort', cancel)
    }
  }
  if (!['localhost', '127.0.0.1'].includes(location.hostname)) return ''
  const reply = await fetch('/__mall/npc', {
    method: 'POST',
    headers: { 'x-mall-chat': '1' },
    body: prompt,
    signal,
  })
  return reply.ok ? await reply.text() : ''
}
