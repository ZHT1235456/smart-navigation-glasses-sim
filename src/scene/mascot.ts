// Use one drawing for the card face and the matching journal sticker.
const ivory = '#fff6df',
  ink = '#382a33'
export const coats = ['#fff4ea', '#ffad52', '#aa775d', '#6eaadb', '#ffda4c', '#fb8883']
export const colors = ['#c06d84', '#d75c36', '#875444', '#416faf', '#dc9e32', '#bc4a70']

export function drawMascot(c: CanvasRenderingContext2D, id: number) {
  const dot = (x: number, y: number, r: number, h: number, color: string, angle = 0) => {
    c.fillStyle = color
    c.beginPath()
    c.ellipse(x, y, r, h, angle, 0, Math.PI * 2)
    c.fill()
  }
  if (id < 0) {
    c.translate(0, 11)
    c.strokeStyle = '#dee7ff'
    c.lineWidth = 3
    c.beginPath()
    c.ellipse(0, 0, 87, 25, -0.551, 0, 2 * Math.PI)
    c.stroke()
    dot(0, 0, 44, 44, '#ffcf73')
    dot(15, -14, 37, 38, '#556eaa')
    dot(49, -48, 9, 9, '#fff4bc')
    dot(-61, 64, 6, 6, '#fff4bc')
    dot(-72, -46, 5, 5, ivory)
    return
  }
  const color = coats[id]
  for (const s of [-1, 1]) {
    if (id === 0) {
      dot(s * 31, -38, 18, 46, color, s * 0.21)
      dot(s * 31, -38, 10, 35, '#ffb4c4', s * 0.21)
    }
    if (id === 2) {
      dot(s * 54, -32, 26, 25, color)
      dot(s * 54, -32, 15, 14, '#ffd7ad')
    }
    if (id === 1 || id === 5) {
      c.fillStyle = color
      c.beginPath()
      c.moveTo(s * 43, -15)
      c.lineTo(s * 67, -64)
      c.lineTo(s * 71, 4)
      c.fill()
    }
    if (id === 3) dot(s * 21, -49, 28, 10, colors[id], -s * 0.5)
    if (id === 4) dot(s * 10, -44, 8, 21, colors[id], s * 0.4)
  }
  dot(0, 6, 73, 59, color)
  for (const s of [-1, 1]) {
    dot(s * 26, 5, 6, 8, ink)
    dot(s * 26 - 2, 1, 2, 2, ivory)
    dot(s * 43, 17, 11, 5, '#ee8b90')
  }
  dot(0, 20, 15, 12, ivory)
  dot(0, 16, 6, 4, id === 4 ? '#e87628' : ink)
}
