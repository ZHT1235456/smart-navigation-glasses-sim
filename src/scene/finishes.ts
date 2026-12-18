import * as T from 'three'

export type Finish = 'marble' | 'oak' | 'travertine' | 'onyx' | 'lacquer' | 'brass' | 'satin' | 'glazing'
// Atlas tile, fraction reflected at normal incidence, blur mip level, tint.
const response: Record<Finish, [number, number, number, number]> = {
  marble: [0, 0.203, 1.57, 0.95],
  oak: [1, 0.136, 1.97, 0.92],
  travertine: [2, 0.115, 2.01, 0.82],
  onyx: [3, 0.169, 1.53, 0.98],
  lacquer: [4, 0.141, 1.25, 0],
  brass: [5, 0.438, 1.56, 0],
  satin: [5, 0.266, 2.34, 0],
  glazing: [6, 0.553, 0.67, 0],
}

const surfaceVertex = /* glsl */ `
  #include <project_vertex>
  mat4 instanceWorld = modelMatrix * instanceMatrix;
  vSurfacePos = (instanceWorld * vec4(transformed,1.)).xyz;
  // One metre means one metre even on a non-uniformly scaled shopfront.
  vec3 extent = vec3(length(instanceWorld[0].xyz),length(instanceWorld[1].xyz),length(instanceWorld[2].xyz));
  vPanel = position*extent;
  vPanelSize = extent;
  vLocalNormal = normal;
`
const surfaceVaryings = /* glsl */ `
  varying vec3 vSurfacePos;
  varying vec3 vPanel;
  varying vec3 vPanelSize;
  varying vec3 vLocalNormal;
`
const surfaceFragment = /* glsl */ `
  #include <color_fragment>
  vec3 axis = abs(vLocalNormal);
  vec2 plane = axis.y > .72 ? vPanel.xz : axis.z > axis.x ? vPanel.xy : vPanel.zy;
  float slot = polish.x;
  if(polish.w>0.) {
    float period = slot==1. ? 1.55 : slot==2. ? 2.21 : 3.13;
    vec2 uvPanel = plane / vec2(period,3.39) + vec2(.23,.41);
    vec2 uvTile = vec2(mod(slot,2.),floor(slot/2.));
    vec2 tile = 1.-abs(mod(uvPanel,2.)-1.);
    vec3 sampleColor = texture2D(stoneMap,uvTile*.5+.009+tile*.482).rgb;
    // Convert the photographed samples to tinted material albedos.
    if (slot==0.) sampleColor *= vec3(1.10,1.13,1.18);
    if (slot==1.) sampleColor *= vec3(2.06,2.65,3.72);
    if (slot==2.) sampleColor *= vec3(1.12,1.27,1.46);
    if (slot==3.) sampleColor = sampleColor*1.12 + vec3(.028,.023,.025);
    diffuseColor.rgb *= mix(vec3(1.),sampleColor,polish.w);
  }
  float vertical = 1.-smoothstep(.22,.88,axis.y);
  float edge = max(.0,.5*vPanelSize.y-abs(vPanel.y));
  // A softly grazing strip of cove light and a darker joint at the skirting.
  float wash = exp(-4.8*edge)*vertical*step(.57,vPanelSize.y);
  diffuseColor.rgb *= 1.-.106*wash;
  float above = max(0.,vPanelSize.y*.5-vPanel.y);
  float spacing = mod(plane.x+.86,1.72)-.86;
  float pool = exp(-spacing*spacing/(.081+.37*above*above)-1.62*above);
  float walls = vertical * step(1.28,vPanelSize.y) * (1.-step(5.5,slot));
  totalEmissiveRadiance += walls*(.08*wash+.28*pool)*vec3(1.,.78,.54);
`
const polishFragment = /* glsl */ `
  vec3 N = normalize(inverseTransformDirection(normal,viewMatrix));
  vec3 V = normalize(cameraPosition-vSurfacePos);
  vec3 R = reflect(-V,N);
  float cosView = clamp(dot(N,V),.0,1.);
  float grazing = pow(1.-cosView,3.5);
  float sharp = polish.z + 1.34*smoothstep(7.,21.,distance(vSurfacePos,cameraPosition));
  // Intersect an approximate ceiling and floor to keep reflected light runs
  // attached to the architecture as the player walks past a display.
  float limit = R.y>.01 ? (5.02-vSurfacePos.y)/R.y : -vSurfacePos.y/min(-.01,R.y);
  vec3 bounced = vSurfacePos + R*clamp(limit,.0,14.);
  // Keep a strictly positive component along the reflected ray. Projecting
  // onto a sphere centred on the fragment pinches long views at its centre.
  vec3 offset0 = vSurfacePos-lastCenter;
  vec3 offset1 = vSurfacePos-nowCenter;
  vec3 dir0 = R*10. + (offset0 - dot(offset0,R)*R)*.69;
  vec3 dir1 = R*10. + (offset1 - dot(offset1,R)*R)*.69;
  // Only the short crossfade needs both probes. Probe baking itself
  // must not sample either cube.
  vec3 room = vec3(0.);
  if(hasHall>0.) {
    room=textureLod(nowHall,dir1,sharp).rgb;
    if(hallBlend<1.)room=mix(textureLod(lastHall,dir0,sharp).rgb,room,hallBlend);
  }
  // Ceiling washers are smaller than a probe pixel at full corridor length.
  // Integrate their bright cores analytically to avoid light shimmer.
  vec2 delta = abs(mod(bounced.xz + vec2(2.,1.8),vec2(4.,3.6))-vec2(2.,1.8));
  float glow = (.043+.053*sharp);
  float lobe = exp(-dot(delta,delta)/glow)*smoothstep(.075,.49,R.y);
  float ribbon = exp(-delta.y*delta.y/(.004+.011*sharp))*smoothstep(.19,.65,R.y);
  vec3 skyFill = mix(vec3(.219,.17,.128),vec3(.74,.697,.613),smoothstep(-.55,.87,R.y));
  vec3 reflected = mix(skyFill,room,hasHall);
  reflected += (lobe*1.64+ribbon*.41)*vec3(1.,.891,.68);
  // Narrow continuous grazing strokes from the glazed ceiling trays.
  float ray = abs(R.y-.388);
  float softbox = exp(-ray*ray*163.) + .4*exp(-pow(abs(R.y-.61)*19.,2.));
  reflected += vec3(.31,.23,.164)*softbox*vertical;
  float metallic = 1.-step(.1,abs(slot-5.));
  vec3 metalTint = .24+diffuseColor.rgb*1.13;
  reflected *= mix(vec3(1.),metalTint,metallic);
  float fraction = min(.86,polish.y+(.27+metallic*.22)*grazing);
  // Clear shop windows show displays at normal incidence and become more
  // reflective when looking almost parallel to the glass.
  if(slot>5.5){
    outgoingLight = mix(vec3(.58,.67,.71),reflected,.925+.064*grazing);
    diffuseColor.a = .179 + .429*grazing;
  } else {
    outgoingLight = mix(outgoingLight,reflected,fraction);
    outgoingLight += metallic*vec3(.068,.038,.014);
    if(slot==5. && polish.z>2.){
      // Directional polishing leaves long vertical highlights on the
      // doors and short scratches at grazing angles. Filter subpixel lines.
      float a=plane.x*621.;
      float stroke=sin(a+sin(a*.27))+cos(1.83*a+.73*sin(a*.41));
      float striae=stroke*(1.-smoothstep(.39,4.9,fwidth(a)));
      float stripe=sin(plane.x*3.827+plane.y*.36);
      float panel=sin(plane.x*11.6-plane.y*.11);
      outgoingLight *= .96+.13*stripe+.067*panel+.065*striae;
      outgoingLight += (.102+.094*panel)*vec3(.835,.912,1.);
    }
    outgoingLight *= 1.-.128*walls*smoothstep(.0,1.7,above);
    outgoingLight += wash*walls*.057*vec3(1.,.76,.52);
  }
  #include <opaque_fragment>
`

