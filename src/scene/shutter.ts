import * as T from 'three'
import { PICTURE_LIMIT, type Viewfinder } from '../core/observation'
import type { Target } from './swimming'

const point = new T.Vector3(),
  closest = new T.Vector3(),
  direction = new T.Vector3()
const toTarget = new T.Raycaster()

// A nearby body is approximated with a head and torso in world coordinates.
// Test the sight line at the wearer's height, not the actor's floor position.
function covered(p: T.Vector3, pos: T.Vector3, height: number, radius: number) {
  const from = toTarget.ray.origin
  const dx = p.x - from.x,
    dz = p.z - from.z
  const f = ((pos.x - from.x) * dx + (pos.z - from.z) * dz) / Math.max(0.001, dx * dx + dz * dz)
  if (f <= 0 || f >= 1) return false
  const h = from.y + f * (p.y - from.y) - pos.y
  if (h > height || h < 0.12) return false
  const width = h > height - 0.25 ? radius * 0.69 : radius
  return (pos.x - from.x - dx * f) ** 2 + (pos.z - from.z - dz * f) ** 2 < width * width
}
function blockedByPerson(p: T.Vector3, crowd?: T.Group, guide?: T.Group) {
  if (guide?.visible && covered(p, guide.position, 1.72, 0.243)) return true
  if (crowd?.visible)
    for (const actor of crowd.children) {
      if (!actor.visible || actor instanceof T.InstancedMesh) continue
      if (covered(p, actor.position, 1.74, 0.218)) return true
    }
  return false
}
export function obstacles(model: T.Group) {
  const list: T.Object3D[] = []
  model.traverse((obj) => {
    if (
      obj.name === 'reef-surface' ||
      (obj.parent === model && obj instanceof T.Mesh && !obj.material.transparent)
    )
      list.push(obj)
  })
  return list
}

// The optical game uses the same moving instance centres as the animated
// animals. It is kept separate from pixel recognition of printed exhibits.
export function focusLens(
  f: Viewfinder,
  targets: Target[],
  camera: T.PerspectiveCamera,
  walls: T.Object3D[],
  crowd?: T.Group,
  guide?: T.Group,
) {
  if (f.shot) return
  const candidates: { q: Target; offset: number }[] = []
  const radius = 0.3 * Math.min(1, camera.aspect)
  let nearest = Infinity
  for (const q of targets) {
    if (q.id !== f.place.id) continue
    const local = point.copy(q.at).applyMatrix4(camera.matrixWorldInverse)
    const depth = -local.z
    const angle = Math.atan2(Math.hypot(local.x, local.y), depth)
    if (angle < nearest) {
      nearest = angle
      closest.copy(local)
    }
    if (depth <= camera.near || depth >= camera.far) continue
    const pos = local.applyMatrix4(camera.projectionMatrix)
    const offset = Math.hypot(pos.x * camera.aspect, pos.y)
    if (offset <= radius) candidates.push({ q, offset })
  }
  f.ready = false
  if (!candidates.length) {
    const vertical = Math.abs(closest.y) > Math.abs(closest.x) && closest.z < 0
    f.hint = vertical ? (closest.y > 0 ? '抬高镜头' : '压低镜头') : closest.x > 0 ? '向右转动' : '向左转动'
    return
  }
  candidates.sort((a, b) => a.offset - b.offset)
  toTarget.ray.origin.copy(camera.position)
  let blocked = '等待前方让开'
  let rays = 0
  for (const { q } of candidates) {
    if (blockedByPerson(q.at, crowd, guide)) continue
    // Irregular rocks and metal tank supports can hide a fish even if its
    // projection is in the reticle. Raycast on shutter release only.
    if (f.request) {
      const len = direction.subVectors(q.at, camera.position).length()
      toTarget.ray.direction.copy(direction.normalize())
      toTarget.far = len - q.radius * 0.54
      toTarget.near = camera.near
      if (toTarget.intersectObjects(walls, false).length) {
        blocked = '等它游出遮挡'
        if (++rays === 5) break
        continue
      }
    }
    f.ready = true
    f.hint = '已对准'
    return
  }
  f.hint = blocked
}

export function picture(source: HTMLCanvasElement) {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d', { alpha: false })
  if (!ctx || source.width < 2 || source.height < 2) return
  const h = Math.min(source.width / 1.5, source.height) * 0.88
  canvas.width = 480
  canvas.height = 320
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(source, (source.width - 1.5 * h) / 2, (source.height - h) / 2, h * 1.5, h, 0, 0, 480, 320)
  for (const quality of [0.86, 0.68, 0.46]) {
    const data = canvas.toDataURL('image/jpeg', quality)
    if (data.startsWith('data:image/jpeg;base64,') && data.length <= PICTURE_LIMIT) return data
  }
}
