// 색인과 찾기. 화면(브라우저)과 명령(Node)이 똑같이 쓰는 파일이라 어느 쪽 기능도 부르지 않는다.
const norm = s => String(s ?? '').normalize('NFC').toLowerCase()
const han = s => /[가-힣]/.test(s)
// 낱말 끝에 붙는 토씨와 흔한 말끝. 긴 것부터 뗀다
const TAIL = /(에서는|에서도|으로는|으로도|이라는|이라고|이라서|이어서|에서|으로|에게|한테|부터|까지|처럼|보다|마다|이나|하고|이랑|라고|라는|이고|인데|이면|들이|들을|들은|들의|을|를|이|가|은|는|에|의|로|와|과|도|만|랑)$/
const VERB = /(하게|했는데|했다고|한다고|스럽게|스러운|롭게|기나|기는|다고|라도|함|했던|던|게|며|했었지|했었나|했더라|하려면|하면서|하는지|했는지|되는지|됐는지|했어|했지|했나|하나|하지|하면|해서|해도|하고|하는|하기|하던|한다|했다|하다|할까|할지|할|한|해|됐어|됐지|됐나|되나|되면|되는|된다|됐다|되다|된|될|돼|있어|있나|있지|없어|없나|없지|였지|였나|었어|었지|았어|았지|았나|었나|나요|어요|아요|네요|는데|던데|는지|을까|을지|을때|려면|면서|다가|지만|거나|어서|아서|으면|니까)$/
const STOP = new Set('다시 지금 이번 어떤 어떻게 어떡해 어떡하지 무엇 무엇을 뭐 뭐가 뭐였지 뭘 무슨 왜 우리 그냥 좀 더 잘 것 거 게 수 때 등 및 또 한번 하기 보기 되기 정하기 만들기 만들어 만드는 지어 지을 해서 하는 하고 하려고 합니다 싶어 있나 있었나 있어 없어 적 일 새 새로 작업 방법 관련 대해 대한 그 이 저 그때 못 안 너무 자꾸 계속 정말 진짜 아주 많이 조금 써 써도 쓰게 쓰기 쓰면 쓰는 법 둘 두 한 세 네 번 개 걸 건 난 넌 내 나 저 하려면 돌려도 나와 나오게 보이게 보여 보이는 보임 같아 같은 갈지 싶은 걸려 있음 없음 줄 채 전 후 중 정상인데 전에 예전에 얼마나 몇 어디 어디서 언제 누가 the a an of to in and for how what why is'.split(' '))

