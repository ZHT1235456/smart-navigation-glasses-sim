import * as T from 'three'
import { isSea } from '../core/ocean'
import { buildAquarium } from './aquarium'
import { focusLens, obstacles, picture } from './shutter'
import { buildFloor, buildCeiling } from './floor'
import { makeReflector, paving } from './architecture'
import { LiftInterior, Treads, escalatorPose } from './ride'
import { Crowd } from './crowd'
import { MachineView } from './machines'
import { arcades, ease, type ArcadeRound } from '../core/arcade'
import { Finishes } from './finishes'
import { GuideBody } from './guideBody'
import { BatchDetail, disposeTree } from './build'
import { paintPath } from './path'
import { clamp, portalsAt, dist, heading, wrap, type Pose, type Place } from '../core/mall'
import type { Simulator } from '../core/simulator'
import type { Route } from '../core/route'
import { loadModel, observe, signLocation, signHeight, type Scan } from '../vision/observe'

export class SceneView {
  renderer: T.WebGLRenderer
  private scene = new T.Scene()
  private eyes = new T.PerspectiveCamera(68, 1, 0.055, 176)
  private floor = -1
  private aquarium?: ReturnType<typeof buildAquarium>
  private opaque: T.Object3D[] = []
  private model?: T.Group
  private canopy?: T.Group
  private openings: T.Object3D[] = []
  private readonly sight = new T.Frustum()
  private readonly cameraClip = new T.Matrix4()
  private guide?: GuideBody
  private people?: Crowd
  private machines: MachineView[] = []
  private activeGame?: ArcadeRound
  private zoom = 0
  private lastTime = 0
  private cars: LiftInterior[] = []
  private treads = new Treads()
  private readonly waterTime = { value: 0 }
  private details = new BatchDetail()
  private crowdedAt = -1
  private mirror = makeReflector(this.details, (enabled) => this.people?.reflection(enabled))
  private finishes = new Finishes(() => this.refresh())
  private line?: T.Mesh
  private lastPath = ''
  private lastFrame = ''
  private obs: ResizeObserver
  private host: HTMLElement
  private dirty = true
  private gpu = true
  vertical = 0.069
  // Angular space on one side of the reticle before optical zoom.
  get halfView() {
    return Math.atan(this.eyes.aspect * Math.tan((this.eyes.fov * Math.PI) / 360))
  }
  get verticalFov() {
    return this.eyes.fov
  }
  constructor(canvas: HTMLCanvasElement, host: HTMLElement) {
    this.eyes.layers.enable(2)
    this.host = host
    const renderer = new T.WebGLRenderer({
      alpha: false,
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    })
    const gl = renderer.getContext(),
      debug = gl.getExtension('WEBGL_debug_renderer_info')
    this.gpu =
      !debug ||
      !/swiftshader|llvmpipe|microsoft basic render/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL))
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.gpu ? 1.55 : 1))
    renderer.setClearColor(0xd4e6f5)
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = T.PCFShadowMap
    renderer.shadowMap.autoUpdate = false
    // The cube probe and planar reflection render this same scene again
    // within one frame. All world transforms, including bones, are ready
    // before the first pass and stay valid until the next animation tick.
    this.scene.matrixWorldAutoUpdate = false
    this.renderer = renderer
    const sun = new T.DirectionalLight(0xfff2de, 1.76)
    sun.position.set(-40, 75, 23)
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    Object.assign(sun.shadow.camera, { left: -63, right: 63, top: 57, bottom: -57, near: 1, far: 170 })
    sun.shadow.normalBias = 0.038
    sun.shadow.bias = -0.00017
    sun.shadow.radius = 4
    this.scene.add(sun, new T.HemisphereLight(0xfffdfa, 0xe6dfe8, 1.93))
    const fill = new T.DirectionalLight(0xe5eaff, 0.67)
    fill.position.set(14, 20, -23)
    this.scene.add(fill)
    this.scene.fog = new T.FogExp2(0xf2ece0, 0.009)
    this.scene.add(this.mirror, this.treads.group)
    this.mirror.visible = this.gpu
    this.obs = new ResizeObserver(() => this.resize())
    this.obs.observe(host)
    this.resize()
  }
  resize() {
    const w = Math.max(1, this.host.clientWidth),
      h = Math.max(1, this.host.clientHeight)
    this.eyes.aspect = w / h
    this.eyes.fov = Math.max(66, Math.min(101, (2 * Math.atan(0.86 / this.eyes.aspect) * 180) / Math.PI))
    this.eyes.updateProjectionMatrix()
    this.renderer.setSize(w, h, false)
    this.mirror.forceUpdate = true
    this.dirty = true
  }
  reflect(on: boolean) {
    this.mirror.visible = on && this.gpu
    if (!this.mirror.visible) this.finishes.reset()
    this.dirty = true
  }
  refresh() {
    this.dirty = true
  }
  async ready() {
    await Promise.all([this.people?.ready, this.finishes.ready])
  }
  rotate(sim: Simulator, dx: number, dy: number) {
    const mag = sim.lens?.zoom ?? 1
    sim.yaw = wrap(sim.yaw + (dx * 0.0035) / mag)
    this.vertical = clamp(this.vertical - (dy * 0.0032) / mag, -1.085, 1.4)
  }
  private redrawPath(route: Route, f: number) {
    const key = route
      .slice(0, 12)
      .map((p) => [p.floor, p.x.toFixed(2), p.z.toFixed(2)].join(','))
      .join('|')
    if (key === this.lastPath) return
    this.lastPath = key
    if (this.line) disposeTree(this.line)
    if (route.length > 1) {
      this.line = paintPath(route, f)
      this.scene.add(this.line)
    } else this.line = undefined
    this.dirty = true
  }
  // True only for a newly drawn first-person scene. Read the WebGL canvas
  // in the same animation frame, before the compositor clears its buffer.
  render(sim: Simulator, route: Route = sim.route): boolean {
    const mag = sim.lens?.zoom ?? 1
    if (this.eyes.zoom !== mag) {
      this.eyes.zoom = mag
      this.eyes.updateProjectionMatrix()
      this.dirty = true
    }
    const trip = sim.lift?.crossing ? null : sim.transfer
    // Both lanes belong to the lower landing, including on a downward ride.
    const floor = trip ? Math.min(sim.truth.floor, trip.to.floor) : sim.truth.floor
    const ride = trip
      ? escalatorPose(trip.to, trip.to.floor > sim.truth.floor, 1 - trip.left / trip.total)
      : undefined
    if (this.floor !== floor) {
      if (floor > 1 || this.floor > 1) {
        this.mirror.geometry.dispose()
        this.mirror.geometry = paving(isSea(floor) ? 1 : floor, 124)
      }

      this.floor = floor
      this.mirror.forceUpdate = true
      if (this.model) disposeTree(this.model)
      if (this.canopy) disposeTree(this.canopy)
      for (const m of this.machines) m.dispose()
      this.machines = (arcades[floor] ?? []).map((machine) => new MachineView(machine))
      for (const m of this.machines) this.scene.add(m.group)
      this.activeGame = undefined
      this.zoom = 0
      this.finishes.reset()
      const sea = isSea(floor)
      this.aquarium = sea ? buildAquarium(floor, this.waterTime) : undefined
      this.opaque = this.aquarium ? obstacles(this.aquarium.model) : []
      this.treads.group.visible = !sea
      this.renderer.setClearColor(sea ? 0x091525 : 0xd4e6f5)
      this.scene.fog = sea ? new T.FogExp2(0x10283a, 0.023) : new T.FogExp2(0xf2ece0, 0.009)
      for (const light of this.scene.children) {
        if (light instanceof T.HemisphereLight) {
          light.color.set(sea ? 0xa6dbfd : 0xfffdfa)
          light.groundColor.set(sea ? 0x6b88aa : 0xe6dfe8)
          light.intensity = sea ? 1.36 : 1.93
        } else if (light instanceof T.DirectionalLight) {
          if (light.castShadow) {
            light.color.set(sea ? 0xfad4ae : 0xfff2de)
            light.intensity = sea ? 1.48 : 1.76
          } else {
            light.color.set(sea ? 0x74cfff : 0xe5eaff)
            light.intensity = sea ? 1.43 : 0.67
          }
        }
      }
      this.model = this.aquarium?.model ?? buildFloor(floor, this.finishes, this.waterTime, this.mirror)
      this.cars = portalsAt(floor)
        .filter((p) => p.kind === 'lift')
        .map((p) => new LiftInterior(p, floor))
      for (const car of this.cars) this.model.add(car.group)
      this.openings = this.model.children.filter((child) => child.userData.aperture)
      this.canopy = this.aquarium?.ceiling ?? buildCeiling(floor, this.finishes)
      this.scene.add(this.model, this.canopy)
      this.details.load(this.model, this.canopy)
      this.renderer.shadowMap.needsUpdate = true
      this.dirty = true
    }
    if (this.people?.floor !== floor || this.people?.density !== sim.settings.density) {
      this.people?.dispose()
      this.people = new Crowd(
        floor,
        () => {
          this.crowdedAt = -1
          this.refresh()
        },
        sim.settings.density,
      )
      this.crowdedAt = -1
      this.scene.add(this.people.group)
      this.dirty = true
    }
    for (const car of this.cars) car.update(sim)
    const eye = sim.eyes
    this.waterTime.value = sim.time
    if (sim.time !== this.lastTime) this.dirty = true
    if (this.aquarium) this.aquarium.animate(sim.time)
    else this.treads.update(floor, sim.time)
    const dt = clamp(sim.time - this.lastTime, 0, 0.1)
    this.lastTime = sim.time
    let yaw = sim.yaw,
      pitch = -0.067 + this.vertical
    if (sim.round) this.activeGame = sim.round
    if (this.activeGame) {
      this.zoom = clamp(this.zoom + ((sim.round ? 1 : -1) * dt) / 0.46, 0, 1)
      const machine = this.activeGame.machine
      const f = ease(this.zoom)
      eye.x += (machine.eye.x - eye.x) * f
      eye.z += (machine.eye.z - eye.z) * f
      eye.y += (1.704 - eye.y) * f
      yaw += wrap(machine.yaw - yaw) * f
      pitch += ((machine.kind === 'claw' ? -0.077 : -0.104) - pitch) * f
      if (!this.zoom && !sim.round) this.activeGame = undefined
      this.dirty = true
    }
    for (const m of this.machines) {
      m.update(sim.time, eye, this.activeGame)
      if (dist(eye, m.machine.center) < 19 && dt > 0) this.dirty = true
    }
    if (this.people && this.people.group.visible !== sim.settings.crowd) {
      this.people.group.visible = sim.settings.crowd
      this.dirty = true
    }
    if (
      this.people?.group.visible &&
      (sim.time - this.crowdedAt > (this.gpu ? 1 / 90 : 1 / 14) || sim.time < this.crowdedAt)
    ) {
      this.crowdedAt = sim.time
      this.people.update(
        sim.time,
        ride ?? eye,
        ride?.yaw ?? yaw,
        this.activeGame?.machine.space,
        Math.abs(ride?.pitch ?? pitch) < 0.55 && this.eyes.aspect <= 2.2,
        sim.escort.active && !trip && !this.activeGame ? sim.escort.pose : undefined,
        sim.passengers,
      )
      this.dirty = true
    }
    if (sim.escort.active && !trip && !this.activeGame && sim.escort.pose) {
      const suit = sim.escort.appearance(floor)
      if (this.guide?.suit !== suit) {
        this.guide?.dispose()
        this.guide = new GuideBody(suit)
        this.scene.add(this.guide.group)
        this.dirty = true
      }
      if (!this.guide.group.visible) this.dirty = true
      this.guide.update(sim.escort, eye, dt, this.people?.passers)
    } else if (this.guide?.group.visible) {
      this.guide.group.visible = false
      this.dirty = true
    }
    const frame = [floor, sim.yaw, eye.x, eye.z, eye.y, this.vertical, trip?.left].join(',')
    this.redrawPath(trip || sim.lift?.crossing || this.activeGame ? [] : route, floor)
    if (frame === this.lastFrame && !this.dirty) return false
    this.lastFrame = frame
    this.dirty = false
    if (ride) {
      this.eyes.position.set(ride.x, ride.y, ride.z)
      this.eyes.rotation.set(ride.pitch, -ride.yaw, 0, 'YXZ')
    } else {
      this.eyes.position.set(eye.x, eye.y, eye.z)
      this.eyes.rotation.set(pitch, -yaw, 0, 'YXZ')
    }
    this.eyes.updateMatrixWorld()
    if (this.openings.length) {
      this.sight.setFromProjectionMatrix(
        this.cameraClip.multiplyMatrices(this.eyes.projectionMatrix, this.eyes.matrixWorldInverse),
      )
      for (const well of this.openings) well.visible = this.sight.intersectsBox(well.userData.aperture)
    }
    this.details.update(this.eyes.position)
    this.scene.updateMatrixWorld()
    if (this.mirror.visible && !this.aquarium) {
      this.dirty = this.finishes.update(this.renderer, this.scene, this.eyes.position, [
        this.mirror,
        this.line,
        this.people?.group,
      ])
    }
    this.renderer.render(this.scene, this.eyes)
    return true
  }
  neighbour(sim: Simulator, index = -1) {
    if (sim.transfer || !sim.settings.crowd) return
    return this.people?.nearby(sim.eyes, sim.yaw, index)
  }
  pickGame(x: number, y: number, activate: boolean) {
    const g = this.activeGame
    if (!g || g.phase !== 'aim' || this.zoom < 0.94) return
    const rect = this.renderer.domElement.getBoundingClientRect()
    const ray = new T.Raycaster()
    ray.setFromCamera(
      new T.Vector2(((x - rect.left) / rect.width) * 2 - 1, 1 - ((y - rect.top) / rect.height) * 2),
      this.eyes,
    )
    const selection = this.machines.find((m) => m.machine === g.machine)?.pick(ray.ray)
    if (!selection) return
    if (g.machine.kind === 'claw') g.setAim(selection.x, selection.z)
    else {
      g.cursor = selection.tile
      if (activate) g.act()
    }
  }
  talkTo(index: number) {
    if (this.people) this.people.speaker = index
  }
  project(p: Pose, y = 1.65) {
    const v = new T.Vector3(p.x, y, p.z).project(this.eyes)
    return { left: (v.x + 1) * 50, top: (1 - v.y) * 50, inFront: v.z < 1 && v.z > -1 }
  }
  face(sim: Simulator, p: Pose) {
    this.vertical = 0.03
    if (dist(sim.pos, p) > 0.01) sim.yaw = heading(sim.pos, p)
  }
  aim(sim: Simulator, p: Place) {
    const sign = signLocation(p)
    this.face(sim, sign)
    this.vertical = Math.atan2(signHeight(p) - 1.61, dist(sim.pos, sign)) + 0.067
    this.dirty = true
  }
  pressLift(sim: Simulator, x: number, y: number) {
    const rect = this.renderer.domElement.getBoundingClientRect()
    const ray = new T.Raycaster()
    ray.setFromCamera(
      document.pointerLockElement
        ? new T.Vector2()
        : new T.Vector2((2 * (x - rect.left)) / rect.width - 1, 1 - (2 * (y - rect.top)) / rect.height),
      this.eyes,
    )
    return this.cars.some((car) => car.press(sim, ray))
  }
  frameSubject(sim: Simulator) {
    if (!this.aquarium || !sim.lens || sim.lens.shot) return
    focusLens(sim.lens, this.aquarium.targets, this.eyes, this.opaque, this.people?.group, this.guide?.group)
    if (sim.lens.request && sim.lens.ready) {
      this.renderer.render(this.scene, this.eyes)
      return picture(this.renderer.domElement)
    }
  }
  async scan(): Promise<Scan> {
    const floor = this.floor
    const model = await loadModel(floor)
    if (floor !== this.floor) return { message: '正在换层', score: 0 }
    if (!this.model) throw new Error('场景尚未就绪')
    // Read only when a proposal is being considered. Capture before the compositor
    // clears the drawing buffer, without exposing any UI or desktop image.
    this.renderer.render(this.scene, this.eyes)
    return observe(model, this.floor, this.model, this.eyes, this.renderer.domElement)
  }
  destroy() {
    this.obs.disconnect()
    this.scene.traverse((item) => {
      if (item instanceof T.DirectionalLight) item.shadow.dispose()
    })
    this.mirror.dispose()
    this.finishes.dispose()
    this.aquarium = undefined
    this.opaque = []
    this.guide?.dispose()
    this.treads.dispose()
    this.people?.dispose()
    for (const m of this.machines) m.dispose()
    disposeTree(this.scene)
    this.model = undefined
    this.openings.length = 0
    this.renderer.dispose()
  }
}
