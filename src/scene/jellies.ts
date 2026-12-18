import * as T from 'three'
import { Random } from '../core/localization'
import type { Block } from '../core/layout'
import type { Wildlife } from './swimming'
import { Form, tau, type V3 } from './seaForm'

const ink = `
  varying float kind;
  varying vec3 n;
  varying vec3 uvw;
  varying vec3 look;
  varying float light;
`
const vs =
  ink +
  `
 uniform float time;
 attribute float zone;
 void main(){
  float id=float(gl_InstanceID);
  float a=id*3.71+time*(1.8+.6*fract(.71*id));
  vec3 p=position;
  uvw=p;
  kind=zone;
  float wave=.5+.5*sin(a-p.y*.97);
  float pulse=wave*wave;
  float d=length(p.xz);
  p.xz*=1.-.195*pulse*smoothstep(.03,.45,d);
  p.y+=pulse*(.09-.27*d);
  p.x+=sin(a*.81+position.y*7.)*.07*max(0.,-p.y);
  p.z+=cos(a*.66+position.y*6.)*.08*max(0.,-p.y);
  p.x+=max(0.,-p.y)*.11*sin(time*.8+id);
  mat4 m=modelMatrix*instanceMatrix;
  vec4 world=m*vec4(p,1.);
  n=normalize(mat3(m)*normal);
  look=cameraPosition-world.xyz;
  light=.74+wave*.26;
  gl_Position=projectionMatrix*viewMatrix*world;
 }
`
const fs =
  ink +
  `
 uniform vec3 hue;
 void main(){
   vec3 eye=normalize(look),N=normalize(n);
   float rim=1.-abs(dot(eye,N));
   float xy=length(uvw.xz);
   float a=atan(uvw.x,uvw.z);
   float rib=pow(max(0.,cos(a*16.+.74*sin(xy*13.))),26.);
   float sheen=pow(max(0.,dot(reflect(-eye,N),normalize(vec3(.56,1.,.18)))),18.);
   float p=.108+.419*pow(rim,2.)+.152*rib+.076*xy;
   vec3 tone=hue+vec3(.34,.42,.47)*(pow(rim,3.)+rib*.6+sheen);
   #ifdef STAR
    vec2 cell=fract(vec2(a*3.8,uvw.y*13.)+vec2(sin(uvw.y*32.),.45*cos(a*19.)))-.5;
    float star=1.-smoothstep(.035,.176,length(cell));
    p+=star*.44;
    tone+=vec3(.4,.2,.1)*star;
   #endif
   if(kind>.5){
     tone=mix(tone,vec3(.79,.91,1.),kind>2.5?.43:.15);
     p=kind>3.5?.245:kind>2.5?.51:kind>1.5?.24+.18*rim:.19+.33*rim;
   }
   gl_FragColor=vec4(tone,p*light*(gl_FrontFacing?1.:.72));
   #include <colorspace_fragment>
 }
`
function medusa(stars: boolean, far: boolean) {
  const f = new Form()
  const m = far ? 24 : 48
  const cap = (u: number, v: number): V3 => {
    const a = tau * v,
      r = 0.505 * Math.sin(u * Math.PI * 0.557) * (1 + 0.019 * Math.sin(a * 16) * u)
    return [
      Math.sin(a) * r,
      0.329 * Math.cos(u * Math.PI * 0.537) + 0.019 * Math.sin(a * 16) * u ** 5,
      Math.cos(a) * r,
    ]
  }
  f.grid(far ? 7 : 13, m, cap, '#ffffff')
  const ring = Array.from({ length: m + 1 }, (_, i) => cap(1, i / m))
  f.tube(ring, 0.008, 0.008, '#ffffff', 3, 4)
  // Four looping structures inside the bell, oral arms underneath and a
  // separate fringe of fine threads. No planar billboard is used.
  for (let i = 0; i < 4; i++) {
    const phi = i * tau * 0.25
    const petal = Array.from({ length: 15 }, (_, j) => {
      const a = (tau * j) / 14,
        r = 0.156 + 0.098 * Math.cos(a)
      return [
        Math.sin(phi) * r + 0.072 * Math.sin(a) * Math.cos(phi),
        0.205 - 0.081 * Math.cos(a),
        Math.cos(phi) * r - 0.072 * Math.sin(a) * Math.sin(phi),
      ] as V3
    })
    f.tube(petal, 0.015, 0.012, '#ffffff', 3, 5)
    f.grid(
      far ? 12 : 24,
      far ? 2 : 4,
      (u, v) => {
        const a = phi + u * 3.9 + v * 0.69
        const y = 0.122 - (0.739 + 0.112 * Math.cos(phi)) * u
        const r = 0.06 + (0.087 + 0.061 * Math.sin(u * 48 + phi)) * Math.sin(Math.PI * u)
        const w = (v - 0.5) * (0.03 + 0.169 * Math.sin(u * Math.PI))
        return [
          Math.cos(a) * r + Math.sin(a) * w,
          y + Math.sin(u * 64 + v * 4) * 0.019,
          Math.sin(a) * r - Math.cos(a) * w,
        ]
      },
      '#ffffff',
      2,
      false,
    )
  }
  const count = far ? 9 : stars ? 25 : 18
  for (let i = 0; i < count; i++) {
    const phi = (tau * i) / count
    const line = Array.from({ length: far ? 7 : 14 }, (_, j) => {
      const u = j / (far ? 6 : 13),
        y = -0.029 - u * ((stars ? 1.21 : 0.325) + 0.21 * Math.sin(phi * 7))
      const r = 0.473 - 0.167 * u + 0.048 * Math.sin(u * 14 + phi * 7) * u
      return [Math.cos(phi) * r + 0.041 * u * Math.sin(9 * u + phi), y, Math.sin(phi) * r] as V3
    })
    f.tube(line, stars ? 0.0052 : 0.0041, 0.0012, '#ffffff', 4, 3)
  }
  return f.build()
}
export function medusae(o: Wildlife, tank: Block, seed: number) {
  const tiny = tank.w < 3,
    stars = tank.habitat === 'stars',
    pink = tank.habitat === 'pink'
  const hue = stars ? '#eda9ff' : pink ? '#ff739a' : '#75deff'
  const id = stars ? '7-stars' : pink ? '7-moon' : '6-moon'
  const mat = new T.ShaderMaterial({
    uniforms: { time: o.clock, hue: { value: new T.Color(hue) } },
    defines: stars ? { STAR: 1 } : {},
    vertexShader: vs,
    fragmentShader: fs,
    side: T.DoubleSide,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  mat.forceSinglePass = true
  const count = tiny ? 8 : stars ? 13 : 19
  const school = new T.InstancedMesh(medusa(stars, tiny), mat, count)
  school.instanceMatrix.setUsage(T.DynamicDrawUsage)
  school.renderOrder = 3
  school.boundingSphere = new T.Sphere(new T.Vector3(tank.x, 2.57, tank.z), tank.w * 0.5 + 3.3)
  o.group.add(school)
  const rng = new Random(seed + 7777)
  const m = new T.Matrix4(),
    turn = new T.Euler(),
    s = new T.Vector3()
  const list = Array.from({ length: count }, (_, i) => {
    const phase = i * 2.39996
    const scale = tiny ? 0.255 + rng.next() * 0.21 : i < 4 ? 0.863 : 0.375 + 0.355 * rng.next()
    const depth = (0.16 + 0.82 * rng.next()) * (tank.w * 0.5 - 0.7 * scale - 0.11)
    const h = tiny ? 2.96 : 3.73
    const bottom = 0.45 + (stars ? 1.02 : 0.52) * scale
    const y = bottom + 0.32 + ((i + 0.17) / count) * (h - bottom - 0.55)
    const target = { id, at: new T.Vector3(), radius: scale * 0.485 }
    if (!tiny) o.targets.push(target)
    return { phase, rate: rng.next() * 0.062, scale, depth, y, target }
  })
  o.ticks.push((t) => {
    for (let i = 0; i < list.length; i++) {
      const { phase, rate, scale, depth, y, target } = list[i]
      const a = phase + t * (0.033 + rate)
      const beat = phase * 1.549 + t * (1.8 + 0.6 * ((0.71 * i) % 1))
      const h = y + 0.217 * Math.sin(a * 3.1) + scale * 0.053 * Math.sin(beat - 0.43)
      target.at.set(tank.x + depth * Math.cos(a), h, tank.z + depth * Math.sin(a))
      turn.set(0.29 * Math.sin(a * 2.6), a, 0.283 * Math.cos(phase + t * 0.437), 'YZX')
      m.makeRotationFromEuler(turn).scale(s.setScalar(scale)).setPosition(target.at)
      school.setMatrixAt(i, m)
    }
    school.instanceMatrix.needsUpdate = true
  })
}
