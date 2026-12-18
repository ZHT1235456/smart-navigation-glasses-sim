import { isSea, sameVenue } from './ocean'
import {
  catalogue as byId,
  dist,
  levelsOf,
  FLOORS,
  kindNames,
  point,
  type Destination,
  type Pose,
} from './mall'
import { decks, transform } from './layout'
import { restById } from './rest'
import { walkable, project, BODY } from './geometry'
import { Simulator, defaults, type Settings, type Mode } from './simulator'
import { PHOTO_LIMIT, type Memory } from './memory'
import { sample } from './localization'
import { passport } from './passport'
import { album } from './observation'

const KEY = 'indoor-memory-navigation.eyewalk.v2.'
export const validPose = (p: Pose | undefined): p is Pose =>
  !!p && levelsOf(p.floor).includes(p.floor) && Number.isFinite(p.x) && Number.isFinite(p.z) && walkable(p)
const validTarget = (p: Destination) =>
  validPose(p) &&
  typeof p.name === 'string' &&
  p.name.length > 0 &&
  p.name.length < 80 &&
  typeof p.id === 'string' &&
  Object.hasOwn(kindNames, p.kind) &&
  (p.kind === 'pin' ? !byId.has(p.id) : byId.get(p.id)?.floor === p.floor)
const validMemory = (m: Memory) =>
  validTarget(m) &&
  typeof m.note === 'string' &&
  Number.isFinite(m.savedAt) &&
  Number.isInteger(m.visits) &&
  m.visits > 0 &&
  ['sight', 'stay', 'pause', 'start', 'named'].includes(m.evidence)
