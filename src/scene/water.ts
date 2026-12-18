import * as T from 'three'
import { lightFall, lightCenter } from './lightfall'
import type { Build } from './build'
import type { Finishes } from './finishes'

// The two bowls live on the ground floor, including when viewed from
// the balconies. Geometry is local to the basin's parent transform.
export const westGarden = {
  sculpture: lightCenter,
  bowls: [
    { x: -19.7, z: -3.57, scale: 1 },
    { x: -19.7, z: 4.17, scale: 1 },
  ],
}
type Bowl = (typeof westGarden)['bowls'][number]
type Clock = { value: number }
const arcCount = 9
const waterLevel = 0.546

// Project the local cubemap used by the shop windows through a moving
// surface normal. The grid below the water is refracted, not mirrored.
const wetVertex = /* glsl */ `
  attribute vec3 basin;
  varying vec3 vBasin, vWorld;
  void main(){
    vBasin=basin;
    vWorld=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
  }`
const wetSurface = /* glsl */ `
  varying vec3 vBasin, vWorld;
  uniform float seconds;
  uniform samplerCube lastHall, nowHall;
  uniform sampler2D floorView;
  uniform mat4 floorProjection;
  uniform float planar;
  uniform vec2 column;
  #ifndef LIGHT_FALL
    uniform vec3 bowlFeet[2];
  #endif
  uniform vec3 lastCenter,nowCenter;
  uniform float hasHall,hallBlend;
  const float tau=6.28318531;
  float square(float x){return x*x;}
  vec3 bounce(vec3 R,vec3 center){
    vec3 v=vWorld-center;
    return R*14.+(v-dot(R,v)*R)*.63;
  }
  void main(){
    float t=seconds;
    bool raised=vBasin.z>0.;
    float rim=length(vBasin.xy);
    vec2 p=vWorld.xz;
    vec2 w=vec2(dot(p,vec2(5.8,8.4)),dot(p,vec2(11.4,-4.2)));
    vec2 drift=sin(w+vec2(t*1.52,-t*1.2))+.68*sin(w.yx*1.68+vec2(-2.4,2.1)*t);
    vec2 small=p*22.+drift*.79;
    vec2 ripple=sin(small+vec2(.738,-1.23)*t)*cos(small.yx*.79-t*1.49);
    vec2 slope=drift*.021+ripple*.037;
    float foam=0.;
    float lamp=0.;
    if(raised){
      // The nearest landing point in a repeated sector of the fountain.
      float a=atan(vBasin.y,vBasin.x+.00001);
      float sector=tau/float(${arcCount});
      float theta=sector*floor((a-.23)/sector+.5);
      vec2 rad=vec2(cos(theta),sin(theta));
      vec2 end=rad*.268+vec2(-rad.y,rad.x)*.063;
      vec2 delta=(vBasin.xy-end)*vBasin.z;
      float d=length(delta);
      float impact=exp(-d*4.3);
      float edge=sin(d*56.-t*10.6+ripple.y*.94);
      slope+=delta/max(d,.01)*impact*(.19*edge+.085);
      foam=impact*(.59+.35*edge+.47*ripple.x);
      vec2 socket=vBasin.xy-.757*rad;
      lamp=exp(-dot(socket,socket)*220.);
    }
    #ifdef LIGHT_FALL
      vec2 offset=p-column;
      float r=length(offset);
      float d=max(0.,r-1.82);
      float wave=cos(23.*d-4.6*t+.39*ripple.y);
      slope+=offset/max(r,.01)*(.073*wave*exp(-d*1.9));
      float spill=exp(-10.*d)*(.87+.17*sin(t*4.+p.x+p.y));
    #endif
    float fade=1.-smoothstep(.035,.184,length(fwidth(p)));
    slope*=fade*(raised?1.18:.72);
    vec3 N=normalize(vec3(slope.x,1.,slope.y));
    vec3 V=normalize(cameraPosition-vWorld);
    vec3 R=reflect(-V,N);
    float fresnel=pow(1.-clamp(dot(N,V),0.,1.),3.8);
    vec3 fallback=mix(vec3(.31,.28,.19),vec3(.87,.96,1.),smoothstep(-.2,.75,R.y));
    vec3 room=fallback;
    if(hasHall>.5){
      vec3 a=textureLod(lastHall,bounce(R,lastCenter),.94).rgb;
      vec3 b=textureLod(nowHall,bounce(R,nowCenter),.94).rgb;
      room=mix(a,b,hallBlend);
    }
    // At the base of the pool the water and paving differ by only 15 mm.
    // Project onto local XY of the floor mirror. Keep the high bowls and
    // views through an upper floor on the independent cubemap.
    if(!raised && planar>.5) {
      vec4 clip=floorProjection*vec4(p.x,-p.y,0.,1.);
      vec2 uv=clip.xy/max(clip.w,.0001)+slope*vec2(.107,.281);
      vec2 edge=min(uv,1.-uv);
      float blend=smoothstep(.004,.031,min(edge.x,edge.y));
      vec3 reflected=texture2D(floorView,clamp(uv,.002,.998)).rgb;
      room=mix(room,min(reflected,vec3(2.33)),.92*blend);
    }
    vec2 tile=(p+slope*.31+drift*.009-V.xz*.093)*6.3;
    vec2 grout=abs(fract(tile)-.5);
    float seam=smoothstep(.431,.50,max(grout.x,grout.y))*(1.-smoothstep(.02,.12,length(fwidth(p))));
    vec2 cell=floor(tile);
    float pigment=.85+.24*fract(sin(dot(cell,vec2(73.3,119.5)))*9854.2);
    vec3 stone=raised?vec3(.069,.331,.349):vec3(.057,.208,.203);
    float caustic=1.-smoothstep(.0,.19,abs(ripple.x+.67*ripple.y+.15*drift.x));
    stone*=pigment+.12*drift.y+.24*caustic*fade-.16*seam;
    stone+=vec3(.52,.91,.82)*(lamp*.67+foam*.847);
    stone*=1.-.47*smoothstep(.89,1.,rim);
    if(!raised) {
      #ifndef LIGHT_FALL
        float rimA=length(p-bowlFeet[0].xy)-bowlFeet[0].z;
        float rimB=length(p-bowlFeet[1].xy)-bowlFeet[1].z;
        float skirt=min(min(rimA,rimB),length(p-column)-1.45);
        float contact=1.-smoothstep(.015,.435,skirt+.025*drift.x);
        stone*=1.-.48*contact;
        stone+=vec3(.29,.16,.04)*exp(-8.*max(0.,skirt-.032))*(.85+.15*drift.y);
      #endif
      // Only the base pool on this floor has a planter at the landing.
      if(vWorld.y>0.) {
        vec2 fromStep=abs(p-vec2(-13.,-4.534))-vec2(2.599,1.586);
        stone*=1.-.5*(1.-smoothstep(0.,.51,length(max(fromStep,0.))));
      }
    }
    float localReflection=raised?0.:planar;
    vec3 color=mix(stone,room*vec3(.753,.927,1.),.16+.518*fresnel+localReflection*.134);
    #ifdef LIGHT_FALL
      // Light from the column base and short moving caustics in the pool.
      color+=vec3(.87,.76,.49)*spill+vec3(.07,.206,.25)*(.52+.36*wave+.12*ripple.x)*exp(-.83*d);
    #endif
    float glint=pow(max(0.,dot(R,normalize(vec3(-.46,.84,.39)))),132.);
    float line=square(abs(R.y)-.56);
    color+=vec3(1.,.926,.798)*(.105*exp(-line*820.)+glint*.78);
    if(raised)color+=vec3(.68,.87,.76)*(.26*foam+.69*lamp+.12*exp(-square(1.-rim)*1807.));
    gl_FragColor=vec4(color,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`

