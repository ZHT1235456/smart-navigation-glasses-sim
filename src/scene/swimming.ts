import * as T from 'three'
import { sculpt, type Species } from './animals'
import { Random } from '../core/localization'
import { tau, type V3 } from './seaForm'

export type TimeValue = { value: number }
export type Target = { id: string; at: T.Vector3; radius: number }
export type OceanTick = (time: number) => void
export interface Wildlife {
  group: T.Group
  clock: TimeValue
  ticks: OceanTick[]
  targets: Target[]
}
export function wildlife(clock: TimeValue): Wildlife {
  return { group: new T.Group(), clock, ticks: [], targets: [] }
}
const kindIndex: Species[] = [
  'whale',
  'shark',
  'ray',
  'turtle',
  'silver',
  'amber',
  'dory',
  'clown',
  'butterfly',
]
const swimming = `
  uniform float time;
  attribute float zone;
  varying vec3 paint;
  varying vec3 local;
  varying vec3 normalW;
  varying vec3 pointW;
  varying float part;
  varying float variation;
  void main(){
   float idx=float(gl_InstanceID)+1.;
   float phase=idx*2.39996;
   vec3 p=position;
   vec3 n=normal;
   local=position;
   part=zone;
   variation=fract(idx*.754878);
   #if TYPE==2
    float outer=smoothstep(.055,.56,abs(p.z));
    float wave=time*2.15+phase-abs(p.z)*3.+p.x*2.6;
    p.y+=outer*(.19*sin(wave)+.027);
    n.z-=sign(p.z)*outer*.75*sin(wave)*n.y;
    p.z*=1.-.063*outer*abs(sin(wave));
    if(p.x<-.19)p.z+=(-p.x-.19)*sin(time*2.32+p.x*6.)*.135;
   #elif TYPE==3
    if(zone>3.5&&zone<4.5){
      float a=(time*2.16+phase+sign(position.z)*.22);
      if(p.x<-.23)a=a*1.32+3.;
      float r=max(0.,abs(p.z)-.163);
      float flap=.77*sin(a-r*1.6);
      p.z=sign(p.z)*(min(.163,abs(p.z))+r*cos(flap));
      p.y+=r*sin(flap);
      p.x+=r*.34*cos(a);
      n.z-=sign(p.z)*sin(flap)*n.y*.78;
    }
   #else
    float amplitude=TYPE==0?.101:TYPE==1?.109:.165;
    float freq=TYPE==0?2.25:TYPE==1?3.3:7.5+variation*2.;
    float a=time*freq+phase+position.x*6.4;
    float tail=clamp((.19-p.x)*1.43,0.,1.);
    float sway=amplitude*tail*tail;
    p.z+=sway*sin(a);
    p.z+=sin(time*freq+phase)*(.012+.017*p.x);
    p.x+=sway*.223*sin(a)*sin(a);
    n.x-=n.z*(sway*6.4*cos(a)-2.8*tail*amplitude*sin(a));
   #endif
   mat4 m=modelMatrix*instanceMatrix;
   pointW=(m*vec4(p,1.)).xyz;
   normalW=normalize(mat3(m)*n);
   paint=color;
   gl_Position=projectionMatrix*viewMatrix*vec4(pointW,1.);
  }
`
const pigment = `
 uniform float time;
 varying vec3 paint;
 varying vec3 local;
 varying vec3 normalW;
 varying vec3 pointW;
 varying float part;
 varying float variation;
 vec2 hash(vec2 p){
   vec2 q=fract(vec2(dot(p,vec2(.1031,.0563)),dot(p,vec2(.0813,.1743))));
   q+=dot(q,q.yx+33.33);
   return fract(vec2(q.x*q.y*5.31,q.x*q.x+q.y));
 }
 float spot(vec2 uv,float r){
   vec2 shift=(hash(floor(uv))-.5)*.47;
   float d=length(fract(uv)-.5+shift);
   return 1.-smoothstep(r*.7,r*1.24,d);
 }
 void main(){
  vec3 v=normalize(cameraPosition-pointW);
  vec3 n=normalize(normalW);
  n=dot(v,n)>0.?n:-n;
  vec3 ink=paint;
  vec3 p=local;
  float y=p.y;
  float x=p.x;
  if(part>.5&&part<2.5){
  #if TYPE==0
   float a=atan(p.z,p.y);
   float u=part<1.5?a*4.64:p.z*48.;
   vec2 uv=vec2(x*48.+.235*sin(u*3.14159),u+.28*sin(x*46.));
   float stripes=pow(max(0.,cos(x*131.+.42*sin(u*2.2))),29.);
   float w=spot(uv,.19)*.84+spot(uv*1.23+.59,.106)*.24+stripes*.083;
   float edge=part>1.5?.94:smoothstep(-.036,-.021,y+.004*sin(x*37.));
   ink=mix(vec3(.73,.82,.77),ink+vec3(.19,.28,.31)*w,edge);
  #elif TYPE==1
   if(part<1.5)ink=mix(vec3(.79,.87,.84),ink,smoothstep(-.031,-.017,y+.006*sin(x*18.)));
   float edge=smoothstep(.146,.161,abs(y))+smoothstep(.198,.224,abs(p.z));
   ink*=1.-.84*min(1.,edge);
  #elif TYPE==2
   float ribbon=abs(abs(p.z)-(.124+.05*cos(p.x*24.)));
   ink+=max(0.,n.y)*.23*(1.-smoothstep(.01,.042,ribbon))*smoothstep(-.055,.18,p.x);
   if(n.y<-.1)ink*=1.-.44*spot(p.xz*15.,.175);
  #elif TYPE==3
   ink*=.93+.07*sin(x*105.+sin(p.z*56.))+.11*sin(p.z*152.+cos(x*163.));
  #elif TYPE==4
   ink=mix(vec3(.18,.31,.42),ink,(1.-smoothstep(-.011,.088,y)));
   ink+=vec3(.25,.26,.21)*(1.-smoothstep(.002,.012,abs(y+.013-.013*sin(x*6.))));
  #elif TYPE==5
   ink=mix(ink,vec3(.95,.8,.44),smoothstep(.01,.06,-y));
   ink*=.86+.14*cos(p.x*43.+.92*sin(p.y*10.));
  #elif TYPE==6
   float k=length(vec2((x+.062)*1.45,y*3.7)+vec2(0.,-.112));
   if(k<.46&&k>.24||y>.112||x>.146&&x<.18&&y>-.103)ink=vec3(.008,.017,.046);
  #elif TYPE==7
   float edge=abs(x-.22+.054*y-.54*y*y);
   edge=min(edge,abs(x-.015+.057*sin(y*16.)));
   edge=min(edge,abs(x+.22-.018*sin(y*23.)));
   ink=mix(vec3(.019,.013,.021),ink,smoothstep(.042,.051,edge));
   ink=mix(vec3(.93,.92,.72),ink,smoothstep(.029,.034,edge));
  #elif TYPE==8
   float band=abs(x-.65*y-.26);
   if(band<.039||length(vec2(x+.115,y-.075))<.058)ink=vec3(.012,.019,.035);
   if(abs(x+.55*y-.042)<.076)ink=vec3(.98,.87,.59);
  #endif
  }
  if(TYPE==3&&(part>3.5))ink*=.78+.22*spot(vec2(p.x+p.y,p.z+p.y)*43.,.42);
  float sun=max(0.,dot(n,normalize(vec3(.43,1.,.28))));
  float flash=pow(max(0.,dot(n,normalize(v+vec3(.35,.82,.24)))),27.);
  float rim=pow(max(0.,1.-dot(n,v)),2.8);
  vec3 w=pointW;
  float c=sin(w.x*3.4+w.z*2.3+sin(w.z*6.31+time))+sin(w.z*4.6+w.y*6.35+sin(w.x*2.7-time*.76));
  float caustic=pow(max(0.,1.-abs(c)*.76),3.);
  vec3 colorOut=ink*(vec3(.43,.62,.79)+sun*vec3(.58,.75,.84)+caustic*vec3(.1,.52,.61)*sun);
  colorOut+=(.086+variation*.12)*vec3(.48,.9,1.)*(rim+flash);
  colorOut*=.87+.23*variation;
  float depth=length(cameraPosition-w);
  float fog=1.-exp(-.00086*depth*depth);
  colorOut=mix(colorOut,vec3(.011,.154,.245),min(fog,.89));
  gl_FragColor=vec4(colorOut,1.);
  #include <colorspace_fragment>
 }
`
export type Stroke = {
  x: number
  y: number
  z: number
  rx: number
  rz: number
  ry: number
  scale: number
  period: number
  phase: number
  axis: number
  tilt: number
  key?: string
  path?: (t: number, p: T.Vector3) => void
}
export function shoal(o: Wildlife, kind: Species, paths: Stroke[]) {
  const form = sculpt(kind)
  const mat = new T.ShaderMaterial({
    defines: { TYPE: kindIndex.indexOf(kind) },
    vertexColors: true,
    side: T.DoubleSide,
    uniforms: { time: o.clock },
    vertexShader: swimming,
    fragmentShader: pigment,
  })
  const school = new T.InstancedMesh(form, mat, paths.length)
  school.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const m = new T.Matrix4(),
    p = new T.Vector3(),
    ahead = new T.Vector3(),
    turn = new T.Euler()
  const targets = paths.map((k) => {
    if (!k.key) return
    const t = { at: new T.Vector3(), id: k.key, radius: k.scale * 0.235 }
    o.targets.push(t)
    return t
  })
  const solve = (k: Stroke, t: number, out: T.Vector3) => {
    if (k.path) {
      k.path(t, out)
      return
    }
    const u = k.phase + (t * tau) / k.period
    const across = k.rx * Math.cos(u),
      along = k.rz * Math.sin(u)
    out.set(
      k.x + across * Math.cos(k.axis) - along * Math.sin(k.axis),
      k.y + k.ry * Math.sin(u * 2 + k.tilt) + k.ry * 0.16 * Math.sin(t * 1.71 + k.phase),
      k.z + across * Math.sin(k.axis) + along * Math.cos(k.axis),
    )
  }
  o.ticks.push((t) => {
    for (let i = 0; i < paths.length; i++) {
      const k = paths[i]
      solve(k, t, p)
      solve(k, t + 0.052, ahead)
      ahead.sub(p)
      const yaw = -Math.atan2(ahead.z, ahead.x)
      const up = Math.atan2(ahead.y, Math.max(0.0001, Math.hypot(ahead.x, ahead.z)))
      const bank = 0.106 * Math.sin(t * 0.91 + k.phase) + 0.03 * Math.sin(t * 1.8 + k.tilt)
      turn.set(bank, yaw, up, 'YZX')
      const s = k.scale
      m.makeRotationFromEuler(turn)
        .scale(ahead.set(s, s, s))
        .setPosition(p)
      school.setMatrixAt(i, m)
      targets[i]?.at.copy(p)
    }
    school.instanceMatrix.needsUpdate = true
  })
  // Cull whole habitats, not a main character that moves between frames.
  const bounds = new T.Box3()
  for (const k of paths) {
    const size = Math.max(Math.abs(k.rx), Math.abs(k.rz)) + k.scale * 0.88
    if (k.path)
      for (let j = 0; j < 50; j++) {
        solve(k, (k.period * j) / 50, p)
        bounds.expandByPoint(p)
      }
    bounds.expandByPoint(new T.Vector3(k.x - size, k.y - k.ry - k.scale, k.z - size))
    bounds.expandByPoint(new T.Vector3(k.x + size, k.y + k.ry + k.scale, k.z + size))
  }
  school.boundingSphere = bounds.getBoundingSphere(new T.Sphere())
  o.group.add(school)
  return school
}
function orbit(
  center: V3,
  r: V3,
  size: number,
  period: number,
  angle: number,
  key?: string,
  axis = 0,
): Stroke {
  return {
    x: center[0],
    y: center[1],
    z: center[2],
    rx: r[0],
    ry: r[1],
    rz: r[2],
    scale: size,
    period,
    phase: angle,
    axis,
    tilt: angle * 2,
    key,
  }
}

