import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs'
import { dirname, join, delimiter } from 'node:path'
import { homedir } from 'node:os'

// Collect notices from the locked dependency sources. No user paths go into the output.
const args = [
  'metadata',
  '--locked',
  '--offline',
  '--format-version',
  '1',
  '--filter-platform',
  'x86_64-pc-windows-msvc',
  '--manifest-path',
  'src-tauri/Cargo.toml',
]
const result = spawnSync('cargo', args, {
  encoding: 'utf8',
  windowsHide: true,
  maxBuffer: 48 * 1024 * 1024,
  env: {
    ...process.env,
    PATH: join(process.env.CARGO_HOME ?? join(homedir(), '.cargo'), 'bin') + delimiter + process.env.PATH,
  },
})
if (result.status !== 0) throw Error(result.stderr || String(result.error))
const rust = JSON.parse(result.stdout).packages.filter((p) => p.source)
const js = Object.entries(JSON.parse(readFileSync('package-lock.json', 'utf8')).packages).filter(
  ([p, v]) => p && !v.dev,
)
const sections = new Map()
const lines = [
  '智能眼镜室内记忆导航仿真系统  ' + JSON.parse(readFileSync('package.json', 'utf8')).version,
  '',
  '本文件收录前端依赖及 Windows 桌面构建依赖，包括部分仅供编译或类型检查的组件。相同文本共用编号。各组件保留原作者的版权和许可。',
  '',
  '行人头部和手部基础拓扑改编自 Blender Human Base Meshes v1.4.1，CC0 1.0。',
  'https://mirror.blender.org/demo/asset-bundles/human-base-meshes/',
  '',
  '本机角色对话',
  'Qwen3-1.7B 量化权重，Q4_K_M，随包文件名为 actor-q4.gguf，Apache License 2.0。',
  'https://huggingface.co/Qwen/Qwen3-1.7B-GGUF',
  'https://huggingface.co/unsloth/Qwen3-1.7B-GGUF/tree/d7f544eead698dbd1f15126ef60b45a1e1933222',
  'llama.cpp b13398 Windows x64 CPU 发行包内的推理程序及动态库，MIT License。包含 LLVM OpenMP 运行库。',
  'https://github.com/ggml-org/llama.cpp/releases/tag/b13398',
  '完整授权文件见 local-ai/LICENSE-Qwen、local-ai/LICENSE-llama.cpp 和 local-ai/LICENSE-LLVM-OpenMP。',
  '',
  '离线普通话识别',
  '随包模型 sherpa-onnx-paraformer-zh-2023-09-14 采用 Apache-2.0。',
  '保留 model.int8.onnx 和 tokens.txt 原文件，未重新训练。',
  'https://huggingface.co/csukuangfj/sherpa-onnx-paraformer-zh-2023-09-14',
  'Silero VAD 5.1.2 人声检测模型，MIT [' + includeNotice('silero-vad-LICENSE') + ']',
  '随包文件 silero_v5.onnx 来自原始 silero_vad.onnx，仅调整文件名。',
  'https://github.com/snakers4/silero-vad/tree/v5.1.2',
  'sherpa-onnx v2.0.4 原生静态库及模型许可 [' + includeNotice('sherpa-onnx-LICENSE') + ']',
  'https://github.com/k2-fsa/sherpa-onnx/releases/tag/v2.0.4',
  '@sherpaw/asr、@sherpaw/vad 及 @sherpaw/shared 0.3.0 浏览器识别组件，Apache-2.0 [' +
    includeNotice('sherpaw-LICENSE') +
    ']',
  'https://github.com/sumimakito/sherpaw',
  'ONNX Runtime 及其第三方声明 [' +
    includeNotice('onnxruntime-LICENSE') +
    ', ' +
    includeNotice('onnxruntime-ThirdPartyNotices') +
    ']',
  'https://github.com/microsoft/onnxruntime',
  '',
  '前端',
]
function includeNotice(file) {
  return addText(readFileSync(join('scripts', 'notices', file + '.txt'), 'utf8'))
}
function addText(text) {
  text = text.replaceAll('\r\n', '\n').trim()
  if (!sections.has(text)) sections.set(text, sections.size + 1)
  return sections.get(text)
}
function add(name, version, license, base, url) {
  const files = readdirSync(base, { withFileTypes: true })
    .filter((item) => item.isFile() && /^(licen[cs]e|notice|copying|copyright)(?:[-._].*)?$/i.test(item.name))
    .map((f) => f.name)
    .sort()
  const nums = files
    .map((f) => readFileSync(join(base, f), 'utf8').trim())
    .filter(Boolean)
    .map(addText)
  if (!nums.length && name.startsWith('@sherpaw/')) nums.push(includeNotice('sherpaw-LICENSE'))
  if (!nums.length && name.startsWith('sherpa-onnx')) nums.push(includeNotice('sherpa-onnx-LICENSE'))
  if (name === 'clipper-lib') {
    const header = readFileSync(join(base, 'clipper.js'), 'utf8').split('(function ()')[0]
    nums.push(addText(header))
    license = 'Boost Software License 1.0, https://www.boost.org/LICENSE_1_0.txt'
  }
  lines.push(
    name +
      ' ' +
      version +
      '   ' +
      license +
      '   ' +
      (nums.length ? '[' + nums.join(', ') + ']' : '') +
      '\n' +
      url,
  )
}
for (const [path, p] of js) {
  const name = path.slice('node_modules/'.length)
  add(name, p.version, p.license, path, 'https://www.npmjs.com/package/' + name + '/v/' + p.version)
}
lines.push('', 'Windows x64 桌面构建')
for (const p of rust)
  add(
    p.name,
    p.version,
    p.license,
    dirname(p.manifest_path),
    'https://crates.io/crates/' + p.name + '/' + p.version,
  )
for (const [text, n] of sections)
  lines.push('', '==================== [' + n + '] ====================', '', text)
lines.push('', readFileSync('docs/艺术字许可.txt', 'utf8'))
mkdirSync('docs', { recursive: true })
writeFileSync('docs/第三方声明.txt', lines.join('\n') + '\n')
console.log(
  js.length + ' frontend packages, ' + rust.length + ' Cargo packages, ' + sections.size + ' unique texts',
)
