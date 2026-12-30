// 노트 지도의 위치 계산. 화면과 테스트가 함께 쓴다. 같은 자료를 넣으면 언제나 같은 그림이 나온다.
// 같은 태그를 가진 노트끼리 선을 긋지 않는다. 이유와 제안을 적은 연결(links.md)만 선으로 그린다.
import { FIELDS } from './weave.js'

const GOLD = Math.PI * (3 - Math.sqrt(5))
export const homeOf = t => (FIELDS.includes(t.fields[0]) ? t.fields[0] : FIELDS[0])
/** 분야의 자리. 노트가 늘어도 바뀌지 않아서 어디에 무엇이 있는지 외울 수 있다. [가로, 세로]는 -1(왼쪽, 위)부터 1(오른쪽, 아래)까지 */
const SEAT = { 공학: [0, 0], 예술: [-1, -1], 사회: [1, -1], 인문: [1, 1], 자연과학: [-1, 1] }
const LABEL = 26, PAD = 6, GAP = 16
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const lerp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })

/** 간격 s로 그렸을 때 분야마다의 원. 그림 밖으로 나가거나 서로 겹치면 null */
function circles(count, s, w, h) {
  const C = {}; for (const f of FIELDS) { const r = s * Math.sqrt(Math.max(1, count[f])) + s * 0.4, [sx, sy] = SEAT[f]; C[f] = { f, r, n: count[f], x: sx ? (sx < 0 ? PAD + r : w - PAD - r) : w / 2, y: sy ? (sy < 0 ? LABEL + PAD + r : h - PAD - r) : (h + LABEL) / 2 } }
  // 옆으로 넓은 그림에서는 네 귀퉁이의 분야를 가운데 쪽으로 조금 당긴다
  for (const f of FIELDS) { const [sx] = SEAT[f]; if (sx) C[f].x -= sx * Math.max(0, (w - h) * 0.12) }
  const L = FIELDS.map(f => C[f]); if (L.some(c => c.x - c.r < 0 || c.x + c.r > w || c.y - c.r < LABEL || c.y + c.r > h)) return null
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const d = dist(L[i], L[j]), under = Math.abs(L[i].x - L[j].x) < L[i].r + L[j].r ? LABEL * 0.6 : 0; if (d < L[i].r + L[j].r + GAP + under) return null }
  return C
}
const cubic = (p, q, r, s, t) => { const u = 1 - t; return { x: u * u * u * p.x + 3 * u * u * t * q.x + 3 * u * t * t * r.x + t * t * t * s.x, y: u * u * u * p.y + 3 * u * u * t * q.y + 3 * u * t * t * r.y + t * t * t * s.y } }

