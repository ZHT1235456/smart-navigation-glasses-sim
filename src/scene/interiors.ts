import { monogram } from './ink'
import type { Place } from '../core/mall'
import { Build, paint } from './build'
import { plant } from './objects'

const brass = '#c79a60',
  ivory = '#fff2d7',
  ink = '#42322b'
const cafeDrinks = ['云顶拿铁', '燕麦澳白', '橙香冷萃', '经典美式', '柔雾摩卡', '山茶牛乳']
const teaDrinks = ['清露茉莉', '金桂乌龙', '蜜桃花茶', '柚香绿茶', '白桃酪乳', '抹茶牛乳']
const pastries = ['海盐可颂', '芋泥吐司', '软心司康', '栗子贝果', '蓝莓塔', '榛子曲奇']
const snacks = ['桂花米糕', '桃酥薄饼', '椰奶冻', '焦糖布丁', '糯米藕', '红糖糍粑']
export function menu(p: Place) {
  const coffee = /咖啡|饮所/.test(p.name)
  const items = coffee ? cafeDrinks : teaDrinks
  const baked = coffee || /烘焙|面包|糕点|甜/.test(p.name)
  const food = p.kind === 'food' && !baked
  return paint(896, 438, (g) => {
    g.fillStyle = '#402c24'
    g.fillRect(0, 0, 896, 438)
    g.strokeStyle = '#dbab6a'
    g.lineWidth = 2
    g.strokeRect(11, 11, 874, 416)
    g.textAlign = 'center'
    g.fillStyle = '#ffe3b4'
    g.font = 'bold 35px Arial'
    monogram(g, p, 88, 56, 73, '#ffefcc', '#e4b170')
    g.fillText(p.sign, 448, 61, 602)
    for (let i = 0; i < 2; i++) {
      const x = 50 + 420 * i
      const entries = i
        ? baked
          ? pastries
          : snacks
        : food
          ? ['松茸拌饭', '鲜笋小面', '招牌套餐', '炭烤小串', '当季时蔬', '今日例汤']
          : items
      g.fillStyle = '#d4a977'
      g.fillRect(x, 134, 367, 2)
      g.font = 'bold 22px "Microsoft YaHei"'
      g.textAlign = 'left'
      g.fillText(
        i
          ? baked
            ? '手作烘焙   /   BAKERY'
            : '小食   /   SIDES'
          : food
            ? '主食   /   KITCHEN'
            : coffee
              ? '咖啡   /   COFFEE'
              : '茶饮   /   TEA',
        x,
        116,
      )
      for (let j = 0; j < 6; j++) {
        g.fillStyle = '#f2e6d3'
        g.font = '22px "Microsoft YaHei"'
        g.fillText(entries[j], x, 178 + j * 41)
        g.fillText(String(14 + ((p.name.length + 3 * j + i * 4) % 9) * 2), x + 331, 178 + j * 41)
        g.fillStyle = '#b8976d'
        for (let k = 0; k < 19; k++) g.fillRect(x + 128 + 9 * k, 171 + j * 41, 2, 2)
      }
    }
  })
}

