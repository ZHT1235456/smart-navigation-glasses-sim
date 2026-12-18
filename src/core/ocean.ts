import type { Place, Pose, Vec } from './mall'
import type { BlockType } from './layout'

// Stable internal IDs isolate the two venues while both expose a 1F and 2F.
export const SEA_LEVELS = [7, 6] as const
export const isSea = (floor: number) => floor === 6 || floor === 7
export const sameVenue = (a: number, b: number) => isSea(a) === isSea(b)
export const seaStart: Pose = { floor: 6, x: -4, z: 12.7 }
export const seaLift = { key: 'lift', kind: 'lift', name: '潮汐直梯', x: 17, z: 7.1, face: Math.PI } as const
export const seaWalk = ['6-ocean', '6-tunnel', '6-moon', '7-moon', '7-forest', '7-turtle']
export const seaName = '澜汀水族馆'
export const localLevel = (floor: number) => (isSea(floor) ? floor - 5 : floor)
export const pitchFor = (id: string) => galleries.get(id)?.pitch
export type Habitat = 'deep' | 'lagoon' | 'moon' | 'pink' | 'kelp' | 'swirl' | 'turtle' | 'reef' | 'stars'
export type Footprint = {
  type: BlockType
  habitat?: Habitat
  label: string
  x: number
  z: number
  w: number
  d: number
  face: number
}
const pi = Math.PI
const form = (
  type: BlockType,
  label: string,
  x: number,
  z: number,
  w: number,
  d: number,
  face = 0,
  habitat?: Habitat,
): Footprint => ({ type, label, x, z, w, d, face, habitat })
const tank = (key: Habitat, label: string, x: number, z: number, w: number, d: number, round = false) =>
  form(round ? 'drum' : 'tank', label, x, z, w, d, 0, key)
