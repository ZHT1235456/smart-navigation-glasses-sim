import * as T from 'three'
import type { Block } from '../core/layout'
import { Random } from '../core/localization'
import type { Wildlife } from './swimming'
type Hue = { low: string; top: string }
const deep = { low: '#032456', top: '#10c9e6' }
function palette(a: Block): Hue {
  switch (a.habitat) {
    case 'kelp':
      return { low: '#042734', top: '#83dfa6' }
    case 'turtle':
      return { low: '#062953', top: '#23dcbf' }
    case 'reef':
      return { low: '#202663', top: '#24bff9' }
    case 'swirl':
      return { low: '#081747', top: '#47baff' }
    case 'moon':
      return { low: '#03072c', top: '#1270e0' }
    case 'pink':
      return { low: '#230a33', top: '#cd366f' }
    case 'stars':
      return { low: '#08052f', top: '#7530c3' }
    case 'lagoon':
      return { low: '#052459', top: '#1fc6d8' }
    default:
      return deep
  }
}
const common = `
 varying vec3 world;
 varying vec3 outNormal;
 varying vec2 coords;
 uniform float time;
 uniform vec3 surface;
 uniform vec3 bottom;
 uniform float height;
 float hash(vec2 p){
   vec3 v=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
   v+=dot(v,v.yzx+33.33);
   return fract((v.x+v.y)*v.z);
 }
 float noise(vec2 p){
   vec2 a=floor(p),f=fract(p); f=f*f*(3.-2.*f);
   return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+1.),f.x),f.y);
 }
 float ripple(vec2 p){
   float t=.53*time;
   vec2 u=p*1.46;
   u+=.64*sin(p.yx*1.92+t)+.33*cos(p.xy*2.36-t*.74);
   vec2 a=sin(u+sin(u.yx-t*.26));
   vec2 b=cos(u.yx*1.93-t*.82+sin(u*1.84+t));
   vec2 f=abs(a+b*.76);
   float edge=max(0.,1.-min(f.x,f.y)*1.61);
   return edge*edge*edge;
 }
 // A second, slower interference pattern breaks up long straight rays.
 float shafts(vec3 x){
   vec2 u=x.xz+vec2(x.y*.28,x.y*.135);
   float t=.144*time;
   float z=dot(u,vec2(.983,.68));
   float a=noise(vec2(z*.57,t));
   float b=noise(vec2(z*1.136+.12*sin(1.6*z+t),t*.63+3.));
   float c=noise(vec2(z*4.2,t*1.18));
   return pow(a*.42+b*.41+c*.17,3.);
 }
`
const vertexShader = `
 varying vec3 world;
 varying vec3 outNormal;
 varying vec2 coords;
 void main(){
    vec4 p=modelMatrix*vec4(position,1.);
    world=p.xyz;outNormal=mat3(modelMatrix)*normal;coords=uv;
    gl_Position=projectionMatrix*viewMatrix*p;
 }`
const output = `
    gl_FragColor=vec4(col,opacity);
    #include <colorspace_fragment>
 }`
