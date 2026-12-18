import { motifWords } from './signs'
import { decks, transform, stallName } from './layout'
import { exhibits, isSea, localLevel, seaFacilities, seaLift, SEA_LEVELS } from './ocean'
import { restStops, seatsByFloor } from './rest'
// x points east, z points south. Floor 0 is B1, one world unit = one metre.
export type Vec = { x: number; z: number }
export type Pose = Vec & { floor: number }
export type Rect = Vec & { w: number; d: number }
export type Kind =
  | 'coffee'
  | 'food'
  | 'style'
  | 'tech'
  | 'sport'
  | 'beauty'
  | 'gift'
  | 'book'
  | 'cinema'
  | 'gate'
  | 'lift'
  | 'escalator'
  | 'pin'
  | 'wc'
  | 'landmark'
  | 'exhibit'
export type Destination = Pose & { id: string; name: string; kind: Kind }
export type Place = Destination & { alias: string; sign: string; room?: Rect; face: number; color: string }

export const FLOORS = [5, 4, 3, 2, 1, 0]
export const THEMES = ['轻食市集', '潮流生活', '时尚服饰', '运动亲子', '人气美食', '影院娱乐']
export const level = (f: number) => (f ? localLevel(f) + 'F' : 'B1')
export const point = (p: Pose): Pose => ({ x: p.x, z: p.z, floor: p.floor })
export const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.z - b.z)
export const heading = (a: Vec, b: Vec) => Math.atan2(b.x - a.x, a.z - b.z)
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
export const kindNames: Record<Kind, string> = {
  coffee: '咖啡茶饮',
  food: '餐饮',
  style: '服饰',
  tech: '数码科技',
  sport: '运动户外',
  beauty: '美妆珠宝',
  gift: '礼物玩具',
  book: '生活书店',
  cinema: '影院娱乐',
  gate: '出入口',
  lift: '直梯',
  escalator: '扶梯',
  pin: '我的标记',
  wc: '卫生间',
  landmark: '公共空间',
  exhibit: '水族展区',
}
type Bay = [string, Kind, string, string, string?]
const directories: Bay[][] = [
  [
    ['麦羽面包', 'food', 'MAYU LOAF', '#edb669'],
    ['果泡岛', 'food', 'PUFLEAF', '#82b563'],
    ['绒沫烘焙', 'food', 'VELMO BAKES', '#74bfca', '蛋糕'],
    ['茶屿七号', 'coffee', 'TEAISLE 7', '#56877b'],
    ['半勺云面', 'food', 'CLOUDBOWL', '#d97751'],
    ['拾刻小铺', 'gift', 'TICKMART', '#6a9cab'],
    ['酥灯小铺', 'food', 'CRISPLANTERN', '#c08865'],
    ['花雾信箱', 'gift', 'PETALPOST', '#dca0b3'],
    ['丰柚超市', 'gift', 'FENYOO MARKET', '#cc5946'],
    ['琥盏茶社', 'coffee', 'HOOZAN', '#af515a'],
    ['地铁服务台', 'gate', 'METRO INFO', '#377f9f'],
    ['葵格百货', 'gift', 'SUNGRID', '#799366'],
    ['糖绵朵', 'food', 'CANDYPLUME', '#d5959d'],
  ],
  [
    ['柔汐运动', 'sport', 'ROUXI MOVE', '#b65163', '瑜伽 运动服'],
    ['棱舟数码', 'tech', 'LENTIVO', '#bd5147', '手机 电脑 体验店'],
    ['绯芒美妆', 'beauty', 'FEIMANG', '#373540', '彩妆'],
    ['雾铃咖啡', 'coffee', 'MISTBELL', '#147558', '咖啡馆 拿铁 coffee'],
    ['积木小行星', 'gift', 'BRICKOVA', '#eeb039', '拼搭 玩具'],
    ['攀云社', 'sport', 'RIDGEFIN', '#565967', '户外'],
    ['弧鲸展厅', 'tech', 'ARQWHALE', '#60aaa9', '新能源 汽车'],
    ['光粒科技', 'tech', 'LUMIQO', '#e68142', '数码 智能家居'],
    ['琥盏茶社', 'coffee', 'HOOZAN', '#ad4b55', '奶茶'],
    ['琉月饰品', 'beauty', 'LIUYUE GEMS', '#a44449', '金饰'],
    ['绒沫烘焙', 'food', 'VELMO BAKES', '#70bdc3', '甜品 蛋糕 面包'],
    ['蓝枝饮所', 'coffee', 'BLUE TWIG', '#8a796b', '咖啡 茶饮'],
    ['昼晷工坊', 'beauty', 'DIALORA', '#4c617a', '钟表 手表'],
  ],
  [
    ['岚纬衣橱', 'style', 'LANWEFT', '#978170'],
    ['柔芦织造', 'style', 'REEDSOFT', '#b9978a'],
    ['四格半', 'gift', 'FOURFOLD+', '#729c86'],
    ['棉凫羽衣', 'style', 'QUILTDUCK', '#ad5360'],
    ['垂线档案', 'style', 'PLUMBFILE', '#465c71'],
    ['织汀社', 'style', 'ZHI TING', '#b69883'],
    ['折鲸书局', 'book', 'FOLDWHALE', '#416c65', '书店 阅读 书屋'],
    ['拾露香室', 'beauty', 'DEWFIELD', '#bb897a'],
    ['镜梢工坊', 'style', 'LENS TWIG', '#5c7990'],
    ['三屿鞋履', 'style', 'ISLESTEP', '#a4755f'],
    ['焙月咖啡', 'coffee', 'MOONROAST', '#a67549'],
    ['青幕小物', 'gift', 'MISTDRAPE', '#728894'],
    ['银絮工坊', 'beauty', 'SILVERFLOE', '#778599'],
  ],
  [
    ['风纹跑社', 'sport', 'WINDECHO', '#d26c45'],
    ['叠岭装备', 'sport', 'RIDGEPILE', '#555962'],
    ['绒球星站', 'gift', 'POMORBIT', '#eeb142'],
    ['脆柚口袋', 'gift', 'POMELOP', '#d4634a'],
    ['方芽积木', 'gift', 'BUDCUBES', '#558bc5'],
    ['橡籽营地', 'sport', 'ACORN CAMP', '#608461'],
    ['茸鹿绘本', 'book', 'FAWN TALES', '#c57059'],
    ['轻跃研究所', 'sport', 'LEAPNEST', '#548a99'],
    ['空格星球', 'gift', 'GAPORBIT', '#c49840'],
    ['芽朵童装', 'style', 'BUD BLOOM', '#d59391'],
    ['果狸餐厅', 'food', 'CIVET PIE', '#c89a58'],
    ['潮檐滑板', 'sport', 'RIDESURF', '#60929a'],
    ['小雀剧场', 'cinema', 'CHIRP STAGE', '#8970b4'],
  ],
  [
    ['叁茸菌锅', 'food', 'TRIFUNGI', '#8b5747'],
    ['麦荫小馆', 'food', 'WHEAT SHADE', '#79945a'],
    ['沸雪火锅', 'food', 'BOILSNOW', '#b3473e', '火锅 亲友聚餐'],
    ['东潮渔社', 'food', 'EAST TIDE', '#46827f'],
    ['小柴烤炉', 'food', 'TWIGFIRE', '#c88856'],
    ['笋衣小院', 'food', 'BAMBOOSHELL', '#a25c42'],
    ['南塘小碗', 'food', 'PONDBOWL', '#53766f'],
    ['炭雀小串', 'food', 'COALCHIRP', '#84403a'],
    ['湖棠餐厅', 'food', 'LAKEBLOOM', '#50858d'],
    ['十禾食堂', 'food', 'TENSTALK', '#ca894c'],
    ['莓羽甜点', 'food', 'BERRYPLUME', '#bd8893'],
    ['木苔茶屋', 'coffee', 'MOSS TEA', '#728553'],
    ['一笠蒸铺', 'food', 'STRAWSTEAM', '#b77046'],
  ],
  [
    ['声轨派对', 'cinema', 'TRACKPOP', '#7351ad', 'KTV 唱歌'],
    ['镜潮空间', 'cinema', 'MIRRORTIDE', '#737589'],
    ['星栈影城', 'cinema', 'STARDECK', '#d2513b', '电影院'],
    ['弦光电玩', 'cinema', 'ARCLUME', '#6561b4'],
    ['云砾工坊', 'gift', 'SKYGRIT', '#609285'],
    ['风弦音乐厅', 'cinema', 'WINDSTRING', '#43738e'],
    ['青芒露台', 'gift', 'LIMETERRACE', '#709958'],
    ['拾帧放映厅', 'cinema', 'FRAMELEAF', '#3f5d83'],
    ['雨签书吧', 'book', 'RAINMARK', '#946347'],
    ['栈桥咖啡', 'coffee', 'PIER BEAN', '#926949'],
    ['云团冰屋', 'food', 'CLOUDFROST', '#d69b9d'],
    ['椿果桌游', 'gift', 'CAMELLIADIE', '#719aa8'],
    ['折光展厅', 'cinema', 'BENDLIGHT', '#776da4'],
  ],
]
const extra: Bay[][] = [
  [
    ['脆松糕点', 'food', 'CRISPCONE', '#bf885e'],
    ['小鱼蒸坊', 'food', 'FINSTEAM', '#498377'],
    ['蕉雨果饮', 'coffee', 'PEELRAIN', '#9bad54'],
  ],
  [
    ['榛谷茶点', 'food', 'HAZELDECK', '#a96847'],
    ['波影镜社', 'style', 'WAVELENS', '#42618b'],
    ['墨桃文具', 'book', 'INKPEACH', '#ad7381'],
  ],
  [
    ['絮岛成衣', 'style', 'FLOSS ISLE', '#81788d'],
    ['杏册皮具', 'gift', 'LEAF CASE', '#835545'],
    ['花沫围巾', 'style', 'SCARFBUD', '#a8677a'],
  ],
  [
    ['小狐披风', 'style', 'KITCAPE', '#cb8650'],
    ['芽轮车社', 'sport', 'BUDWHEEL', '#44786b'],
    ['晴蓝泳具', 'sport', 'SUNSWIM', '#4f8ba6'],
  ],
  [
    ['糯栗饼屋', 'food', 'CHESTFLAKE', '#bd7642'],
    ['月鳞寿司', 'food', 'LUNAFIN', '#5a8293'],
    ['望灯小馆', 'food', 'WICKDINE', '#974b42'],
  ],
  [
    ['乐谱电台', 'cinema', 'SHEETWAVE', '#786294'],
    ['幻色画材', 'gift', 'GLOPAINT', '#58a29b'],
    ['木偶剧亭', 'cinema', 'PUPPETARC', '#933949'],
  ],
]
export const transports = [
  { key: 'lift', kind: 'lift', x: -30.5, z: -0.7, name: '西翼直梯', face: Math.PI / 2 },
  { key: 'liftEast', kind: 'lift', x: 26.5, z: 12.5, name: '东翼直梯', face: -Math.PI / 2 },
  { key: 'escalator', kind: 'escalator', x: 28.4, z: 1, name: '东庭扶梯', face: Math.PI / 2 },
  { key: 'escalatorWest', kind: 'escalator', x: -13, z: -9.4, name: '西庭扶梯', face: Math.PI },
] as const
export const portalsAt = (floor: number) => (isSea(floor) ? [seaLift] : transports)
export const closestPortal = (p: Vec & { floor?: number }) =>
  [...portalsAt(p.floor ?? 1)].sort((a, b) => dist(a, p) - dist(b, p))[0]