function water(b: Build, bowls: Bowl[], surfaces: Finishes, clock: Clock, mirror?: T.Mesh) {
  const pos: number[] = [],
    basin: number[] = [],
    indices: number[] = []
  const add = (x: number, y: number, z: number, rx: number, rz: number, pool: boolean) => {
    const start = pos.length / 3
    pos.push(x, y, z)
    basin.push(0, 0, pool ? rx : 0)
    const n = 96
    for (let i = 0; i < n; i++) {
      const a = (2 * Math.PI * i) / n
      pos.push(x + rx * Math.cos(a), y, z + rz * Math.sin(a))
      basin.push(Math.cos(a), Math.sin(a), pool ? rx : 0)
      indices.push(start, start + 1 + ((i + 1) % n), start + 1 + i)
    }
  }
  add(-16, 0.046, 0, 10.11, 7.94, false)
  for (const { x, z, scale } of bowls) add(x, waterLevel, z, scale * 2.467, scale * 2.467, true)
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geometry.setAttribute('basin', new T.Float32BufferAttribute(basin, 3))
  geometry.setIndex(indices)
  const mat = new T.ShaderMaterial({
    defines: bowls.length ? {} : { LIGHT_FALL: 1 },
    uniforms: {
      ...surfaces.reflections,
      bowlFeet: { value: bowls.map(({ x, z, scale }) => new T.Vector3(x, z, 2.68 * scale)) },
      floorView: { value: null },
      floorProjection: { value: new T.Matrix4() },
      planar: { value: 0 },
      seconds: clock,
      column: { value: new T.Vector2(lightCenter.x, lightCenter.z) },
    },
    vertexShader: wetVertex,
    fragmentShader: wetSurface,
  })
  const surface = new T.Mesh(geometry, mat)
  surface.name = 'West water'
  if (mirror) bindPoolReflection(surface, mirror)
  b.group.add(surface)
}