const elevator = form('elevatorW', seaLift.name, 17, 11.95, 5.6, 5, pi)
export const basins: Footprint[][] = [
  [
    tank('deep', '远洋大缸', -4, -6, 22, 14),
    tank('lagoon', '鳐鱼浅滩', 17, -6, 8, 14),
    tank('moon', '蓝色水母缸', -20.2, 7.4, 6.1, 6.1, true),
    tank('moon', '蓝色水母缸', -24.82, 5.1, 2.25, 2.25, true),
    tank('moon', '蓝色水母缸', -20.75, 2.51, 2.38, 2.38, true),
    form('seating', '观澜长椅', 3.66, 11.27, 4.45, 1.38, pi),
    form('seating', '珊瑚长椅', -12.36, 12.26, 4.28, 1.38, pi - 0.23),
    form('seating', '银潮长椅', -10.76, -20.3, 3.52, 1.38, 0.15),
    form('pillar', '柱灯', 10.86, 12.68, 1.2, 1.2),
    form('pillar', '柱灯', -21.25, -13.7, 1.26, 1.26),
    form('pillar', '柱灯', -9.2, 17.7, 0.96, 0.96),
    form('pillar', '柱灯', 1.2, 17.7, 0.96, 0.96),
    elevator,
  ],
  [
    tank('kelp', '海藻森林', 2.4, -12.4, 21.6, 9.2),
    tank('turtle', '海龟湾', -18.6, -1.1, 8.8, 17.8),
    tank('reef', '琉璃礁湖', -6.4, 14.1, 14.4, 6.4),
    tank('pink', '粉色水母缸', -0.68, 4.23, 5.72, 5.72, true),
    tank('pink', '粉色水母缸', -4.55, 1.98, 2.22, 2.22, true),
    tank('pink', '粉色水母缸', -4.08, 6.86, 2.32, 2.32, true),
    tank('swirl', '银鳞风暴', 18.34, -3.6, 7.44, 7.44, true),
    tank('stars', '星灯水母', -17.45, -14.9, 5.88, 5.88, true),
    form('seating', '海藻长椅', 8.91, -0.12, 4.12, 1.38, pi),
    form('seating', '星海长椅', -19.72, 12.15, 4.33, 1.38, pi - 0.35),
    form('seating', '望潮长椅', 9.1, 14.8, 3.66, 1.38, -1.45),
    form('pillar', '柱灯', 2.45, 13.9, 1.02, 1.02),
    form('pillar', '柱灯', -6.71, -19.19, 1.08, 1.08),
    elevator,
  ],
]
const outlines: number[][][] = [
  [
    [-25, -16],
    [-17, -23],
    [4, -23],
    [9, -21],
    [15, -21],
    [24, -16],
    [28, -10],
    [28, 1],
    [24.6, 7],
    [25.3, 13],
    [17.5, 19],
    [5.5, 19],
    [1, 22],
    [-9, 22],
    [-15, 18],
    [-24.2, 18],
    [-29.5, 12],
    [-29.5, 3],
    [-26.8, -2],
  ],
  [
    [-27, -8],
    [-24, -16],
    [-19, -21],
    [-9, -23],
    [12, -23],
    [19, -19],
    [25, -9],
    [26.6, 2],
    [23.5, 7],
    [25, 13],
    [19, 17.8],
    [12, 17.8],
    [7, 21],
    [-12, 21],
    [-18, 18],
    [-24, 16],
    [-27, 11],
  ],
]
export const perimeters = outlines.map((outline) => outline.map(([x, z]) => ({ x, z })))
export interface Plaque extends Vec {
  y: number
  w: number
  label: string
}
export interface Gallery extends Place {
  plaque: Plaque
  pitch: number
  note: string
  subject: string
  habitat: Habitat
}
function gallery(
  floor: number,
  key: string,
  name: string,
  sign: string,
  alias: string,
  color: string,
  habitat: Habitat,
  x: number,
  z: number,
  face: number,
  back: number,
  y: number,
  w: number,
  pitch: number,
  subject: string,
  note: string,
): Gallery {
  // Optical centre of the printed plane, including the brass mount.
  back -= key === 'tunnel' ? 0.062 : 0.178
  const label = (floor === 6 ? 'A' : 'B') + key.slice(0, 2).toUpperCase() + ' ' + sign
  return {
    id: floor + '-' + key,
    kind: 'exhibit',
    floor,
    name,
    sign,
    alias,
    color,
    x,
    z,
    face,
    pitch,
    note,
    subject,
    habitat,
    plaque: { x: x - back * Math.sin(face), y, z: z - back * Math.cos(face), w, label },
  }
}
export const exhibits: Gallery[] = [
  gallery(
    6,
    'ocean',
    '远洋巨幕',
    'PELAGIC',
    '巨幕 巨型鱼缸 远洋 超大玻璃 大窗 大水箱 大缸 鲸鲨 鲸鱼 斑点大鱼 星斑 蓝色巨幕 看大鱼',
    '#80daec',
    'deep',
    -4,
    8.85,
    0,
    7.8,
    7.96,
    6.17,
    0.186,
    '鲸鲨',
    '找找背上有星点的大鱼。它的头很宽，嘴巴几乎横跨整个头部。',
  ),
  gallery(
    6,
    'tunnel',
    '鲨影隧道',
    'SHARK PASSAGE',
    '隧道 海底通道 海底长廊 水下长廊 玻璃通道 头顶 游过头顶 拱顶 鲨鱼 鲨影 礁鲨 黑鳍鲨 拱形',
    '#75e0d2',
    'lagoon',
    10,
    -4.18,
    0,
    7.91,
    3.51,
    3.32,
    0.27,
    '礁鲨',
    '抬头看透明拱顶。深色的背鳍会先从头顶的光里划过。',
  ),
  gallery(
    6,
    'coral',
    '珊瑚花园',
    'CORAL GARDEN',
    '珊瑚花园 珊瑚礁 珊瑚 红色珊瑚 枝状珊瑚 珊瑚丛 蝴蝶鱼 热带鱼 扇形珊瑚',
    '#ff9773',
    'deep',
    -20.05,
    -5.85,
    -pi / 2,
    5,
    4.55,
    4.36,
    0.128,
    '蝴蝶鱼',
    '看看礁石边的蝴蝶鱼。它身上的深色条纹在珊瑚间很容易认。',
  ),
  gallery(
    6,
    'shoal',
    '银潮鱼群',
    'SILVER TIDE',
    '银潮 银潮鱼群 成群小鱼 银色鱼群 沙丁鱼 鱼群 银色鱼墙 小鱼群',
    '#91c4ee',
    'deep',
    -4,
    -18.28,
    pi,
    5.23,
    4.58,
    4.35,
    0.115,
    '银色鱼群',
    '试着看鱼群转向。前面的鱼先摆尾，后面的鱼会陆续跟上。',
  ),
  gallery(
    6,
    'ray',
    '鳐鱼浅滩',
    'RAY LAGOON',
    '鳐鱼 蝠鲼 魔鬼鱼 鳐鱼池 大翅膀 飞毯 浅滩 扁扁的鱼 大鳐 滑翔',
    '#5ccacf',
    'lagoon',
    25.21,
    -5.22,
    pi / 2,
    4.16,
    4.29,
    4.06,
    0.095,
    '蝠鲼',
    '像风筝一样掠过水面的就是蝠鲼。留意两侧胸鳍是怎样起伏的。',
  ),
  gallery(
    6,
    'moon',
    '海月展厅',
    'BLUE MOON',
    '蓝色水母 蓝水母 海月水母 海月 发光水母 水母馆 水母厅 圆柱缸 蓝色圆柱 蓝紫色 蓝光 水母 冷光',
    '#60bdff',
    'moon',
    -20.2,
    14.52,
    0,
    4.02,
    4.27,
    3.93,
    0.111,
    '蓝色水母',
    '这只圆缸亮着蓝光。楼上有同名展厅，那里的灯光是粉色的。',
  ),
  gallery(
    7,
    'moon',
    '海月展厅',
    'ROSE MOON',
    '粉色水母 粉水母 海月水母 海月 发光水母 水母馆 水母厅 圆柱缸 粉色圆柱 粉红 粉光 水母 玫瑰 暖光',
    '#ff94ca',
    'pink',
    6.12,
    4.23,
    pi / 2,
    3.89,
    4.18,
    3.93,
    0.119,
    '粉色水母',
    '粉光下，水母的伞体一张一合。楼下同名展厅的水母在蓝光里。',
  ),
  gallery(
    7,
    'forest',
    '海藻森林',
    'KELP FOREST',
    '海藻 海带 藻林 海草 海底森林 水下森林 绿色森林 海藻林 绿色水草 巨藻 海草森林 金色鱼 海带森林 金鱼',
    '#d4db77',
    'kelp',
    2.4,
    -1.97,
    0,
    5.78,
    5.29,
    4.86,
    0.163,
    '金色鱼群',
    '看从礁石一直长到水面的海藻。金色小鱼会从叶片的空隙里穿过。',
  ),
  gallery(
    7,
    'turtle',
    '海龟湾',
    'TURTLE BAY',
    '海龟 绿海龟 绿蠵龟 龟 乌龟 玳瑁 龟壳 海龟馆 绿龟 游得慢的大龟',
    '#84dbb3',
    'turtle',
    -8.56,
    -1.08,
    pi / 2,
    5.59,
    4.92,
    4.66,
    0.141,
    '海龟',
    '认一认海龟背甲上的多边形花纹。它会交替抬起和压低前肢。',
  ),
  gallery(
    7,
    'reef',
    '琉璃礁湖',
    'GLASS REEF',
    '小丑鱼 橙白条纹 橘白条纹 海葵 珊瑚 珊瑚礁 礁湖 橙色小鱼 橙白相间',
    '#ffbb79',
    'reef',
    -7.44,
    6.02,
    pi,
    4.83,
    4.48,
    4.19,
    0.124,
    '小丑鱼',
    '在海葵旁边找橙白相间的小丑鱼。白色条带两侧有一圈细细的深边。',
  ),
  gallery(
    7,
    'swirl',
    '银鳞风暴',
    'SILVER VORTEX',
    '银鳞风暴 鱼群 漩涡 银色漩涡 银色鱼群 鱼风暴 鱼群风暴 银鱼 回旋 旋转鱼群 龙卷风 鱼阵',
    '#9cc6f1',
    'swirl',
    18.34,
    4.57,
    0,
    4.4,
    4.94,
    4.05,
    0.173,
    '回旋鱼群',
    '找找鱼群围成的空心圆。换个角度看，银色的鱼身会一齐闪光。',
  ),
  gallery(
    7,
    'stars',
    '星灯水母',
    'STARRY JELLIES',
    '星星水母 星光水母 斑点水母 星灯 紫色水母 星点水母 紫水母 花笠水母 长触手 水母 星点 发光水母',
    '#be9bff',
    'stars',
    -10.81,
    -14.9,
    pi / 2,
    3.65,
    4.14,
    3.84,
    0.135,
    '星点水母',
    '这缸水母的伞面有亮点，触手更长。记住紫色和星点，就不会和海月展厅混淆。',
  ),
]
export const galleries = new Map<string, Gallery>(exhibits.map((g) => [g.id, g]))
export function seaFacilities(floor: number): Place[] {
  const lower = floor === 6
  const places: Place[] = []
  function fixed(
    key: string,
    name: string,
    kind: Place['kind'],
    x: number,
    z: number,
    face: number,
    alias: string,
  ) {
    places.push({ id: floor + '-' + key, name, kind, x, z, face, alias, sign: '', floor, color: '#75bcd5' })
  }
  fixed('lift', seaLift.name, 'lift', seaLift.x, seaLift.z, seaLift.face, '电梯 直梯 升降梯 上楼 下楼')
  if (lower) {
    fixed('gate', '澜汀入口', 'gate', -4, 18.4, pi, '入口 出口 大门 大厅 大堂 检票口 一楼大厅 进馆 鲸尾门')
    fixed(
      'mural',
      '蝠鲼壁画',
      'landmark',
      10,
      -16.65,
      0,
      '壁画 墙绘 蝠鲼图案 隧道北口 魔鬼鱼墙 飞翔的鱼 蓝色墙画',
    )
  }
  fixed(
    'wc',
    lower ? '北岸卫生间' : '西岸卫生间',
    'wc',
    lower ? 1 : -24.97,
    lower ? -20 : 4.25,
    lower ? 0 : pi / 2,
    '厕所 洗手间 盥洗室',
  )
  return places
}
