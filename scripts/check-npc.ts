import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { Simulator } from '../src/core/simulator'
import { checkedReply, identity, nearbyHelp, promptFor, type Line } from '../src/core/npc'
import { accept } from '../src/core/passport'
import assert from 'node:assert/strict'
const args = readFileSync('src-tauri/src/npc-args.txt', 'utf8').trim().split(/\r?\n/)
mkdirSync('reports', { recursive: true })
for (const water of [false, true]) {
  const s = new Simulator(water ? 'aquarium' : 'demo')
  const report = []
  let history: Line[] = []
  const questions = water
    ? [
        '你好呀，你叫什么名字？',
        '你也喜欢拍鱼吗？',
        '海月展厅在哪里？',
        '粉色那个',
        '你最喜欢在这里干什么？',
        '这里有什么值得看的？',
        '海龟湾在几楼？',
        '怎么拍照？',
        '你是怎么观察鱼群的？',
        '你看鱼群转弯的时候会想到什么？',
        '哪里能看到蝠鲼壁画？',
        '我想看鲸鲨',
      ]
    : [
        '你叫什么名字呀？',
        '今天在这里做什么？',
        '我想玩抓娃娃，有什么推荐？',
        '要怎么抓才容易抓到？',
        '坐着好久了，你在等朋友吗？',
        '能给我一条寻宝线索吗？',
        '能不能说详细一点，我在找星图。',
        '我想喝杯咖啡，哪里有？',
        '这里能玩翻牌吗？',
        '这附近有坐的地方吗？',
        '你平时有什么爱好？',
        '可以给我讲个小笑话吗？',
      ]
  for (const [i, q] of questions.entries()) {
    if (!water && i === 5) accept(s)
    if (i % 4 === 0) history = []
    const seed = [10387, 29331, 53271][Math.floor(i / 4)]
    const person = identity({
      id: Math.floor(i / 4),
      seed,
      index: 1,
      pos: s.pos,
      size: 1,
      floor: s.pos.floor,
      seated: true,
      activity: 'sit',
    })
    const guide = nearbyHelp(q, s, person, history)
    const prompt = promptFor(q, person, s, history, guide)
    const t = Date.now()
    const out = guide.locked
      ? { status: 0, stdout: '', error: undefined }
      : spawnSync(resolve('local-ai/llama-completion.exe'), ['--seed', String(450 + i), ...args, prompt], {
          cwd: resolve('local-ai'),
          encoding: 'utf8',
          timeout: 32000,
          windowsHide: true,
        })
    assert.equal(out.status, 0, out.error?.message)
    const reply = checkedReply(out.stdout, person, guide)
    history.push({ from: 'me', text: q }, reply)
    const record = {
      ms: Date.now() - t,
      source: reply.source,
      prompt: q,
      answer: reply.text,
      destination: reply.place?.id,
    }
    console.log(record.ms, record.source, q, record.answer, record.destination || '')
    report.push(record)
  }
  writeFileSync(
    water ? 'reports/npc-aquarium.json' : 'reports/npc.json',
    JSON.stringify(report, null, 2) + '\n',
    'utf8',
  )
  const count = report.filter((r) => r.source === 'model').length
  console.log(water ? 'aquarium' : 'mall', count, 'model replies of', report.length)
  if (water) {
    assert.ok(count >= 4)
    assert.equal(report[2].destination, undefined)
    assert.match(report[2].answer, /蓝色水母/)
    assert.match(report[2].answer, /粉色水母/)
    assert.equal(report[3].destination, '7-moon')
    assert.ok(report[5].destination)
    assert.equal(report[8].destination, undefined)
    assert.equal(report[9].destination, undefined)
    assert.equal(report[6].destination, '7-turtle')
    assert.match(report[7].answer, /按 F.+变焦.+按 J/)
    assert.equal(report[10].destination, '6-mural')
    assert.equal(report[11].destination, '6-ocean')
  } else {
    assert.ok(count >= 6)
    assert.equal(report[5].answer, '去一楼花园长椅坐下。')
    assert.equal(report[5].destination, '1-benchGarden')
  }
}