/** 지도. 돌려주는 것: { w, h, s, fields: 분야별 원, nodes: 점, edges: 선 } */
export function layout(T, L, { w = 640, h = 540, max = 13 } = {}) {
  const count = Object.fromEntries(FIELDS.map(f => [f, 0])); for (const t of T) count[homeOf(t)]++
  let lo = 0.5, hi = max, C = circles(count, hi, w, h); if (!C) { for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; circles(count, m, w, h) ? (lo = m) : (hi = m) } hi = lo; C = circles(count, lo, w, h) } const s = hi; if (!C) return { w, h, s: 0, fields: [], nodes: [], edges: [] }
  const nodes = T.map((t, i) => ({ i, id: t.id, f: homeOf(t), deg: 0, x: 0, y: 0, r: 0, k: 0, seat: t.seat })); const at = new Map(nodes.map(n => [n.id, n])); const K = L.filter(l => at.has(l.a) && at.has(l.b) && l.a !== l.b); const near = new Map(nodes.map(n => [n.id, []]))
  for (const l of K) { const a = at.get(l.a), b = at.get(l.b); a.deg++; b.deg++; near.get(a.id).push(b); near.get(b.id).push(a) }
  // 안쪽부터 나선으로 자리를 만들고, 연결된 노트끼리 가까워지도록 자리를 서로 바꾼다. 깃허브에서 미리 정한 자리(seat)가 있으면 그대로 쓰고, 새 노트만 바깥에 붙인다
  const ready = nodes.length > 0 && nodes.filter(n => n.seat != null).length > nodes.length / 2
  for (const f of FIELDS) { const G = nodes.filter(n => n.f === f).sort((a, b) => (ready ? (a.seat ?? 1e9) - (b.seat ?? 1e9) : 0) || a.deg - b.deg || (a.id < b.id ? -1 : 1)); G.forEach((n, k) => { n.k = k; const r = s * Math.sqrt(k + 0.4), a = k * GOLD; n.x = C[f].x + r * Math.cos(a); n.y = C[f].y + r * Math.sin(a) }) }
  const pull = (n, x, y, skip) => { let c = 0; for (const m of near.get(n.id)) if (m !== skip) c += Math.hypot(m.x - x, m.y - y); return c }
  /** 연결된 노트들의 한가운데. 분야의 원 밖이면 원의 가장자리로 옮긴다. 노트가 많을 때는 이 근처의 자리만 살펴봐서 휴대폰에서도 빨리 그린다 */
  const spot = (n, c) => { const N = near.get(n.id); let x = 0, y = 0; for (const m of N) { x += m.x; y += m.y } x /= N.length; y /= N.length; const d = Math.hypot(x - c.x, y - c.y), r = c.r - s; return d > r ? { x: c.x + ((x - c.x) / d) * r, y: c.y + ((y - c.y) / d) * r } : { x, y } }
  if (!ready) for (let pass = 0; pass < 6; pass++) { let moved = 0; for (const f of FIELDS) { const G = nodes.filter(n => n.f === f); for (const n of G) { if (!n.deg) continue; let best = null, gain = 0.01; const mine = pull(n, n.x, n.y), O = spot(n, C[f]), R = s * 7; for (const m of G) { if (m === n || (G.length > 400 && (Math.abs(m.x - O.x) > R || Math.abs(m.y - O.y) > R))) continue; const d = mine + pull(m, m.x, m.y, n) - pull(n, m.x, m.y, m) - pull(m, n.x, n.y, n); if (d > gain) { gain = d; best = m } } if (best) { [n.x, best.x] = [best.x, n.x]; [n.y, best.y] = [best.y, n.y]; [n.k, best.k] = [best.k, n.k]; moved++ } } } if (!moved) break }
  for (const n of nodes) n.r = Math.max(1.2, s * (n.deg ? Math.min(0.72, 0.36 + 0.09 * n.deg) : 0.25))
  const mid = C[FIELDS.find(f => !SEAT[f][0])]
  const edges = K.map((l, i) => {
    const a = at.get(l.a), b = at.get(l.b), A = C[a.f], B = C[b.f]; let c1, c2
    if (A === B) { const m = lerp(a, b, 0.5), k = 0.22; const o = { x: -(b.y - a.y) * k, y: (b.x - a.x) * k }; c1 = c2 = { x: m.x + o.x, y: m.y + o.y } } else {
      const d = dist(A, B) || 1, u = { x: (B.x - A.x) / d, y: (B.y - A.y) / d }; let g1 = { x: A.x + u.x * A.r, y: A.y + u.y * A.r }, g2 = { x: B.x - u.x * B.r, y: B.y - u.y * B.r }
      // 마주 보는 귀퉁이를 잇는 선은 가운데 분야를 가로지르지 않도록 옆으로 돌린다
      if (A !== mid && B !== mid) { const side = (mid.x - A.x) * -u.y + (mid.y - A.y) * u.x; if (Math.abs(side) < mid.r + 8) { const push = (mid.r + 14 - Math.abs(side)) * 1.5 * (side > 0 ? -1 : 1), o = { x: -u.y * push, y: u.x * push }; g1 = { x: g1.x + o.x, y: g1.y + o.y }; g2 = { x: g2.x + o.x, y: g2.y + o.y } } }
      c1 = lerp(lerp(a, b, 0.3), g1, 0.75); c2 = lerp(lerp(a, b, 0.7), g2, 0.75)
    }
    return { i, a, b, kind: l.kind, cross: a.f !== b.f, c1, c2, l }
  })
  return { w, h, s, fields: FIELDS.map(f => C[f]), nodes, edges }
}
export const pathOf = e => { const p = v => `${v.x.toFixed(1)} ${v.y.toFixed(1)}`; return `M${p(e.a)}C${p(e.c1)} ${p(e.c2)} ${p(e.b)}` }
/** 누른 곳에서 가장 가까운 점이나 선. slack은 손가락과 마우스에 따라 달라지는 여유다. 선이 겹친 곳에서는 가까운 선을 모두 돌려준다 */
export function hit(G, x, y, { slack = 10, show = () => true } = {}) {
  const p = { x, y }; let n = null, d = Infinity; for (const m of G.nodes) { const k = Math.max(0, dist(m, p) - m.r); if (k < d) { d = k; n = m } }
  if (n && d <= slack * 0.7) return { node: n, edges: [] }
  const E = []; for (const e of G.edges) { if (!show(e)) continue; let k = Infinity; for (let i = 0; i <= 24; i++) k = Math.min(k, dist(cubic(e.a, e.c1, e.c2, e.b, i / 24), p)); if (k <= slack) E.push({ e, k }) }
  if (E.length) return { node: null, edges: E.sort((a, b) => a.k - b.k).map(v => v.e) }
  return n && d <= slack * 1.6 ? { node: n, edges: [] } : { node: null, edges: [] }
}
/** 분야와 분야 사이의 선을 하나로 묶는다. 선이 많을 때 전체 지도에서 쓴다: [{ f: [분야, 분야], n: 개수, a, b, c1, c2 }] */
export function bundles(G, show = () => true) {
  const by = new Map(), C = new Map(G.fields.map(c => [c.f, c])), mid = G.fields.find(c => !SEAT[c.f][0]); for (const e of G.edges) if (e.cross && show(e)) { const k = [e.a.f, e.b.f].sort((x, y) => FIELDS.indexOf(x) - FIELDS.indexOf(y)).join('|'); by.set(k, (by.get(k) ?? 0) + 1) }
  return [...by].sort((x, y) => y[1] - x[1]).map(([k, n]) => {
    const f = k.split('|'), [A, B] = f.map(x => C.get(x)), d = dist(A, B) || 1, u = { x: (B.x - A.x) / d, y: (B.y - A.y) / d }, a = { x: A.x + u.x * A.r, y: A.y + u.y * A.r }, b = { x: B.x - u.x * B.r, y: B.y - u.y * B.r }; let c1 = lerp(a, b, 0.33), c2 = lerp(a, b, 0.67)
    if (A !== mid && B !== mid) { const side = (mid.x - A.x) * -u.y + (mid.y - A.y) * u.x; if (Math.abs(side) < mid.r + 8) { const push = (mid.r + 14 - Math.abs(side)) * 1.3 * (side > 0 ? -1 : 1); for (const c of [c1, c2]) { c.x -= u.y * push; c.y += u.x * push } } }
    return { f, n, a, b, c1, c2 }
  })
}
/** 아직 연결이 하나도 없는 분야 조합 */
export function apart(G) { const have = new Set(G.edges.map(e => [e.a.f, e.b.f].sort().join())); const F = G.fields.filter(c => c.n).map(c => c.f); return F.flatMap((a, i) => F.slice(i + 1).map(b => [a, b])).filter(p => !have.has([...p].sort().join())) }
