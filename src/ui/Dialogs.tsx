import { useState, type ReactNode } from 'react'
import {
  Activity,
  MessagesSquare,
  MapPinned,
  Check,
  ArrowDownToLine,
  ChevronRight,
  Clock3,
  Compass,
  Footprints,
  History,
  Search,
  RotateCcw,
  Settings,
  Eye,
  Trash2,
  Glasses,
} from 'lucide-react'
import { seaName } from '../core/ocean'
import { Experience } from './Experience'
import type { Simulator, Mode } from '../core/simulator'
import { dist, levelsOf, kindNames, level, placesFor, searchText, type Destination } from '../core/mall'
import { metrics, type Sample } from '../core/localization'
import { exportTrace } from '../export'
import { Modal, Switch, Choice, PlaceRow, since } from './visuals'
import { routeSteps, policies, policyNames } from '../core/route'

import { GuideMenu } from './Tour'
import { SpeechCheck } from './Voice'

export type Sheet =
  | 'feedback'
  | 'venues'
  | 'guide'
  | 'settings'
  | 'lab'
  | 'help'
  | 'memory'
  | 'destinations'
  | 'reset'
  | 'ride'
  | 'clear'
  | 'details'
interface Props {
  sim: Simulator
  sheet: Sheet
  change: (s: Sheet | null) => void
  start: (m: Mode) => void
  switchVenue: () => void
  go: (p: Destination) => void
  update: () => void
  backtrack: () => void
}
function Setting({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="setting">
      <b>{label}</b>
      {children}
    </div>
  )
}
function Chart({ rows }: { rows: Sample[] }) {
  const view = rows.slice(-120)
  const max = Math.max(0.5, ...view.flatMap((s) => [s[8], s[9]]))
  const line = (n: 8 | 9) =>
    view
      .map((s, i) => [6 + (i * 426) / Math.max(1, view.length - 1), 98 - (s[n] / max) * 89].join(','))
      .join(' ')
  const a = metrics(rows, 8),
    b = metrics(rows, 9)
  return (
    <div className="trace-chart">
      <div className="chart-head">
        <b>水平定位误差</b>
        <span>最近 {view.length} 个样本 · 米</span>
      </div>
      <svg viewBox="0 0 440 110" role="img" aria-label="纯步行推算与融合估计的定位误差曲线">
        {[9, 39, 69, 99].map((y) => (
          <line key={y} x1="3" x2="435" y1={y} y2={y} stroke="#b69f8b" strokeDasharray="4 3" />
        ))}
        <polyline points={line(8)} fill="none" stroke="#ab5b2b" strokeWidth="2.4" />
        <polyline points={line(9)} fill="none" stroke="#455583" strokeWidth="2.4" />
        {view.length < 2 && (
          <text x="220" y="56" fontSize="13" textAnchor="middle" fill="#765837">
            开始行走后显示对比
          </text>
        )}
      </svg>
      <div className="chart-row">
        <span>全部 {rows.length} 个样本</span>
        <span>均方根误差</span>
        <span>95% 分位</span>
      </div>
      <div className="chart-row">
        <span>
          <i />
          纯步行推算
        </span>
        <span>{a.rmse.toFixed(2)} m</span>
        <span>{a.p95.toFixed(2)} m</span>
      </div>
      <div className="chart-row">
        <span>
          <i />
          融合估计
        </span>
        <span>{b.rmse.toFixed(2)} m</span>
        <span>{b.p95.toFixed(2)} m</span>
      </div>
    </div>
  )
}
function Directory({ sim, sheet, change, go, backtrack }: Props) {
  const memories = sheet === 'memory'
  const [query, setQuery] = useState('')
  const q = query.replace(/\s/g, '').toLowerCase()
  const results: Destination[] = memories
    ? sim.memory
    : placesFor(sim.pos.floor)
        .slice()
        .sort(
          (a, b) =>
            Math.abs(a.floor - sim.pos.floor) - Math.abs(b.floor - sim.pos.floor) ||
            dist(sim.pos, a) - dist(sim.pos, b),
        )
  const matches = results.filter(
    (p) =>
      searchText(p).includes(q) ||
      (memories &&
        sim.memory
          .find((m) => m.id === p.id)
          ?.note.toLowerCase()
          .includes(q)),
  )
  return (
    <Modal title={memories ? '地点记忆' : '目的地'} dismiss={() => change(null)} wide>
      <div className="directory-tabs">
        <button
          aria-pressed={memories}
          onClick={() => {
            change('memory')
            setQuery('')
          }}
        >
          <History size={16} />
          去过的地方 · {sim.memory.length}
        </button>
        <button
          aria-pressed={!memories}
          onClick={() => {
            change('destinations')
            setQuery('')
          }}
        >
          <Compass size={16} />
          所有地点
        </button>
      </div>
      <div className="lookup">
        <Search size={17} />
        <input
          aria-label="搜索地点"
          autoFocus={!memories}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={memories ? '找一找眼镜记住的地方' : '输入名称、楼层或品类'}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing && matches[0]) go(matches[0])
          }}
        />
      </div>
      {memories && <p className="explain">眼镜自动记录停留地点。选择一个地点即可返回。</p>}
      <div className="place-list">
        {matches.map((p) => {
          const record = sim.memory.find((m) => m.id === p.id)
          return (
            <PlaceRow
              p={p}
              key={p.id}
              go={() => go(p)}
              sub={
                memories && record
                  ? (record.note ? record.note + ' · ' : '') +
                    since(record.savedAt) +
                    ' · ' +
                    {
                      sight:
                        p.kind === 'landmark' || p.kind === 'gate'
                          ? '景物识别'
                          : sim.sea
                            ? '展区识别'
                            : '店招识别',
                      stay: '到访',
                      start: '行程起点',
                      pause: '停留',
                      named: '命名地点',
                    }[record.evidence] +
                    (record.visits > 1 ? ' · ' + record.visits + ' 次' : '')
                  : kindNames[p.kind]
              }
            />
          )
        })}
        {!matches.length && (
          <p className="empty">
            {query ? '没有找到匹配地点，试试其他说法。' : '去附近逛逛，停留后眼镜会自动记住。'}
          </p>
        )}
      </div>
      {memories && (
        <footer>
          <button className="danger-link" onClick={() => change('clear')} disabled={!sim.memory.length}>
            <Trash2 size={14} />
            清空记忆
          </button>
          <button className="btn" disabled={sim.trail.length < 2 || !!sim.transfer} onClick={backtrack}>
            <RotateCcw size={16} />
            原路返回
          </button>
        </footer>
      )}
    </Modal>
  )
}
export default function Dialogs(props: Props) {
  const { sim, sheet, change, update, start } = props,
    s = sim.settings
  const [message, status] = useState('')
  const close = () => change(null)
  const toggle = (key: 'anchors' | 'visual' | 'audio' | 'reflection' | 'crowd', name: string) => (
    <Setting label={name}>
      <Switch
        label={name}
        checked={s[key]}
        change={(b) => {
          s[key] = b
          sim.onChange()
        }}
      />
    </Setting>
  )
  const nav = (label: string, t: Sheet, icon: ReactNode) => (
    <button className="menu-link" onClick={() => change(t)}>
      {icon}
      {label}
      <ChevronRight size={17} />
    </button>
  )
  if (sheet === 'feedback') return <Experience s={sim} close={close} />
  if (sheet === 'venues')
    return (
      <Modal title="切换场馆" dismiss={close} wide>
        <div className="destinations-pair">
          {[
            {
              sea: false,
              name: '云屿环廊',
              image: 'atrium',
              caption: '商场 · 六层',
              detail: '认店招、逛中庭，再回到去过的店。',
            },
            {
              sea: true,
              name: seaName,
              image: 'pelagic',
              caption: '水族馆 · 两层',
              detail: '走过鲨影隧道，找出两座同名展厅。',
            },
          ].map((item) => {
            const current = sim.sea === item.sea
            return (
              <button
                key={item.name}
                aria-label={(current ? '继续游览' : '进入') + item.name}
                onClick={current ? close : props.switchVenue}
                aria-current={current ? 'location' : undefined}
              >
                <div>
                  <img src={'/scenes/' + item.image + '.jpg'} alt="" />
                  <span>{item.caption}</span>
                </div>
                <b>{item.name}</b>
                <small>{item.detail}</small>
                <strong>
                  {current ? (
                    <>
                      <Check size={17} />
                      正在游览
                    </>
                  ) : (
                    <>
                      进入场馆 <ChevronRight size={17} />
                    </>
                  )}
                </strong>
              </button>
            )
          })}
        </div>
        <p className="visit-note">本次运行中，切换场馆会保留位置、路线与记忆。按 B 可请机器人带路。</p>
        {nav('体验对照与反馈', 'feedback', <MessagesSquare size={17} />)}
      </Modal>
    )
  if (sheet === 'guide') return <GuideMenu s={sim} close={close} />
  if (sheet === 'memory' || sheet === 'destinations') return <Directory {...props} />
  if (sheet === 'clear')
    return (
      <Modal title="清空本次地点记忆" dismiss={close}>
        <p>将清除本行程中自动记下的地点、标识和到访画面，无法撤销。后续停留仍会自动生成记忆。</p>
        <footer>
          <button className="btn" onClick={() => change('memory')}>
            取消
          </button>
          <button
            className="btn danger"
            onClick={() => {
              sim.memory = []
              sim.onChange()
              close()
            }}
          >
            确认清空
          </button>
        </footer>
      </Modal>
    )
  if (sheet === 'ride') {
    const p = sim.landing
    if (!p) return null
    const list = levelsOf(sim.pos.floor).filter(
      (f) => f !== sim.pos.floor && (p.kind === 'lift' || Math.abs(f - sim.pos.floor) === 1),
    )
    return (
      <Modal title={'搭乘' + p.name} dismiss={close}>
        <p>你已到达换层点，选择要前往的楼层。</p>
        <div className="lift-grid">
          {list.map((f) => (
            <button
              key={f}
              className={'btn' + (sim.suggestedFloor === f ? ' primary' : '')}
              onClick={() => {
                if (sim.board(f)) close()
              }}
            >
              {level(f)}
              {sim.suggestedFloor === f ? ' · 路线' : ''}
            </button>
          ))}
        </div>
      </Modal>
    )
  }
  if (sheet === 'details')
    return (
      <Modal title={'前往 ' + (sim.goal?.name ?? '目的地')} dismiss={close}>
        <ol className="directions">
          {routeSteps(sim.route, sim.goal?.name ?? '').map((t, i) => (
            <li key={i}>{t}</li>
          ))}
        </ol>
        <footer>
          <button
            className="btn"
            onClick={() => {
              sim.cancel()
              close()
            }}
          >
            结束导航
          </button>
          <button
            className="btn primary"
            onClick={() => {
              sim.pauseGuidance(!sim.guidancePaused)
              close()
            }}
          >
            {sim.guidancePaused ? '恢复引导' : '暂停引导'}
          </button>
        </footer>
      </Modal>
    )
  if (sheet === 'reset')
    return (
      <Modal title="开始一段行程" dismiss={close}>
        <p>将从所选起点重新出发，并结束当前引导。保留该模式的地点记忆，重新记录本次轨迹。</p>
        {sim.sea ? (
          <button className="start-at" onClick={() => start('aquarium')}>
            <Compass size={22} />
            <span>
              <b>海洋大厅</b>
              <small>回到一楼远洋巨幕前，保留观测手册</small>
            </span>
            <ChevronRight size={16} />
          </button>
        ) : (
          <>
            <button className="start-at" onClick={() => start('demo')}>
              <Compass size={22} />
              <span>
                <b>前往雾铃咖啡</b>
                <small>从西庭出发，体验自动记忆与返程</small>
              </span>
              <ChevronRight size={16} />
            </button>
            <button className="start-at" onClick={() => start('personal')}>
              <Footprints size={22} />
              <span>
                <b>自由探索</b>
                <small>从南门入口出发，自行寻找目的地</small>
              </span>
              <ChevronRight size={16} />
            </button>
          </>
        )}
      </Modal>
    )
  if (sheet === 'help')
    return (
      <Modal title="佩戴与操作指南" dismiss={close} wide>
        <div className="help">
          <h3>走一遍，试着找回来</h3>
          {sim.sea ? (
            <p>
              按 B
              请导游带路，或说“带我去蓝光水母缸”。到达后停留片刻，再说“去二楼海月展厅”。试着问“刚才的蓝色水母在哪一层”，再说“带我过去”。
            </p>
          ) : (
            <p>
              按 V
              说“去雾铃咖啡”，看到路线后沿箭头自己走过去。眼镜在你到店停留时记住位置。接着说“去二楼书店”，到达后说“带我回刚才那家咖啡店”。
            </p>
          )}
          <SpeechCheck />
          <div className="keys">
            <kbd>M</kbd>切换场馆，保留各自的游览进度
            <kbd>P</kbd>试走同名地点、记录反馈、查看两馆对照
            <kbd>W A S D</kbd>行走，按住 Shift 加快步伐
            <kbd>鼠标</kbd>按住拖动环顾，双击锁定鼠标，Esc 释放
            <kbd>Q / E</kbd>向左或向右转身
            <kbd>触屏</kbd>左侧按住滑动行走，右侧拖动环顾
            <kbd>I</kbd>隐藏或恢复镜片上的辅助提示
            <kbd>F</kbd>坐下或起身、开始游玩、在电梯旁选楼层
            <kbd>C</kbd>面向附近路人，与对方聊天或询问线索
            <kbd>B / N</kbd>召唤导游或换装、到站后前往下一站
            <kbd>J</kbd>
            {sim.sea ? '打开观测手册，靠近展点按 F 取景' : '打开游乐手册，查看机台、寻宝故事和收藏'}
            <kbd>Tab / T</kbd>查看地点记忆、选择目的地
            <kbd>Enter</kbd>输入自然语言，支持接着说“第二个”
            <kbd>V</kbd>说话，停顿后自动处理。再按一次可提前结束收音
            <kbd>Esc</kbd>暂停或继续仿真
            <kbd>F11</kbd>桌面版切换全屏，右上角退出，下次从西庭重新开始
          </div>
          <h3>让导游领路</h3>
          <p>
            按 B
            选择导游。赤隼、澜鳐、银翼分别取形于猎隼、蝠鲼和雪鸮。试试说“导游，换上蝠鲼铠甲”。转弯时看手势和背上的橙色箭头，举掌亮起双竖线时，导游在等你。
          </p>
          <h3>眼镜怎样记忆</h3>
          <p>
            眼镜能识别{sim.sea ? '展牌、展缸和壁画' : '店招、中庭和门厅'}。认出后停留约 1.7 秒，或在到达点停留
            3 秒，即可自动记录。在其他位置行走后驻足 6
            秒，会记为附近停留点。快速经过不计到访。以上均为模拟时间。
            停在展区、中庭、展台或门厅并看向地标时，眼镜也会为这条记忆留一张小图。
          </p>
          <p>
            场馆和商户均为虚构。标识候选框由三维模型提供，分类器读取仿真像素。眼镜不采集真实摄像头或
            GPS。数据保存在本机，仅供实验。
          </p>
        </div>
      </Modal>
    )
  if (sheet === 'lab')
    return (
      <Modal title="定位实验" dismiss={close} wide>
        <Chart rows={sim.samples} />
        <p className="note-line">
          已走 {sim.walked.toFixed(1)} 米 · {sim.sea ? '展牌' : '店招'}校正 {sim.tracker.visualFixes} 次 ·
          合成地标校正 {sim.tracker.syntheticFixes} 次 · 滤波拒绝 {sim.tracker.rejected} 次
        </p>
        <Setting label="传感器噪声">
          <Choice
            items={[
              ['low', '低'],
              ['normal', '标准'],
              ['high', '高'],
            ]}
            value={s.noise}
            choose={(v) => {
              s.noise = v
              sim.onChange()
            }}
          />
        </Setting>
        {toggle('visual', sim.sea ? '展牌视觉校正' : '店招视觉校正')}
        {toggle('anchors', '合成地标校正')}
        <p className="explain">
          两条曲线共用步长和航向观测。融合估计始终使用通道约束与换层位置。标识来自仿真画面，合成地标由传感器模型产生。开关仅影响后续定位。景物识别帮助记忆地点，不修正坐标。
        </p>
        <button
          className="btn primary block"
          onClick={async () => {
            try {
              status(await exportTrace(sim.samples))
            } catch (e) {
              status('导出失败 ' + e)
            }
          }}
        >
          <ArrowDownToLine size={16} />
          导出定位样本 CSV
        </button>
        {message && <p className="note-line">{message}</p>}
      </Modal>
    )
  return (
    <Modal title="仿真已暂停" dismiss={close}>
      <div className="app-caption">
        <Glasses size={18} />
        智能眼镜室内记忆导航仿真系统
      </div>
      <Setting label="模拟倍速">
        <Choice
          items={[
            [1, '1×'],
            [2, '2×'],
            [4, '4×'],
            [8, '8×'],
          ]}
          value={s.speed}
          choose={(n) => {
            s.speed = n
            sim.onChange()
          }}
        />
      </Setting>
      {!sim.transfer && (
        <Setting label="跨层路线">
          <Choice
            items={policies.filter((p) => !sim.sea || p !== 'escalator').map((p) => [p, policyNames[p]])}
            value={s.policy}
            choose={(p) => {
              sim.setPolicy(p)
              update()
            }}
          />
        </Setting>
      )}
      <Setting label={sim.sea ? '场馆客流' : '商场客流'}>
        <Choice<'off' | 'quiet' | 'lively' | 'peak'>
          items={[
            ['off', '关闭'],
            ['quiet', '舒缓'],
            ['lively', '热闹'],
            ['peak', '高峰'],
          ]}
          value={s.crowd ? s.density : 'off'}
          choose={(value) => {
            s.crowd = value !== 'off'
            if (value !== 'off') s.density = value
            sim.onChange()
          }}
        />
      </Setting>
      {toggle('reflection', sim.sea ? '水光与倒影' : '地面与店面反射')}
      {toggle('audio', '导航提示音')}
      {!sim.transfer && nav('切换场馆', 'venues', <MapPinned size={17} />)}
      {!sim.transfer && nav('体验对照与反馈', 'feedback', <MessagesSquare size={17} />)}
      {nav('定位实验', 'lab', <Activity size={17} />)}
      {nav('操作指南', 'help', <Eye size={17} />)}
      {nav('重新出发', 'reset', <Clock3 size={17} />)}
      <footer>
        <button className="btn primary block" onClick={close}>
          <Settings size={16} />
          继续仿真
        </button>
      </footer>
    </Modal>
  )
}