export function stem(w) {
  if (!han(w)) return w.replace(/(ing|ed|es|s)$/, m => (w.length - m.length >= 3 ? '' : m))
  let t = w
  for (let i = 0; i < 2; i++) { const n = t.replace(TAIL, ''); if ([...n].length < 2 || n === t) break; t = n }
  const v = t.replace(VERB, ''); return [...v].length >= 2 ? v : t
}
/** 글을 낱말로 나눈다. 돌려주는 것: [{ w: 줄기, g: [두 글자 조각] }] */
export function words(text, drop = true) {
  const out = [], memo = MEMO[+drop]; if (memo.size > 250000) memo.clear()
  for (const raw of norm(text).split(/[^\p{L}\p{N}]+/u)) {
    if (!raw || (drop && STOP.has(raw))) continue
    let L = memo.get(raw); if (!L) memo.set(raw, (L = cut(raw, drop))); for (const x of L) out.push(x)
  }
  return out
}
// 같은 낱말은 한 번만 자른다. 노트가 많아도 색인을 빨리 만든다
const MEMO = [new Map(), new Map()]
function cut(raw, drop) {
  const out = []
  for (const part of raw.match(/[가-힣]+|[a-z]+|\d+|[^\s]/gu) ?? []) {
    const w = stem(part); if (!w || (drop && STOP.has(w)) || (drop && w.length === 1 && !/\d/.test(w) && raw.length > 1)) continue
    const c = [...w]; const g = han(w) && c.length > 2 ? c.slice(1).map((x, i) => c[i] + x) : []
    out.push({ w, g, k: g.map(x => '~' + x) })
  }
  return out
}
/** 색인을 만든다. 문서: { id, kind, title, alias, tags, body, more, books, boost }. more는 긴 해설이라 낱말만 넣고 두 글자 조각은 넣지 않는다 */
export function buildIndex(docs, synonyms = []) { const m = indexer(docs, synonyms); m.step(); return m.ix }
/** 색인을 조금씩 만든다. step(밀리초)을 부를 때마다 그 시간만큼 하고, 다 만들면 true를 돌려준다. 노트가 많아도 화면이 멈추지 않는다 */
export function indexer(docs, synonyms = []) {
  const post = new Map(), dl = [], syn = new Map(), ix = { docs, post, dl, avg: 1, syn, N: docs.length }; let total = 0, at = 0
  const put = (t, i, f) => { let m = post.get(t); if (!m) post.set(t, (m = new Map())); m.set(i, (m.get(i) ?? 0) + f) }
  const one = (d, i) => {
    let n = 0
    for (const [text, f] of [[d.title, 3], [(d.alias ?? []).join(' '), 2.5], [(d.tags ?? []).join(' '), 1.5], [d.body, 1]]) for (const { w, k } of words(text, false)) { put(w, i, f); for (const x of k) put(x, i, f); n += f === 1 ? 1 : 0.5 }
    if (d.more) for (const { w } of words(d.more, false)) { put(w, i, 1); n++ }
    dl.push(n); total += n
  }
  for (const group of synonyms) { const stems = group.map(s => words(s, false).map(x => x.w)); stems.forEach((s, k) => { if (s.length === 1) syn.set(s[0], [...(syn.get(s[0]) ?? []), ...stems.filter((_, j) => j !== k)]) }) }
  return { ix, step(ms = Infinity) { const end = ms === Infinity ? ms : Date.now() + ms; while (at < docs.length) { one(docs[at], at); at++; if (at % 8 === 0 && Date.now() > end) break } if (at < docs.length) return false; ix.N = docs.length; ix.avg = total / Math.max(1, docs.length); for (const m of MEMO) m.clear(); return true } }
}
const K1 = 1.2, B = 0.4
const idf = (ix, n) => Math.log(1 + (ix.N - n + 0.5) / (n + 0.5))
function lookup(ix, t, add, f) { const m = ix.post.get(t); if (!m) return false; const w = idf(ix, m.size) * f; for (const [i, tf] of m) add(i, w * ((tf * (K1 + 1)) / (tf + K1 * (1 - B + (B * ix.dl[i]) / ix.avg)))); return true }
/** 물어본 것과 가까운 순서로 돌려준다. ok(doc)가 거짓인 문서는 건너뛴다 */
export function search(ix, query, { limit = 30, ok = () => true } = {}) {
  const qs = words(query); if (!qs.length) return []
  const sum = new Map(), cover = new Map(); let full = 0
  for (const { w, g } of qs) {
    const got = new Map(); const add = (i, s) => got.set(i, Math.max(got.get(i) ?? 0, s)) // 낱말 하나에서는 가장 잘 맞은 길 하나만 센다
    lookup(ix, w, add, 1)
    if ([...w].length === 2 && han(w)) lookup(ix, '~' + w, add, 0.8) // '파도'로 '파도가림막'도 찾는다
    for (const s of ix.syn.get(w) ?? []) { const part = new Map(); for (const x of s) lookup(ix, x, (i, v) => part.set(i, (part.get(i) ?? 0) + v / s.length), 0.75); for (const [i, v] of part) add(i, v) }
    if (g.length) { const part = new Map(); for (const x of g) lookup(ix, '~' + x, (i, v) => { const p = part.get(i) ?? [0, 0]; p[0] += v; p[1]++; part.set(i, p) }, 1); for (const [i, [v, n]] of part) if (n / g.length >= 0.5) add(i, (v / g.length) * 0.7 * (n / g.length)) }
    const wt = idf(ix, ix.post.get(w)?.size ?? 1); full += wt
    for (const [i, s] of got) { sum.set(i, (sum.get(i) ?? 0) + s); cover.set(i, (cover.get(i) ?? 0) + wt) }
  }
  const out = []
  for (const [i, s] of sum) { const d = ix.docs[i]; if (!ok(d)) continue; out.push({ doc: d, score: s * (0.4 + 0.6 * (cover.get(i) / full)) * (d.boost ?? 1), cover: cover.get(i) / full }) }
  return out.sort((a, b) => b.score - a.score).slice(0, limit)
}
/** 결과에서 맞은 곳을 알려 준다: [[시작, 끝], …] (화면에서 굵게 보이는 데 쓴다) */
export function marks(ix, query, text) {
  const t = norm(text); const hits = []
  if (t.length !== String(text ?? '').length) return hits
  const seek = s => { for (let i = t.indexOf(s); i >= 0; i = t.indexOf(s, i + s.length)) hits.push([i, i + s.length]) }
  for (const { w } of words(query)) { if (w.length > 1 || /\d/.test(w)) seek(w); for (const s of ix?.syn.get(w) ?? []) if (s.length === 1 && s[0].length > 1) seek(s[0]) }
  hits.sort((a, b) => a[0] - b[0]); const out = []
  for (const h of hits) { const p = out.at(-1); if (p && h[0] <= p[1]) p[1] = Math.max(p[1], h[1]); else out.push([...h]) }
  return out
}
/** ㄱㄴㄷ 차례의 첫소리 */
export function initial(s) {
  const c = [...norm(s).replace(/^[^\p{L}\p{N}]+/u, '')][0] ?? ''; const n = c.charCodeAt(0) - 0xac00
  if (n >= 0 && n < 11172) return 'ㄱㄱㄴㄷㄷㄹㅁㅂㅂㅅㅅㅇㅈㅈㅊㅋㅌㅍㅎ'[Math.floor(n / 588)]
  return /[a-z]/.test(c) ? c.toUpperCase() : '0–9'
}
