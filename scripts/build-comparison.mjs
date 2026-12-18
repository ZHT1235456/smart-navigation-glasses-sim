// Inline only the fixed-size contact sheets for a portable offline viewer.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const sources = [
  '商场环境对照.png',
  '直梯与连桥对照.png',
  '展台与南门对照.png',
  '桥面与导向对照.png',
  '回廊与地铁对照.png',
  '地下光瀑与扶梯对照.png',
  '发型调整对照.png',
  '发型侧面对照.png',
  '发型细节对照.png',
  '导游仿生铠甲对照.png',
  '导游手势对照.png',
  '导游动作对照.png',
]
const docs = new URL('../docs/', import.meta.url)
const release = new URL('../发布版/', import.meta.url)
let count = 0
const content = readFileSync(new URL('版本对照.html', docs), 'utf8')
  .replace("img-src 'self' data: file:", 'img-src data:')
  .replace(/src="([^"]+\.png)"/g, (_, name) => {
    assert.equal(name, sources[count])
    const image = readFileSync(new URL(name, docs))
    assert.equal(image.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
    const size = [image.readUInt32BE(16), image.readUInt32BE(20)]
    assert.deepEqual(
      size,
      count < 6 ? [1830, 1208] : count < 9 ? [2704, 1256] : [2496, 1248],
      name + ' has changed dimensions',
    )
    count++
    return 'src="data:image/png;base64,' + image.toString('base64') + '"'
  })
assert.equal(count, sources.length)
mkdirSync(release, { recursive: true })
writeFileSync(new URL('发型与商场对照.html', release), content)
console.log('Built standalone viewer with ' + count + ' embedded sheets.')
