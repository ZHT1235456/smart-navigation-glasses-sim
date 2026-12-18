import * as T from 'three'
import type { Escort, GuideSuit } from '../core/escort'
import { clamp, wrap } from '../core/mall'
import { paint } from './build'

const cols = 32,
  rows = 22,
  W = cols + 1,
  N = (rows + 1) * W
const h = 1 / 90
// Below the crest the textile divides into two independent tails.
// The last continuous row carries the top of the vent.
const split = 10
const centre = cols / 2
function brocade(suit: GuideSuit) {
  const warm = suit === 'falcon'
  const [base, fold, bright, edge, shade] = warm
    ? ['#570921', '#bf1529', '#e93334', '#ffe7a1', '#c58028']
    : suit === 'manta'
      ? ['#091c53', '#1340af', '#057dbd', '#c1ffff', '#48a7e6']
      : ['#111628', '#313949', '#596371', '#d2f6ff', '#779fb7']
  return paint(640, 896, (c) => {
    const bg = c.createLinearGradient(0, 0, 0, 896)
    bg.addColorStop(0, base)
    bg.addColorStop(0.22, fold)
    bg.addColorStop(0.73, bright)
    bg.addColorStop(1, base)
    c.fillStyle = bg
    c.fillRect(0, 0, 640, 896)
    // Jacquard weave and tonal rays below a narrow embroidered double hem.
    for (let i = 0; i < 640; i += 3) {
      c.fillStyle = 'rgba(255,240,220,.052)'
      c.fillRect(i, 0, 1, 896)
    }
    c.translate(320, 0)
    const poly = (colour: string, opacity: number, ...p: number[]) => {
      c.fillStyle = colour
      c.globalAlpha = opacity
      c.beginPath()
      c.moveTo(p[0], p[1])
      for (let j = 2; j < p.length; j += 2) c.lineTo(p[j], p[j + 1])
      c.closePath()
      c.fill()
    }
    for (const sign of [-1, 1]) {
      c.save()
      c.scale(sign, 1)
      for (let i = 0; i < 5; i++)
        poly(base, 0.2, 42 + i * 34, 0, 83 + i * 32, 0, 315 - i * 15, 812, 285 - i * 11, 713)
      poly(base, 0.67, 284, 0, 320, 0, 320, 896, 0, 896, 0, 839, 160, 798, 284, 675)
      poly(shade, 1, 305, 0, 320, 0, 320, 896, 0, 896, 0, 880, 305, 880)
      poly(edge, 1, 309, 0, 313, 0, 313, 890, 0, 890, 0, 886, 309, 886)
      poly(edge, 0.84, 294, 0, 298, 0, 298, 683, 178, 814, 0, 862, 0, 855, 174, 806, 294, 679)
      poly(shade, 0.87, 294, 721, 294, 865, 40, 865, 187, 827)
      poly(base, 1, 288, 741, 288, 858, 104, 858, 198, 832)
      poly(edge, 1, 265, 796, 276, 831, 246, 845, 243, 822)
      poly(edge, 0.72, 28, 890, 0, 862, 0, 883, 9, 890)
      c.save()
      c.translate(0, 7)
      c.scale(1, 0.826)
      // Paired outline of the winged heading crest, with a hollow centre.
      poly(base, 0.65, 0, 98, 113, 191, 82, 288, 0, 396)
      poly(shade, 0.95, 0, 105, 81, 181, 0, 144)
      if (warm) {
        poly(edge, 1, 0, 167, 61, 217, 222, 104, 170, 198, 49, 242, 0, 194)
        poly(shade, 1, 57, 252, 175, 205, 145, 247, 61, 268)
        poly(edge, 1, 49, 281, 132, 260, 87, 296, 30, 306)
        poly(edge, 0.91, 0, 371, 49, 304, 21, 390, 0, 443)
      } else if (suit === 'manta') {
        // A ray in plan view, with two rolled fins and a trailing tail.
        c.fillStyle = edge
        c.beginPath()
        c.moveTo(0, 177)
        c.quadraticCurveTo(22, 181, 41, 143)
        c.quadraticCurveTo(45, 187, 81, 192)
        c.bezierCurveTo(119, 202, 202, 162, 245, 111)
        c.bezierCurveTo(219, 222, 136, 217, 79, 286)
        c.quadraticCurveTo(23, 335, 0, 383)
        c.fill()
        poly(fold, 1, 0, 214, 36, 239, 160, 199, 86, 244, 0, 305)
        poly(shade, 1, 0, 233, 28, 250, 0, 280)
        poly(edge, 1, 0, 302, 11, 339, 0, 522)
        for (let j = 0; j < 5; j++) {
          const x = 35 + j * 27
          c.fillStyle = fold
          c.beginPath()
          c.arc(x, 212 - (j - 1) * (j - 1) * 1.9, 6 - 0.63 * j, 0, 2 * Math.PI)
          c.fill()
        }
      } else {
        // Snowy owl facial disc above the chevrons of its breast.
        poly(edge, 1, 0, 197, 68, 137, 154, 115, 143, 179, 89, 231, 38, 238, 0, 212)
        poly(shade, 1, 16, 215, 62, 181, 130, 141, 89, 198, 33, 220)
        poly(edge, 1, 0, 232, 24, 248, 0, 307)
        poly(edge, 1, 27, 253, 96, 246, 139, 214, 111, 271, 43, 302)
        poly(shade, 1, 140, 129, 211, 129, 171, 201, 126, 227, 152, 158)
        poly(edge, 1, 0, 332, 84, 296, 136, 267, 94, 324, 0, 358)
        poly(shade, 1, 0, 377, 72, 348, 0, 417)
      }
      if (warm) poly(edge, 1, 0, 219, 37, 256, 0, 325, 0, 300, 20, 256, 0, 236)
      c.restore()
      // A smaller, trailing feather on each tail.
      poly(shade, 0.46, 39, 678, 150, 450, 252, 382, 175, 543)
      poly(base, 0.56, 52, 660, 166, 475, 223, 421, 154, 557)
      poly(edge, 0.64, 67, 590, 145, 492, 209, 435, 151, 503)
      poly(edge, 0.74, 73, 626, 138, 534, 122, 575)
      poly(shade, 0.88, 0, 844, 132, 770, 67, 783)
      // Both cut edges have their own braid.
      const notch = (896 * split) / rows
      poly(base, 1, 0, notch - 9, 34, notch + 85, 42, 710, 85, 855, 0, 894)
      poly(shade, 1, 0, notch, 14, notch + 21, 24, 840, 59, 878, 0, 893)
      poly(edge, 1, 3, notch + 4, 7, notch + 11, 13, 839, 53, 884, 46, 884, 9, 842)
      poly(edge, 0.85, 21, notch + 53, 26, notch + 72, 37, 730, 89, 840, 43, 780, 29, 737)
      poly(shade, 1, 55, 711, 68, 762, 48, 742)
      c.restore()
    }
    c.globalAlpha = 1
  })
}

