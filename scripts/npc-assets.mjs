import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export function prepareActors(destination) {
  // Let Windows PowerShell discover its own system modules. PowerShell 7
  // exports an incompatible module search path to Node and its children.
  const env = { ...process.env }
  for (const name of Object.keys(env)) if (name.toLowerCase() === 'psmodulepath') delete env[name]
  const scripts = dirname(fileURLToPath(import.meta.url))
  const command = destination
    ? [join(scripts, 'stage-npc.ps1'), '-Destination', destination]
    : [join(scripts, 'setup-ai.ps1')]
  const run = spawnSync('powershell.exe', ['-NoProfile', '-File', ...command], {
    env,
    windowsHide: true,
    stdio: ['ignore', destination ? 'ignore' : 'inherit', 'inherit'],
  })
  if (run.error) throw run.error
  if (run.status !== 0) throw new Error('Failed to verify or stage the NPC assets')
}

if (process.argv[2] === '--setup') prepareActors()
