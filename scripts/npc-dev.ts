// Same inference for the Vite development and preview servers. The packaged
// desktop app calls Rust over Tauri IPC and has no HTTP service.
import { spawn } from 'node:child_process'
import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Plugin, Connect } from 'vite'
const cwd = resolve('local-ai')
const exe = resolve(cwd, 'llama-completion.exe')
const args = readFileSync(resolve('src-tauri/src/npc-args.txt'), 'utf8').trim().split(/\r?\n/)
let busy = false
const chat: Connect.NextHandleFunction = (req, res, next) => {
  if (req.url !== '/__mall/npc') return next()
  const host = req.headers.host
  const end = (code: number, text = '') => {
    if (res.writableEnded || res.destroyed) return
    res.writeHead(code, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' })
    res.end(text)
  }
  if (
    !host ||
    !/^(127\.0\.0\.1|localhost):\d+$/.test(host) ||
    req.headers.origin !== 'http://' + host ||
    req.method !== 'POST' ||
    req.headers['x-mall-chat'] !== '1'
  )
    return end(403)
  if (!existsSync(exe) || !existsSync(resolve(cwd, 'actor-q4.gguf'))) return end(200)
  if (busy) return end(429)
  let data = ''
  req.setEncoding('utf8')
  req.on('data', (part) => {
    if (data.length <= 5400) data += part
  })
  req.on('end', () => {
    if (!data.startsWith('<|im_start|>system\n') || Buffer.byteLength(data) > 5400 || data.includes('\0'))
      return end(400)
    if (busy) return end(429)
    busy = true
    const child = spawn(exe, [...args, data], {
      cwd,
      windowsHide: true,
      shell: false,
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 32000,
    })
    const chunks: Buffer[] = []
    child.stdout.on('data', (c) => chunks.push(c))
    child.on('error', () => {
      busy = false
      end(503)
    })
    child.on('close', (code) => {
      busy = false
      if (code !== 0) return end(503)
      end(200, Buffer.concat(chunks).toString('utf8'))
    })
    res.once('close', () => {
      if (child.exitCode === null) child.kill()
    })
  })
}
export function localChat(): Plugin {
  return {
    name: 'indoor-npc-chat',
    configureServer(server) {
      server.middlewares.use(chat)
    },
    configurePreviewServer(server) {
      server.middlewares.use(chat)
    },
  }
}
