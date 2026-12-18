// A plate is the common source for storefronts, reverse-side blades,
// directory thumbnails and recognition training. Units below are millimetres
// on a 1024 × 192 artboard. No installed font is needed for the lettering.
import type { Place } from '../core/mall'
import { paint } from './build'
import { drawing, scripts, type Style } from './marks'
import { fade, livery } from '../core/signs'
export { livery } from '../core/signs'
import forms from './lettering.json'
import handwritten from './penmanship.json'
const strokes = { ...forms, ...handwritten }

type Ink = CanvasRenderingContext2D
type Glyph = [number, number, number, number, number, string]
type Script = keyof typeof strokes
const atlas = strokes as unknown as Record<Script, Record<string, Glyph>>
const outlines = new Map<string, Path2D>()
function path(data: string) {
  if (!outlines.has(data)) outlines.set(data, new Path2D(data))
  return outlines.get(data)!
}
export function insignia(
  c: Ink,
  mark: readonly [Style, string, string?, string?],
  x: number,
  y: number,
  size: number,
  fg: string,
  accent: string,
) {
  c.save()
  c.translate(x - size / 2, y - size / 2)
  c.scale(size / 100, size / 100)
  const [style, outline, body, detail] = mark
  c.lineJoin = style === 'pixel' || style === 'mod' ? 'bevel' : 'round'
  c.lineCap = style === 'sprint' || style === 'alpine' ? 'square' : 'round'
  c.lineWidth =
    style === 'luxe' || style === 'petal' ? 4.6 : style === 'sprint' || style === 'mod' ? 7.25 : 5.8
  c.fillStyle = c.strokeStyle = fg
  if (body) c.fill(path(body))
  if (outline) c.stroke(path(outline))
  if (detail) {
    c.fillStyle = accent
    c.fill(path(detail))
  }
  c.restore()
}
function rect(c: Ink, x: number, y: number, w: number, h: number, r: number, bg: string) {
  c.fillStyle = bg
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fill()
}
function line(c: Ink, d: string, w: number, color: string) {
  c.strokeStyle = color
  c.lineWidth = w
  c.stroke(path(d))
}
function flash(c: Ink, x: number, y: number, r: number, color: string) {
  c.save()
  c.translate(x, y)
  c.scale(r, r)
  c.fillStyle = color
  c.fill(path('M0-1Q.09-.08 1 0Q.1.1 0 1Q-.1.1-1 0Q-.1-.08 0-1'))
  c.restore()
}
const latin: Record<Style, 'retro' | 'serif' | 'slab'> = {
  bake: 'retro',
  ink: 'serif',
  coffee: 'retro',
  soda: 'slab',
  cinema: 'serif',
  atelier: 'serif',
  luxe: 'serif',
  seal: 'serif',
  noodle: 'serif',
  petal: 'retro',
  pixel: 'slab',
  mod: 'serif',
  alpine: 'slab',
  public: 'slab',
  sprint: 'slab',
  fete: 'slab',
}
function word(
  c: Ink,
  str: string,
  script: Script,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  tracking: number,
  bold: number,
  fun = false,
  italic = 0,
) {
  const face = atlas[script]
  const letters = Array.from(str)
  const latinWord = script === 'retro' || script === 'serif' || script === 'slab'
  const upper = face.H
  const em = latinWord ? upper[3] : 1000
  const offset = latinWord ? upper[1] + upper[3] * 0.5 : 0
  let width = 0
  const chars = letters.map((letter, i) => {
    const g = face[letter]
    const adv = latinWord ? (g?.[4] ?? em * 0.57) / em : 1
    const u = width
    width += adv + (i + 1 === letters.length ? 0 : tracking)
    return { g, adv, u }
  })
  c.save()
  c.translate(x, y)
  c.transform(1, 0, -italic, 1, 0, 0)
  c.scale(Math.min(w / width, h * (latinWord ? 1.21 : 1.08)), h)
  c.translate(-width / 2, 0)
  c.fillStyle = c.strokeStyle = color
  c.lineJoin = 'round'
  c.lineCap = 'round'
  chars.forEach(({ g, adv, u }, i) => {
    if (!g) return
    c.save()
    const [left, top, gw, gh, , data] = g
    c.translate(u + adv / 2, fun ? [-0.046, 0.043, -0.018, 0.05, -0.049][i % 5] : 0)
    if (fun) c.rotate([-0.137, 0.073, -0.04, 0.119, -0.054][i % 5])
    const scale = latinWord ? 1 / em : 1 / Math.max(gh, gw * 0.94)
    c.scale(scale, scale)
    if (latinWord) c.translate(-g[4] * 0.5, -offset)
    else c.translate(-left - gw * 0.5, -top - gh * 0.5)
    const shape = path(data)
    if (bold > 0) {
      c.lineWidth = bold / scale
      c.stroke(shape)
    }
    c.fill(shape)
    c.restore()
  })
  c.restore()
}
export function inscription(
  c: Ink,
  title: string,
  script: Script,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  gap = 0.1,
  bold = 0.014,
) {
  if (Array.from(title).every((v) => v === ' ' || atlas[script][v])) {
    word(c, title, script, x, y, w, h, color, gap, bold)
    return
  }
  c.save()
  c.fillStyle = color
  c.font = 'bold ' + h + 'px "Microsoft YaHei",sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillText(title, x, y, w)
  c.restore()
}
function nickname(p: Place, style: Style) {
  return latin[style] === 'retro' ? p.sign.toLowerCase().replace(/\b[a-z]/g, (v) => v.toUpperCase()) : p.sign
}
function wash(c: Ink, colors: ReturnType<typeof livery>) {
  const g = c.createLinearGradient(0, 0, 0, 192)
  g.addColorStop(0, fade(colors.ground, colors.ink, 0.102))
  g.addColorStop(0.31, colors.ground)
  g.addColorStop(0.76, colors.ground)
  g.addColorStop(1, fade(colors.ground, colors.edge, 0.4))
  c.fillStyle = g
  c.fillRect(0, 0, 1024, 192)
}

