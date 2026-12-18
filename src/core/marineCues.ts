import { galleries } from './ocean'
import type { Destination } from './mall'

// A feature identifies a set of candidates. A second turn intersects it
// with the current choices instead of falling through to another floor.
export function marineCues(q: string, choices?: Destination[]) {
  if (/壁画|墙绘|墙画|隧道北口|北边的墙|墙上.*(?:蝠鲼|鳐鱼|魔鬼鱼)|鱼.*墙上/.test(q)) return ['6-mural']
  if (/鲸尾门|鲸尾.*(?:入口|出口)/.test(q)) return ['6-gate']
  const moon = /海月|圆柱(?:缸|水母)/.test(q)
  const jelly = moon || /水母|发光的?伞|透明伞|长触手|星点水母|蓝光|粉光|紫光/.test(q)
  const picking = choices?.some((p) => p.id.endsWith('-moon') || p.id === '7-stars')
  if (jelly || (picking && /蓝|粉|紫|玫瑰/.test(q))) {
    if (/蓝|冷光|天青|靛青/.test(q) && !/蓝紫/.test(q)) return ['6-moon']
    if (/粉|玫瑰|红色|暖光/.test(q)) return ['7-moon']
    if (/紫|斑点|星|长触手/.test(q)) return moon ? [] : ['7-stars']
    if (/黄|绿色|橙色|白色|黑色/.test(q)) return []
    return moon ? ['6-moon', '7-moon'] : ['6-moon', '7-moon', '7-stars']
  }
  if (/隧道|海底(?:通道|走廊|长廊)|透明拱|玻璃拱|头顶.*鱼|鱼.*头顶|玻璃通道|水下通道/.test(q))
    return ['6-tunnel']
  if (/鲸鲨|鲸鱼|巨幕|大玻璃|远洋|大鱼缸|大水箱|大缸|大鱼|巨型鱼|星斑|斑点大鱼/.test(q)) return ['6-ocean']
  if (/礁鲨|鲨鱼|鲨影|黑鳍/.test(q)) return ['6-tunnel']
  if (/蝠鲼|鳐鱼|魔鬼鱼|飞毯|鱼翅膀|像风筝|浅滩|扁扁/.test(q)) return ['6-ray']
  if (/海龟|乌龟|龟壳|绿龟|绿蠵龟/.test(q)) return ['7-turtle']
  if (/海藻|水草|海带|海草|巨藻|藻林|森林|金色鱼/.test(q)) return ['7-forest']
  if (/小丑鱼|橘白|橙白|橙色小鱼|海葵|琉璃|礁湖/.test(q)) return ['7-reef']
  if (/珊瑚花园|扇形珊瑚|红色珊瑚|蝴蝶鱼|热带鱼|珊瑚丛/.test(q)) return ['6-coral']
  if (/珊瑚/.test(q)) return ['6-coral', '7-reef']
  if (/风暴|漩涡|旋涡|打转|绕圈|转圈|旋转|回旋|银鳞|银鲹|龙卷风|鱼阵/.test(q)) return ['7-swirl']
  if (/沙丁鱼|银潮|银色鱼墙|小鱼群|成群小鱼/.test(q)) return ['6-shoal']
  if (/鱼群|成群的鱼/.test(q)) return ['6-shoal', '7-swirl']
  if (/出口|进来|门口|入口|大门|离开(?:这里|水族馆)|出去|出门|检票口|大堂/.test(q)) return ['6-gate']
  if (/展点|展区|展馆|展厅|看过哪|哪些动物|观测点/.test(q)) return [...galleries.keys()]
}