function espresso(b: Build, x: number, h: number, z: number) {
  b.round(x, h + 0.061, z, 0.998, 0.121, 0.577, '#494343')
  b.round(x, h + 0.256, z - 0.154, 0.983, 0.473, 0.286, '#413937')
  b.round(x, h + 0.448, z, 0.997, 0.183, 0.551, '#bfae99')
  for (const side of [-1, 1]) {
    b.tube(x + side * 0.205, h + 0.323, z + 0.064, 0.095, 0.074, ink, 'metal')
    b.tube(x + side * 0.205, h + 0.19, z + 0.064, 0.083, 0.132, '#f6f1df')
    b.box(x + side * 0.205, h + 0.437, z + 0.28, 0.24, 0.074, 0.014, '#30241e')
    b.box(x + side * 0.205, h + 0.433, z + 0.29, 0.109, 0.024, 0.012, '#fecea1', 'glow')
    b.beam([x + side * 0.205, h + 0.326, z + 0.113], [x + side * 0.39, h + 0.326, z + 0.272], 0.042, ink)
  }
  for (let i = -2; i <= 2; i++) {
    b.form('pot', x + i * 0.172, h + 0.636, z, 0.159, 0.194, 0.159, ivory, 'matte', 0, Math.PI)
  }
}
// A pastry case with two glass shelves and separate trays, scaled for small kiosks.
export function counter(b: Build, w: number, z: number, p: Place) {
  const h = 1.245
  const coffee = p.kind === 'coffee'
  if (coffee) espresso(b, -Math.min(w * 0.235, 2.38), h, z)
  else {
    for (let k = 0; k < 3; k++) {
      const x = -Math.min(w * 0.23, 2.23) + k * 0.364
      b.tube(x, h + 0.053, z, 0.158, 0.106, '#594537')
      b.tube(x, h + 0.177, z, 0.148, 0.233, '#dfac70')
      b.tube(x, h + 0.301, z, 0.153, 0.02, '#83533e')
      b.tube(x, h + 0.338, z, 0.043, 0.059, '#baa17f')
    }
  }
  const a = Math.min(w * 0.084, 0.829)
  b.tube(-a, h + 0.134, z, 0.034, 0.27, '#473931', 'metal')
  b.form('box', -a, h + 0.35, z, 0.51, 0.302, 0.049, ink, 'matte', 0, -0.24)
  b.form('box', -a, h + 0.35, z + 0.027, 0.451, 0.235, 0.021, '#8c9996', 'glow', 0, -0.24)
  b.form('box', -a, h + 0.356, z + 0.038, 0.294, 0.059, 0.02, '#fff1cb', 'glow', 0, -0.24)
  const cx = Math.min(w * 0.18, 1.982),
    width = Math.min(w * 0.258, 2.54)
  b.at(cx, z, 0, () => {
    b.round(0, h + 0.093, 0, width, 0.186, 0.761, '#503d32')
    b.box(0, h + 0.454, 0, width, 0.572, 0.731, '#abd8dd', 'glass')
    for (const s of [-1, 1])
      b.box(s * (width * 0.5 - 0.019), h + 0.44, 0.34, 0.038, 0.611, 0.038, brass, 'metal')
    for (let j = 0; j < 3; j++) {
      const y = h + 0.167 + j * 0.285
      b.box(0, y, 0, width, 0.026, 0.734, j === 2 ? ink : '#938577', 'metal')
      b.box(0, y - 0.021, 0.31, width - 0.05, 0.019, 0.054, '#fff0bf', 'glow')
      if (j === 2) continue
      for (let i = 0; i < 3; i++) {
        const x = (i - 1) * width * 0.327
        b.box(x, y + 0.027, 0.026, width * 0.304, 0.028, 0.557, ivory)
        for (const side of [-1, 1]) {
          const u = x + side * width * 0.068
          if ((i + j) % 2) b.ball(u, y + 0.111, 0.02, 0.253, 0.158, 0.323, coffee ? '#ce803a' : '#ddc4a1')
          else {
            b.tube(u, y + 0.129, 0.01, 0.111, 0.155, i === 0 ? '#ad673e' : '#cd906e')
            b.tube(u, y + 0.179, 0.01, 0.115, 0.059, '#ffebc9')
            b.ball(u, y + 0.219, 0.01, 0.062, 0.066, 0.063, '#c03432')
          }
        }
      }
    }
  })
  if (w > 11) plant(b, -w * 0.289, z, 0.53, h)
  for (let i = 0; i < 3; i++) {
    const x = w * 0.26 + i * 0.203
    if (x < cx + width / 2 + 0.106 || x > w * 0.325) continue
    b.form('pot', x, h + 0.113, z, 0.16, 0.227, 0.16, ivory)
    b.tube(x, h + 0.163, z, 0.086, 0.064, p.color)
    b.tube(x, h + 0.237, z, 0.091, 0.03, ink)
  }
}

