import * as T from 'three'
import { paint, type Build } from './build'

export const lightCenter = { x: -20.32, z: 0.36 }
export const birdCount = 18

// Match the sun, sky and successive ridgelines in the metro entrance mural.
// Two complete panoramas wrap the drum so there are no open vertical seams.
function panorama() {
  const w = 1536,
    h = 768
  return paint(w, h, (c) => {
    const sky = c.createLinearGradient(0, 0, 0, h)
    for (const [t, color] of [
      [0, '#9bc7d6'],
      [0.34, '#fff2d3'],
      [0.71, '#f1d6b5'],
      [1, '#628a9b'],
    ] as const)
      sky.addColorStop(t, color)
    c.fillStyle = sky
    c.fillRect(0, 0, w, h)
    for (const x of [w * 0.24, w * 0.73]) {
      const light = c.createRadialGradient(x, 268, 67, x, 268, 188)
      light.addColorStop(0, '#fff6d9')
      light.addColorStop(0.48, '#ffcc8ec3')
      light.addColorStop(1, '#ffd89c00')
      c.fillStyle = light
      c.fillRect(x - 188, 80, 376, 376)
      for (const r of [101, 94, 78]) {
        c.beginPath()
        c.arc(x, 268, r, 0, Math.PI * 2)
        c.fillStyle = '#e78652'
        c.strokeStyle = '#fff8dc'
        c.lineWidth = 3
        if (r === 78) c.fill()
        c.stroke()
      }
    }
    for (let i = 0; i < 6; i++) {
      const c0 = ['#d2bba0', '#b4b7b0', '#8dabb2', '#6e98a7', '#577d8e', '#374f69'][i]
      c.beginPath()
      c.moveTo(0, h)
      for (let x = 0; x <= w; x += 2) {
        const a = (x * 2 * Math.PI) / w + i * 0.754
        const ridge =
          53 * Math.sin(a * 5) + 17 * Math.sin(a * 8.0) + 12 * Math.sin(a * 18 + 0.7) + 3 * Math.sin(a * 87)
        c.lineTo(x, 354 + 66 * i + ridge)
      }
      c.lineTo(w, h)
      const wash = c.createLinearGradient(0, 308 + i * 66, 0, 465 + i * 66)
      wash.addColorStop(0, c0)
      wash.addColorStop(1, i === 5 ? '#263c59' : c0 + 'aa')
      c.fillStyle = wash
      c.fill()
      c.lineWidth = 3
      c.strokeStyle = '#ffe1aa'
      c.stroke()
    }
  })
}

const currentVertex = /* glsl */ `
  varying vec2 cylinder;
  varying vec3 ray, radial;
  void main(){
    cylinder=uv;
    vec4 world=modelMatrix*vec4(position,1.);
    ray=cameraPosition-world.xyz;
    radial=mat3(modelMatrix)*normal;
    gl_Position=projectionMatrix*viewMatrix*world;
  }
`