const frag: Record<string, string> = {
  back: `
    float d=clamp(world.y/height,0.,1.);
    float glow=smoothstep(.1,.99,d);
    float sig=shafts(world);
    vec2 u=world.xz+vec2(23.);
    float cloud=noise(u*.125+time*.008);
    vec3 haze=mix(bottom,surface,(.038+glow*.32)*(.53+.36*cloud));
    col=haze+surface*(.21+.86*d)*sig;
    col+=vec3(.43,.91,1.)*pow(d,15.)*(.054+.73*sig);
    col+=vec3(.007,.063,.083)*noise(u*.45+d*3.);
    col+=surface*.033*ripple(u+world.y*vec2(.27,.42))*(.1+pow(d,3.));
 `,
  drum: `
    float d=clamp(world.y/height,0.,1.);
    float edge=.5+.5*cos(coords.x*31.416+time*.3);
    float glow=pow(d,2.8)*.65+pow(1.-d,5.)*.26;
    col=mix(bottom,surface,.016+glow*(.274+.215*edge)+shafts(world)*.139);
    col*=.89+.113*cos(coords.x*128.+d*.17);
 `,
  halo: `
    vec2 p=(coords-.5)*2.;
    float r=length(p);
    float angle=atan(p.x,p.y);
    float beam=pow(max(0.,sin(angle*6.)),8.);
    float rim=pow(r,9.);
    float bright=ripple(world.xz*1.7);
    float up=step(.5,world.y/height);
    float band=1.-smoothstep(.001,.017,abs(r-.834));
    col=bottom*.6+surface*(.038+.178*up+.42*rim+bright*.108+beam*rim*.21);
    col+=surface*(.096*beam+band*.42)*up;
    col+=vec3(.216,.24,.231)*pow(max(0.,sin(angle*16.)),24.)*band;
 `,
  ceiling: `
    vec2 p=world.xz*vec2(1.,2.16);
    float a=noise(p*.76+time*.106);
    float b=noise(p*3.3+a*1.63-time*.177);
    float fine=noise(p*8.7+b*1.7+time*.27);
    float water=ripple(p*.42);
    float detail=.51*a+.295*b+.195*fine;
    float glint=pow(max(0.,1.-abs(detail-.61)*4.),5.);
    float underside=max(0.,normalize(world-cameraPosition).y);
    float backLight=shafts(world);
    col=mix(bottom,surface,.15+.22*detail+.46*backLight);
    col+=vec3(.26,.73,.86)*(.109*water+.396*glint+.16*b)*(.75+underside*.51);
    col+=vec3(.57,.81,.8)*max(0.,detail-.63)*2.35;
 `,
  sand: `
    vec2 uv=world.xz;
    float grain=noise(uv*73.);
    float c=ripple(uv*1.6)+.38*ripple(uv*.85);
    float light=noise(uv*.74);
    float hill=sin(uv.x*5.2+uv.y*6.8+light*6.);
    col=vec3(.106,.254,.343)*(.37+light+.34*grain+.12*hill)+surface*c*.34;
 `,
  glass: `
    vec3 v=normalize(cameraPosition-world);
    float edge=pow(max(0.,1.-min(1.,abs(dot(v,normalize(outNormal))))),3.4);
    float ray=shafts(world);
    float d=clamp(world.y/height,0.,1.);
    float glow=smoothstep(.56,1.,d);
    float line=pow(max(0.,cos((world.x+world.z)*1.18+.58*d+v.x*.85)),51.);
    col=mix(surface,vec3(.55,.91,1.),.11+edge*.52);
    opacity=.025+edge*.176+(glow+.14)*.341*ray+(.012+.046*edge)*line;
    opacity+=.067*pow(max(0.,cos((v.x+v.z)*3.22+d*.6+(world.z+world.x)*.15)),42.)*d;
 `,
  air: `
    float d=clamp(world.y/height,0.,1.);
    float ray=shafts(world);
    col=surface*.55+vec3(.46,.69,.71);
    opacity=ray*mix(.098,.26,d)*smoothstep(0.,.71,d);
 `,
  floor: `
   vec2 p=world.xz;
   vec2 tile=p*.776+35.;
   vec2 q=abs(fract(tile)-.5);
   vec2 sm=max(fwidth(tile),vec2(.0003));
   vec2 grout=smoothstep(.498-sm,.508+sm,q);
   float border=max(grout.x,grout.y);
   float grain=noise(p*66.);
   float swirls=noise(4.*p+noise(.94*p)*2.7);
   vec3 v=normalize(cameraPosition-world);
   col=vec3(.022,.041,.058)*(.75+.32*hash(floor(tile))+.16*grain+.069*swirls);
   col*=1.-.5*border;
   float c=ripple(p*1.56)*.35+.32*ripple(p*.89);
   float mid=.14+.86*pow(1.-abs(v.y),2.);
   #ifdef LOWER
    float pool=exp(-max(0.,p.y-1.)*.267)*smoothstep(-2.,1.,p.y)*(1.-smoothstep(9.,14.,abs(p.x+4.)));
    float arch=(1.-smoothstep(3.,4.,abs(p.x-10.)))*smoothstep(-18.,-12.,p.y)*(1.-smoothstep(1.,6.,p.y));
    float west=exp(-abs(p.x+15.)*.39)*(1.-smoothstep(6.,11.,abs(p.y+6.)));
    float bay=exp(-abs(p.x-21.)*.48)*(1.-smoothstep(6.,10.,abs(p.y+6.)));
    float back=exp(-abs(p.y+13.)*.48)*(1.-smoothstep(10.,20.,abs(p.x+3.)));
    float jelly=exp(-abs(length(p-vec2(-20.2,7.4))-3.05)*.69);
    vec3 shine=vec3(.007,.228,.382)*(pool+.92*arch+west*.61+bay*.84+.73*back)+vec3(.011,.071,.721)*jelly;
    col+=shine*(mid*(.64+swirls*.14)+.3*c);
    col+=vec3(.037,.478,.478)*arch*c;
   #else
    float grove=exp(-abs(p.y+7.8)*.38)*(1.-smoothstep(9.,13.,abs(p.x-2.4)));
    float turtle=exp(-abs(p.x+14.2)*.36)*(1.-smoothstep(7.,12.,abs(p.y+1.1)));
    float reef=exp(-abs(p.y-10.9)*.52)*(1.-smoothstep(5.,10.,abs(p.x+6.4)));
    float jelly=exp(-abs(length(p-vec2(-.68,4.23))-2.86)*.67);
    float purple=exp(-abs(length(p-vec2(-17.45,-14.9))-2.94)*.67);
    float silver=exp(-abs(length(p-vec2(18.34,-3.6))-3.72)*.72);
    vec3 shine=vec3(.065,.237,.098)*grove+vec3(.01,.168,.273)*turtle+vec3(.035,.065,.326)*(reef+silver);
    shine+=vec3(.341,.025,.126)*jelly+vec3(.154,.024,.365)*purple;
    col+=shine*(mid*(.67+swirls*.14)+.245*c);
   #endif
   col+=vec3(.064,.067,.081)*pow(mid,2.7);
   col=mix(col,vec3(.013,.044,.072),smoothstep(15.,51.,length(cameraPosition-world)));
 `,
}
type Part = 'back' | 'ceiling' | 'sand' | 'glass' | 'air' | 'floor' | 'drum' | 'halo'
export function material(o: Wildlife, part: Part, h: number, a?: Block, lower = false) {
  const hue = a ? palette(a) : deep,
    alpha = part === 'glass' || part === 'air'
  const fragmentShader = common + '\nvoid main(){ vec3 col=vec3(0.);float opacity=1.;\n' + frag[part] + output
  return new T.ShaderMaterial({
    uniforms: {
      time: o.clock,
      height: { value: h },
      surface: { value: new T.Color(hue.top) },
      bottom: { value: new T.Color(hue.low) },
    },
    defines: lower ? { LOWER: 1 } : {},
    vertexShader,
    fragmentShader,
    side: part === 'drum' ? T.BackSide : part === 'air' ? T.DoubleSide : T.FrontSide,
    transparent: alpha,
    depthWrite: !alpha,
  })
}
export function plane(
  group: T.Group,
  mat: T.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  face = 0,
  tilt = 0,
) {
  const obj = new T.Mesh(new T.PlaneGeometry(w, h), mat)
  obj.position.set(x, y, z)
  obj.rotation.set(tilt, face, 0, 'YXZ')
  if (mat.transparent) obj.renderOrder = 4
  group.add(obj)
  return obj
}
export function plankton(o: Wildlife, tank: Block, height: number, seed: number) {
  const rng = new Random(2741 + seed)
  const round = tank.type === 'drum'
  const count = Math.min(740, Math.floor(tank.w * tank.d * (round ? 7 : 4.3)))
  const positions = new Float32Array(count * 3),
    shifts = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    const r = 0.45 * Math.sqrt(rng.next()),
      phi = rng.next() * Math.PI * 2
    positions[3 * i] = tank.x + tank.w * (round ? r * Math.sin(phi) : (rng.next() - 0.5) * 0.947)
    positions[3 * i + 1] = rng.next()
    positions[3 * i + 2] = tank.z + tank.d * (round ? r * Math.cos(phi) : (rng.next() - 0.5) * 0.947)
    shifts[3 * i] = rng.next() * 90
    shifts[3 * i + 1] = 0.013 + 0.044 * rng.next()
    shifts[3 * i + 2] = rng.next()
  }
  const particles = new T.BufferGeometry()
  particles.setAttribute('position', new T.BufferAttribute(positions, 3))
  particles.setAttribute('shift', new T.BufferAttribute(shifts, 3))
  particles.boundingSphere = new T.Sphere(
    new T.Vector3(tank.x, height / 2, tank.z),
    0.5 * Math.hypot(height, tank.w, tank.d) + 0.4,
  )
  const mat = new T.ShaderMaterial({
    uniforms: { time: o.clock, h: { value: height - 0.6 } },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
     attribute vec3 shift;
     varying float alpha;
     uniform float h;
     uniform float time;
     void main(){
       float phi=shift.x+time*.81;
       vec3 p=vec3(position.x+sin(phi)*.052,.32+fract(position.y+time*shift.y)*h,position.z+.061*cos(.62*phi));
       vec4 v=modelViewMatrix*vec4(p,1.);
       gl_Position=projectionMatrix*v;
       float size=clamp((8.+17.*shift.z)/max(1.,-v.z),1.,7.);
       gl_PointSize=size;
       alpha=clamp(.19+.21*shift.z+.13*sin(phi*1.45),.06,.42)*smoothstep(.1,1.74,size);
     }`,
    fragmentShader: `
     varying float alpha;
     void main(){
       float r=length(gl_PointCoord-.5)*2.;
       float f=(1.-smoothstep(.26,1.,r))*(.48+.52*smoothstep(.01,.48,r));
       gl_FragColor=vec4(.62,.94,1.,alpha*f);
     }`,
  })
  const points = new T.Points(particles, mat)
  points.renderOrder = 2
  o.group.add(points)
}
