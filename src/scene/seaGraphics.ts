import { paint } from './build'
import { inscription } from './ink'
import { fade } from '../core/signs'
import { exhibits, type Gallery } from '../core/ocean'
type Ctx = CanvasRenderingContext2D
// The silhouettes are original wayfinding marks; the same outline is used
// for a gallery, its printed label and its entry in the observation log.
export const figures: Record<string, string> = {
  '6-ocean':
    'M5 48Q4 33 29 31L40 19L45 32Q62 33 73 44L94 29Q86 49 95 59L75 53Q62 57 47 57L32 70L35 57Q11 60 5 48ZM12 49Q27 53 38 49M24 39H25M33 37H34M42 41H43M52 38H53M61 44H62M14 44H15M53 50H54',
  '6-tunnel':
    'M11 80V49A39 39 0 0 1 89 49V80M24 80V51A26 26 0 0 1 76 51V80M25 81L43 67M75 81L57 67M43 67H57M4 81H96M37 52Q47 49 49 39L54 49L64 44L60 52L64 58L54 55Q42 58 37 52',
  '6-coral':
    'M39 86L51 86L47 69C46 58 10 60 10 36M9 38Q11 49 29 46Q16 21 28 13M29 46L40 52L43 31L37 21M43 31L53 14M40 52Q43 60 53 55L56 37L70 24M56 38L78 42Q84 42 86 35M54 81L55 60Q61 55 69 57C80 62 92 54 90 46M17 86H83',
  '6-shoal':
    'M10 28Q30 10 49 26L61 18L59 34L49 27Q30 42 10 28ZM37 51Q57 34 75 49L89 41L87 58L75 51Q55 66 37 51ZM10 74Q25 60 39 72L49 65L48 80L39 74Q25 86 10 74Z',
  '6-ray':
    'M48 36Q36 30 7 19C18 52 29 62 47 57Q54 79 78 89Q58 76 55 57C80 62 88 46 94 19Q80 27 58 36M42 38L43 27Q50 36 56 27L57 38M40 48L32 43M59 48L67 43',
  '6-moon':
    'M12 48Q13 12 50 12Q87 12 88 48Q80 54 69 48Q58 54 50 48Q41 54 32 48Q24 54 12 48ZM26 50Q15 61 26 69Q31 76 23 83M42 51Q35 63 43 70T39 90M59 51Q51 63 59 72T57 90M75 51Q68 60 75 67T75 81M25 35Q30 25 39 23',
  '7-moon':
    'M51 49Q22 19 6 52Q27 47 40 66Q43 74 51 82Q59 72 62 63Q76 42 94 51Q76 19 51 49ZM15 37Q25 9 50 9Q76 9 85 38M35 30Q49 25 51 47Q56 26 67 31M31 63Q28 75 16 77M71 62Q77 74 89 76M40 77L41 90M61 77L60 90',
  '7-stars':
    'M20 47Q18 24 41 23Q66 21 67 47Q42 55 20 47ZM29 52C13 65 46 66 21 86M45 52C25 65 66 68 39 94M61 51C47 67 80 67 56 86M74 8L78 20L90 24L78 28L74 40L70 28L58 24L70 20ZM75 53L77 60L84 62L77 64L75 70L73 64L66 62L73 60M38 34H39M51 40H52M32 42H33',
  '7-forest':
    'M49 89C38 53 66 43 48 11C33 23 43 41 51 45M46 73Q71 18 81 26Q81 51 54 54M43 68Q35 30 12 32Q10 55 37 57M58 85Q59 68 86 60Q81 80 58 85M39 87Q39 68 15 67Q18 85 39 87M11 91H89',
  '7-turtle':
    'M50 27C31 26 27 52 34 63L50 83L66 63Q79 31 50 27ZM43 25Q41 10 50 10Q59 10 57 25M33 35Q5 31 11 66Q23 53 30 54M67 35Q94 32 89 66Q78 53 70 54M32 64L24 81L41 75M68 64L76 81L59 75M49 38L60 47L56 60L44 60L40 47L49 38Z',
  '7-reef':
    'M9 52Q12 31 36 30Q50 17 62 36L76 43Q95 22 92 49T76 57L62 64Q53 78 36 70Q14 72 9 52ZM29 33Q19 49 30 69M38 31Q29 51 41 70M58 33Q48 52 57 67M68 40Q62 50 68 60M17 47H18',
  '7-swirl':
    'M13 44C14 14 57 6 71 20L80 14L81 31L66 30L71 20M55 29Q22 21 25 53Q26 79 62 85M12 55Q9 85 44 92M49 42Q71 41 64 61Q56 76 41 65Q32 57 46 51L54 56M88 43Q99 72 72 86M73 40Q89 56 71 72',
}
export const waveLogo =
  'M9 22Q37 20 50 42Q64 20 91 22Q83 48 58 51Q48 52 50 72M37 72Q53 65 66 76Q77 82 91 72M9 64Q18 56 32 63M9 80Q26 70 40 81Q56 91 72 84M49 8L49 17M45 13L54 13'