// Keep the time-dependent phase in simulation units. Within one shoal the
// lead fish change pitch first. Followers drift a little in depth and lag
// the leading edge of the turn instead of describing a rigid ellipse.
export function animals(o: Wildlife, floor: number) {
  const rng = new Random(18321 + floor),
    rnd = () => rng.next()
  function group(
    kind: Species,
    n: number,
    c: V3,
    r: V3,
    size: number,
    period: number,
    phase: number,
    spread: number,
    key?: string,
    axis = 0,
  ) {
    const list: Stroke[] = []
    for (let i = 0; i < n; i++) {
      const w = (rnd() + rnd() + rnd() - 1.5) / 1.67
      const swell = 1 + (rnd() - 0.5) * 0.32
      const angle = phase + spread * (i / n - 0.5) + 0.29 * rnd()
      const h = c[1] + w * r[1] * 1.23
      const p = orbit(
        [c[0], h, c[2]],
        [r[0] * swell, r[1] * (0.21 + 0.29 * rnd()), r[2] * (0.8 + rnd() * 0.37)],
        size * (0.68 + 0.56 * rnd()),
        period * (1 + 0.006 * (rnd() - 0.5)),
        angle,
        key,
        axis,
      )
      p.tilt = angle * 1.87 + 0.405 * rnd()
      list.push(p)
    }
    shoal(o, kind, list)
  }
  if (floor === 6) {
    shoal(o, 'whale', [orbit([-4.1, 3.82, -5.94], [5.33, 0.69, 3.16], 8.62, -39, 1.64, '6-ocean')])
    shoal(o, 'ray', [
      orbit([-0.7, 5.62, -5.31], [4.56, 0.71, 2.94], 3.44, 26, 0.723),
      orbit([-10, 2.1, -5.64], [2.68, 0.51, 2.09], 2.19, -19, 0.836),
      orbit([17, 2.11, -6.2], [1.8, 0.56, 4.21], 2.57, 19, 0.06, '6-ray'),
      orbit([16.2, 3.08, -6], [1.5, 0.41, 3.65], 2.31, -23, 2.84, '6-ray'),
      orbit([9.8, 6.33, -6], [3.4, 0.36, 3.66], 3.07, 26, 2.36),
    ])
    shoal(o, 'shark', [
      orbit([10.4, 5.45, -6], [5.53, 0.26, 3.84], 3.22, -19, -1.46, '6-tunnel'),
      orbit([8.12, 4.85, -6.04], [0.74, 0.25, 4.52], 2.41, 21, 2.11, '6-tunnel'),
      orbit([14.37, 5.69, -5.97], [5.04, 0.26, 2.68], 2.92, 27, 1.264, '6-tunnel'),
      orbit([16.45, 2.32, -6.21], [1.56, 0.22, 4.52], 2.33, 21, 1.55),
      orbit([-0.42, 2.38, -6.83], [5.33, 0.49, 3.36], 2.85, 24, -0.9),
      orbit([-8.44, 5.5, -5.87], [4.21, 0.5, 3.44], 2.53, -24, 0.82),
    ])
    group('silver', 132, [-4, 3.52, -5.41], [7.37, 1.07, 3.08], 0.41, 26, 0.296, 2.91)
    group('amber', 18, [-8.8, 2.38, -3.52], [3.81, 0.83, 1.83], 0.38, -27, 2.217, 2.34)
    group('silver', 148, [-4, 2.45, -11.61], [7.04, 0.88, 0.724], 0.378, -27, -1.42, 4.21, '6-shoal')
    group('amber', 38, [-1.83, 1.36, -1.63], [5.25, 0.68, 0.96], 0.296, -23, 0.6, 3.52)
    group('dory', 16, [-10.2, 1.32, -2.02], [2.1, 0.55, 0.92], 0.423, 17, 0.6, 5.9)
    group('butterfly', 24, [-13.51, 1.61, -5.94], [0.72, 0.71, 3.68], 0.382, -18, 2.68, 5.84, '6-coral')
    group('dory', 14, [-12.34, 2.37, -5.21], [0.94, 0.84, 3.5], 0.4, 23, -1.21, 3.44)
    group('silver', 73, [15.78, 1.69, -6.38], [2.01, 0.79, 4.35], 0.3, 19, 1.5, 2.49)
    group('amber', 26, [5.78, 2.1, -6.29], [0.68, 0.85, 3.66], 0.27, -17, 2.32, 4.7)
    group('silver', 90, [11, 5.2, -6.38], [5.7, 0.335, 3.84], 0.289, -22, -1.61, 2.79)
  } else {
    shoal(o, 'turtle', [
      orbit([-18.42, 2.23, -1.33], [2.51, 0.43, 4.95], 1.73, 34, 0.023, '7-turtle'),
      orbit([-18.67, 1.38, -1.8], [1.44, 0.35, 3.15], 1.08, -26, 2.18, '7-turtle'),
      orbit([-18.34, 3.21, -0.66], [1.95, 0.47, 3.86], 1.47, -35, -0.701, '7-turtle'),
    ])
    group('silver', 76, [-18.84, 2.48, -1.24], [2.16, 1.05, 5.59], 0.25, -25, 1.26, 3.81)
    group('butterfly', 14, [-15.68, 1.54, -0.94], [0.68, 0.63, 3.93], 0.37, -18, 2.68, 4.84)
    group('dory', 12, [-17.19, 1.05, 1.63], [0.8, 0.43, 2.49], 0.35, 15, -1.21, 3.44)
    group('clown', 17, [-7.67, 1.35, 12.12], [2.28, 0.69, 0.65], 0.418, 22, 2.78, 6.12, '7-reef')
    group('clown', 13, [-3.76, 1.62, 13.87], [2.46, 0.83, 1.46], 0.301, -21, 1.13, 4.23, '7-reef')
    group('dory', 10, [-9.26, 2.32, 13.31], [2.23, 0.62, 1.47], 0.42, 16, 1.68, 6.12)
    group('butterfly', 12, [-5.41, 2.47, 13.78], [3.15, 0.56, 1.47], 0.355, -25, 1.22, 4.72)
    group('silver', 78, [2.3, 3.06, -12.21], [7.54, 1.33, 2.44], 0.369, 24, 1.52, 2.14)
    group('amber', 42, [2.18, 2.01, -10], [5.96, 1.08, 1.11], 0.46, -29, 1.01, 4.79, '7-forest')
    group('amber', 29, [2.7, 3.54, -12.72], [6.5, 0.89, 2.54], 0.346, 31, -1.93, 3.12, '7-forest')
    const swirl: Stroke[] = []
    for (let i = 0; i < 264; i++) {
      const y = 0.822 + 3.14 * rnd()
      const r = 1.06 + y * 0.356 + 0.67 * rnd()
      swirl.push(
        orbit(
          [18.34, y, -3.6],
          [r, 0.142, r * 0.968],
          0.311 + 0.16 * rnd(),
          (-14 + rnd() * 2) * Math.sqrt(r * 0.58),
          rnd() * tau,
          '7-swirl',
        ),
      )
    }
    shoal(o, 'silver', swirl)
  }
}