export const floors = decks.map((plan, floor) => {
  const row = directories[floor].concat(extra[floor])
  const units = row.map(([name, kind, sign, color, alias], i): Place => {
    const edge = plan.walls.find((w) => w.shop === i)!
    const face = edge.face,
      d = 8.66,
      w = edge.span
    const room = { ...transform(edge, face, 0, -d / 2), w, d }
    return {
      id: floor + '-s' + i,
      name,
      kind,
      sign,
      color,
      alias: alias ?? '',
      floor,
      room,
      face,
      ...transform(edge, face, 0, 3.27),
    }
  })
  const fixed = (
    key: string,
    kind: Kind,
    name: string,
    x: number,
    z: number,
    alias: string,
    face = 0,
  ): Place => ({ kind, name, x, z, alias, floor, face, sign: '', id: floor + '-' + key, color: '#657290' })
  const facilities = [
    ...transports.map((p) =>
      fixed(
        p.key,
        p.kind,
        p.name,
        p.x,
        p.z,
        p.kind === 'lift' ? '垂直电梯 升降梯 无障碍' : '手扶梯 自动扶梯',
        p.face,
      ),
    ),
    fixed(
      'gate',
      'gate',
      floor === 1 ? '南门入口' : floor === 0 ? '地铁连廊口' : '南侧连廊',
      0,
      plan.south - 2.6,
      '入口 出口 大门',
      Math.PI,
    ),
    fixed('wc', 'wc', '北区卫生间', 5.9, (plan.upper - 24) / 2, '厕所 洗手间 盥洗室', -Math.PI / 2),
    fixed(
      'west',
      'landmark',
      plan.bridge ? '西庭玻璃连桥' : '西庭光瀑',
      -16,
      plan.bridge ? 1 : 9.7,
      floor === 0
        ? '西中庭 水景 折纸飞鸟 山水灯柱 纸鹤'
        : floor === 1
          ? '西中庭 水景 喷泉 金色圆环 金环'
          : plan.bridge
            ? '西中庭 透明桥 玻璃桥'
            : '西中庭 水景',
    ),
    fixed(
      'east',
      'landmark',
      '东庭花园',
      16,
      10.2,
      floor === 0 ? '东中庭 绿植 树池' : '东中庭 绿植 树池 蓝色环灯',
    ),
    ...restStops[floor].map((s) =>
      fixed(
        s.id.split('-')[1],
        'landmark',
        s.name,
        s.anchor.x,
        s.anchor.z,
        '公共座椅 休息区 座位',
        s.block.face,
      ),
    ),
  ]
  const counters = plan.blocks.flatMap((r, i) => {
    if (r.type === 'claw' || r.type === 'match') {
      const p = transform(r, r.face, 0, 2.42)
      return [
        fixed(
          r.type,
          'landmark',
          r.type === 'claw' ? '星团抓娃娃机' : '记忆翻牌机',
          p.x,
          p.z,
          r.type === 'claw'
            ? '游玩项目 游乐机台 抓娃娃 夹娃娃 娃娃机 毛绒玩具'
            : '游玩项目 游乐机台 翻牌 连连看 配对 记忆挑战',
          r.face,
        ),
      ]
    }
    if (r.type !== 'kiosk' && r.type !== 'gallery') return []
    const p = transform(r, r.face, -r.w / 2 - 1.9, 0)
    return [
      fixed(
        'display' + i,
        'landmark',
        stallName(floor, i, r.type),
        p.x,
        p.z,
        '展位 中岛',
        r.face - Math.PI / 2,
      ),
    ]
  })
  return [...units, ...facilities, ...counters]
})
export const places = floors.flat()
export const byId = new Map(places.map((p) => [p.id, p]))
// The original exports describe only the mall. Keep the global registry
// distinct so scripts and histories cannot silently cross a venue boundary.
export const levelsOf = (floor: number): readonly number[] => (isSea(floor) ? SEA_LEVELS : FLOORS)
export const seaFloors = [6, 7].map((floor) => [
  ...exhibits.filter((e) => e.floor === floor),
  ...seaFacilities(floor),
  ...seatsByFloor[floor].map((s): Place => ({
    ...s.anchor,
    id: s.id,
    name: s.name,
    kind: 'landmark',
    face: s.block.face,
    sign: '',
    color: '#82b4c3',
    alias: '座位 休息区 公共座椅 长椅 椅子',
  })),
])
export const allFloors = floors.concat(seaFloors)
export const seaPlaces = seaFloors.flat()
export const catalogue = new Map([...places, ...seaPlaces].map((p) => [p.id, p]))
export const placesFor = (floor: number) => (isSea(floor) ? seaPlaces : places)
export const facilityAt = (floor: number, kind: 'lift' | 'escalator' | 'gate' | 'wc') =>
  catalogue.get(floor + '-' + kind)!
export const nearest = (pose: Pose, allow = (p: Place) => !!p): Place | undefined =>
  allFloors[pose.floor].filter(allow).sort((a, b) => dist(a, pose) - dist(b, pose))[0]
export const destination = (p: Destination): Destination => ({
  ...point(p),
  name: p.name,
  kind: p.kind,
  id: p.id,
})
export const searchText = (p: Destination) => {
  const place = catalogue.get(p.id)
  return [
    p.name,
    level(p.floor),
    kindNames[p.kind],
    place?.alias,
    place?.sign,
    place && motifWords(place.name),
  ]
    .join(' ')
    .replace(/\s/g, '')
    .toLowerCase()
}