// Share the existing 512 by 288 paving pass. Draw the water after the
// mirror and before rail glass, retaining the depth of an opaque surface.
function bindPoolReflection(surface: T.Mesh<T.BufferGeometry, T.ShaderMaterial>, mirror: T.Mesh) {
  const { uniforms } = surface.material
  const reflected = (mirror.material as T.ShaderMaterial).uniforms
  uniforms.floorProjection.value = reflected.textureMatrix.value
  surface.material.transparent = true
  surface.material.blending = T.NoBlending
  surface.renderOrder = mirror.renderOrder + 1
  surface.onBeforeRender = (renderer) => {
    // Never sample the mirror during its own pass, including on the first
    // frame after switching floors or restoring reflections.
    const main = renderer.getRenderTarget() === null && mirror.visible
    uniforms.floorView.value = main ? reflected.tDiffuse.value : null
    uniforms.planar.value = main ? 1 : 0
  }
}

// Water leaves fixed brass nozzles. Each parcel follows a parabola and
// samples pump pressure at launch, so a pulse travels along the jet.
const jetVertex = /* glsl */ `
 attribute vec4 course;
 attribute vec3 section;
 uniform float seconds;
 varying vec3 vN,vRay;
 varying vec2 vST;
 const float tau=6.28318531;
 void main(){
   vec2 radial=course.xy;
   vec2 tangent=vec2(-radial.y,radial.x);
   float u=course.z;
   float phase=course.w;
   float scale=section.z;
   vec2 start=radial*(1.868*scale);
   vec2 end=scale*(radial*.661+tangent*.155);
   float h0=scale*(1.13+.281*sin(3.*phase));
   float launch=seconds-u*sqrt(8.*h0/9.81);
   float h=h0*(.94+.158*sin(2.52*launch+phase)+.08*sin(3.94*launch-phase));
   float width=(.022+.006*sin(phase*4.6)+.003*sin(19.*launch+5.*phase))*(.85+u*.41)*sqrt(scale);
   vec2 xz=mix(start,end,u)+.009*u*vec2(cos(42.*launch+phase),sin(19.*launch-phase));
   vec3 p=position+vec3(xz.x,.037*(1.-u)+4.*h*u*(1.-u),xz.y);
   vec3 dir=normalize(vec3(end.x-start.x,4.*h*(1.-2.*u)-.037,end.y-start.y));
   vec3 ax=normalize(cross(dir,vec3(0.,1.,0.)));
   vec3 n=ax*section.x+cross(dir,ax)*section.y;
   p+=n*width;
   vRay=cameraPosition-(modelMatrix*vec4(p,1.)).xyz;
   vN=mat3(modelMatrix)*n;
   vST=vec2(u,launch*24.+phase*4.);
   gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }`
