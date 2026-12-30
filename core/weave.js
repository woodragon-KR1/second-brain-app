// 생각 노트를 엮는 셈. 화면과 명령이 똑같이 쓴다. AI 없이 짝의 후보만 고르고, 정말 이을지는 까닭을 쓸 수 있을 때만 정한다.
// 예전 앱은 같은 태그를 가진 것끼리 이었다. 그러면 이미 비슷한 것끼리만 붙는다. 여기서는 움직임은 같고 분야와 주제는 먼 짝을 찾는다.
import { words } from './search.js'

export const FIELDS = ['인문', '사회', '자연과학', '공학', '예술']
export const KINDS = ['같은 패턴', '다른 접근', '상반된 결론', '이어지는 내용']
export const KIND_SAY = { '같은 패턴': '분야는 달라도 같은 원리가 나타나요', '다른 접근': '목적은 같지만 해결 방법이 달라요', '상반된 결론': '서로 반대되는 결론을 내려요', '이어지는 내용': '한쪽의 결과를 다른 쪽에서 활용할 수 있어요' }
const bag = s => { const m = new Map(); for (const { w, g } of words(s)) { m.set(w, (m.get(w) ?? 0) + 1); for (const x of g) m.set('~' + x, (m.get('~' + x) ?? 0) + 0.4) } return m }
const vec = (bags, idf) => bags.map(b => { const v = new Map(); let n = 0; for (const [k, f] of b) { const x = f * (idf.get(k) ?? 1); v.set(k, x); n += x * x } return { v, n: Math.sqrt(n) || 1 } })
const cos = (a, b) => { let s = 0; const [x, y] = a.v.size < b.v.size ? [a, b] : [b, a]; for (const [k, f] of x.v) { const g = y.v.get(k); if (g) s += f * g } return s / (a.n * b.n) }
const idfOf = bags => { const d = new Map(); for (const b of bags) for (const k of b.keys()) d.set(k, (d.get(k) ?? 0) + 1); return new Map([...d].map(([k, n]) => [k, Math.log(1 + bags.length / n)])) }
export const far = (a, b) => { const A = new Set(a.fields), B = new Set(b.fields); const both = [...A].filter(x => B.has(x)).length; return 1 - both / Math.max(1, new Set([...A, ...B]).size) }
/** 연결의 이유에서 두 노트를 부르는 말을, 보고 있는 화면에 맞춰 바꾼다. at은 보고 있는 노트의 번호다. 두 제목이 함께 보이는 화면에서는 비워 둔다. 북마크로 만든 연결은 a가 새 노트, b가 기존 노트다 */
const AB = '(?<![A-Za-z0-9/가-힣·&+-])(?<!(?:서식|방식|유형|항목|버전|플레이어|조건|그룹|집단) )[AB](?=(?:에서|에는|에도|에게|에|는|가|의|를|와|로|도|만|처럼|보다)(?![A-Za-z]))'
const SIDE = /첫 번째 노트|두 번째 노트|첫 노트|기존 노트|새 노트(?=[는가의를와로에])|이 노트|저쪽 노트|이쪽 노트|저쪽(?=[은는이의에])|이쪽(?=[은는이의에])/.source
export function sides(text, l, at = '', { so = false } = {}) {
  const [A, B] = at && at === l.a ? ['이 노트', '연결된 노트'] : at && at === l.b ? ['연결된 노트', '이 노트'] : ['첫 번째 노트', '두 번째 노트'], named = new RegExp(AB).test(l.why) || /첫 번째 노트|두 번째 노트|기존 노트/.test(l.why)
  if (so && !named) return text; return text.replace(new RegExp(so ? `${AB}|첫 번째 노트|두 번째 노트|기존 노트` : `${AB}|${SIDE}`, 'g'), m => (/^(B|두 번째|기존|저쪽)/.test(m) ? B : A)).replace(/노트(은|이|을|과)(?=[ ,.])/g, (m, j) => '노트' + { 은: '는', 이: '가', 을: '를', 과: '와' }[j])
}
export const pairKey = (a, b) => [a, b].sort().join(' ')
/** 이어 볼 만한 짝. 돌려주는 것: [{ a, b, kind, score, moves, dist }] 점수 높은 순서 */
export function candidates(T, { links = [], no = [], per = 3, limit = 30, apart = () => false } = {}) {
  const done = new Set([...links.map(l => pairKey(l.a, l.b)), ...no.map(l => pairKey(l.a, l.b))]); const N = T.length; if (N < 2) return []
  const tb = T.map(t => bag([t.title, t.keys.join(' '), t.line].join(' '))), gb = T.map(t => bag(t.goal)), hb = T.map(t => bag(t.how)); const [tv, gv, hv] = [tb, gb, hb].map(b => vec(b, idfOf(b)))
  const mc = new Map(); for (const t of T) for (const m of t.moves) mc.set(m, (mc.get(m) ?? 0) + 1); const mi = m => Math.log(1 + N / mc.get(m)); const full = T.map(t => t.moves.reduce((s, m) => s + mi(m), 0))
  // 노트가 수천 개여도 빨리 고르도록, 단어나 패턴이 하나라도 겹치는 쌍만 본다. 먼저 점수의 상한만 계산하고, 상한이 높은 쌍부터 정확히 계산한다
  const byMove = new Map(), byWord = new Map(); T.forEach((t, j) => { for (const m of t.moves) byMove.set(m, [...(byMove.get(m) ?? []), j]) }); gv.forEach(({ v }, j) => { for (const [k, f] of v) { let p = byWord.get(k); if (!p) byWord.set(k, (p = [])); p.push(j, f) } })
  const I = [], J = [], G = [], top = []; const got = new Float64Array(N), dot = new Float64Array(N)
  for (let i = 0; i < N; i++) {
    const hitM = new Set(), hitG = new Set(); for (const m of T[i].moves) for (const j of byMove.get(m)) if (j > i) { got[j] += mi(m); hitM.add(j) } for (const [k, f] of gv[i].v) { const p = byWord.get(k); for (let x = 0; x < p.length; x += 2) if (p[x] > i) { dot[p[x]] += f * p[x + 1]; hitG.add(p[x]) } }
    for (const j of hitM) { I.push(i); J.push(j); G.push(-1); top.push((got[j] / Math.max(full[i], full[j])) * (0.3 + 0.7 * far(T[i], T[j]))); got[j] = 0 }
    for (const j of hitG) { const g = dot[j] / (gv[i].n * gv[j].n); dot[j] = 0; if (g > 0.16) { I.push(i); J.push(j); G.push(g); top.push(Math.min(1, g * 2) * (0.5 + 0.5 * far(T[i], T[j]))) } }
  }
  const order = Uint32Array.from(I.keys()).sort((x, y) => top[y] - top[x] || x - y), used = new Map(), took = new Set(), pick = [], heap = [], full2 = c => (used.get(c.a) ?? 0) >= per || (used.get(c.b) ?? 0) >= per
  const over = (x, y) => x.score > y.score || (x.score === y.score && x.at < y.at), push = c => { let i = heap.push(c) - 1; while (i) { const p = (i - 1) >> 1; if (!over(heap[i], heap[p])) break; [heap[i], heap[p]] = [heap[p], heap[i]]; i = p } }
  const pop = () => { const c = heap[0], z = heap.pop(); if (heap.length) { heap[0] = z; for (let i = 0; ;) { let k = i; for (const s of [2 * i + 1, 2 * i + 2]) if (s < heap.length && over(heap[s], heap[k])) k = s; if (k === i) break; [heap[i], heap[k]] = [heap[k], heap[i]]; i = k } } return c }
  for (let p = 0; pick.length < limit && (p < order.length || heap.length);) {
    while (p < order.length && (!heap.length || heap[0].score <= top[order[p]])) {
      const x = order[p++], a = T[I[x]], b = T[J[x]]; if (full2({ a: a.id, b: b.id }) || done.has(pairKey(a.id, b.id)) || apart(a, b)) continue; const near = cos(tv[I[x]], tv[J[x]]), moves = a.moves.filter(m => b.moves.includes(m)), dist = far(a, b)
      push({ a: a.id, b: b.id, kind: G[x] < 0 ? '같은 패턴' : '다른 접근', moves, dist, score: G[x] < 0 ? top[x] * (1 - near) : top[x] * (1 - cos(hv[I[x]], hv[J[x]])) * (1 - near * 0.5), at: x })
    }
    if (!heap.length) break; const { at, ...c } = pop(); if (full2(c) || took.has(pairKey(c.a, c.b))) continue; took.add(pairKey(c.a, c.b)); for (const k of [c.a, c.b]) used.set(k, (used.get(k) ?? 0) + 1); pick.push(c)
  }
  return pick
}
export const linksOf = (id, links) => links.filter(l => l.a === id || l.b === id).map(l => ({ ...l, to: l.a === id ? l.b : l.a }))
/** 움직임 × 갈래 표. 빈칸은 아직 아무것도 모으지 않은 자리라, 먼 곳을 찾아볼 까닭이 된다 */
export function grid(T, moves) { return moves.map(m => ({ move: m, cells: FIELDS.map(f => T.filter(t => t.moves.includes(m) && t.fields.includes(f)).map(t => t.id)) })) }
/** 길: 지금 노트에서 한 걸음 더 갈 곳. 이미 지나온 갈래와 먼 곳, 많이 이어진 곳부터 */
export function steps(id, T, links, been = []) {
  const by = new Map(T.map(t => [t.id, t])); const seen = new Set([...been, id]); const old = new Set([...seen].flatMap(x => by.get(x)?.fields ?? []))
  return linksOf(id, links).filter(l => !seen.has(l.to) && by.has(l.to)).map(l => { const t = by.get(l.to); return { ...l, fresh: t.fields.filter(f => !old.has(f)).length, onward: linksOf(l.to, links).filter(x => !seen.has(x.to)).length } }).sort((a, b) => b.fresh - a.fresh || b.onward - a.onward)
}
/** 두 노트 사이의 가장 짧은 길. 없으면 빈 목록 */
export function road(from, to, links) { const prev = new Map([[from, null]]); const q = [from]; while (q.length) { const x = q.shift(); if (x === to) break; for (const l of linksOf(x, links)) if (!prev.has(l.to)) { prev.set(l.to, { from: x, link: l }); q.push(l.to) } } if (!prev.has(to) || from === to) return []; const out = []; for (let x = to; prev.get(x); x = prev.get(x).from) out.unshift({ from: prev.get(x).from, to: x, link: prev.get(x).link }); return out }