// Positions live in the pelvis frame. The top binding follows the animated
// clavicles, leaving a dipped opening over the turn indicator. Each fabric
// edge is solved as a distance constraint, with compliant shear diagonals.
export class Cape {
  readonly mesh: T.Mesh<T.BufferGeometry, T.MeshPhongMaterial>
  private p = new Float32Array(3 * N)
  private old = new Float32Array(3 * N)
  private rest = new Float32Array(3 * N)
  private links: Float32Array
  private lastYaw?: number
  private lastSpeed = 0
  private running = 0
  private remainder = 0
  private twist = 0
  private anchor = new T.Vector3()
  private right = new T.Vector3()
  private left = new T.Vector3()
  constructor(parent: T.Group, suit: GuideSuit) {
    const uv: number[] = [],
      tris: number[] = [],
      springs: number[] = []
    const geom = new T.BufferGeometry()
    const edge = (i: number, j: number, k: number) => {
      const a = i * 3,
        b = j * 3
      springs.push(
        a,
        b,
        Math.hypot(this.p[a] - this.p[b], this.p[a + 1] - this.p[b + 1], this.p[a + 2] - this.p[b + 2]),
        k,
      )
    }
    for (let y = 0; y <= rows; y++)
      for (let x = 0; x <= cols; x++) {
        const i = y * W + x,
          a = i * 3
        const u = (x / cols) * 2 - 1,
          t = y / rows,
          r = Math.abs(u)
        const top = 0.282 + 0.188 * Math.pow(r, 1.6)
        const free = clamp((y - split) / (rows - split), 0, 1)
        const wing = x < centre ? -1 : 1
        const q = x < centre ? (centre - 1 - x) / (centre - 1) : (x - centre) / centre
        const bottom =
          -0.526 +
          0.247 * Math.max(0, 1 - q * 1.6) +
          0.105 * q * q -
          0.054 * Math.cos((q - 0.688) * 3.55 * Math.PI)
        const gap = (0.307 * (1 - q) + 0.053 * q) * free ** 0.71
        const gather = Math.sin(u * 13.75 + t * 1.7) * 0.029 + Math.cos(u * 21 - t) * 0.012
        const lateral = free ? wing * q : u
        this.p[a] = lateral * (0.233 + 0.236 * Math.pow(t, 0.71)) + wing * gap
        const waist = -0.024 + 0.075 * r * r
        this.p[a + 1] = free === 0 ? top + ((waist - top) * y) / split : waist + (bottom - waist) * free
        this.p[a + 2] = -0.174 - 0.116 * Math.sin(2.35 * t) + gather * (0.55 + 1.03 * t) + 0.061 * r ** 4
        uv.push(free ? (1 + wing * q) / 2 : x / cols, 1 - t)
        const seam = y > split
        if (x && (!seam || x !== centre)) edge(i, i - 1, 0.88)
        if (y) {
          edge(i, i - W, 0.97)
          if (x && (!seam || x !== centre)) edge(i, i - W - 1, 0.31)
          if (x < cols && (y <= split + 1 || x !== centre - 1)) edge(i, i - W + 1, 0.31)
        }
        if (x >= 2 && (!seam || x < centre || x > centre + 1)) edge(i, i - 2, 0.14)
        if (y >= 2) edge(i, i - W * 2, 0.15)
        // Use a single triangle at the apex. No polygon or spring
        // should bridge the two hems below the split.
        if (x < cols && y < rows) {
          if (x !== centre - 1 || y <= split) tris.push(i, i + 1, i + W)
          if (x !== centre - 1 || y < split) tris.push(i + 1, i + W + 1, i + W)
        }
      }
    this.links = new Float32Array(springs)
    this.rest.set(this.p)
    this.old.set(this.p)
    geom.setAttribute('position', new T.BufferAttribute(this.p, 3).setUsage(T.DynamicDrawUsage))
    geom.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geom.setIndex(tris)
    geom.computeVertexNormals()
    geom.boundingSphere = new T.Sphere(new T.Vector3(0, 0, -0.38), 1.25)
    const mat = new T.MeshPhongMaterial({
      map: brocade(suit),
      side: T.DoubleSide,
      shininess: 18,
      specular: 0x372638,
      emissive: 0x020104,
    })
    this.mesh = new T.Mesh(geom, mat)
    this.mesh.name = '导游披风'
    parent.add(this.mesh)
  }