export function emblem(c: Ctx, path: string, x: number, y: number, size: number, ink: string, weight = 4) {
  c.save()
  c.translate(x - size * 0.5, y - size * 0.5)
  c.scale(size / 100, size / 100)
  c.strokeStyle = ink
  c.lineWidth = weight
  c.lineJoin = c.lineCap = 'round'
  c.stroke(new Path2D(path))
  c.restore()
}
export const plaqueCode = (p: Gallery) =>
  (p.floor === 6 ? 'A' : 'B') +
  ' ' +
  String(exhibits.filter((d) => d.floor === p.floor).findIndex((d) => d.id === p.id) + 1).padStart(2, '0')
export function plaqueArt(c: Ctx, p: Gallery) {
  const hue = p.color
  const night = fade('#052035', hue, 0.052)
  const glow = c.createLinearGradient(0, 0, 1024, 192)
  glow.addColorStop(0, fade(night, hue, 0.23))
  glow.addColorStop(0.36, night)
  glow.addColorStop(1, '#07172a')
  c.fillStyle = glow
  c.fillRect(0, 0, 1024, 192)
  c.fillStyle = fade(hue, '#ffffff', 0.17)
  c.beginPath()
  c.roundRect(17, 15, 166, 162, 65)
  c.fill()
  emblem(c, figures[p.id], 100, 96, 140, night, 4.5)
  // Gallery titles combine two local scripts with a narrow serif caption.
  const bold = ['6-ocean', '6-tunnel', '7-forest', '7-stars'].includes(p.id)
  inscription(c, p.name, bold ? 'brush' : 'song', 439, 96, 460, 103, '#fff8db', 0.022, bold ? 0.007 : 0.0035)
  c.fillStyle = hue
  c.fillRect(682, 48, 2, 96)
  inscription(c, plaqueCode(p), 'slab', 837, 68, 232, 46, hue, 0.2, 0.008)
  inscription(c, p.sign, 'serif', 837, 133, 284, 24, '#e8f5f8', 0.055, 0.013)
  c.fillStyle = hue
  c.fillRect(0, 2, 1024, 3)
}
export const exhibitSign = (p: Gallery) => paint(1024, 192, (c) => plaqueArt(c, p))
export function banner(title: string, caption: string, col = '#92d9f2') {
  return paint(1280, 256, (c) => {
    const gradient = c.createLinearGradient(0, 0, 1280, 222)
    gradient.addColorStop(0, '#112b40')
    gradient.addColorStop(1, '#030e26')
    c.fillStyle = gradient
    c.fillRect(0, 0, 1280, 256)
    emblem(c, waveLogo, 139, 130, 226, col, 4)
    inscription(c, title, 'brush', 690, 100, 836, 126, '#fff3d2', 0.081, 0.009)
    inscription(c, caption, 'serif', 696, 201, 824, 31, col, 0.17, 0.005)
  })
}