export function shopPlate(c: Ink, p: Place) {
  const mark = drawing(p.name)
  if (!mark) throw Error('缺少店招图案 ' + p.name)
  const style = mark[0],
    script = scripts[style],
    en = latin[style],
    english = nickname(p, style)
  const colors = livery(p, style)
  const { ink, ground, gold, edge, accent } = colors
  wash(c, colors)
  const logo = (x: number, y: number, size: number, fg = ink, detail = gold) =>
    insignia(c, mark, x, y, size, fg, detail)
  const main = (
    x: number,
    y: number,
    w: number,
    h: number,
    gap: number,
    b = 0.013,
    fun = false,
    slant = 0,
  ) => {
    c.save()
    c.shadowColor = edge + 'ca'
    c.shadowOffsetY = 3
    c.shadowBlur = 2
    word(c, p.name, script, x, y, w, h, ink, gap, b, fun, slant)
    c.restore()
  }
  const sub = (x: number, y: number, w: number, h: number, tracking = 0.16, fg = gold) =>
    word(c, english, en, x, y, w, h, fg, tracking, 0)
  c.save()
  c.lineCap = 'round'
  c.lineJoin = 'round'
  switch (style) {
    case 'coffee':
    case 'bake': {
      const cup = style === 'coffee'
      const pin = cup ? 172 : 179
      c.beginPath()
      c.arc(pin, 96, 79, 0, Math.PI * 2)
      c.lineWidth = 3
      c.strokeStyle = gold
      c.stroke()
      c.beginPath()
      c.arc(pin, 96, 71, 0, Math.PI * 2)
      c.fillStyle = ink
      c.fill()
      logo(pin, 95, 134, ground, edge)
      if (cup) {
        main(475, 95, 389, 96, 0.117, 0.013, false, 0.052)
        sub(837, 89, 249, 56, -0.01)
        line(c, 'M721 146Q842 126 951 140', 3, gold)
        flash(c, 952, 39, 11, gold)
      } else {
        main(582, 71, 528, 98, 0.156, 0.028, false, 0.102)
        sub(579, 150, 333, 34, -0.04)
        line(c, 'M298 152Q340 143 393 150M772 149Q818 143 866 151', 3, gold)
        flash(c, 893, 73, 22, gold)
        flash(c, 926, 49, 12, gold)
      }
      break
    }
    case 'seal':
    case 'noodle':
    case 'ink': {
      const painter = style === 'noodle',
        block = style === 'seal'
      if (block) {
        rect(c, 113, 24, 144, 144, 18, ink)
        rect(c, 121, 32, 128, 128, 12, ground)
        logo(185, 97, 135, ink, gold)
      } else logo(184, 96, 177)
      const scale = style === 'ink' ? 108 : painter ? 110 : 104
      main(
        562,
        74,
        530,
        scale,
        painter ? 0.093 : block ? 0.16 : 0.123,
        painter ? 0.011 : 0.008,
        false,
        painter ? 0.12 : 0,
      )
      sub(561, 155, 458, 23, 0.4)
      c.save()
      c.translate(888, 89)
      c.rotate(-0.055)
      rect(c, -34, -42, 68, 84, 9, style === 'ink' ? '#d24839' : '#ffdfae')
      word(c, p.name[0], script, 0, 0, 54, 62, style === 'ink' ? '#fff8e5' : ground, 0, 0.022)
      c.restore()
      if (!block) {
        line(
          c,
          painter ? 'M66 158Q129 173 202 167M789 163Q875 149 952 174' : 'M52 18V175M963 18V175',
          2.8,
          accent,
        )
      }
      break
    }
    case 'soda':
    case 'fete': {
      const title = style === 'soda'
      for (const [u, y, r] of [
        [44, 25, 24],
        [85, 80, 14],
        [34, 132, 27],
        [970, 137, 22],
        [989, 57, 13],
        [950, 29, 19],
      ]) {
        c.beginPath()
        c.fillStyle = accent
        c.arc(u, y, r, 0, Math.PI * 2)
        c.globalAlpha = 0.44
        c.fill()
      }
      c.globalAlpha = 1
      logo(202, 97, 177, ink, gold)
      main(581, 72, 507, 98, 0.16, 0.009, true)
      const w = Math.min(427, english.length * 25 + 93)
      rect(c, 581 - w / 2, 135, w, 42, 20, gold)
      sub(581, 156, w - 53, 24, 0.14, edge)
      flash(c, 864, 124, 22, gold)
      flash(c, 895, 94, 10, ink)
      if (title) line(c, 'M125 160Q201 194 273 162', 5, gold)
      break
    }
    case 'sprint':
    case 'alpine':
    case 'pixel':
    case 'mod': {
      const sport = style === 'sprint' || style === 'alpine'
      const retro = style === 'mod'
      if (sport) {
        c.fillStyle = edge
        c.fill(path('M0 0H322L224 192H0ZM1010 0H1024V192H916Z'))
        line(c, 'M330 -8L226 201M985 1L888 192', 5, accent)
        line(c, 'M354 -8L250 201M960 1L861 192', 2, gold)
      } else {
        line(c, 'M45 65V26H125M45 127V166H125M979 65V26H899M979 127V166H899', 4, gold)
      }
      logo(sport ? 178 : 192, 96, 167)
      if (retro) {
        main(478, 97, 358, 102, 0.14, 0.005)
        line(c, 'M680 46V146', 2, accent)
        sub(808, 96, 198, 44, 0.027, ink)
      } else {
        main(
          sport ? 607 : 572,
          71,
          sport ? 462 : 500,
          99,
          0.172,
          sport ? 0.016 : 0.011,
          false,
          sport ? 0.226 : 0,
        )
        c.save()
        if (sport) c.transform(1, 0, -0.226, 1, 21, 0)
        sub(sport ? 596 : 568, 153, 416, 24, 0.41)
        c.restore()
        if (!sport) line(c, 'M302 149H343M798 149H839', 3, accent)
      }
      break
    }
    case 'cinema':
    case 'luxe':
    case 'petal':
    case 'atelier': {
      const film = style === 'cinema'
      const chic = style === 'luxe'
      const bloom = style === 'petal'
      if (film) {
        line(c, 'M25 35V16H999V35M25 156V176H999V156', 2, gold)
        for (let j = 0; j < 3; j++) {
          const y = 63 + j * 33
          flash(c, 60, y, 11, gold)
          flash(c, 964, y, 11, gold)
        }
      }
      if (chic || bloom) {
        line(c, 'M32 96H84M938 96H991', 2, accent)
        flash(c, 92, 96, 13, gold)
        flash(c, 930, 96, 13, gold)
      }
      if (chic) {
        main(262, 101, 256, 84, 0.19, 0.005)
        logo(502, 93, 173, gold, ink)
        sub(751, 102, 266, 48, 0.108, ink)
      } else {
        logo(226, 96, film ? 158 : 176, film ? gold : ink, film ? ground : gold)
        main(596, film ? 78 : 70, 512, film ? 89 : 95, film ? 0.25 : 0.282, film ? 0.017 : 0.006)
        sub(591, film ? 143 : 145, 448, bloom ? 35 : 26, bloom ? 0 : 0.32, film ? gold : ink)
        if (!film && !bloom) line(c, 'M123 27V166M917 27V166', 2, accent)
        if (bloom) {
          flash(c, 288, 46, 16, gold)
          flash(c, 851, 139, 12, gold)
        }
      }
      break
    }
    case 'public':
      logo(144, 96, 151)
      main(551, 73, 572, 91, 0.13, 0.012)
      sub(551, 149, 506, 28, 0.26, ink)
      break
  }
  c.restore()
}
export const storeSign = (p: Place) => paint(1024, 192, (c) => shopPlate(c, p))
export function blade(p: Place, disc = false) {
  const mark = drawing(p.name)!
  const { ground, ink, gold } = livery(p, mark[0])
  return paint(256, 256, (c) => {
    if (disc) {
      c.beginPath()
      c.arc(128, 128, 127, 0, Math.PI * 2)
      c.clip()
    }
    c.fillStyle = ground
    c.fillRect(0, 0, 256, 256)
    insignia(c, mark, 128, 127, 232, ink, gold)
  })
}