function probeTarget() {
  return new T.WebGLCubeRenderTarget(256, {
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
    depthBuffer: true,
  })
}

/** One local probe per active view. Capture a single side per frame and swap
 * only complete cubes. Mirrors, avatars and the AR trail never feed back into
 * this static architecture capture. All bays share the two small targets. */
export class Finishes {
  private targets = [probeTarget(), probeTarget()]
  private camera = new T.CubeCamera(0.11, 143, this.targets[0])
  private live = -1
  private face = -1
  private updated = 0
  private stone: T.Texture
  readonly gallery: T.Texture[]
  readonly exterior: T.Texture
  readonly balconies: T.Texture
  readonly ready: Promise<void>
  private loaded = false
  private uniforms = {
    lastHall: { value: null as T.CubeTexture | null },
    nowHall: { value: null as T.CubeTexture | null },
    lastCenter: { value: new T.Vector3() },
    nowCenter: { value: new T.Vector3() },
    hasHall: { value: 0 },
    hallBlend: { value: 1 },
  }
  constructor(refresh: () => void, baking = false) {
    const loader = new T.TextureLoader()
    const pending: Promise<void>[] = []
    const read = (file: string) => {
      let tex!: T.Texture
      pending.push(
        new Promise<void>((resolve, reject) => {
          tex = loader.load(
            '/finishes/' + file + (file === 'balconies' ? '.webp' : '.png'),
            () => resolve(),
            undefined,
            reject,
          )
        }),
      )
      tex.colorSpace = T.SRGBColorSpace
      tex.anisotropy = 4
      tex.userData.shared = true
      return tex
    }
    this.gallery = [read('gallery'), read('collection')]
    this.exterior = read('daylight')
    this.balconies = baking ? new T.Texture() : read('balconies')
    this.stone = read('surfaces')
    this.stone.flipY = false
    this.ready = Promise.all(pending).then(() => {
      this.loaded = true
      refresh()
    })
  }

