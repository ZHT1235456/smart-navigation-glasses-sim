// No microphone and no audio files. Both synthesis and recognition use memory streams.
import { spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { seaStart } from '../src/core/ocean'
import { places, seaPlaces, catalogue as byId } from '../src/core/mall'
import { DEMO_START, DEMO_GOAL } from '../src/core/simulator'
import { remember, type Memory } from '../src/core/memory'
import { interpret, needsTravelChoice } from '../src/core/dialogue'

const mall = [
  '去二楼书店',
  '带我回刚才那家咖啡店',
  '去最近的洗手间',
  '带我去五楼电影院，不走扶梯',
  '我现在在哪里',
  '去雾铃咖啡',
  '带我回南门',
  '暂停导航',
  '去四楼吃火锅',
  '原路返回',
  '我刚去的绿色门头咖啡馆',
  '请带我去五楼的星栈影城',
  '我想喝拿铁',
  '领我回之前去过的面包店',
  '请告诉我最近的洗手间在哪里',
  '带我回二楼的书店',
  '去花艺展廊',
  '去一楼雾铃咖啡',
  '去二楼书店，不走扶梯',
  '上次喝咖啡的那家店在几楼',
  '带我过去',
  '刚才喝咖啡的地方在哪一层',
  '我想喝咖啡',
  '二楼那家',
  '上次看书的地方在哪里',
  '去最近的卫生间',
  '刚才去过的那家店叫什么名字',
  '回上次去过的绿色招牌咖啡店',
  '我不想坐扶梯',
  '我要到地下的超市去',
  '带我去离这儿最近的洗手间',
  '我想看电影',
  '带我去三楼的玩具店',
  '回到刚才的书店',
  '导航到最近的咖啡店',
  '我想找个地方坐一坐',
  '能带我去买面包吗',
  '我想去五楼看电影',
  '这里有洗手间吗',
  '去哪里能买到咖啡',
  '我去过哪些地方',
  '带我回刚才那家店',
  '我不想坐直梯',
  '只乘扶梯',
  '去二楼书店，不坐电梯',
  '用时最快',
  '我想坐扶梯',
  '可以坐扶梯',
  '别走扶梯',
  '只乘直梯',
  '只坐扶梯',
  '只走扶梯',
  '我累了找个地方坐坐',
  '去花园长椅',
  '找个空位',
  '我想抓娃娃',
  '去五楼玩翻牌',
  '带我去星团抓娃娃机',
  '去有折纸飞鸟的水池',
  '带我去有山水灯柱的地方',
  '去有金色圆环的喷泉',
  '带我回刚才有金色圆环的喷泉',
  '刚才有折纸飞鸟的水池在哪一层',
  '去三楼有蓝色环灯的花园',
  '去二楼那座透明的桥',
  '带我去四楼西庭玻璃连桥',
  '去有飞鸟的水景，不走扶梯',
  '去有铃铛标志的店',
  '请机器人带我去有铃铛标志的店',
  '去有鲸尾图案的店',
  '回有铃铛商标的咖啡店',
  '带我回刚才看到金环喷泉的地方',
  '带我参观',
  '叫导游',
  '导游换上蓝色披风',
  '换成银翼',
  '导游等一下',
  '下一站',
  '结束导览',
  '介绍一下这里',
]
const negative = [
  '你听得到吗',
  '你知道现在几点吗',
  '今天天气怎么样',
  '你是谁',
  '商场人很多',
  '很好',
  '我不会点餐',
  '我爱喝水',
  '结成夫妻',
  '今天天气真好',
  '这儿的灯光真亮',
  '那只鸟飞得很高',
  '这些折纸飞鸟真好看',
  '那个金色圆环很漂亮',
  '我喜欢这里的喷泉',
  '这件披风真好看',
]
const marine = [
  '带我去远洋巨幕',
  '去看鲸鲨',
  '导游换上红色披风',
  '换成澜鳐',
  '去看鲨鱼',
  '我想看鲸鲨',
  '带我去看鲸鲨',
  '去鲨影隧道',
  '去海底隧道',
  '导游带我去看鲨鱼',
  '导游带我去看海龟',
  '带我去看小丑鱼',
  '去二楼海龟湾',
  '去二楼海藻森林',
  '带我去鳐鱼浅滩',
  '带我去蝠鲼壁画',
  '去银潮鱼群',
  '去珊瑚花园',
  '去银鳞风暴',
  '去玻璃隧道',
  '去看紫色水母',
  '去看蓝色的水母',
  '去二楼海月展厅',
  '海月展厅在哪里',
  '粉色那个',
  '我刚才看的蓝色水母在哪一层',
  '现在带我过去',
  '带我回刚才看蓝色水母的地方',
  '刚才看的蓝色水母在哪一层',
  '带我回刚才的蓝色水母缸',
  '去潮汐直梯',
  '带我参观',
  '下一站',
  '结束导览',
  '介绍一下这里',
  '去出口',
]
for (const water of [false, true]) {
  const commands = water ? marine : mall
  const ignored = water
    ? [
        '你是谁',
        '你听得到吗',
        '我喜欢这里的水母',
        '这些鱼真漂亮',
        '水族馆里人好多',
        '海龟好可爱',
        '海龟停下了',
        '一旦停下',
        '今天吃什么',
        '海月展厅好美',
        '我刚才拍照了',
        '这个机器人真好看',
        '导游的披风真好看',
      ]
    : negative
  const phrases = [...commands, ...ignored]
  const native = readFileSync('src-tauri/src/dictate.ps1', 'utf8')
  const script = native
    .replace('$recognizer.SetInputToDefaultAudioDevice()', '$recognizer.SetInputToWaveStream($pcm)')
    .replaceAll('[Console]::Write($result.Text)', 'Write-Output $result.Text')
  if (/DefaultAudioDevice/i.test(script) || !script.includes('SetInputToWaveStream($pcm)'))
    throw Error('Test requires a memory stream')
  const program = `
$ErrorActionPreference='Stop'
[Console]::OutputEncoding=[System.Text.UTF8Encoding]::new($false)
Add-Type -AssemblyName System.Speech
$voice=[System.Speech.Synthesis.SpeechSynthesizer]::new()
$zh=[cultureinfo]'zh-CN'
try{
  $cn=$voice.GetInstalledVoices($zh) | Where-Object Enabled | Select-Object -First 1
  $voice.SelectVoice($cn.VoiceInfo.Name)
  $hear = {
    ${script}
  }
  $out=foreach($t in ($env:IMN_TEST -split '\\|')){
    $pcm=[IO.MemoryStream]::new()
    try{
      $voice.SetOutputToWaveStream($pcm)
      $prompt=[System.Speech.Synthesis.PromptBuilder]::new($zh)
      $prompt.AppendBreak([TimeSpan]::FromMilliseconds(400))
      $prompt.AppendText($t)
      $prompt.AppendBreak([TimeSpan]::FromMilliseconds(820))
      $voice.Speak($prompt)
      $voice.SetOutputToNull()
      $pcm.Position=0
      [string](& $hear)
    } finally { $pcm.Dispose() }
  }
  ConvertTo-Json -InputObject @($out) -Compress
} finally { $voice.Dispose() }
`
  const run = spawnSync(
    join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
    ['-NoProfile', '-NonInteractive', '-Command', program],
    {
      encoding: 'utf8',
      // Each synthesized utterance uses a fresh recognizer like the desktop app.
      // Allow slower PCs to process the entire batch, independent of microphone timeouts.
      timeout: 15_000 + phrases.length * 2_500,
      windowsHide: true,
      env: {
        ...process.env,
        IMN_LEXICON: [...new Set((water ? seaPlaces : places).map((p) => p.name))].join('|'),
        IMN_TEST: phrases.join('|'),
      },
    },
  )
  if (run.error || run.status !== 0) throw run.error || new Error(run.stderr)
  const words: string[] = JSON.parse(run.stdout)
  if (words.length !== phrases.length) throw new Error('Missing speech results')
  const compact = (s: string) => s.replace(/[，。？！,.\s]/g, '')
  const memory = (
    water ? ['6-moon', '7-moon', '6-tunnel'] : ['0-west', '1-west', '0-s0', '2-s6', '1-s3']
  ).reduce<Memory[]>((list, id) => remember(list, byId.get(id)!, 11), [])
  const context = {
    pos: water ? seaStart : DEMO_START,
    goal: water ? byId.get('6-ocean')! : DEMO_GOAL,
    policy: 'fast' as const,
    running: true,
    trailLength: 12,
    memory,
  }
  const followUps = new Set(['二楼那家', '带我过去', '现在带我过去', '粉色那个'])
  function intent(q: string, previous?: string) {
    const last = previous ? interpret(previous, context) : undefined
    const reply = interpret(q, { ...context, last, onTour: true })
    return (
      [reply.action, reply.location?.id, reply.preference, reply.options?.map((p) => p.id).join(',')].join(
        '|',
      ) + (reply.guide ? '|guide:' + reply.guide : '')
    )
  }
  const rows = phrases.map((text, i) => {
    const heard = words[i] ?? ''
    const paired = followUps.has(text)
    const expected = intent(text, paired ? phrases[i - 1] : undefined)
    const actual = intent(heard, paired ? words[i - 1] : undefined)
    return {
      text,
      heard,
      exact: compact(text) === compact(heard),
      sameIntent: expected === actual,
      needsChoice: needsTravelChoice(heard),
      intent: actual,
    }
  })
  const positive = rows.slice(0, commands.length)
  const moves = (intent: string) =>
    /^(go|back|pause|resume|stop|policy|alias|sit|stand)\|/.test(intent) || intent.includes('|guide:')
  const result = {
    source: 'zh-CN offline synthesis, development phrases',
    total: positive.length,
    exact: positive.filter((r) => r.exact).length,
    sameIntent: positive.filter((r) => r.sameIntent).length,
    needsChoice: positive.filter((r) => r.needsChoice).length,
    wrongActionWithoutChoice: positive.filter((r) => !r.needsChoice && !r.sameIntent && moves(r.intent))
      .length,
    unrelated: ignored.length,
    unrelatedRoutes: rows.slice(commands.length).filter((r) => r.intent.startsWith('go|')).length,
    unrelatedChanges: rows.slice(commands.length).filter((r) => moves(r.intent)).length,
    rows,
  }
  console.table(rows)
  mkdirSync('reports', { recursive: true })
  console.log('Summary', water ? 'aquarium' : 'mall', JSON.stringify({ ...result, rows: undefined }))
  writeFileSync(
    water ? 'reports/speech-aquarium.json' : 'reports/speech.json',
    JSON.stringify(result, null, 2) + '\n',
  )
  const essential = new Map(
    water
      ? [
          ['去看鲸鲨', 'go|6-ocean|fast|'],
          ['去二楼海月展厅', 'go|7-moon|fast|'],
          ['带我回刚才看蓝色水母的地方', 'go|6-moon|fast|'],
          ['导游带我去看海龟', 'go|7-turtle|fast||guide:join'],
          ['现在带我过去', 'go|6-moon|fast|'],
        ]
      : [
          ['去二楼书店，不走扶梯', 'go|2-s6|lift|'],
          ['请机器人带我去有铃铛标志的店', 'go|1-s3|fast||guide:join'],
          ['上次喝咖啡的那家店在几楼', 'where|1-s3|fast|'],
          ['带我过去', 'go|1-s3|fast|'],
          ['二楼那家', 'go|2-s10|fast|'],
          ['我不想坐扶梯', 'policy||lift|'],
          ['我不想坐直梯', 'policy||escalator|'],
          ['去有折纸飞鸟的水池', 'go|0-west|fast|'],
          ['去有金色圆环的喷泉', 'go|1-west|fast|'],
          ['刚才有折纸飞鸟的水池在哪一层', 'where|0-west|fast|'],
          ['去有飞鸟的水景，不走扶梯', 'go|0-west|lift|'],
        ],
  )
  if (
    result.sameIntent / positive.length < 0.9 ||
    result.unrelatedChanges > 0 ||
    result.wrongActionWithoutChoice > 0 ||
    [...essential].some(([text, id]) => rows.find((row) => row.text === text)?.intent !== id)
  )
    process.exitCode = 1
}