const covers = [
  '#bd5941',
  '#b3b695',
  '#edc287',
  '#729498',
  '#f8efe1',
  '#414c62',
  '#e3dac8',
  '#784434',
  '#587258',
]
function books(b: Build, x: number, z: number, w: number) {
  b.box(x, 1.443, z, w, 2.71, 0.396, '#714e36')
  const count = Math.max(5, Math.floor(w / 0.147))
  for (let j = 0; j < 6; j++) {
    const shelf = 0.262 + j * 0.429
    b.box(x, shelf, z + 0.299, w, 0.055, 0.295, '#cc9863')
    b.box(x, shelf - 0.036, z + 0.392, w - 0.07, 0.027, 0.051, '#fff1c5', 'glow')
    for (let i = 0; i < count; i++) {
      const cx = x + ((i + 0.5) / count - 0.5) * (w - 0.11)
      const h = 0.235 + 0.139 * b.random()
      const c = b.choice(covers)
      b.box(cx, shelf + 0.029 + h / 2, z + 0.301, ((w - 0.19) / count) * 0.91, h, 0.212, c)
      b.box(cx, shelf + h - 0.034, z + 0.41, ((w - 0.25) / count) * 0.59, 0.015, 0.009, '#edd5b1')
    }
  }
}
export function bookshop(b: Build, w: number, d: number, p: Place) {
  for (let i = -1; i <= 1; i++) books(b, w * 0.314 * i, -d * 0.5 + 0.434, w * 0.31)
  for (const s of [-1, 1]) {
    const at = s * w * 0.243
    for (const j of [-1, 1]) {
      const z = j * d * 0.211
      b.shade(at, z, w * 0.49, 1.82, 0.072)
      b.round(at, 0.536, z, w * 0.315, 0.978, 1.168, '#b78759')
      b.box(at, 1.061, z, w * 0.32, 0.088, 1.201, '#f2d3a6')
      for (let i = -2; i <= 2; i++) {
        const x = at + i * w * 0.055
        for (let k = 0; k < ((i + 4) % 3) + 2; k++) {
          b.box(x, 1.143 + k * 0.069, z + 0.223, 0.337, 0.065, 0.396, b.choice(covers))
          b.box(x, 1.141 + k * 0.069, z + 0.421, 0.312, 0.047, 0.008, '#fffae9')
        }
        b.form('box', x, 1.374, z - 0.143, 0.343, 0.521, 0.039, b.choice(covers), 'matte', 0, -0.22)
        b.form('box', x, 1.458, z - 0.14, 0.21, 0.026, 0.013, ivory, 'matte', 0, -0.22)
      }
    }
    b.tube(at, 3.54, 1.42, 0.019, 1.277, brass)
    b.form('pot', at, 2.926, 1.42, 0.808, 0.345, 0.808, '#b47b49', 'metal', 0, Math.PI)
    b.tube(at, 2.754, 1.42, 0.389, 0.024, ivory, 'glow')
  }
  b.panel(
    0,
    3.271,
    -d * 0.5 + 0.61,
    3.36,
    0.571,
    paint(632, 106, (c) => {
      c.fillStyle = '#704a35'
      c.fillRect(0, 0, 632, 106)
      c.fillStyle = '#ffefcc'
      c.textAlign = 'center'
      c.font = 'bold 38px "Microsoft YaHei"'
      c.fillText(p.name + '  ·  本周新书', 316, 66)
    }),
  )
}
function poster(i: number) {
  return paint(312, 472, (c) => {
    const sky = c.createLinearGradient(0, 0, 90, 472)
    sky.addColorStop(0, ['#141e34', '#87381c', '#1f3153'][i])
    sky.addColorStop(0.56, ['#baa3c8', '#ffbf80', '#7daaaf'][i])
    sky.addColorStop(1, '#212030')
    c.fillStyle = sky
    c.fillRect(0, 0, 312, 472)
    c.fillStyle = '#fff5cf'
    for (let j = 0; j < 86; j++) c.fillRect((j * 67.27) % 312, (j * 17.35) % 261, 1 + (j % 3), 1 + (j % 3))
    c.beginPath()
    c.arc(160 + i * 23, 166, 74 - 6 * i, 0, 2 * Math.PI)
    c.fill()
    for (let j = 0; j < 5; j++) {
      c.fillStyle = ['#957585', '#735773', '#4b4060', '#362d46', '#241f32'][j]
      c.beginPath()
      c.moveTo(0, 472)
      for (let k = 0; k <= 8; k++)
        c.lineTo(k * 39, 195 + j * 28 + 42 * Math.cos(k * 0.9 + j + i * 1.36) + 21 * Math.sin(2.75 * k + i))
      c.lineTo(312, 472)
      c.closePath()
      c.fill()
    }
    c.fillStyle = '#fff2c9'
    c.textAlign = 'center'
    c.font = 'bold 39px "Microsoft YaHei"'
    c.fillText(['黎 明 之 约', '逆 流 的 风', '星 海 漫 游'][i], 156, 377)
    c.font = '18px "Microsoft YaHei"'
    c.fillText('云 屿 影 展     •     限 时 放 映', 156, 427)
  })
}
export function cinema(b: Build, w: number, d: number, p: Place) {
  b.box(0, 1.937, -d * 0.48 + 0.177, w - 0.5, 3.847, 0.212, '#292331')
  for (let j = -1; j <= 1; j++) {
    const x = j * w * 0.244
    b.box(x, 1.96, -d * 0.48 + 0.319, 1.95, 2.865, 0.103, brass, 'metal')
    b.panel(x, 1.96, -d * 0.48 + 0.376, 1.831, 2.775, poster(j + 1))
  }
  for (const side of [-1, 1]) {
    const x = w * 0.264 * side
    b.round(x, 1.07, 0.575, 1.11, 2, 0.692, '#463d45')
    b.form('box', x, 1.381, 0.959, 0.937, 1.179, 0.127, '#252330', 'metal', 0, -0.13)
    b.panel(
      x,
      1.382,
      1.031,
      0.821,
      1.055,
      paint(256, 336, (c) => {
        c.fillStyle = '#3d2734'
        c.fillRect(0, 0, 256, 336)
        c.fillStyle = '#fddeae'
        c.textAlign = 'center'
        c.font = 'bold 31px "Microsoft YaHei"'
        c.fillText(p.name, 128, 67, 232)
        c.fillStyle = '#f9b46c'
        c.fillRect(26, 116, 204, 69)
        c.fillRect(26, 213, 204, 69)
        c.fillStyle = '#492a2a'
        c.font = 'bold 28px "Microsoft YaHei"'
        c.fillText('自助购票', 128, 162)
        c.fillText('取票', 128, 259)
      }),
      0,
      -0.13,
    )
    b.box(x, 0.64, 0.923, 0.515, 0.042, 0.041, brass)
    for (let j = -5; j <= 5; j++) b.ball(x + j * 0.19, 3.022, d / 2 - 0.113, 0.102, 0.102, 0.115, '#ffc668')
  }
}
