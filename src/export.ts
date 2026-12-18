import { invoke, isTauri } from '@tauri-apps/api/core'
import type { Sample } from './core/localization'

export async function exportTrace(rows: Sample[]) {
  if (isTauri()) {
    const path = await invoke<string>('export_trace', { rows })
    return '已导出至 ' + path
  }
  const csv =
    't_s,floor,true_x,true_z,pdr_x,pdr_z,est_x,est_z,pdr_error_m,est_error_m,fixes,synthetic_fixes,visual_fixes,rejected\r\n' +
    rows.map((r) => r.join(',')).join('\r\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = '定位实验-' + Date.now() + '.csv'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return '已导出定位样本 CSV'
}

export async function exportFeedback(rows: number[][]) {
  if (!rows.length) return '请先添加反馈'
  if (isTauri()) return '已导出至 ' + (await invoke<string>('export_feedback', { rows }))
  const csv =
    'time_ms,sea,task,status,cross_floor,guide,manual,planned_m,walked_m,active_s,replans,visual_fixes,in_memory,rating,turn,sign,memory,names,language,guide_gap,crowd,motion\r\n' +
    rows.map((row) => row.join(',')).join('\r\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = '场馆体验对照-' + Date.now() + '.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return '已导出反馈 CSV'
}
