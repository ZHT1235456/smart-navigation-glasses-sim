// Verify the compressed bytes linked into the Windows binary against the
// model files in the project. No app window or WebView profile is opened.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { extname, join } from 'node:path'
import { brotliDecompressSync } from 'node:zlib'

const config = JSON.parse(readFileSync('src-tauri/tauri.conf.json', 'utf8'))
const packageJson = JSON.parse(readFileSync('package.json', 'utf8'))
assert.equal(config.version, packageJson.version)
const release = 'src-tauri/target/release'
const file = config.mainBinaryName + '.exe'
const exe = readFileSync(join(release, file))
if (process.argv.includes('--packaged')) {
  assert.ok(exe.equals(readFileSync(join('发布版', file))), '发布目录中的程序与编译结果不一致')
}
const hash = (data) => createHash('sha256').update(data).digest('hex')
const models = readdirSync('public/people').filter((name) => /^shopper\d+\.glb$/.test(name))
assert.equal(models.length, 16)
const textures = readdirSync('public/people/skin').filter((name) => extname(name) === '.png')
assert.ok(textures.includes('f.png') && textures.includes('m.png'))
const required = new Map()
const finishes = readdirSync('public/finishes')
const vision = readdirSync('public/vision')
assert.ok(finishes.includes('balconies.webp') && finishes.includes('surfaces.png'))
assert.ok(vision.includes('signs.f32') && vision.includes('templates.f32'))
assert.ok(vision.includes('views.u8'))
assert.equal(vision.length, 9)
for (const model of ['signs.f32', 'templates.f32']) assert.ok(vision.includes('sea-' + model))
const scenes = ['atrium.jpg', 'pelagic.jpg', 'falcon.webp', 'manta.webp', 'alloy.webp']
const speech = ['model.int8.onnx', 'silero_v5.onnx', 'tokens.txt', 'capture.js', 'self-check.wav']
const assets = [
  ...speech.map((name) => join('speech', name)),
  ...scenes.map((name) => join('scenes', name)),
  ...models.map((name) => join('people', name)),
  ...textures.map((name) => join('people', 'skin', name)),
  ...finishes.map((name) => join('finishes', name)),
  ...vision.map((name) => join('vision', name)),
  'mark.svg',
]
for (const asset of assets) {
  const source = readFileSync(join('public', asset))
  const served = readFileSync(join('dist', asset))
  assert.ok(source.equals(served), asset + ' is out of date in dist')
  required.set(hash(source), asset)
}
const scripts = readdirSync('dist/assets').filter((name) => name.endsWith('.js'))
const runtime = readdirSync('dist/assets').filter((name) => name.endsWith('.wasm'))
assert.equal(runtime.length, 2)
assert.ok(scripts.some((s) => s.startsWith('detector.worker-')))
assert.ok(scripts.some((s) => s.startsWith('speech.worker-')))
const styles = readdirSync('dist/assets').filter((name) => name.endsWith('.css'))
assert.ok(scripts.some((name) => name.startsWith('index-')) && styles.length > 0)
for (const name of [...scripts, ...styles, ...runtime])
  required.set(hash(readFileSync(join('dist/assets', name))), name)
const extensions = new Set([...assets, ...scripts, ...styles, ...runtime].map((name) => extname(name)))

// Rust can leave several generations of build output on disk. A matching
// cache entry only counts if the entire stream is present in the executable.
const dir = join(release, 'build')
const seen = new Set()
for (const artifact of readdirSync(dir).filter((name) => name.startsWith(packageJson.name))) {
  const root = join(dir, artifact)
  for (const name of readdirSync(root, { recursive: true })) {
    if (!name.includes('tauri-codegen-assets') || !extensions.has(extname(name))) continue
    if (seen.has(name)) continue
    seen.add(name)
    const encoded = readFileSync(join(root, name))
    const tag = encoded.subarray(0, 128)
    let start = exe.indexOf(tag)
    while (start !== -1 && !encoded.equals(exe.subarray(start, start + encoded.length))) {
      start = exe.indexOf(tag, start + 1)
    }
    if (start < 0) continue
    const key = hash(encoded)
    if (required.delete(key)) continue
    const decoded = brotliDecompressSync(exe.subarray(start, start + encoded.length), {
      maxOutputLength: 260000000,
    })
    required.delete(hash(decoded))
  }
}
assert.equal(required.size, 0, '未在程序中找到当前文件 ' + Array.from(required.values()).join('、'))
console.log(
  config.version,
  models.length +
    ' models, ' +
    textures.length +
    ' character textures, ' +
    finishes.length +
    ' mall textures, ' +
    scenes.length +
    ' venue and guide images, ' +
    vision.length +
    ' vision files, ' +
    speech.length +
    ' speech files, WASM, ' +
    scripts.length +
    ' scripts, ' +
    styles.length +
    (styles.length === 1 ? ' stylesheet' : ' stylesheets') +
    ' and app mark matched the Windows executable.',
)
