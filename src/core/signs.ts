import type { Place } from './mall'
import { drawing, type Style, type marks } from '../scene/marks'
export function fade(a: string, b: string, k: number) {
  const n = (s: string, i: number) => parseInt(s.slice(2 * i + 1, 2 * i + 3), 16)
  return (
    '#' +
    [0, 1, 2]
      .map((i) =>
        Math.round(n(a, i) * (1 - k) + n(b, i) * k)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  )
}

type Palette = {
  ink: string
  ground: string
  gold: string
  edge: string
  accent: string
}
const paintSpecs: Record<string, [string, string, string]> = {
  雾铃咖啡: ['#165953', '#fff0cc', '#ffc379'],
  折鲸书局: ['#193e57', '#fff3d6', '#8ddde1'],
  星栈影城: ['#581a32', '#ffefc1', '#f29369'],
  绯芒美妆: ['#322333', '#ffdfcc', '#f99f96'],
  琥盏茶社: ['#873331', '#fff2d0', '#ffbc70'],
  绒沫烘焙: ['#305b75', '#fff5e8', '#ffd4a6'],
  棱舟数码: ['#942334', '#fffcf2', '#ffd295'],
  弧鲸展厅: ['#1f4855', '#ecfaff', '#93e0e6'],
  岚纬衣橱: ['#42212d', '#fce8c7', '#f6c696'],
  积木小行星: ['#663755', '#fff3de', '#ffca55'],
  小柴烤炉: ['#612719', '#ffeed5', '#ffba7f'],
  一笠蒸铺: ['#8f5d21', '#fff4dc', '#ffcd68'],
  湖棠餐厅: ['#484636', '#fff6ce', '#e8ba91'],
  笋衣小院: ['#635229', '#fffacd', '#f4d38d'],
  叁茸菌锅: ['#723319', '#fff6d5', '#ffad57'],
  麦羽面包: ['#844632', '#fff1d5', '#ffce82'],
  丰柚超市: ['#ad3632', '#ffface', '#ffd676'],
  风纹跑社: ['#803526', '#fff5ec', '#ffcf80'],
  望灯小馆: ['#743022', '#ffeed6', '#ffbc6e'],
  琉月饰品: ['#552822', '#fff3e8', '#fed887'],
  潮檐滑板: ['#984025', '#feffdb', '#9ef6f1'],
  柔汐运动: ['#85334b', '#fff9eb', '#ffcca8'],
  绒球星站: ['#714076', '#ffefe2', '#ffd15b'],
}
export function livery(p: Pick<Place, 'name' | 'color'>, style: Style): Palette {
  const jewel = ['petal', 'luxe', 'cinema', 'atelier'].includes(style)
  const cool = ['sprint', 'mod', 'pixel'].includes(style)
  const blue = parseInt(p.color.slice(5), 16) > parseInt(p.color.slice(1, 3), 16)
  const playful = style === 'soda' || style === 'fete'
  const [ground, ink, gold] = paintSpecs[p.name] ?? [
    fade(
      p.color,
      jewel ? '#211423' : cool ? '#0a1434' : blue ? '#071337' : '#431424',
      jewel ? 0.49 : cool ? 0.38 : playful ? 0.41 : 0.415,
    ),
    cool ? '#faffff' : jewel ? '#fff0dc' : '#fff6dd',
    cool ? '#a6e8f6' : blue ? '#ffce88' : playful ? '#fff0a2' : '#ffd293',
  ]
  return {
    ink,
    ground,
    gold,
    edge: fade(ground, '#1e0c18', 0.38),
    accent: fade(ground, ink, 0.47),
  }
}

// Verbal descriptions are searchable cues in the directory, independent
// from the image classifier. Keys are the silhouettes drawn on the light box.
export const motifs = {
  麦羽面包: '麦穗面包 面包翅膀 羽毛面包',
  果泡岛: '胡萝卜 吹泡泡 果蔬泡泡',
  绒沫烘焙: '云朵蛋糕 纸杯蛋糕 杯子蛋糕',
  茶屿七号: '茶叶七号 七字茶杯 叶子茶杯',
  半勺云面: '云朵面碗 筷子面碗 云朵面条',
  拾刻小铺: '星星时钟 星星秒表 钟表星星',
  酥灯小铺: '红灯笼 圆灯笼',
  花雾信箱: '信封花束 鲜花信封 花朵信封 信封',
  丰柚超市: '笑脸购物篮 购物篮 菜篮子',
  琥盏茶社: '盖碗茶 盖碗 带盖茶杯',
  地铁服务台: '地铁列车 地铁车头',
  葵格百货: '方格葵花 葵花 太阳花',
  糖绵朵: '甜筒 棉花糖',
  柔汐运动: '飘带 波浪圆圈 波浪圆环',
  棱舟数码: '纸飞机 三角飞船 菱形飞船',
  绯芒美妆: '星芒花瓣 三颗星芒 闪光花瓣',
  雾铃咖啡: '铃铛 咖啡杯 小铃铛 金铃 铃当 铃铛杯 茶杯铃铛',
  积木小行星: '积木星球 方块星球 星环方块 积木行星',
  攀云社: '云朵山峰 云朵雪山 云和山',
  弧鲸展厅: '鲸鱼 弧形鲸鱼 小鲸鱼',
  光粒科技: '六角晶粒 六边形 节点',
  琉月饰品: '月亮菱形 弯月宝石 月亮宝石',
  蓝枝饮所: '叶子吸管 吸管茶杯 饮料杯',
  昼晷工坊: '日晷 指针圆盘',
  岚纬衣橱: '裙摆 裙子',
  柔芦织造: '芦苇 芦苇叶',
  四格半: '三个方格 四个格子 半个方块',
  棉凫羽衣: '小鸭子 小黄鸭 鸭子',
  垂线档案: '三条竖线 垂线',
  织汀社: '水波经纬 井字水波',
  折鲸书局: '鲸尾 鲸鱼尾巴 鲸鱼的尾巴 书页 翻开的书 鲸鱼尾 鱼尾巴 鱼尾',
  拾露香室: '水滴花瓣 露珠 花瓣水滴',
  镜梢工坊: '叶子眼镜 圆眼镜',
  三屿鞋履: '三角山峰 山峰鞋底',
  焙月咖啡: '月亮咖啡 弯月咖啡 月牙杯',
  青幕小物: '打开的袋子 手提袋',
  银絮工坊: '雪花菱形 菱形雪花',
  风纹跑社: '风纹 风线',
  叠岭装备: '双重山峰 叠山',
  绒球星站: '毛线球 星星毛线',
  脆柚口袋: '笑脸口袋 柚子口袋',
  方芽积木: '方块幼芽 发芽的积木 三个方块',
  橡籽营地: '橡果 橡子',
  茸鹿绘本: '小鹿 鹿角',
  轻跃研究所: '上升箭头 人形箭头',
  空格星球: '方框星球 取景框',
  芽朵童装: '六瓣花 小花嫩芽',
  果狸餐厅: '水果狸猫 狸猫 狸头',
  潮檐滑板: '滑板车 双轮滑板',
  小雀剧场: '小鸟 麻雀 小黄鸟',
  叁茸菌锅: '蘑菇锅 蘑菇 菌菇',
  麦荫小馆: '房子麦穗 屋檐麦穗',
  沸雪火锅: '雪花火苗 火焰雪花 冰火',
  东潮渔社: '小鱼 水波小鱼',
  小柴烤炉: '篝火 柴火 火堆',
  笋衣小院: '竹笋 小院竹笋',
  南塘小碗: '小碗绿芽 碗里发芽',
  炭雀小串: '烤串 串串',
  湖棠餐厅: '莲花 荷花',
  十禾食堂: '禾苗 小碗禾字',
  莓羽甜点: '草莓 小草莓',
  木苔茶屋: '木字茶罐 茶罐',
  一笠蒸铺: '蒸笼 笠帽',
  声轨派对: '声波 波形',
  镜潮空间: '圆形横纹 星球横线',
  星栈影城: '五角星 星星幕布 星星播放键 红星星',
  弦光电玩: '手柄 游戏手柄 闪电手柄',
  云砾工坊: '云朵石头 石头云',
  风弦音乐厅: '双音符 音乐符号',
  青芒露台: '芒果 青芒果',
  拾帧放映厅: '胶片 播放键 胶卷',
  雨签书吧: '书签 下雨的书',
  栈桥咖啡: '桥下咖啡 桥和杯子 拱桥杯',
  云团冰屋: '冰淇淋球 雪花甜筒',
  椿果桌游: '骰子 色子',
  折光展厅: '三棱镜 棱镜',
  脆松糕点: '松果 松子',
  小鱼蒸坊: '蒸鱼 热气小鱼',
  蕉雨果饮: '吸管果汁 香蕉杯',
  榛谷茶点: '坚果 榛子',
  波影镜社: '太阳镜 墨镜',
  墨桃文具: '桃子 笔尖',
  絮岛成衣: '衣架 绿叶衣架',
  杏册皮具: '手提包 皮包',
  花沫围巾: '格纹围巾 流苏围巾',
  小狐披风: '狐狸 狐狸头',
  芽轮车社: '自行车 单车',
  晴蓝泳具: '日出海浪 太阳海浪',
  糯栗饼屋: '板栗 栗子',
  月鳞寿司: '月亮寿司 弯月寿司',
  望灯小馆: '煤油灯 提灯',
  乐谱电台: '音符电波 电波音符',
  幻色画材: '画笔 铅笔',
  木偶剧亭: '木偶人 提线人偶',
} as const satisfies Record<keyof typeof marks, string>

export const motifWords = (name: string) =>
  Object.hasOwn(motifs, name) ? motifs[name as keyof typeof motifs] : ''
export function signColor(p: Place) {
  const m = drawing(p.name)
  return m ? livery(p, m[0]).ground : p.color
}
// Prefer the more specific cue (for instance, a double mountain instead of
// a mountain). An explicit description that fails must not turn into a route
// to an arbitrary shop in that category.
const cues = Object.entries(motifs).flatMap(([name, words]) =>
  words.split(' ').map((token) => ({ name, token })),
)
export function marksIn(query: string) {
  const about = /图案|图标|图形|商标|招牌|店标|店徽|标志|logo|门头|灯箱|画着|印着|牌子上/i.test(query)
  const seek = /(?:找|去|带我|回|到|问|看见|看到|之前|上次|刚才|逛过|几楼|哪一?[里层楼])/.test(query)
  if (
    !seek &&
    !/^(?:.*?)(?:商标|图案|图标|标志|店标|店徽)(?:的?(?:商店|那家店|店|咖啡店|书店|门店))?$/.test(query)
  )
    return
  const implicit =
    /(?:有|带|挂|像|上面|那个|这家|那家).{1,16}(?:店|那家|那个|书局|书店|咖啡|馆|饭店|影院|茶社)/
  if (!about && !implicit.test(query)) return
  const found = cues.filter(({ token }) => query.includes(token))
  if (!found.length) {
    if (/图案|标志|商标|图标|店标|店徽|logo|画着|印着/i.test(query)) return new Set<string>()
    return
  }
  const hits = found.filter(({ token }) => !found.some((o) => o.token !== token && o.token.includes(token)))
  return new Set(hits.map((x) => x.name))
}
