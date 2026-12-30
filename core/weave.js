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
export const pairKey = (a, b) => [a, b].sort().join(' ')
/** 이어 볼 만한 짝. 돌려주는 것: [{ a, b, kind, score, moves, dist }] 점수 높은 순서 */
export function candidates(T, { links = [], no = [], per = 3, limit = 30, apart = () => false } = {}) {
  const done = new Set([...links.map(l => pairKey(l.a, l.b)), ...no.map(l => pairKey(l.a, l.b))]); const N = T.length; if (N < 2) return []
  const tb = T.map(t => bag([t.title, t.keys.join(' '), t.line].join(' '))), gb = T.map(t => bag(t.goal)), hb = T.map(t => bag(t.how)); const [tv, gv, hv] = [tb, gb, hb].map(b => vec(b, idfOf(b)))
  const mc = new Map(); for (const t of T) for (const m of t.moves) mc.set(m, (mc.get(m) ?? 0) + 1); const mi = m => Math.log(1 + N / mc.get(m)); const out = []
  for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
    const a = T[i], b = T[j]; if (done.has(pairKey(a.id, b.id)) || apart(a, b)) continue; const dist = far(a, b), near = cos(tv[i], tv[j]); const moves = a.moves.filter(m => b.moves.includes(m))
    if (moves.length) { const got = moves.reduce((s, m) => s + mi(m), 0), all = Math.max(...[a, b].map(t => t.moves.reduce((s, m) => s + mi(m), 0))); out.push({ a: a.id, b: b.id, kind: '같은 패턴', moves, dist, score: (got / all) * (0.3 + 0.7 * dist) * (1 - near) }) }
    const g = cos(gv[i], gv[j]), h = cos(hv[i], hv[j]); if (g > 0.16) out.push({ a: a.id, b: b.id, kind: '다른 접근', moves, dist, score: Math.min(1, g * 2) * (1 - h) * (0.5 + 0.5 * dist) * (1 - near * 0.5) })
  }
  const used = new Map(), took = new Set(), pick = []
  for (const c of out.sort((x, y) => y.score - x.score)) { if (pick.length >= limit) break; if (took.has(pairKey(c.a, c.b)) || (used.get(c.a) ?? 0) >= per || (used.get(c.b) ?? 0) >= per) continue; took.add(pairKey(c.a, c.b)); for (const k of [c.a, c.b]) used.set(k, (used.get(k) ?? 0) + 1); pick.push(c) }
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
