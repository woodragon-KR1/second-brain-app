// '새 작업 시작 전 한 쪽'에 넣을 줄을 고른다. 화면과 명령이 똑같이 쓴다.
const norm = s => String(s ?? '').normalize('NFC').replace(/\s+/g, ' ').trim()
const W = { '본인 발언': 3, '직접 측정': 2.5, '경험': 2.5, '조사': 1.5, '추정': 0.5 }
const grams = s => { const t = [...norm(s).toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')]; const g = new Set(); for (let i = 0; i < t.length - 1; i++) g.add(t[i] + t[i + 1]); return g }
// 검색에 도움이 안 되는 말과, 낱말 끝에 붙는 토씨
const STOP = new Set('다시 지금 이번 어떤 어떻게 무엇 무엇을 무슨 왜 우리 그냥 좀 더 잘 것 거 수 때 등 및 또 한번 하기 보기 되기 정하기 만들기 만들어 만드는 지어 지을 해서 하는 하고 하려고 합니다 싶어 있나 있었나 적 일 새 새로 작업 방법 관련'.split(' '))
const TAIL = /(에서는|으로는|이라는|에서|으로|에게|부터|까지|처럼|보다|이나|하고|이랑|랑|을|를|이|가|은|는|에|의|로|와|과|도|만)$/
const words = s => [...new Set(norm(s).toLowerCase().split(/[^\p{L}\p{N}.]+/u).filter(Boolean).flatMap(w => { if (STOP.has(w)) return []; const t = [...w].length > 1 ? w.replace(TAIL, '') || w : w; return STOP.has(t) ? [] : [t] }))]
const cache = new WeakMap()
const hay = e => { let h = cache.get(e); if (!h) cache.set(e, (h = norm([e.claim, e.scope, e.note, e.topics.join(' ')].join(' ')).toLowerCase())); return h }

/** 물어본 낱말마다, 흔한 낱말은 가볍게 드문 낱말은 무겁게 셈한다 */
export function weights(query, entries) {
  return words(query).map(w => { const long = [...w].length; const root = long > 3 ? w.slice(0, -1) : w; const n = entries.filter(e => hay(e).includes(root)).length; return { w, root, g: grams(w), idf: Math.log(1 + entries.length / (1 + n)) * (long === 1 ? 0.8 : 1) } })
}
export function score(e, ws) {
  let s = 0
  for (const { w, root, g, idf } of ws) {
    if (hay(e).includes(w)) s += idf; else if (hay(e).includes(root)) s += 0.85 * idf
    else { let n = 0; for (const x of g) if (hay(e).includes(x)) n++; if (g.size > 1 && n / g.size >= 0.6) s += 0.35 * idf }
  }
  return s
}
/** 이번 일과 맞는 줄을 먼저, 모자라면 그 프로젝트의 굵은 줄로 채운다. hide: 섞지 않기로 해서 보여 주지 않을 묶음 */
export function pickBrief(book, { about = '', entries, hide = new Set(), max = 6 }) {
  const seen = entries.filter(e => e.status !== '폐기' && !hide.has(e.book)); const live = seen.filter(e => e.status !== '대체됨')
  const mine = live.filter(e => e.book === book); const topics = new Map(); for (const e of mine) for (const t of e.topics) topics.set(t, (topics.get(t) ?? 0) + 1)
  const ws = weights(about, live); const hit = e => score(e, ws); const enough = ws.length ? Math.min(...ws.map(w => w.idf)) * 0.8 : Infinity
  const weight = e => W[e.evidence] + (Date.parse(e.date) - Date.parse('2026-06-01')) / 864e5 / 100
  const pick = (list, fill) => { const on = list.filter(e => hit(e) >= enough).sort((a, b) => hit(b) - hit(a) || weight(b) - weight(a)).slice(0, max); const off = list.filter(e => !on.includes(e)).sort((a, b) => weight(b) - weight(a)); return [...on, ...off.slice(0, Math.max(0, fill - on.length))] }
  const near = live.filter(e => e.book !== book && ['교훈', '외부 자료', '사실', '결정'].includes(e.kind) && (about ? hit(e) >= enough : e.kind !== '결정' && e.topics.some(t => (topics.get(t) ?? 0) >= (mine.length >= 8 ? 2 : 1))))
  return [
    { key: 'decided', title: '이미 결정한 내용', hint: '다시 제안하지 않기', items: pick(mine.filter(e => e.kind === '결정'), 4) },
    { key: 'turned', title: '바뀐 결정', hint: '바뀐 이유 확인하기', items: pick(seen.filter(e => e.book === book && e.status === '대체됨'), about ? 0 : 2).slice(0, 3) },
    { key: 'learned', title: '경험과 측정으로 알게 된 내용', hint: '', items: pick(mine.filter(e => e.kind === '교훈' || (e.kind === '사실' && e.evidence === '직접 측정')), 5) },
    { key: 'others', title: '다른 프로젝트에서 참고할 내용', hint: '', items: pick(near, about ? 0 : 4) },
    { key: 'open', title: '아직 풀지 못한 질문', hint: '', items: pick(mine.filter(e => e.kind === '열린 질문'), 3).slice(0, 5) }
  ].filter(s => s.items.length)
}
