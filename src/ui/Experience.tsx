import { useState } from 'react'
import { ArrowDownToLine, Bot, Check, Compass, MapPin, Trash2 } from 'lucide-react'
import { Modal } from './visuals'
import { seaName } from '../core/ocean'
import type { Simulator } from '../core/simulator'
import {
  CAP,
  clearFeedback,
  compare,
  difficulties,
  emptySummary,
  feedbackRows,
  readFeedback,
  results,
  submit,
  tasks,
  trialStops,
} from '../core/feedback'
import { exportFeedback } from '../export'
import './experience.css'

export function Experience({ s, close }: { s: Simulator; close: () => void }) {
  const [panel, view] = useState('记录反馈')
  const [rows, refresh] = useState(readFeedback)
  const [grade, rate] = useState(0)
  const [flags, flag] = useState(0)
  const [message, status] = useState('')
  const [erase, confirm] = useState(false)
  const [trialOnly, restrict] = useState(false)
  const [roaming, roam] = useState(false)
  const [saved, mark] = useState(false)
  const snapshot = s.journey.snapshot(s)
  const route = roaming ? emptySummary(s.sea) : snapshot
  const { groups, issues, shared } = compare(rows, trialOnly)
  const venue = s.sea ? seaName : '云屿环廊'
  const show = (name: string) => {
    view(name)
    confirm(false)
    status('')
  }
  const submitFeedback = () => {
    if (saved || !grade) return
    if (!submit({ ...route, at: Date.now(), grade, flags })) {
      status('本机无法保存这份反馈，请检查存储空间。')
      return
    }
    mark(true)
    refresh(readFeedback())
    show('两馆对照')
    restrict(route.task === 4)
    status('这份反馈已保存在本机。')
  }
  return (
    <Modal title="体验对照与反馈" dismiss={close} wide>
      <div className="experience">
        <div className="directory-tabs">
          {['记录反馈', '两馆对照', '同名找回'].map((n) => (
            <button key={n} onClick={() => show(n)} aria-pressed={panel === n}>
              {n}
            </button>
          ))}
        </div>
        {panel === '记录反馈' ? (
          <>
            <div className="experience-trip">
              <strong>
                <MapPin size={16} />
                {venue} · {tasks[route.task]}
              </strong>
              {route.task !== 0 ? (
                <>
                  <b>
                    {results[route.status]}
                    {route.cross ? ' · 跨层' : ''}
                    {route.guide ? ' · 导游同行' : ''}
                    {route.manual ? ' · 手动走过' : ''}
                  </b>
                  <p>
                    预计 {route.planned} m　已走 {route.walked} m　移动与换层 {route.seconds} 秒
                  </p>
                  <small>
                    重新规划 {route.replans} 次 · 视觉校正 {route.fixes} 次 ·{' '}
                    {route.remembered ? '目标在地点记忆中' : '目标还未记住'}
                  </small>
                </>
              ) : (
                <p>评价这次自由探索，记录在场馆中遇到的问题。</p>
              )}
            </div>
            {snapshot.task !== 0 && !saved && (
              <button className="text-link" onClick={() => roam(!roaming)}>
                {roaming ? '评价最近一段导航' : '只评价自由探索'}
              </button>
            )}
            <h3>这次找路顺利吗？</h3>
            <div role="group" className="experience-rate" aria-label="顺利程度">
              {[1, 2, 3, 4, 5].map((i) => (
                <button
                  key={i}
                  aria-label={i + ' 分'}
                  disabled={saved}
                  aria-pressed={grade === i}
                  onClick={() => rate(i)}
                >
                  {i}
                  <small>{['很困难', '有点难', '一般', '较顺利', '很顺利'][i - 1]}</small>
                </button>
              ))}
            </div>
            <h3>
              遇到了哪些问题？<small>可多选或跳过</small>
            </h3>
            <div className="experience-tags">
              {difficulties.map((tag, i) => (
                <button
                  key={tag}
                  disabled={saved}
                  aria-pressed={!!(flags & (1 << i))}
                  onClick={() => flag(flags ^ (1 << i))}
                >
                  {tag}
                </button>
              ))}
            </div>
            <p>仅在本机保留最近 {CAP} 份反馈。记录上面的数据与选择，不含输入原文、照片、录音或轨迹。</p>
            <button className="btn primary block" disabled={!grade || saved} onClick={submitFeedback}>
              <Check size={17} />
              {saved ? '已保存反馈' : '保存到本机'}
            </button>
          </>
        ) : panel === '两馆对照' ? (
          <>
            <div className="feedback-filter">
              <strong>
                {trialOnly ? '同名找回任务' : '全部反馈'} · {groups[0].count + groups[1].count} 份
              </strong>
              <button className="text-link" onClick={() => restrict(!trialOnly)}>
                {trialOnly ? '看全部反馈' : '只看同名找回'}
              </button>
            </div>
            <div className="experience-table">
              <b>本机记录</b>
              <b>商场</b>
              <b>水族馆</b>
              <span>反馈份数</span>
              {groups.map((g, i) => (
                <strong key={i}>{g.count}</strong>
              ))}
              <span>顺利程度 / 5</span>
              {groups.map((g, i) => (
                <strong key={i}>{g.grade}</strong>
              ))}
              <span>到达 / 已结束</span>
              {groups.map((g, i) => (
                <strong key={i}>{g.routes ? g.arrived + ' / ' + g.routes : '—'}</strong>
              ))}
            </div>
            <p>到达统计只用已有结果的导航反馈。相同玩家可多次记录，分数仅供试走对照。</p>
            <h3>两馆都遇到的问题</h3>
            {shared.length ? (
              <p className="shared">{shared.map((t) => t.label).join('、')}</p>
            ) : (
              <p>
                {groups.some((g) => !g.count)
                  ? '两边都有反馈后，这里会列出共同选中的问题。'
                  : '当前记录没有共同选中的问题。'}
              </p>
            )}
            {!!issues.length && (
              <div className="experience-table counts">
                <b>问题票数</b>
                <b>商场</b>
                <b>水族馆</b>
                {issues.map(({ label, a, b }) => (
                  <div key={label} className={a && b ? 'both' : ''}>
                    <span>{label}</span>
                    <span>{a}</span>
                    <span>{b}</span>
                  </div>
                ))}
              </div>
            )}
            {erase ? (
              <>
                <p>清除两个场馆在本机的全部反馈？不会改变地点记忆和游玩进度。</p>
                <footer>
                  <button className="btn" onClick={() => confirm(false)}>
                    取消
                  </button>
                  <button
                    className="btn danger"
                    onClick={() => {
                      if (clearFeedback()) {
                        refresh([])
                        confirm(false)
                        mark(false)
                        flag(0)
                        rate(0)
                        status('已清空本机反馈。')
                      } else status('无法清空本机反馈。')
                    }}
                  >
                    确认清空
                  </button>
                </footer>
              </>
            ) : (
              <footer>
                <button className="danger-link" disabled={!rows.length} onClick={() => confirm(true)}>
                  <Trash2 size={16} />
                  清空反馈
                </button>
                <button
                  className="btn"
                  disabled={!rows.length}
                  onClick={async () => {
                    try {
                      status(await exportFeedback(feedbackRows(rows)))
                    } catch {
                      status('导出失败，请检查下载目录。')
                    }
                  }}
                >
                  <ArrowDownToLine size={16} />
                  导出全部反馈 CSV
                </button>
              </footer>
            )}
          </>
        ) : (
          <>
            <div className="experience-trip">
              <strong>
                <Bot size={19} />
                先跟导游走两站，再找回第一站
              </strong>
              <p>两站名字相同，所在楼层和眼前的景物不同。每站停到眼镜自动记住，再继续。</p>
            </div>
            <ol className="trial-stops">
              <li>
                <b>云屿环廊</b>
                <span>1F 金环喷泉 → B1 纸鹤光瀑</span>
              </li>
              <li>
                <b>{seaName}</b>
                <span>1F 蓝色水母 → 2F 粉色水母</span>
              </li>
            </ol>
            <p>
              第一站按 N 前往下一站。到第二站后，按 Enter 用自己的话找回第一站。回程结束按 P 记录感受，再按 M
              去另一个场馆。
            </p>
            <p>开始会替换当前引导。保留地点记忆和收藏。</p>
            <button
              className="btn primary block"
              onClick={() => {
                if (s.escort.begin(s, trialStops(s))) close()
                else status('暂时不能开始，请先完成换层。')
              }}
            >
              <Compass size={17} />在{venue}试走
            </button>
          </>
        )}
        {message && (
          <p className="note-line" role="status">
            {message}
          </p>
        )}
      </div>
    </Modal>
  )
}
