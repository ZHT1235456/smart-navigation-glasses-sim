import { SceneView } from '../src/scene/view'
import { replay } from './pixel-replay'
import { Simulator } from '../src/core/simulator'
import { places, dist } from '../src/core/mall'
import { project } from '../src/core/geometry'
import { transform } from '../src/core/layout'
import { storeSign, livery } from '../src/scene/ink'
import { drawing } from '../src/scene/marks'
import { letters } from '../src/scene/build'
import { loadModel } from '../src/vision/observe'
import { accepted, features, infer, compareArtwork, luminance, H, W } from '../src/vision/classifier'

const root = document.querySelector<HTMLElement>('#scene')!
const view = new SceneView(root.querySelector('canvas')!, root)
const stores = places.filter((p) => p.room)
const tests = [
  { name: 'front', side: 0, depth: 0 },
  { name: 'farther', side: 0, depth: 2.25 },
  { name: 'obliqueLeft', side: -3.05, depth: 0.7 },
  { name: 'obliqueRight', side: 3.05, depth: 0.7 },
]
async function runScans(floor: number) {
  const results = []
  for (const p of stores.filter((p) => p.floor === floor)) {
    for (const { name, side, depth } of tests) {
      const at = project({ floor, ...transform(p, p.face, side, depth) })
      const sim = new Simulator('personal', at)
      view.aim(sim, p)
      view.render(sim, [])
      const s = await view.scan()
      const passed = s.fix ? sim.tracker.correct(s.fix, 'image') : false
      results.push({
        id: p.id,
        shop: p.name,
        test: name,
        offset: +dist(p, at).toFixed(2),
        matched: s.place?.name ?? null,
        score: +s.score.toFixed(4),
        shape: +(s.similarity ?? 0).toFixed(4),
        glyph: +(s.glyph ?? 0).toFixed(4),
        passed,
      })
    }
  }
  return results
}
async function negativeCases() {
  const model = await loadModel(),
    out = []
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const c = canvas.getContext('2d', { willReadFrequently: true })!
  c.imageSmoothingQuality = 'high'
  for (const [i, p] of stores.entries()) {
    const tone = livery(p, drawing(p.name)![0]).ground
    for (const kind of ['occluded', 'unseen', 'alternate']) {
      const tex =
        kind === 'alternate'
          ? letters(
              [
                '小春日和',
                '深巷来客',
                '晨枝香调',
                '河岸行旅',
                '冬日故事',
                '旅人慢递',
                '枕霞飞鸟',
                '漫步衣坊',
              ][i % 8],
              'ARC SUNRISE',
              tone,
              '#fff',
              89,
            )
          : kind === 'unseen'
            ? letters(['阅读巡展', '初秋上新', '迎风小站', '北庭来信'][i % 4], 'NEW SEASON', tone, '#fff', 89)
            : storeSign(p)
      c.drawImage(tex.image as HTMLCanvasElement, 0, 0, W, H)
      if (kind === 'occluded') {
        c.fillStyle = ['#b59581', '#41423b', '#ded7ce', '#fcfbf8'][i % 4]
        c.fillRect(19, 0, 58, H)
      }
      const pixels = c.getImageData(0, 0, W, H).data,
        vector = features(pixels)
      const pred = infer(vector, model.weights)
      const { similarity, glyph } = compareArtwork(
        vector,
        luminance(pixels),
        model.templates,
        model.glyphs,
        pred.index,
      )
      out.push({
        id: p.id,
        test: kind,
        glyph: +glyph.toFixed(4),
        matched: accepted(pred, similarity, glyph) ? model.labels[pred.index] : null,
        score: +pred.score.toFixed(4),
        shape: +similarity.toFixed(4),
      })
      tex.dispose()
    }
  }
  return out
}
Object.assign(window, { runScans, negativeCases, runReplay: () => replay(view) })