  private knees = [new T.Vector3(), new T.Vector3()]
  private cuffs = Array.from({ length: 16 }, () => new T.Vector3())
  private step(speed: number, kick: number) {
    const { p, old, rest, links } = this
    const wind = speed * speed
    this.running += h
    for (let y = 1, i = W * 3; y <= rows; y++) {
      const t = y / rows
      const spread = t * (0.6 + t * 0.4)
      const phase = this.running * (2.6 + 0.34 * speed) - t * 4.8
      const gust = Math.sin(phase)
      const turn = this.twist * spread
      for (let x = 0; x < W; x++, i += 3) {
        const u = (x / cols) * 2 - 1
        const ripple = Math.sin(phase * 1.94 + u * 4.6)
        const ax =
          48 *
            (rest[i] +
              spread *
                (0.022 * gust +
                  0.025 * ripple +
                  0.015 * u * speed +
                  (x < centre ? -1 : 1) * 0.023 * speed * clamp((y - split) / (rows - split), 0, 1)) -
              p[i]) -
          10 * turn
        const ay = 32 * (rest[i + 1] - p[i + 1]) - 5.05 + spread * (wind * 0.96 + 2 * Math.abs(turn))
        const az =
          34 * (rest[i + 2] - p[i + 2]) -
          spread * (3.28 * wind + kick + 1.3 * Math.abs(turn)) +
          (t + 0.18) * (0.84 + speed * 1.23) * ripple +
          6 * u * turn
        const px = p[i],
          py = p[i + 1],
          pz = p[i + 2]
        p[i] += (px - old[i]) * 0.941 + ax * h * h
        p[i + 1] += (py - old[i + 1]) * 0.941 + ay * h * h
        p[i + 2] += (pz - old[i + 2]) * 0.941 + az * h * h
        old[i] = px
        old[i + 1] = py
        old[i + 2] = pz
      }
    }
    for (let iteration = 0; iteration < 3; iteration++) {
      for (let k = 0; k < links.length; k += 4) {
        const i = links[k],
          j = links[k + 1]
        if (i < W * 3) continue
        const dx = p[j] - p[i],
          dy = p[j + 1] - p[i + 1],
          dz = p[j + 2] - p[i + 2]
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz)
        if (d < 1e-7) continue
        const both = j >= W * 3
        const correction = (1 - links[k + 2] / d) * links[k + 3] * (both ? 0.5 : 1)
        p[i] += dx * correction
        p[i + 1] += dy * correction
        p[i + 2] += dz * correction
        if (both) {
          p[j] -= dx * correction
          p[j + 1] -= dy * correction
          p[j + 2] -= dz * correction
        }
      }
      // Rear silhouette of the chassis and the two independently moving
      // greaves. Keep the free edges loose outside the stride envelope.
      for (let i = W * 3; i < p.length; i += 3) {
        const x = p[i],
          y = Math.max(-0.74, p[i + 1]),
          r = Math.abs(x)
        let wall = y > 0.02 ? -0.182 + clamp((r - 0.139) * 0.57, 0, 0.057) : -0.132
        if (y < 0 && r < 0.27) {
          const side = x > 0 ? this.right : this.left
          const knee = this.knees[x > 0 ? 1 : 0]
          const leg =
            y > knee.y
              ? (knee.z * y) / knee.y
              : knee.z + (side.z - knee.z) * clamp((y - knee.y) / Math.min(-0.11, side.y - knee.y), 0, 1)
          wall = Math.min(wall, leg - 0.104 + Math.max(0, r - 0.154) * 1.71)
        }
        // A swinging elbow can pass the shoulder plane. Sample the
        // actual arm chain, so the cloth rides behind the gauntlet.
        if (y > -0.37 && r > 0.08) {
          const base = x > 0 ? 8 : 0
          for (let j = 0; j < 8; j++) {
            const c = this.cuffs[base + j]
            if (c.z > 0.008) continue
            const dx = x - c.x,
              dy = y - c.y
            const d = dx * dx + dy * dy
            const radius = j < 2 ? 0.091 : j < 6 ? 0.108 : 0.084
            if (d < radius * radius) wall = Math.min(wall, c.z - 0.015 - Math.sqrt(radius * radius - d))
          }
        }
        p[i + 1] = y
        if (p[i + 2] > wall) {
          p[i + 2] = wall
          old[i + 2] = Math.min(old[i + 2], wall)
        }
      }
    }
  }
  update(
    bot: Escort,
    chest: T.Group,
    legs: { thigh: T.Group; shin: T.Group; foot: T.Group; side: number }[],
    arms: { upper: T.Group; fore: T.Group; side: number }[],
    dt: number,
  ) {
    const { p, rest, anchor } = this
    for (let i = 0; i < W * 3; i += 3) {
      anchor
        .fromArray(rest, i)
        .sub(chest.position)
        .applyQuaternion(chest.quaternion)
        .add(chest.position)
        .toArray(p, i)
    }
    for (const { thigh, shin, foot, side } of legs) {
      const v = side > 0 ? this.right : this.left
      v.copy(shin.position).applyQuaternion(thigh.quaternion).add(thigh.position)
      this.knees[side > 0 ? 1 : 0].copy(v)
      v.copy(foot.position)
        .applyQuaternion(shin.quaternion)
        .add(shin.position)
        .applyQuaternion(thigh.quaternion)
        .add(thigh.position)
    }
    for (const { upper, fore, side } of arms) {
      const base = side > 0 ? 8 : 0
      for (let j = 0; j < 8; j++) {
        const v = this.cuffs[base + j].set(0, 0.066 * (2 - j), 0)
        if (j > 2) v.applyQuaternion(fore.quaternion)
        v.add(fore.position)
          .applyQuaternion(upper.quaternion)
          .add(upper.position)
          .applyQuaternion(chest.quaternion)
          .add(chest.position)
      }
    }
    const elapsed = clamp(dt, 0, 1 / 15)
    if (elapsed > 0) {
      const rate = wrap(bot.yaw - (this.lastYaw ?? bot.yaw)) / elapsed
      this.twist += (clamp(rate, -4, 4) * 0.25 - this.twist) * (1 - Math.exp(-elapsed * 9))
      const speed = clamp(bot.speed, 0, 2.4)
      const kick = clamp((speed - this.lastSpeed) / elapsed, -6, 6) * 0.56
      this.lastYaw = bot.yaw
      this.lastSpeed = speed
      this.remainder += elapsed
      while (this.remainder >= h) {
        this.step(speed, kick)
        this.remainder -= h
      }
    }
    const g = this.mesh.geometry
    g.attributes.position.needsUpdate = true
    g.computeVertexNormals()
  }
}
