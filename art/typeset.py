"""Regenerate the outlined artwork, using fontTools 4.59.2 (build time only).

Run from the project root. Put the OFL originals in .tmp/lettering using
<directory>-<file> as filenames or use --download to fetch missing files.
The local graphics contain only the characters needed by the fictional signs.
"""

import hashlib
import json
from pathlib import Path
import re
import string
import sys
from urllib.request import urlopen

base = Path(__file__).resolve().parents[1]
folder = base / '.tmp/lettering'
sys.path.insert(0, str(base / '.tmp/typekit'))
from fontTools.ttLib import TTFont
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

families = {
    "brush": "MaShanZheng",
    "pen": "ZhiMangXing",
    "round": "ZCOOLKuaiLe",
    "song": "ZCOOLXiaoWei",
    "tall": "ZCOOLQingKeHuangYou",
    "hand": "LongCang",
    "retro": "Pacifico",
    "slab": "Bungee",
    "serif": "DMSerifDisplay"
}
extra = {
    'hand': '茶点试饮芳草集花艺展廊今日花集鲜味市集花艺展廊旅行手账站茶香小铺手作礼物周末集市室今日花集临时展台手冲休息处',
    'song': '城市剪影香气岛声光剧亭光影展廊新书小展礼物博物馆水族馆珊瑚海月穹顶潮汐蓝屿听涛序厅海底隧道深蓝剧场暮星港鲸歌之窗微光浅湾漂流剧目远洋巨幕鲨影隧道珊瑚花园银潮鱼群鳐鱼浅滩海月展厅海藻森林海龟湾琉璃礁湖银鳞风暴星灯水母澜汀水族馆潜入城市光影美术展',
    'brush': '花艺展廊周末集市茶香手作海洋漫游潮汐水族馆澜汀远洋巨幕鲨影隧道海月展厅星灯水母海藻森林',
    'round': '周末展台拼图小展模型工坊潮汐水族馆游乐珊瑚海遇见鲸鱼奇妙旅程',
    'tall': '晴蓝南门影音茶歇周末展台',
    'pen': '茶花香堂集',
}
source = (base / 'src/scene/marks.ts').read_text(encoding='utf8')
styles = dict(re.findall(r"^\s*(\w+):\s*'(\w+)'", source.split('export const scripts = ')[1].replace(chr(34), chr(39)), re.M))
items = dict(re.findall(r"^\s*(\w+):\s*\[\s*'(\w+)'", source.replace(chr(34), chr(39)), re.M))
assert len(items) == 94, len(items)
characters = {k: set(v) for k, v in extra.items()}
for name, style in items.items():
    characters[styles[style]].update(name)
for family in ['slab', 'serif', 'retro']:
    characters[family] = set(string.ascii_letters + "0123456789+&.-'")
origins = ['虚构场馆的字标使用下列开源字形制作。字形仅用于美术资源。']
graphics = {}
missing = []
folder.mkdir(parents=True, exist_ok=True)
for key, family in families.items():
    directory = family.lower()
    url = 'https://raw.githubusercontent.com/google/fonts/main/ofl/' + directory + '/'
    def obtain(file):
        path = folder / (directory + '-' + file)
        if not path.exists() and '--download' in sys.argv:
            path.write_bytes(urlopen(url + file, timeout=120).read())
        return path
    src = obtain(family + '-Regular.ttf')
    licence = obtain('OFL.txt').read_text(encoding='utf-8-sig').strip()
    assert 'OPEN FONT LICENSE' in licence.upper()
    origins += [family + '\n' + url + src.name.split('-',1)[1] + '\nSHA-256 ' +
                hashlib.sha256(src.read_bytes()).hexdigest() + '\n' + licence]
    with TTFont(str(src), lazy=True) as font:
        cmap = font.getBestCmap()
        gs = font.getGlyphSet()
        out = {}
        for ch in sorted(characters[key]):
            if ord(ch) not in cmap:
                missing.append((key, ch))
                continue
            glyph = gs[cmap[ord(ch)]]
            pen = BoundsPen(gs)
            glyph.draw(pen)
            x, y, r, t = pen.bounds
            svg = SVGPathPen(gs, ntos=lambda n: str(round(n)))
            glyph.draw(TransformPen(svg, (1,0,0,-1,0,0)))
            out[ch] = [round(x), -round(t), round(r-x), round(t-y), glyph.width, svg.getCommands()]
        graphics[key] = out
        print(key,len(out))
print('Missing:', missing)
(base / 'docs/艺术字许可.txt').write_text('\n\n'.join(origins)+'\n',encoding='utf-8')
if missing:
    raise ValueError('Some titles are missing glyphs')
handwriting = {k: graphics.pop(k) for k in ('brush', 'pen', 'hand')}
for name, group in (('lettering', graphics), ('penmanship', handwriting)):
    (base / ('src/scene/'+name+'.json')).write_text(
        json.dumps(group,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')