const jetFragment = /* glsl */ `
 varying vec3 vN,vRay;
 varying vec2 vST;
 void main(){
   vec3 n=normalize(vN);
   float facing=abs(dot(n,normalize(vRay)));
   float edge=pow(max(0.,1.-facing),1.8);
   float beads=.5+.5*cos(vST.y*3.+2.*sin(vST.y));
   float sparkle=pow(max(0.,dot(reflect(-normalize(vRay),n),normalize(vec3(-.46,.83,.31)))),17.);
   float m=.36+.38*edge+.19*beads+.49*sparkle;
   vec3 color=mix(vec3(.135,.42,.48),vec3(1.,1.,.98),min(m,1.));
   gl_FragColor=vec4(color,.49+.38*edge+.12*beads);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
 }`
const sprayVertex = /* glsl */ `
  uniform float seconds;
  attribute vec4 seed;
  varying float vDrop;
  varying vec2 vQuad;
  void main(){
    float duration=seed.w;
    float u=fract(seconds/duration+seed.x);
    float t=u*duration;
    vec3 p=position+vec3(t*seed.y,4.905*t*(duration-t),t*seed.z);
    vec4 view=modelViewMatrix*vec4(p,1.);
    vDrop=(1.-u*u)*(.52+.42*seed.x);
    vQuad=uv;
    view.xy+=uv*vec2(.010,.016+.013*abs(1.-2.*u))*(.68+seed.x);
    gl_Position=projectionMatrix*view;
  }`
const sprayFragment = /* glsl */ `
  varying float vDrop;
  varying vec2 vQuad;
  void main(){
    gl_FragColor=vec4(.88,.99,1.,vDrop*(1.-smoothstep(.116,1.,dot(vQuad,vQuad))));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`

