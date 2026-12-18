import * as T from 'three'
import type { Block } from '../core/layout'
import { Random } from '../core/localization'
import { Form, tau, type V3 } from './seaForm'
import type { Wildlife } from './swimming'
const vertexShader = `
 uniform float time;
 attribute float zone;
 varying vec3 dye;
 varying vec3 hit;
 varying vec3 norm;
 varying float type;
 void main(){
    vec3 p=position;
    if(zone>0.){
      vec3 v=position;
      float a=1.29*time+.88*v.x+.34*v.y;
      float t=sin(a+.185*v.z)+.41*cos(a*1.28+v.y*1.6);
      p.x+=t*zone*.105;
      p.z+=zone*.067*cos(.76*a);
      p.y+=zone*.033*cos(a+v.x);
    }
    vec4 pt=modelMatrix*vec4(p,1.);
    hit=pt.xyz;
    norm=mat3(modelMatrix)*normal;
    dye=color;type=zone;
    gl_Position=projectionMatrix*viewMatrix*pt;
 }
`
const fragmentShader = `
 uniform float time;
 varying vec3 dye;
 varying vec3 hit;
 varying vec3 norm;
 varying float type;
 float hash3(vec3 p) {
   p=fract(p*vec3(.1031,.11369,.13787));p+=dot(p,p.yxz+19.19);return fract((p.x+p.y)*p.z);
 }
 float mottled(vec3 p){
   vec3 i=floor(p),t=fract(p);t=t*t*(3.-2.*t);
   vec3 x=vec3(1,0,0),y=vec3(0,1,0),z=vec3(0,0,1);
   return mix(
     mix(mix(hash3(i),hash3(i+x),t.x),mix(hash3(i+y),hash3(i+x+y),t.x),t.y),
     mix(mix(hash3(i+z),hash3(i+x+z),t.x),mix(hash3(i+y+z),hash3(i+x+y+z),t.x),t.y),t.z);
 }
 void main(){
   vec3 n=normalize(norm);
   vec3 eye=normalize(cameraPosition-hit);
   n=dot(n,eye)>0.?n:-n;
   float upward=max(0.,n.y);
   float sun=max(0.,dot(n,normalize(vec3(-.23,.92,.34))));
   float k=sin(hit.x*7.73+hit.z*7.43+hit.y*2.+sin(time*.93+hit.z*6.))+sin(hit.z*7.+hit.y*8.+cos(hit.x*6.23-time*.52));
   float caustic=pow(max(0.,1.-abs(k)),3.);
   float grain=hash3(floor(hit*98.));
   float rock=type<-.25?1.:0.;
   float flake=.38;
   if(rock>.5){
     vec3 a=hit*vec3(4.1,6.77,4.8);
     float base=mottled(a*.706);
     float mid=mottled(a*2.45+base);
     float rough=mottled(a*6.2);
     flake=.53*base+.32*mid+.15*rough;
     vec3 tilt=normalize(vec3(.29,.72,-.67));
     n=normalize(n+.36*(rough-.5)*eye+.59*(mid-.5)*tilt);
     sun=max(0.,dot(n,normalize(vec3(-.25,1.,.26))));
   }
   vec3 col=dye*(vec3(.26,.39,.53)+vec3(.58,.73,.72)*(sun+.19*upward)+vec3(.28,.52,.52)*caustic*sun);
   if(rock>.5){
     float warm=smoothstep(.48,.67,flake);
     float algae=smoothstep(.54,.72,upward*.38+.62*flake);
     col*=.31+.75*smoothstep(.29,.69,flake)+.25*grain;
     col=mix(col,col*vec3(1.84,1.1,.84)+vec3(.043,.014,.025),.66*warm);
     col=mix(col,col*vec3(1.21,1.48,.71)+vec3(.016,.035,.012),.86*algae);
     col+=vec3(.052,.09,.096)*caustic*sun;
   }else{
     col*=.82+.39*grain;
     col+=.106*dye*pow(max(0.,1.-dot(eye,n)),2.);
   }
   col+=vec3(.026,.045,.064)*pow(max(0.,1.-dot(eye,n)),3.);
   col*=.43+.57*smoothstep(.04,.42,hit.y);
   float d=length(cameraPosition-hit);
   col=mix(col,vec3(.006,.087,.153),min(.9,1.-exp(-.00088*d*d)));
   gl_FragColor=vec4(col,1.);
   #include <colorspace_fragment>
 }
`
const pigments = [
  '#f0784c',
  '#e96362',
  '#b53a58',
  '#e7bd52',
  '#db8ccb',
  '#f8a781',
  '#ed6e33',
  '#ae72d9',
  '#eccc99',
  '#66cbbb',
]
export function reef(o: Wildlife, b: Block, seed: number) {
  if (b.type === 'drum') return
  const rng = new Random(seed * 331 + 5187),
    rnd = () => rng.next()
  const f = new Form()
  const pick = (list: string[]) => list[Math.floor(list.length * rnd())]
  const color = (ink: string, k: number) => new T.Color(ink).multiplyScalar(k)
  function rock(x: number, y: number, z: number, w: number, h: number, d: number, tone: string) {
    const a = rnd() * tau,
      shape = rnd() * 3
    const rough = (v: number) => Math.sign(v) * Math.abs(v) ** 0.814
    const n = Math.max(w, h) > 1.48 ? 17 : w > 0.59 ? 9 : 5
    const shade = color(tone, 0.55 + 0.6 * rnd())
    f.grid(
      n,
      2 * n,
      (u, v) => {
        const k = Math.PI * u,
          s = v * tau
        const jag = 0.045 * Math.sin(s * 11 - k * 17 + shape) + 0.061 * Math.sin(s * 6 + 4 * k + a)
        const band = 0.081 * Math.cos(s * 2 + k * 9.75 + shape)
        const lump =
          (0.892 +
            0.096 * Math.sin(a + 3 * s + k * 2) +
            0.114 * Math.sin(7 * s + 3 * k + shape) +
            jag +
            band +
            0.062 * (rnd() - 0.5)) *
          Math.sin(k)
        const dx = w * rough(lump * Math.sin(s)),
          dz = d * rough(lump * Math.cos(s))
        return [
          x + dx + 0.18 * dz * Math.cos(a) + 0.18 * w * Math.cos(k) * Math.sin(shape * 2),
          y +
            h *
              (rough(Math.cos(k)) +
                (0.126 * Math.sin(shape + s * 3 + k * 6) +
                  0.138 * (rnd() - 0.5) +
                  0.128 * Math.sin(2 * s + shape) +
                  0.09 * Math.sin(8 * s + 2 * k)) *
                  lump),
          z + dz,
        ]
      },
      (u, v) =>
        shade
          .clone()
          .multiplyScalar(
            0.75 + 0.28 * Math.cos(Math.PI * u) + 0.48 * rnd() + 0.17 * Math.cos(a + v * tau * 8),
          ),
      -1,
    )
  }
  function antler(
    root: V3,
    length: number,
    theta: number,
    angle: number,
    w: number,
    tone: string,
    depth: number,
  ) {
    const [x, y, z] = root
    const dx = length * Math.sin(angle),
      dy = length * Math.cos(angle),
      dz = length * (rnd() - 0.5) * 0.42
    const tip: V3 = [
      x + dx * Math.cos(theta) - dz * Math.sin(theta),
      y + dy,
      z + dx * Math.sin(theta) + dz * Math.cos(theta),
    ]
    const knee: V3 = [
      0.5 * (tip[0] + x) + length * 0.086 * rnd(),
      y + 0.46 * dy,
      0.5 * (tip[2] + z) - length * 0.097 * rnd(),
    ]
    f.tube([root, knee, tip], w, w * 0.62, color(tone, (depth ? 1 : 1.53) * (0.75 + rnd() * 0.46)), 0, 5)
    if (!depth) {
      f.ball(...tip, w * 0.82, w * 0.88, w * 0.78, color(tone, 1.7), 0, 5)
      return
    }
    const yaw = angle * 0.61 + (rnd() - 0.5) * 0.32
    for (const side of [-1, 1])
      antler(
        tip,
        length * (0.62 + rnd() * 0.24),
        theta + (rnd() - 0.5) * 0.71,
        yaw + side * (0.26 + 0.62 * rnd()),
        w * 0.67,
        tone,
        depth - 1,
      )
    if (depth === 2 && rnd() < 0.52)
      antler(knee, length * 0.67, theta + 1.3, -0.94 + rnd() * 0.52, w * 0.5, tone, 1)
  }
  function fan(root: V3, size: number, theta: number) {
    const shade = pick(pigments)
    for (let i = -1; i < 2; i++)
      antler(root, size * (0.9 + rnd() * 0.37), theta, i * 0.88, size * 0.164, shade, 3)
  }
  function plates(x: number, y: number, z: number, scale: number) {
    const hue = pick(['#da8771', '#bd646b', '#cb9b52', '#6bbcad', '#b17fc3'])
    for (let i = 0; i < 7; i++) {
      const radius = (0.66 + rnd() * 0.44) * scale,
        r = i < 3 ? 0.07 : rnd() * 0.35,
        theta = i * 2.39
      const center = [x + r * Math.cos(theta), y + i * 0.061, z + r * Math.sin(theta)]
      f.grid(
        3,
        14,
        (u, v) => {
          const t = v * tau,
            r = u * radius * (0.93 + 0.11 * Math.sin(5 * t) + 0.135 * Math.sin(3 * t + theta))
          return [
            center[0] + r * Math.cos(t),
            center[1] + r * (0.17 + 0.146 * Math.cos(t * 4) + 0.27 * Math.sin(t + theta)),
            center[2] + r * Math.sin(t),
          ]
        },
        (u, v) => color(hue, (u === 1 ? 1.57 : 0.56) + 0.17 * Math.cos(v * 23)),
      )
    }
  }
  // Small colonies grow around the same fixed centre. The outer polyps
  // lean away from one another, with a darker rim and a light inner lip.
  function sponges(
    x: number,
    y: number,
    z: number,
    r: number,
    shade = pick(['#d9564b', '#fb8a2a', '#459fa6', '#d39649', '#ab5089']),
  ) {
    const count = 7 + Math.floor(5 * rnd())
    const phase = tau * rnd()
    for (let i = 0; i < count; i++) {
      const theta = phase + i * 2.4,
        c = Math.cos(theta),
        s = Math.sin(theta),
        d = Math.sqrt(i / count) * r * 0.72
      const h = r * (0.6 + rnd() * 0.69) * (1.12 - (0.47 * d) / r)
      const w = r * (0.107 + 0.119 * rnd())
      const ox = x + c * d,
        oz = z + s * d
      const V = [0, 0.58, 0.935, 1, 0.96, 0.66],
        W = [0.62, 0.92, 1.11, 0.98, 0.626, 0.32],
        K = [0.37, 0.91, 1.08, 2.04, 0.57, 0.093]
      f.grid(
        5,
        7,
        (u, v) => {
          const j = Math.round(u * 5),
            a = v * tau,
            l = V[j] * d * 0.52
          return [
            ox + c * l + Math.cos(a) * w * W[j],
            y + h * (V[j] - 0.085) + 0.12 * w * Math.sin(3 * a + theta),
            oz + s * l + Math.sin(a) * w * W[j],
          ]
        },
        (u) => color(shade, K[Math.round(u * 5)]),
        0.068,
      )
    }
  }
  function anemone(x: number, y: number, z: number, size: number) {
    const base = pick(['#963067', '#e18a74', '#b2539e', '#dfa043', '#299e92'])
    const tip = pick(['#ffcf72', '#ffaca0', '#efb1ff', '#fff2ac', '#83f6da'])
    for (let i = 0; i < 47; i++) {
      const a = i * 2.39996,
        u = Math.sqrt(i / 47),
        c = Math.cos(a),
        s = Math.sin(a)
      const h = size * (0.422 + (1 - u) * 0.29 + rnd() * 0.51)
      const phi = rnd() * tau
      const r = (0.034 + 0.034 * rnd()) * size
      const at = (t: number): V3 => {
        const reach = size * (u * (0.455 + t * 0.41) + 0.1 * Math.sin(t * 3.76 + phi))
        return [x + reach * c, y + (t - 0.083) * h, z + reach * s + size * 0.066 * Math.cos(t * 6 + phi)]
      }
      f.grid(
        4,
        4,
        (u, v) => {
          const [px, py, pz] = at(u)
          return [px + r * Math.cos(v * tau), py, pz + r * Math.sin(v * tau)]
        },
        (u) => color(base, 0.64 + u * 0.76).lerp(color(tip, 1.3), u ** 5),
        0.31,
      )
      if (i % 2 === 0) f.ball(...at(1), r * 1.12, r * 1.28, r * 1.12, tip, 0.31, 4)
    }
  }
  function soft(x: number, y: number, z: number, size: number, grass: boolean) {
    const hue = grass ? pick(['#2ca595', '#639149', '#b3ce53', '#257c75']) : pick(pigments)
    for (let i = 0; i < 19; i++) {
      const a = tau * i * 0.382,
        r = rnd() * 0.37,
        h = size * (0.3 + 0.76 * rnd())
      const p: V3 = [x + r * 0.41 * Math.cos(a), y, z + r * 0.41 * Math.sin(a)]
      const w = h * (grass ? 0.11 : 0.135)
      f.grid(
        7,
        3,
        (u, v) => {
          const span = w * (v - 0.5) * (0.24 + Math.sin(Math.PI * u))
          const d = u ** 1.55 * h * (0.23 + 0.26 * Math.cos(i * 5.72)) + 0.063 * Math.sin(u * 4 + i)
          return [
            p[0] + Math.cos(a) * d + Math.sin(a) * span,
            p[1] + h * u,
            p[2] + Math.sin(a) * d - Math.cos(a) * span,
          ]
        },
        (u) => color(hue, 0.33 + u * 0.96),
        0.38,
        false,
      )
      if (!grass && i % 3 === 0) {
        const d = h * (0.23 + 0.26 * Math.cos(i * 5.72)) + 0.063 * Math.sin(4 + i)
        f.ball(
          p[0] + Math.cos(a) * d,
          p[1] + h,
          p[2] + Math.sin(a) * d,
          0.034,
          0.037,
          0.034,
          '#fff8a4',
          0.38,
          5,
        )
      }
    }
  }
  function kelp(x: number, z: number, h: number) {
    const phi = rnd() * tau
    const stem = (u: number): V3 => [
      x + 0.25 * Math.sin(u * 6 + phi) + 0.18 * u,
      0.21 + h * u,
      z + 0.13 * Math.sin(u * 6 + phi),
    ]
    const tint = pick(['#8bb441', '#63a04c', '#609a3f', '#659135', '#bba446', '#58933e'])
    f.tube(
      Array.from({ length: 15 }, (_, i) => stem(i / 14)),
      0.036,
      0.015,
      '#5f7820',
      0.86,
      5,
    )
    for (let j = 0; j < 21; j++) {
      const [a, b, c] = stem(0.039 * j + 0.042),
        angle = phi + 2.4 * j
      const width = 0.117 + 0.173 * rnd(),
        span = 0.26 + 0.37 * rnd(),
        length = 0.4 + 0.73 * rnd()
      f.grid(
        11,
        4,
        (u, v) => {
          const r = span * Math.sin(2.4 * u),
            d = width * (v - 0.5) * Math.sin(Math.PI * u) * (0.81 + 0.198 * Math.sin(u * 29))
          return [
            a + Math.cos(angle) * r + Math.sin(angle) * d,
            b + u * length + 0.042 * Math.sin(u * 11) * (v - 0.5),
            c + Math.sin(angle) * r - Math.cos(angle) * d,
          ]
        },
        (u, v) => color(tint, (v === 0.5 ? 1.21 : 0.9) * (0.638 + 0.55 * u)),
        0.86,
        false,
      )
    }
  }
  const deep = b.habitat === 'deep',
    plants = b.habitat === 'kelp',
    lagoon = b.habitat === 'lagoon',
    small = b.habitat === 'reef'
  const left = b.x - b.w / 2,
    back = b.z - b.d / 2
  const stone = () => pick(['#41636a', '#517c82', '#285461', '#557475', '#505669', '#355260', '#3c6c71'])
  const mound = (x: number, z: number, r: number, h: number, theme: number, view: number) => {
    const ht = 0.18 + h * 0.31
    rock(x, ht, z, r, h * 0.73, r * (0.73 + 0.22 * rnd()), stone())
    for (let i = 0; i < 5; i++) {
      const a = tau * (i * 0.389 + 0.21 * rnd()),
        sz = r * (0.19 + 0.27 * rnd())
      rock(
        x + r * 0.78 * Math.cos(a),
        0.208,
        z + r * 0.76 * Math.sin(a),
        sz,
        sz * (0.66 + rnd() * 0.64),
        sz * 0.96,
        stone(),
      )
    }
    const top = 0.15 + h * 0.97
    if (!plants && r > 0.63) {
      const side = rnd() > 0.5 ? 1 : -1
      const v = view + 0.37 * (rnd() - 0.5)
      const ax = x + Math.cos(v) * r * 0.618 * side,
        az = z + Math.sin(v) * r * 0.618 * side
      const bed = 0.23 + h * 0.37
      const dh = 0.28 + 0.24 * r
      rock(ax, bed, az, 0.62 * r, dh, 0.64 * r, stone())
      if (rnd() < 0.4) sponges(ax, bed + dh * 0.78, az, r * 0.44)
      else if (rnd() < 0.57) plates(ax, bed + dh * 0.67, az, 0.33 * r)
      else soft(ax, bed + dh * 0.76, az, 0.38 + 0.134 * rnd(), rnd() < 0.57)
    }
    if (theme === 0) fan([x, top, z], 0.216 + r * 0.224, view)
    if (theme === 1) plates(x, top, z, 0.46 + r * 0.295)
    if (theme === 2) sponges(x, top - 0.01, z, 0.376 + 0.152 * r)
    if (theme === 3) soft(x, top, z, 0.412 + 0.587 * rnd(), true)
    if (theme === 4) anemone(x, top, z, 0.31 + 0.28 * r)
  }
  // Each side of the through-view tank has a distinct community. A ridge
  // along the centre leaves a clear channel for the large animals.
  if (deep) {
    for (let i = 0; i < 13; i++) {
      const x = left + 1.96 + i * 1.53 + (rnd() - 0.5) * 0.42
      const z = -8.61 + (rnd() - 0.5) * 1.06
      const h = 0.56 + rnd() * 0.58 + 1.05 * Math.sin(i * 0.77 + 0.23) ** 4
      const r = 0.96 + rnd() * 0.72
      rock(x, 0.138 + h * 0.12, z, r, h * 0.77, 1.02 + rnd() * 0.56, stone())
      // Eroded shelves sit behind and below the swimming channels.
      let hx = x,
        hz = z
      for (let j = 0; j < 3; j++) {
        hx = x + (rnd() - 0.5) * r * 0.81
        hz = z + 0.44 * (rnd() - 0.5)
        const y = 0.23 + h * (0.51 + 0.207 * j)
        rock(hx, y, hz, r * (1.122 - j * 0.19), 0.231 + 0.11 * h, 0.81 + rnd() * 0.38, stone())
      }
      if (i % 3 === 0) plates(hx, h * 1.06 + 0.26, hz, 0.53 + 0.2 * rnd())
      else fan([hx, h * 1.03 + 0.28, hz], 0.286 + rnd() * 0.21, (rnd() - 0.5) * 1.08)
      if (i % 2 === 0) sponges(x, 0.19 + h * 0.44, z + 0.88, 0.49)
      else plates(x, 0.22 + h * 0.45, z + 0.86, 0.49)
      if (i % 3 === 0) soft(x, 0.26 + h * 0.37, z - 1.056, 0.61, true)
    }
    // A dense, lower lip runs at a slant behind the butterflyfish.
    for (let i = 0; i < 8; i++) {
      const z = -10.27 + i * 1.261
      const x = -11.47 + 0.6 * Math.cos(i * 1.42)
      mound(x, z, 0.71 + 0.56 * rnd(), 0.61 + 0.71 * rnd(), i % 5, 1.43)
    }
    for (let i = 0; i < 11; i++)
      mound(
        -13.25 + rnd() * 0.677,
        -11.21 + i * 0.966,
        0.66 + rnd() * 0.52,
        0.32 + rnd() * 0.47,
        i % 5,
        Math.PI / 2,
      )
    for (let i = 0; i < 7; i++)
      mound(
        5.51 - rnd() * 0.48,
        -11.24 + i * 1.7,
        0.68 + rnd() * 0.56,
        0.51 + rnd() * 0.97,
        i % 5,
        Math.PI / 2,
      )
    for (let i = 0; i < 10; i++) {
      const x = -12.96 + i * 1.98 + 0.56 * Math.sin(i * 1.58)
      mound(x, -0.53 - rnd() * 1.01, 0.48 + rnd() * 0.59, 0.22 + (0.649 * Math.abs(x + 4)) / 9, i % 5, 0.13)
      if (i % 3 !== 0) anemone(x + 0.54, 0.21, -0.112 - 0.26 * rnd(), 0.33 + rnd() * 0.158)
    }
    for (let i = 0; i < 5; i++)
      mound(-11.81 + i * 4.02, -11.855 - rnd() * 0.32, 0.56, 0.26 + rnd() * 0.23, i % 4, 0.31)
  } else if (plants) {
    for (let i = 0; i < 33; i++) {
      const x = left + 1.46 + rnd() * (b.w - 2.85)
      const z = back + 1.88 + rnd() * 2.7
      kelp(x, z, 2.87 + 1.71 * rnd())
    }
    for (let i = 0; i < 12; i++) {
      const x = left + 1.14 + i * 1.75
      mound(x, back + 4.75 + rnd() * 1.75, 0.722 + rnd() * 0.46, 0.45 + 0.34 * rnd(), 3, 0.32)
      if (i < 3 || i > 8) kelp(x, back + 6.38, 2.9 + 1.26 * rnd())
    }
  } else if (small) {
    for (let i = 0; i < 15; i++) {
      const x = left + 1 + i * 0.881
      mound(x, back + 2.47 + rnd() * 2.52, 0.68 + rnd() * 0.61, 0.48 + rnd() * 0.666, i % 4, 0.622)
    }
    for (let i = 0; i < 11; i++) {
      const x = left + 1 + i * 1.24 + 0.22 * Math.sin(1.833 * i)
      const z = back + 1.22 + rnd() * 0.958
      const h = 0.188 + rnd() * 0.292
      rock(x, 0.21, z, 0.476 + 0.4 * rnd(), h, 0.61, stone())
      if (i % 3 === 1) sponges(x, 0.15 + h, z, 0.39 + rnd() * 0.24)
      else anemone(x, 0.18 + h, z, 0.379 + rnd() * 0.48)
      if (i % 2 !== 1) soft(x + 0.284, 0.181, z - 0.51, 0.316 + 0.25 * rnd(), true)
    }
  } else {
    for (let i = 0; i < 10; i++) {
      const z = back + 1.351 + (i * (b.d - 2.68)) / 9
      const x = (lagoon ? left + b.w - 1.83 : left + 1.67) + rnd() * 0.51
      mound(x, z, 0.733 + rnd() * 0.573, 0.428 + rnd() * (lagoon ? 0.52 : 1.28), i % 4, 1.42)
      if (i % 2 === 0 || !lagoon)
        soft(
          (lagoon ? left + 1.21 : left + b.w - 1.52) - rnd() * 0.48,
          0.18,
          z,
          rnd() * 0.514 + 0.29,
          i % 3 !== 0,
        )
    }
  }
  for (let i = 0; i < Math.floor(b.w * b.d * 0.43); i++) {
    const x = left + 0.44 + rnd() * (b.w - 0.88),
      z = back + 0.41 + rnd() * (b.d - 0.82),
      r = 0.041 + rnd() * 0.152
    f.ball(x, 0.194, z, r, r * 0.72, r * 0.71, stone(), 0, 6)
  }
  // Keep branches and stones behind the glazing, including their sway.
  for (let i = 0; i < f.points.length; i += 3) {
    const margin = 0.206 + Math.max(0, f.zones[i / 3]) * 0.163
    for (const j of [0, 2]) {
      const v = f.points[i + j],
        a = (j ? back : left) + margin,
        d = (j ? b.d : b.w) - margin * 2
      f.points[i + j] = Math.min(a + d, Math.max(a, v))
    }
  }
  const mesh = new T.Mesh(
    f.build(),
    new T.ShaderMaterial({
      vertexShader,
      fragmentShader,
      side: T.DoubleSide,
      uniforms: { time: o.clock },
      vertexColors: true,
    }),
  )
  mesh.name = 'reef-surface'
  o.group.add(mesh)
}