export function monogram(c: Ink, p: Place, x: number, y: number, s: number, col: string, accent: string) {
  const m = drawing(p.name)
  if (m) insignia(c, m, x, y, s, col, accent)
}

export function backlit(p: Place, light = false) {
  const mark = drawing(p.name)!,
    style = mark[0]
  const palette = livery(p, style)
  const bg = light ? '#eee8da' : palette.ground
  const fg = light ? palette.ground : palette.ink
  return paint(768, 196, (c) => {
    c.fillStyle = bg
    c.fillRect(0, 0, 768, 196)
    insignia(c, mark, 116, 98, 172, fg, light ? palette.accent : palette.gold)
    word(
      c,
      nickname(p, style),
      latin[style],
      468,
      99,
      472,
      72,
      fg,
      latin[style] === 'retro' ? -0.03 : 0.128,
      0,
    )
  })
}

// The counters are events, so they have their own smaller collection of
// pictograms. They intentionally don't share any tenant's silhouette.
const popups = {
  flowers: [
    'hand',
    'M48 39Q30 17 14 30Q9 50 32 55Q12 75 31 82Q48 83 50 62Q63 88 80 73Q87 52 63 51Q89 33 76 20Q54 7 48 39Z',
    'M50 36a11 11 0 1 0 .1 0',
  ],
  tea: [
    'hand',
    'M15 45H74Q68 77 45 77Q21 77 15 45ZM72 51Q92 43 82 60L66 68M22 85H79',
    'M48 39Q46 12 76 12Q72 38 48 39M44 39Q28 44 19 20Q45 21 44 39Z',
  ],
  bakery: [
    'hand',
    'M15 50H85Q77 78 50 78Q24 78 15 50ZM21 39Q30 14 49 31Q70 12 79 39M30 54L45 75M53 52L70 70',
    'M40 21Q37 10 54 8L60 21Z',
  ],
  books: [
    'song',
    'M11 23Q36 19 50 34Q65 19 89 23V68Q63 66 50 78Q35 66 11 68ZM50 34V78M21 38L39 40M21 51L39 54',
    'M61 27H76V55L69 46L61 55Z',
  ],
  scent: ['song', 'M34 43H66L79 79H21ZM41 39L27 16M49 39V8M58 39L73 16', 'M35 64Q50 46 65 64Q49 80 35 64Z'],
  model: ['round', 'M16 54H47V24H16ZM49 54H80V26H49ZM16 54V82H47V54', 'M56 54L81 57L80 82L53 80Z'],
  film: [
    'song',
    'M20 14H80V86H20ZM20 27H80M20 68H80M37 16V26M62 16V26M37 69V86M62 69V86',
    'M42 36V59L63 48Z',
  ],
  city: [
    'song',
    'M16 78H84M20 75V37L39 24V74M47 75V14H61V76M70 75V48H81V75',
    'M25 42H34V49H25M25 57H34V64H25Z',
  ],
  weekend: [
    'round',
    'M14 40H86V54H14ZM20 55V82H80V55M50 41V81M50 38C38 6 10 12 25 32L50 38C64 9 88 10 78 29Z',
    'M47 54H54V82H47Z',
  ],
} as const
export function eventPlate(label: string, subtitle: string, theme: keyof typeof popups, color: string) {
  const [script, outline, body] = popups[theme]
  return paint(1024, 192, (c) => {
    const dark = fade(color, '#351a1f', 0.28)
    c.fillStyle = dark
    c.fillRect(0, 0, 1024, 192)
    insignia(c, ['atelier', outline, body], 196, 96, 172, '#ffe5b4', '#f3ca88')
    inscription(c, label, script, 574, 72, 540, 102, '#fff8e2', 0.165, script === 'hand' ? 0.038 : 0.014)
    word(c, subtitle, 'serif', 575, 155, 438, 22, '#ffecbb', 0.29, 0)
    line(c, 'M75 23V169M949 23V169', 2, '#f5d8b5')
    flash(c, 900, 96, 18, '#ffd89d')
  })
}
