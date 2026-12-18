// Only speech drafts are normalised. Preserve negatives, floor numbers,
// typed input and unrestricted questions to visitors.
export function reviewSpeech(text: string, sea: boolean) {
  let q = text.trim().replace(/([\u3400-\u9fff])\s+(?=[\u3400-\u9fff])/g, '$1')
  if (sea) {
    q = q
      .replace(/海[越悦岳乐]展厅/g, '海月展厅')
      .replace(/[沙鲨纱][影颖]隧道/g, '鲨影隧道')
      .replace(/(看|观赏|找|去|那条)(?:金沙|金鲨|鲸沙|京沙|轻沙)(?=$|[缸在的鱼吧吗了])/g, '$1鲸鲨')
      .replace(/(看|找|观赏|去)海归(?=$|[湾展缸在的吧吗了])/g, '$1海龟')
  } else {
    q = q
      .replace(/(?:武林|五零|雾林|物林|五菱|雾灵|雾玲|武陵)咖啡/g, '雾铃咖啡')
      .replace(/(?:零杠|玲铛|灵港)(?=的?(?:[那这]个)?(?:商标|标志|图案))/g, '铃铛')
      .replace(/(去|找|楼)收店(?=$|[吧吗])/g, '$1书店')
  }
  return q
    .replace(/^(请)?教导游(?=$|[带来换])/, '$1叫导游')
    .replace(/^(请)?代我(去|回)/, '$1带我$2')
    .replace(/^[趣取区曲](?=有折纸|鲨影隧道|珊瑚花园|海月展厅|雾铃咖啡|[一二三四五]楼)/, '去')
    .replace(/^(换成|叫|请|换成导游|导游换成)银影(?=$|[导带吧来])/, '$1银翼')
    .slice(0, 120)
}

const unclearTransport =
  /(?:只|别|不|避免|避开|绕开)(?:(?:要|用|想|走|坐|乘|搭|能|改|再|让|我|爬|上|下)*)[\u3400-\u9fff�]{0,2}梯|(?:楼梯|扶梯|直梯|电梯)(?:不要|不能|不想|别)(?:坐|乘|走|搭|用)?/
export function uncertainRide(q: string) {
  // Two independent, agreeing cues give an unambiguous preference.
  const phrase = q.replace(/[，,。\s]/g, '')
  if (
    /扶梯不能(?:坐|走|用|乘)(?:我|改|换|只)?(?:要|想坐|坐|用|乘|成)(?:直梯|电梯)|(?:直梯|电梯)不能(?:坐|走|用|乘)(?:我|改|换|只)?(?:要|想坐|坐|用|乘|成)扶梯/.test(
      phrase,
    )
  )
    return false
  const m = q.match(unclearTransport)
  return !!m && (!/(?:扶梯|直梯|电梯)$/.test(m[0]) || q.includes('�'))
}
export function chooseRide(q: string, label: string) {
  const kept = q.replace(unclearTransport, '').replace(/^[，,。\s]+|[，,。\s]+$/g, '')
  return !kept ? label : kept + '，' + label
}