// Fine guided falls slide over the curved illuminated glass. The moving
// ridges narrow near the nozzle, refract the landscape and reflect light
// at grazing angles. Suppress high frequencies when the channels are small.
const curtain = /* glsl */ `
  varying vec2 cylinder;
  varying vec3 ray, radial;
  uniform float seconds;
  uniform sampler2D painting;
  void main(){
    const float tau=6.28318531;
    float a=cylinder.x*tau;
    float depth=1.-cylinder.y;
    float fall=sqrt(depth+.068)-.91*seconds;
    float pulse=tau*fall;
    float line=sin(77.*a+2.*pulse)*.73+sin(123.*a+4.*pulse)*.34;
    float waves=sin(34.*a-pulse+.45*line);
    float fine=1.-smoothstep(.82,3.4,abs(fwidth(a))*91.);
    float drift=.00146*waves+.00083*line*fine;
    float track=a*103.+.386*line+.224*waves;
    float curl=cos(2.*a+3.*pulse+sin(5.*a))*.46+.43;
    vec3 n=normalize(radial),v=normalize(ray);
    float edge=pow(1.-max(0.,dot(n,v)),2.);
    vec2 p=cylinder+vec2(drift,.0032*waves+.005*curl);
    vec3 film=texture2D(painting,p).rgb;
    float ribbons=(.76*pow(.5+.5*sin(track),5.)+.26*pow(.5+.5*cos(194.*a+.86*line),3.))*fine;
    float lamp=.52*exp(-29.*depth)+.31*exp(-31.*cylinder.y);
    float spark=smoothstep(.53,.91,curl)*pow(.5+.5*cos(track+waves),4.)*fine;
    vec3 color=mix(film,vec3(.62,.83,.94),.16+.38*edge);
    color+=vec3(.76,.96,1.)*(ribbons*(.12+.23*curl)+.54*spark+lamp);
    gl_FragColor=vec4(color,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

// Angular folded-metal birds. Each pair of wings is folded about a raised
// spar. Distinct upper and lower facets keep them legible from the stairs.
export function foldedBirds(b: Build) {
  const pos: number[] = [],
    colors: number[] = []
  const point = new T.Vector3(),
    matrix = new T.Matrix4()
  const hue = new T.Color()
  type Pt = [number, number, number]
  const face = (color: string, ...tri: Pt[]) => {
    hue.set(color)
    for (const v of tri) {
      point.fromArray(v).applyMatrix4(matrix)
      pos.push(point.x, point.y, point.z)
      colors.push(hue.r, hue.g, hue.b)
    }
  }
  // Stagger the two flights away from the centre. Their suspension wires
  // finish inside the soffit, including for birds outside a ceiling disc.
  for (let i = 0; i < birdCount; i++) {
    const j = i >> 1,
      side = i % 2 ? 1 : -1
    const a = 2.4 * i,
      phase = i * 0.71,
      t = j / (birdCount / 2 - 1)
    const x = -20.076 + side * (t - 0.5) * 6.84 + 0.116 * Math.cos(a)
    const z = side * (3.106 + 1.02 * Math.sin(Math.PI * t) + (j % 2 ? -0.569 : 0.592)) + 0.191 * Math.cos(a)
    const y = 2.149 + 1.41 * t + 0.361 * Math.cos(phase) + 0.415 * Math.sin(Math.PI * t)
    const scale = 0.379 + 0.149 * (0.5 + 0.5 * Math.cos(phase))
    matrix.makeRotationFromEuler(
      new T.Euler(
        0.196 * Math.cos(a),
        (side * Math.PI) / 2 - 0.591 * Math.cos(Math.PI * t),
        0.582 * Math.sin(phase),
        'YXZ',
      ),
    )
    matrix.scale(point.setScalar(scale))
    matrix.setPosition(x, y, z)
    b.tube(x, (y + 5.034) / 2, z, 0.006, 5.034 - y, '#957454', 'metal')
    const gold = (i + 1) % 3 === 0
    const top = gold ? '#f3c167' : '#fff7dc'
    const fold = gold ? '#cc7935' : '#d4dfdf'
    const edge = gold ? '#97542d' : '#7193a2'
    const nose: Pt = [0, 0.062, 0.76],
      tail: Pt = [0, 0.051, -0.242],
      keel: Pt = [0, -0.176, 0]
    for (const sign of [-1, 1]) {
      const shoulder: Pt = [sign * 0.168, 0, 0.238],
        hip: Pt = [sign * 0.108, -0.043, -0.19]
      const spar: Pt = [sign * 0.485, 0.38, 0.15]
      const wing: Pt = [sign * 1.042, 0.473 + 0.27 * Math.sin(phase), -0.364]
      face(top, shoulder, spar, wing)
      face(fold, hip, shoulder, wing)
      face(top, shoulder, nose, keel)
      face(edge, shoulder, hip, keel)
      face(fold, nose, shoulder, tail)
      face(top, hip, tail, shoulder)
      face(fold, tail, keel, hip)
      face(top, tail, hip, [sign * 0.234, 0.144, -0.742])
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.computeVertexNormals()
  const birds = new T.Mesh(
    g,
    new T.MeshPhongMaterial({ side: T.DoubleSide, vertexColors: true, specular: 0x735c44, shininess: 22 }),
  )
  birds.name = 'Folded birds'
  return birds
}

export function lightFall(b: Build, clock: { value: number }) {
  const { x, z } = lightCenter
  for (const [y, r, h, color, finish] of [
    [0.148, 1.81, 0.256, '#2d454c', 'lacquer'],
    [0.297, 1.798, 0.061, '#ffeed1', 'glow'],
    [0.394, 1.632, 0.151, '#ac8050', 'brass'],
    [0.523, 1.398, 0.11, '#3b444f', 'satin'],
    [0.596, 1.339, 0.045, '#dbfaff', 'glow'],
    [4.57, 1.357, 0.052, '#fff4c2', 'glow'],
    [4.698, 1.448, 0.201, '#c59861', 'brass'],
  ] as const)
    b.tube(x, y, z, r, h, color, finish)

  const painting = panorama()
  painting.wrapS = T.RepeatWrapping
  const mat = new T.ShaderMaterial({
    uniforms: { seconds: clock, painting: { value: painting } },
    vertexShader: currentVertex,
    fragmentShader: curtain,
  })
  mat.addEventListener('dispose', () => painting.dispose())
  const screen = new T.Mesh(new T.CylinderGeometry(1.279, 1.279, 3.99, 96, 1, true), mat)
  screen.rotation.y = 1.425
  screen.name = 'B1 light curtain'
  screen.position.set(x, 2.58, z)
  b.group.add(screen)
  for (let j = 0; j < 42; j++) {
    const a = (j * 2 * Math.PI) / 42
    b.tube(x + 1.617 * Math.sin(a), 0.214, z + 1.617 * Math.cos(a), 0.032, 0.386, '#d2ac6a', 'brass')
  }
  b.group.add(foldedBirds(b))
}
