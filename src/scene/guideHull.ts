import * as T from 'three'
import type { GuideSuit } from '../core/escort'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// All measurements are in metres. Local +z is forward. Each rigid assembly is
// batched independently so small fasteners don't become separate draws.
export const milk = '#ebeff1',
  bone = '#a6b4c2',
  pearl = '#fff8ee',
  steel = '#586478',
  graphite = '#283143',
  carbon = '#101722',
  lens = '#030918',
  trim = '#ff651c',
  copper = '#ffad4e',
  led = '#49ebff'
export const pi = Math.PI
// Neutral colours mark functional material slots across the articulated rig.
const pigments: Record<GuideSuit, Record<string, string>> = {
  alloy: {},
  falcon: {
    [milk]: '#a3142b',
    [bone]: '#741729',
    [pearl]: '#cb1732',
    [steel]: '#76676a',
    [trim]: '#e9a03c',
    [carbon]: '#100f19',
    [graphite]: '#271f2c',
    [copper]: '#ffad18',
    [led]: '#ffdb74',
  },
  manta: {
    [milk]: '#1854c6',
    [bone]: '#122d67',
    [pearl]: '#217fea',
    [steel]: '#517abc',
    [trim]: '#a8ecff',
    [copper]: '#5ee8fa',
    [led]: '#5efbf8',
    [graphite]: '#182b47',
  },
}
export const gilding = (suit: GuideSuit) => (suit === 'falcon' ? '#e4a23a' : '#bbdaef')
export const frost = '#d3dae4'
export function pivot(parent: T.Object3D, x = 0, y = 0, z = 0) {
  const node = new T.Group()
  parent.add(node)
  node.position.set(x, y, z)
  return node
}
type Ring = [number, number, number, number?]
function loft(rows: Ring[]) {
  const v: number[] = [],
    ix: number[] = []
  const n = 32
  for (const [j, [y, w, d, z = 0]] of rows.entries())
    for (let i = 0; i < n; i++) {
      const t = (i * 2 * pi) / n
      v.push(w * Math.sin(t), y, z + d * Math.cos(t))
      if (j > 0) {
        const a = j * n + i,
          b = j * n + ((i + 1) % n)
        ix.push(a - n, b - n, a, b - n, b, a)
      }
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(v, 3))
  g.setIndex(ix)
  g.computeVertexNormals()
  return g
}
type XYZ = [number, number, number]
// Fillet the actual perimeter of each rigid panel before rolling its edge.
// Light graphics lie flat and keep their original unrounded artwork.
function panel(points: XYZ[], side: number, bevel: number, ridge: number, back: number) {
  const polygon = points.map(([x, y, z]) => new T.Vector3(x * side, y, z))
  const mid = polygon.reduce((m, t) => m.add(t), new T.Vector3()).divideScalar(polygon.length)
  const N = new T.Vector3()
  for (const [i, q] of polygon.entries())
    N.add(new T.Vector3().crossVectors(q, polygon[(i + 1) % polygon.length]))
  if ((back ? N.z * back : N.x * side) < 0) {
    polygon.reverse()
    N.negate()
  }
  N.normalize()
  const loop =
    bevel === 0
      ? polygon
      : polygon.flatMap((p, i) => {
          const prev = polygon[(i + polygon.length - 1) % polygon.length],
            next = polygon[(i + 1) % polygon.length]
          const cut = Math.min(8 + bevel * 7, 0.405 * p.distanceTo(prev), 0.405 * p.distanceTo(next))
          const toward = (q: T.Vector3) => p.clone().lerp(q, cut / Math.max(0.01, p.distanceTo(q)))
          return new T.QuadraticBezierCurve3(toward(prev), p, toward(next)).getPoints(4)
        })
  const count = loop.length
  const v: number[] = [],
    normals: number[] = [],
    ix: number[] = []
  const vertex = (p: T.Vector3, n: T.Vector3) => {
    v.push(0.001 * p.x, 0.001 * p.y, 0.001 * p.z)
    normals.push(n.x, n.y, n.z)
  }
  vertex(mid.clone().addScaledVector(N, bevel + ridge), N)
  const depth = Math.min(32, 5 + bevel * 5)
  for (const [i, p] of loop.entries()) {
    const outward = loop[(i + 1) % count]
      .clone()
      .sub(loop[(i + count - 1) % count])
      .cross(N)
      .normalize()
    const distance = Math.max(0.01, p.distanceTo(mid))
    const inset = (shift: number, h: number) =>
      p
        .clone()
        .lerp(mid, Math.min(0.33, shift / distance))
        .addScaledVector(N, h)
    const slope = (weight: number) => N.clone().lerp(outward, weight).normalize()
    vertex(inset(bevel * 1.8, bevel), slope(Math.min(0.25, ridge / distance)))
    const stride = bevel ? 4 : 1
    const k = 1 + i * stride,
      next = 1 + ((i + 1) % count) * stride
    ix.push(0, k, next)
    if (!bevel) continue
    vertex(inset(0.35 * bevel, bevel * 0.47), slope(0.45))
    vertex(inset(0, -bevel * 0.5), outward)
    vertex(inset(1.5 * bevel, -depth), outward)
    for (let j = 0; j < 3; j++) ix.push(k + j, k + j + 1, next + j + 1, k + j, next + j + 1, next + j)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(v, 3))
  g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  g.setIndex(ix)
  return g
}