function loadMemory(list: Memory[]) {
  const seen = new Set<string>()
  return list
    .filter(validMemory)
    .filter((m) => {
      if (seen.has(m.id)) return false
      seen.add(m.id)
      return true
    })
    .slice(0, 250)
    .map((m) => {
      if (
        m.photo !== undefined &&
        (typeof m.photo !== 'string' ||
          m.photo.length > PHOTO_LIMIT ||
          !/^data:image\/(?:png|jpeg);base64,[a-zA-Z0-9+/]+={0,2}$/.test(m.photo))
      )
        delete m.photo
      return m
    })
}
export function encode(session: Simulator) {
  const { pos, truth, yaw, trail, memory, goal, walked, time, settings, retracing } = session
  return JSON.stringify({
    pos,
    truth,
    yaw,
    trail,
    memory,
    goal,
    walked,
    time,
    settings,
    retracing,
    guidancePaused: session.guidancePaused,
    book: session.book,
    sightings: session.sea ? session.sightings : undefined,
    escort: session.escort.save(),
  })
}
export function decode(data: string, mode: Mode): Simulator {
  const saved = JSON.parse(data)
  // Preserve visits from older floor plans. Only recover positions on
  // furniture which was added or rotated, never arbitrary invalid poses.
  if (saved && !saved.settings?.density) {
    const adapt = (p: Pose & { id?: string }) => {
      if (!p || !FLOORS.includes(p.floor) || !Number.isFinite(p.x) || !Number.isFinite(p.z)) return
      const bench = p.id && restById.get(p.id)
      if (bench && bench.floor === p.floor) Object.assign(p, bench.anchor)
      if (walkable(p)) return
      const occupied = decks[p.floor].blocks.some((b) => {
        if (!['seating', 'lounge', 'claw', 'match', 'planter'].includes(b.type)) return false
        const l = transform({ x: 0, z: 0 }, -b.face, p.x - b.x, p.z - b.z)
        return Math.abs(l.x) <= b.w / 2 + BODY + 0.05 && Math.abs(l.z) <= b.d / 2 + BODY + 0.05
      })
      if (occupied) Object.assign(p, project(p, BODY + 0.04))
    }
    for (const p of [saved.pos, saved.truth, saved.goal]) adapt(p)
    if (Array.isArray(saved.trail)) saved.trail.slice(-6000).forEach(adapt)
    if (Array.isArray(saved.memory)) saved.memory.forEach(adapt)
  }
  if (!validPose(saved?.pos) || isSea(saved.pos.floor) !== (mode === 'aquarium'))
    throw new Error('位置记录无效')
  const truth = validPose(saved.truth) && saved.truth.floor === saved.pos.floor ? saved.truth : saved.pos
  const s = new Simulator(mode, truth)
  const local = (p: Pose) => sameVenue(p.floor, truth.floor)
  s.book = passport(saved.book)
  if (s.sea) s.sightings = album(saved.sightings)
  s.tracker.estimate = point(saved.pos)
  if (Array.isArray(saved.memory)) s.memory = loadMemory(saved.memory).filter(local)
  if (
    Array.isArray(saved.trail) &&
    saved.trail.length &&
    saved.trail.every(validPose) &&
    saved.trail.every(local)
  )
    s.trail = saved.trail.slice(-6000).map(point)
  if (Number.isFinite(saved.yaw)) s.yaw = saved.yaw
  if (Number.isFinite(saved.walked)) s.walked = saved.walked
  if (Number.isFinite(saved.time)) s.time = saved.time
  s.samples = [sample(s.time, truth, s.tracker)]
  const cfg = saved.settings
  if (cfg) {
    if (['quiet', 'lively', 'peak'].includes(cfg.density)) s.settings.density = cfg.density
    if ([1, 2, 4, 8].includes(cfg.speed)) s.settings.speed = cfg.speed
    if (['low', 'normal', 'high'].includes(cfg.noise)) s.settings.noise = cfg.noise
    if (cfg.policy === 'lift' || (!s.sea && cfg.policy === 'escalator')) s.settings.policy = cfg.policy
    for (const k of ['anchors', 'visual', 'reflection', 'crowd', 'audio', 'narration'] as const) {
      if (typeof cfg[k] === 'boolean') s.settings[k] = cfg[k]
    }
  }
  if (saved.goal && validTarget(saved.goal) && local(saved.goal)) {
    if (!saved.retracing || !s.backtrack()) s.navigate(saved.goal)
    if (s.goal && saved.guidancePaused === true) s.pauseGuidance(true)
  }
  s.escort.load(saved.escort, local)
  const here = byId.get(s.escort.current)
  if (here && !s.goal && here.floor === s.truth.floor && dist(s.truth, here) < 1.45) s.reached = here
  else s.escort.changed(s.goal?.id)
  s.escort.step(s, 0)
  return s
}
export function restore(mode?: Mode) {
  try {
    if (!mode) {
      const id = sessionStorage.getItem(KEY + 'mode')
      mode = id === 'aquarium' || id === 'personal' ? id : 'demo'
    }
    const data = sessionStorage.getItem(KEY + mode)
    if (data) return decode(data, mode)
  } catch {
    /* A bad file cannot prevent a new session. */
  }
  return new Simulator(mode)
}
export function persist(s: Simulator) {
  try {
    sessionStorage.setItem(KEY + s.mode, encode(s))
    sessionStorage.setItem(KEY + 'mode', s.mode)
    if (!s.sea) sessionStorage.setItem(KEY + 'mall', s.mode)
    return true
  } catch {
    return false
  }
}
export function lastMall(): Mode {
  try {
    return sessionStorage.getItem(KEY + 'mall') === 'personal' ? 'personal' : 'demo'
  } catch {
    return 'demo'
  }
}
export function restart(s: Simulator) {
  const clean = new Simulator(s.mode)
  clean.memory = [...clean.memory, ...s.memory.filter((m) => !clean.memory.some((p) => m.id === p.id))].slice(
    0,
    250,
  )
  clean.settings = { ...defaults, ...s.settings } as Settings
  clean.book = passport(s.book)
  if (s.sea) clean.sightings = album(s.sightings)
  return clean
}