function streams(b: Build, bowls: Bowl[], clock: Clock) {
  const coords: number[] = [],
    course: number[] = [],
    section: number[] = [],
    top: number[] = []
  const drops: number[] = [],
    seed: number[] = [],
    quad: number[] = [],
    indices: number[] = []
  const sides = 7,
    steps = 34
  for (const { x, z, scale } of bowls) {
    for (let j = 0; j < arcCount; j++) {
      const a = (j * Math.PI * 2) / arcCount,
        c = Math.cos(a),
        s = Math.sin(a)
      const nozzle = x + c * 1.868 * scale,
        depth = z + s * 1.868 * scale
      b.tube(nozzle, waterLevel - 0.012, depth, 0.113, 0.049, '#a88854', 'brass')
      b.tube(nozzle, waterLevel + 0.017, depth, 0.081, 0.014, '#d7fff0', 'glow')
      b.tube(nozzle, waterLevel + 0.026, depth, 0.036, 0.027, '#9a6d46', 'brass')
      const start = coords.length / 3
      for (let k = 0; k <= steps; k++)
        for (let m = 0; m < sides; m++) {
          const angle = (m * Math.PI * 2) / sides
          coords.push(x, waterLevel, z)
          course.push(c, s, k / steps, a + z * 0.37)
          section.push(Math.cos(angle), Math.sin(angle), scale)
          const i = start + k * sides + m,
            next = start + k * sides + ((m + 1) % sides)
          if (k < steps) top.push(i, next, i + sides, next, next + sides, i + sides)
        }
      for (let i = 0; i < 29; i++) {
        const f = ((i + 1) * 0.61803398875 + j * 0.1321) % 1,
          q = 11.49 * i + j * 0.77
        const r = (0.25 + 0.64 * Math.abs(Math.cos(i * 4 + j))) * scale
        const start = drops.length / 3
        for (let k = 0; k < 4; k++) {
          drops.push(
            x + scale * (0.661 * c - 0.155 * s),
            waterLevel + 0.014,
            z + scale * (0.661 * s + 0.155 * c),
          )
          seed.push(f, r * Math.cos(q), r * Math.sin(q), 0.18 + 0.237 * f)
          quad.push(k % 2 === 0 ? -1 : 1, k < 2 ? -1 : 1)
        }
        indices.push(start, start + 1, start + 2, start + 2, start + 1, start + 3)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
  geo.setAttribute('course', new T.Float32BufferAttribute(course, 4))
  geo.setAttribute('section', new T.Float32BufferAttribute(section, 3))
  geo.setIndex(top)
  const mist = new T.BufferGeometry()
  mist.setAttribute('position', new T.Float32BufferAttribute(drops, 3))
  mist.setAttribute('seed', new T.Float32BufferAttribute(seed, 4))
  mist.setAttribute('uv', new T.Float32BufferAttribute(quad, 2))
  mist.setIndex(indices)
  for (const [geometry, vertexShader, fragmentShader, extent] of [
    [geo, jetVertex, jetFragment, 2.7],
    [mist, sprayVertex, sprayFragment, 0.7],
  ] as const) {
    const material = new T.ShaderMaterial({
      uniforms: { seconds: clock },
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
    })
    geometry.computeBoundingSphere()
    geometry.boundingSphere!.radius += extent
    const mesh = new T.Mesh(geometry, material)
    mesh.name = geometry === mist ? 'Fountain drops' : 'Fountain arcs'
    b.group.add(mesh)
  }
}

export function fountain(b: Build, surfaces: Finishes, clock: Clock, underground = false, mirror?: T.Mesh) {
  const { sculpture, bowls } = westGarden
  water(b, underground ? [] : bowls, surfaces, clock, mirror)
  if (underground) return lightFall(b, clock)
  streams(b, bowls, clock)
  for (const { x, z, scale } of bowls) {
    b.tube(x, 0.092, z, 2.58 * scale, 0.135, '#6c5541', 'brass')
    b.tube(x, 0.153, z, 2.66 * scale, 0.029, '#ffe9ba', 'glow')
    b.tube(x, 0.293, z, 2.685 * scale, 0.249, '#b99873', 'travertine')
    b.tube(x, 0.403, z, 2.712 * scale, 0.054, '#cba269', 'brass')
    b.tube(x, 0.453, z, 2.727 * scale, 0.04, '#fff2ca', 'glow')
    b.tube(x, 0.489, z, 2.739 * scale, 0.055, '#f3ebd8', 'marble')
    b.form('ring', x, 0.527, z, 5.48 * scale, 5.48 * scale, 2.75, '#f2e3c7', 'marble', 0, Math.PI / 2)
    b.form('ring', x, 0.549, z, 5.13 * scale, 5.13 * scale, 1.01, '#be9554', 'brass', 0, Math.PI / 2)
  }
  const { x, z } = sculpture
  // A dark plinth and a fine illuminated rim anchor the kinetic-looking
  // bronze loops.
  for (const [y, r, h, color, finish] of [
    [0.196, 1.46, 0.36, '#484441', 'lacquer'],
    [0.35, 1.48, 0.082, '#ca9656', 'brass'],
    [0.393, 1.404, 0.047, '#fff2be', 'glow'],
    [0.666, 1.288, 0.49, '#dbba93', 'onyx'],
    [0.903, 1.326, 0.057, '#a17b4b', 'brass'],
    [0.938, 1.295, 0.032, '#fff4c8', 'glow'],
    [0.993, 1.321, 0.076, '#544e4a', 'lacquer'],
  ] as const)
    b.tube(x, y, z, r, h, color, finish)
  for (let j = 0; j < 40; j++) {
    const a = (j * Math.PI) / 20
    b.tube(x + 1.272 * Math.cos(a), 0.65, z + 1.272 * Math.sin(a), 0.029, 0.46, '#ae814e', 'brass')
  }
  for (let j = 0; j < 4; j++) {
    // The highest loop fits below the 2F stringers at the same height
    // when seen from the ground, from the bridge and through its glass.
    const y = 2.53 + j * 0.55
    const w = 4.44 - 0.31 * j,
      d = 5.72 - 0.39 * j
    const ry = j * 0.82,
      rx = 0.54 + j * 0.19
    b.form('ring', x, y, z, w, d, 4.93, j % 2 ? '#c98147' : '#edbf70', 'brass', ry, rx, 1.06)
    b.form('ring', x, y, z, w * 1.028, d * 1.027, 1.69, '#fff1c7', 'glow', ry, rx, 1.06)
    if (j < 3) b.tube(x, 1.72 + j * 0.683, z, 0.063, 1.91, '#d99c57', 'brass')
  }
}