// A narrow, view-dependent clear-coat reflection keeps panel breaks
// legible under the skylight as well as in the darker gallery.
function alloy() {
  const mat = new T.MeshPhongMaterial({
    vertexColors: true,
    specular: 0x393d4a,
    shininess: 82,
    emissive: 0x010203,
  })
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      vec3 eyeDir=normalize(vViewPosition);
      vec3 r=inverseTransformDirection(reflect(-eyeDir,normal),viewMatrix);
      float edge=pow(1.-clamp(dot(normal,eyeDir),0.,1.),3.);
      float value=max(max(diffuseColor.r,diffuseColor.g),diffuseColor.b);
      vec3 tint=mix(vec3(.69,.79,1.),vec3(1.,.94,.86),clamp(diffuseColor.r*2.,0.,1.));
      // Simulate a broad atrium window and one narrow reflection, with
      // softer contrast on the shadow side and in the aquarium.
      float facing=clamp(dot(inverseTransformDirection(normal,viewMatrix),vec3(.24,.91,.19)), -1.,1.);
      float box=(1.-smoothstep(.06,.35,abs(r.y-.57+.26*r.x)))*smoothstep(-.3,.6,r.z);
      float strip=1.-smoothstep(.007,.048,abs(r.y-.64+.26*r.x));
      float side=1.-smoothstep(.02,.24,abs(r.x+.66));
      float broad=smoothstep(-.12,.55,r.y);
      vec3 enamel=diffuseColor.rgb;
      float strength=.42+.58*smoothstep(.015,.17,value);
      outgoingLight*=.74+.18*facing+.07*broad;
      outgoingLight+=enamel*(.105+.10*broad+.24*box);
      outgoingLight+=tint*strength*(box*(.092+.115*strip)+side*(.021+.055*broad)+edge*.17);
      outgoingLight+=tint*enamel*(.16*edge+.073*strip);
      // Broad softbox highlights and the reflected ceiling on curved
      // lacquer. Metal has a warmer, more directional reflection.
      vec3 coat=reflect(-eyeDir,normal);
      float metal=smoothstep(.06,.23,enamel.g-enamel.b)*smoothstep(.14,.46,enamel.r);
      float sweep=dot(coat,vec3(-.628,.721,.292));
      float sheen=smoothstep(.61,1.,sweep);
      float topLight=1.-smoothstep(.05,.23,abs(coat.y-.72+.16*coat.x));
      float lamp=1.-smoothstep(.005,.036,abs(coat.y-.841+.13*coat.x));
      float curl=smoothstep(.3,.93,abs(coat.x))*smoothstep(-.04,.61,coat.y);
      float card=smoothstep(.1,.6,coat.z)*(topLight*.085+lamp*.17);
      outgoingLight*=1.-.19*metal*(1.-smoothstep(-.32,.62,coat.y));
      outgoingLight+=tint*(.45+.55*strength)*(card+.14*sheen*sheen+.068*curl);
      outgoingLight+=metal*vec3(1.,.75,.47)*(.4*sheen+.19*topLight+.28*edge);

      #include <opaque_fragment>
    `,
    )
  }
  return mat
}
export class Assembly {
  constructor(readonly suit: GuideSuit = 'alloy') {}
  plate(side: number, color: string, points: XYZ[], bevel = 2, ridge = 0, back = 1, emit = false) {
    return this.add(panel(points, side, bevel, ridge, back), 0, 0, 0, color, 0, 0, 0, emit)
  }
  light(side: number, color: string, points: XYZ[], back = 1) {
    return this.plate(side, color, points, 0, 0, back, true)
  }
  parts: T.BufferGeometry[][] = [[], []]
  add(
    geom: T.BufferGeometry,
    x: number,
    y: number,
    z: number,
    color: string,
    rx = 0,
    ry = 0,
    rz = 0,
    emit = false,
  ) {
    const g = geom.index ? geom.toNonIndexed() : geom
    if (g !== geom) geom.dispose()
    g.deleteAttribute('uv')
    g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z))
    const col = new T.Color(pigments[this.suit][color] ?? color),
      rgb = new Float32Array(g.getAttribute('position').count * 3)
    for (let k = 0; k < rgb.length; k += 3) {
      rgb[k] = col.r
      rgb[k + 1] = col.g
      rgb[k + 2] = col.b
    }
    g.setAttribute('color', new T.BufferAttribute(rgb, 3))
    this.parts[emit ? 1 : 0].push(g)
    return this
  }
  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r: number,
    color: string,
    rx = 0,
    ry = 0,
    rz = 0,
    emit = false,
  ) {
    return this.add(new RoundedBoxGeometry(w, h, d, r > 0.023 ? 3 : 1, r), x, y, z, color, rx, ry, rz, emit)
  }
  ball(x: number, y: number, z: number, w: number, h: number, d: number, color: string, emit = false) {
    return this.add(new T.SphereGeometry(1, 22, 14).scale(w, h, d), x, y, z, color, 0, 0, 0, emit)
  }
  disk(
    x: number,
    y: number,
    z: number,
    r: number,
    depth: number,
    color: string,
    axis: 'x' | 'y' | 'z' = 'y',
    emit = false,
  ) {
    return this.add(
      new T.CylinderGeometry(r, r, depth, 32),
      x,
      y,
      z,
      color,
      axis === 'z' ? pi * 0.5 : 0,
      0,
      axis === 'x' ? pi * 0.5 : 0,
      emit,
    )
  }
  shell(color: string, ...rows: Ring[]) {
    return this.add(loft(rows), 0, 0, 0, color)
  }
  // Recut the long armour panels while leaving both end fittings, screw
  // heads and bearings round. Transforms are baked once, before batching.
  extendShaft(from: number, to: number, extra: number) {
    const stretch = 1 + extra / (to - from)
    for (const list of this.parts)
      for (const g of list) {
        const { position: p, normal: n } = g.attributes
        for (let i = 0; i < p.count; i++) {
          const d = -p.getY(i)
          p.setY(i, -d - extra * Math.min(1, Math.max(0, (d - from) / (to - from))))
          if (d > from && d < to) {
            const x = n.getX(i),
              y = n.getY(i) / stretch,
              z = n.getZ(i)
            const s = 1 / (Math.sqrt(x * x + y * y + z * z) || 1)
            n.setXYZ(i, x * s, y * s, z * s)
          }
        }
      }
  }
  build(node: T.Object3D) {
    this.parts.forEach((list, i) => {
      if (!list.length) return
      const geom = mergeGeometries(list, false)
      for (const t of list) t.dispose()
      const mat = i ? new T.MeshBasicMaterial({ vertexColors: true }) : alloy()
      const mesh = new T.Mesh(geom, mat)
      mesh.receiveShadow = !i
      node.add(mesh)
    })
    return node
  }
}
export function motor(a: Assembly, x: number, y: number, r: number, side: number) {
  a.disk(x, y, 0, r, 0.058, carbon, 'x')
  a.disk(x + side * 0.033, y, 0, r * 0.91, 0.014, steel, 'x')
  a.disk(x + side * 0.042, y, 0, r * 0.78, 0.009, graphite, 'x')
  a.disk(x + side * 0.048, y, 0, r * 0.64, 0.006, bone, 'x')
  a.disk(x + side * 0.052, y, 0, r * 0.55, 0.008, carbon, 'x')
  for (const j of [-1, 1]) a.disk(x + side * 0.058, y + j * r * 0.243, 0, 0.003, 0.003, steel, 'x')
}