  // Shared uniforms let the shallow pools use the active probe without
  // allocating extra cameras or capturing another set of cube faces.
  get reflections() {
    return this.uniforms
  }

  finish(kind: Finish) {
    const material = new T.MeshPhongMaterial({
      transparent: kind === 'glazing',
      depthWrite: kind !== 'glazing',
      shininess: kind === 'brass' ? 70 : 40,
      specular: kind === 'brass' ? 0x9d8061 : 0x3d3530,
    })
    const data = new T.Vector4(...response[kind])
    material.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.uniforms, { stoneMap: { value: this.stone }, polish: { value: data } })
      s.vertexShader = surfaceVaryings + s.vertexShader.replace('#include <project_vertex>', surfaceVertex)
      s.fragmentShader =
        surfaceVaryings +
        `
        uniform samplerCube lastHall, nowHall;
        uniform sampler2D stoneMap;
        uniform vec3 lastCenter, nowCenter;
        uniform float hasHall, hallBlend;
        uniform vec4 polish;
      ` +
        s.fragmentShader
          .replace('#include <color_fragment>', surfaceFragment)
          .replace('#include <opaque_fragment>', polishFragment)
    }
    return material
  }

  reset() {
    this.live = -1
    this.face = -1
    this.uniforms.nowHall.value = this.uniforms.lastHall.value = null
    this.uniforms.hasHall.value = 0
    this.uniforms.hallBlend.value = 1
  }

  update(renderer: T.WebGLRenderer, scene: T.Scene, eye: T.Vector3, hide: (T.Object3D | undefined)[]) {
    if (!this.loaded) return false
    const u = this.uniforms
    if (u.hallBlend.value < 1) {
      u.hallBlend.value = Math.min(1, (performance.now() - this.updated) / 370)
      return true
    }
    if (this.face < 0) {
      if (this.live >= 0 && eye.distanceToSquared(u.nowCenter.value) < 3.75 ** 2) return false
      u.lastCenter.value.copy(u.nowCenter.value)
      u.lastHall.value = u.nowHall.value
      this.camera.position.copy(eye)
      this.camera.position.y = 2.07
      this.camera.coordinateSystem = renderer.coordinateSystem
      this.camera.updateCoordinateSystem()
      this.camera.updateMatrixWorld(true)
      this.face = 0
    }
    const next = this.live === 0 ? 1 : 0
    const target = this.targets[next]
    const enabled = hide.map((o) => !!o?.visible)
    const saved = renderer.getRenderTarget()
    const xr = renderer.xr.enabled
    const fade = u.hasHall.value
    try {
      renderer.xr.enabled = false
      u.hasHall.value = 0
      hide.forEach((o) => {
        if (o) o.visible = false
      })
      target.texture.mipmapsAutoUpdate = this.face === 5
      renderer.setRenderTarget(target, this.face)
      renderer.render(scene, this.camera.children[this.face] as T.Camera)
    } finally {
      renderer.setRenderTarget(saved)
      renderer.xr.enabled = xr
      hide.forEach((o, i) => {
        if (o) o.visible = enabled[i]
      })
      u.hasHall.value = fade
    }
    if (++this.face === 6) {
      u.nowHall.value = target.texture
      u.nowCenter.value.copy(this.camera.position)
      if (this.live === -1) {
        u.lastHall.value = u.nowHall.value
        u.lastCenter.value.copy(u.nowCenter.value)
      }
      u.hallBlend.value = this.live === -1 ? 1 : 0
      u.hasHall.value = 1
      this.updated = performance.now()
      this.live = next
      this.face = -1
    }
    return true
  }
  dispose() {
    this.targets.forEach((t) => t.dispose())
    this.gallery.forEach((t) => t.dispose())
    this.stone.dispose()
    this.exterior.dispose()
    this.balconies.dispose()
  }
}
