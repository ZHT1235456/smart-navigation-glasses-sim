import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { delimiter, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { prepareActors } from './npc-assets.mjs'

const cargoBin = join(process.env.CARGO_HOME ?? join(homedir(), '.cargo'), 'bin')
if (existsSync(cargoBin)) process.env.PATH = cargoBin + delimiter + process.env.PATH
const cli = join(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  'node_modules',
  '@tauri-apps',
  'cli',
  'tauri.js',
)
const run = spawnSync(process.execPath, [cli, ...process.argv.slice(2)], { stdio: 'inherit' })
if (run.error) throw run.error
process.exitCode = run.status ?? 1
if (!process.exitCode && process.platform === 'win32' && process.argv[2] === 'build') {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..')
  if (existsSync(join(root, 'local-ai', 'actor-q4.gguf'))) {
    prepareActors(join(root, 'src-tauri', 'target', process.argv.includes('--debug') ? 'debug' : 'release'))
  } else
    console.warn('NPC dialogue model missing. Run npm run setup:npc before building to include local chat.')
}
