import { test } from 'node:test'
import assert from 'node:assert/strict'
import { places, point, searchText } from '../src/core/mall'
import { drawing, marks, scripts } from '../src/scene/marks'
import { motifs, signColor } from '../src/core/signs'
import { interpret } from '../src/core/dialogue'
import { remember, type Memory } from '../src/core/memory'
import forms from '../src/scene/lettering.json' with { type: 'json' }
import handwritten from '../src/scene/penmanship.json' with { type: 'json' }
const lettering = { ...forms, ...handwritten }
const stores = places.filter((p) => p.room)
test('九十四套独立的图形字标涵盖所有铺位和分店，图案、字形与底色相符', () => {
  const names = [...new Set(stores.map((p) => p.name))]
  assert.equal(names.length, 94)
  assert.equal(Object.keys(marks).length, names.length)
  assert.equal(new Set(Object.values(marks).map((m) => m.slice(1).join('/'))).size, names.length)
  const tones = new Map<string, string>()
  for (const p of stores) {
    const mark = drawing(p.name)
    assert.ok(mark)
    assert.ok(Object.hasOwn(motifs, p.name))
    for (const ch of p.name) assert.ok(Object.hasOwn(lettering[scripts[mark[0]]], ch), ch)
    for (const drawing of mark.slice(1)) assert.match(drawing, /^M/)
    if (tones.has(p.name)) assert.equal(tones.get(p.name), signColor(p))
    tones.set(p.name, signColor(p))
  }
})
test('问路可用灯箱特征，回访限于已记住的店，介绍或赞美不触发寻路', () => {
  const cafe = stores.find((p) => p.name === '雾铃咖啡')!
  const book = stores.find((p) => p.name === '折鲸书局')!
  const ask = (q: string, memory: Memory[] = []) =>
    interpret(q, { pos: point(book), goal: null, policy: 'fast', trailLength: 1, running: false, memory })
  for (const [phrase, place] of [
    ['去招牌上有铃铛的店', cafe],
    ['去有鲸尾图案的店', book],
    ['带我去有纸飞机标志的店', stores.find((p) => p.name === '棱舟数码')!],
  ] as const) {
    const reply = ask(phrase)
    assert.equal(reply.location?.id, place.id, phrase + ': ' + reply.say)
  }
  assert.equal(ask('刚才带铃铛标志的店在哪一层').location, undefined)
  const memory = remember([], cafe, 123, 'stay')
  const found = ask('刚才带铃铛标志的店在哪一层', memory)
  assert.equal(found.location?.id, cafe.id, found.say)
  assert.ok(searchText(cafe).includes('铃铛'))
  for (const comment of ['这个鲸尾标志真好看', '这家店的小铃铛图案真漂亮', '去有恐龙商标的店'])
    assert.notEqual(ask(comment).action, 'go')
})
