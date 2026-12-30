// 화면의 상태: 저장소에서 가져온 자료(읽기 전용), 아직 깃허브에 저장하지 않은 기록(pend), 현재 화면 정보
import { ICONS } from './icons.js'
import { indexer, search } from './core/search.js'

export const S = { D: null, L: [], R: [], E: new Map(), P: new Map(), ix: null, T: [], K: [], M: [], done: new Set(), trail: [], imports: {}, imp: { files: [], pick: new Set(), tab: 'go' }, pend: [], mode: 'wait', web: false, net: '', db: null, sample: null, route: 'today', open: new Set(), draft: {}, f: {}, weave: { a: '', b: '', v: {}, out: null }, g: { field: '', sel: null, near: [], at: 0 }, ai: {}, busy: '', art: {}, docs: [], sorting: new Set(), failed: {}, job: null }

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
export const ic = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] ?? ''}</svg>`
/** 날짜를 읽기 쉽게 적는다. 해나 달까지만 아는 날짜(2023, 2023-05)는 아는 만큼만 적는다 */
export const day = d => (!d ? '' : d.length < 5 ? `${+d}년` : `${+d.slice(0, 4) === new Date().getFullYear() ? '' : +d.slice(0, 4) + '년 '}${+d.slice(5, 7)}월${d.length < 8 ? '' : ` ${+d.slice(8, 10)}일`}`)
export const local = at => { const d = new Date(at); return isNaN(d) ? '' : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
export const sayEv = e => (e === '본인 발언' ? '내가 한 말' : e)
export const book = b => S.D.books.find(x => x.id === b) ?? { id: b, name: b, hide: [] }
export const safeUrl = u => (/^https:\/\/[^\s"'<>]+$/.test(u) ? u : '')

export function load(main, ledger, refs, notes) {
  Object.assign(S, { T: notes.thoughts, K: notes.links, M: notes.moves, done: new Set(notes.done), D: main, L: ledger, R: refs, E: new Map(ledger.map(e => [e.id, e])), P: new Map(main.principles.map(p => [p.slug, p])) })
  const STRONG = { '본인 발언': 1.08, '직접 측정': 1.05, '경험': 1.05, '조사': 1, '추정': 0.92 }; const books = ids => [...new Set(ids.map(i => S.E.get(i)?.book).filter(Boolean))]
  S.docs = [
    ...ledger.map(e => ({ id: 'e-' + e.id, kind: '원장', title: e.claim, tags: e.topics, body: [e.scope, e.note, ...e.sources.map(s => s.quote)].join(' '), books: [e.book], boost: (['대체됨', '폐기'].includes(e.status) ? 0.7 : 1) * STRONG[e.evidence] })),
    ...main.principles.map(p => ({ id: 'p-' + p.slug, kind: '원리', title: p.title, sub: p.line, alias: p.alias, tags: p.knobs.map(k => k.name), body: [p.line, p.how, ...p.records.map(r => r.text), ...p.fields.map(f => f.text)].join(' '), books: books(p.records.map(r => r.id)), boost: 1.1 })),
    ...notes.thoughts.map(t => ({ id: t.id, kind: '노트', title: t.title, sub: t.line, alias: t.keys, tags: [...t.moves, ...t.fields], body: [t.line, t.goal, t.how, t.mine].join(' '), more: [t.think, ...t.pairs.map(p => p.text)].join(' '), books: [], boost: 1.02 })),
    ...main.ideas.map(i => ({ id: 'i-' + i.slug, kind: '아이디어', title: i.title, sub: i.line, tags: i.knobs.map(k => k.name), body: [i.ask, i.line, i.balance.pop, i.balance.own].join(' '), books: books(i.records.map(r => r.id)) })),
    ...refs.map(r => ({ id: 'r-' + r.id, kind: '레퍼런스', title: r.title, sub: r.line, tags: [r.group], body: r.line + ' ' + r.posts.map(p => p.title).join(' '), url: r.url, books: r.ledger.length ? ['bookmarks'] : [] })),
    ...main.insights.map(i => ({ id: 'insights', key: i.id, kind: '인사이트', title: i.title, sub: i.tryit, tags: [i.kind], body: [i.body, i.tryit].join(' '), books: books(i.evidence) })),
    ...main.topics.map(t => ({ id: 't-' + t.slug, kind: '주제', title: t.title, sub: `기록 ${t.ids.length}개`, body: t.text.slice(0, 600), books: books(t.ids).filter(b => main.walls.some(w => w.a.includes(b) || w.b.includes(b))), boost: 0.9 })),
    ...main.notes.map(n => ({ id: 'inbox', key: n.id, kind: '메모', title: n.text.split('\n')[0].slice(0, 90), body: n.text, books: [] }))
  ]; S.ix = S.ixJob = null; warm() // 첫 화면을 먼저 그리고, 찾을 준비는 뒤에서 조금씩 한다
}
/** 방금 정리한 노트와 메모도 바로 검색되도록, 새 기록이 생기면 색인 끝에 붙이고 전에 붙인 것은 쓰지 않는다. 다 만들기 전에 찾으면 남은 것을 그 자리에서 마저 만든다 */
function job() {
  const N = freshNotes(), C = pending('capture'), key = [...N.map(n => n.id + n.title), ...C.map(e => e.id)].join(' '), docs = S.ixJob ? S.ixJob.ix.docs : [...S.docs], j = (S.ixJob ??= { key: '', done: false, add: [], ...indexer(docs, S.D.synonyms) })
  if (key !== j.key) { for (const d of j.add) d.old = true; j.add = [...N.map(t => ({ id: t.id, kind: '노트', title: t.title, sub: t.line, alias: t.keys, tags: [...t.moves, ...t.fields], body: [t.goal, t.how, t.think, t.mine].join(' '), books: [], boost: 1.02 })), ...C.map(e => ({ id: 'inbox', key: e.id, kind: '메모', title: e.text.split('\n')[0].slice(0, 90), body: e.text, books: [] }))]; docs.push(...j.add); j.key = key; j.done = false } return j
}
function index() { const j = job(); if (!j.done) { j.step(); j.done = true } return (S.ix = j.ix) }
function warm() { const go = () => { if (!S.D) return; const j = job(); if (j.done) return; if (j.step(12)) { j.done = true; S.ix = j.ix } else setTimeout(go, 16) }; setTimeout(go, 400) }
export const look = (q, { ok = () => true, ...opt } = {}) => search(index(), q, { ...opt, ok: d => !d.old && ok(d) })
/** 섞지 않기로 한 두 프로젝트의 기록이 함께 있으면, 먼저 나온 프로젝트의 기록만 남긴다 */
export function oneSide(items, bookOf) {
  let out = items; for (const w of S.D.walls) { const first = out.map(bookOf).find(b => w.a.includes(b) || w.b.includes(b)); if (!first) continue; const drop = w.a.includes(first) ? w.b : w.a; out = out.filter(x => !drop.includes(bookOf(x))) } return out
}

/* 아직 깃허브에 저장하지 않은 기록을 함께 보여 준다 */
export const pending = type => S.pend.filter(e => e.type === type && !S.D.applied.includes(e.id))
/** 자동으로 만들기의 상태. 방금 누른 버튼을 먼저 반영한다: off 꺼짐, trial 작은 시험 중, tried 시험을 마침, on 켜짐 */
export const auto = () => pending('auto').at(-1)?.value ?? S.D.auto?.on ?? 'off'
/** 지금 하고 있는 몰아서 정리하기. 없으면 null */
export function burst() { const e = pending('burst').at(-1); if (e) return e.value ? { ...e.value, before: S.D.spend?.usd ?? 0, spent: 0, n: {}, wait: 0, fresh: true } : null; const b = S.D.auto?.burst; return b && !b.done && (Date.parse(b.until) > Date.now() || b.wait) ? b : null }
const last = (type, ref) => pending(type).filter(e => e.ref === ref).at(-1)
export const todos = () => [...S.D.todo.map(t => { const e = last('todo.done', t.id); return e ? { ...t, done: e.value !== false } : t }), ...pending('todo.add').map(e => ({ id: '', ev: e.id, title: e.text, horizon: e.horizon || '이번 주', due: '', done: false, fresh: true }))]
export const insights = () => S.D.insights.map(i => { const e = last('verdict', i.id); return e ? { ...i, verdict: e.value, reason: e.text || '', fresh: true } : i })
export function ideas() {
  const base = S.D.ideas.map(i => { const st = last('stage', i.slug), kn = last('knobs', i.slug); return { ...i, stage: st?.value ?? i.stage, reason: st ? st.text || '' : i.reason, fresh: !!st, knobs: i.knobs.map(k => (kn?.value?.[k.name] != null ? { ...k, mine: kn.value[k.name] } : k)) } })
  const made = pending('weave').map(e => fromBoard(e.value, 'new-' + e.id, e.at)); return [...base, ...made]
}
export const fromBoard = (v, slug, at) => ({ slug, title: v.title, stage: '초안', date: local(at), ask: v.ask, line: v.line, principles: v.principles ?? [], records: (v.records ?? []).map(id => ({ id, text: '' })), far: v.far ? [v.far] : [], knobs: (v.knobs ?? []).map(k => ({ ...k, mine: k.mine ?? null })), extremes: v.extremes ?? [], balance: { pop: v.pop, own: v.own, why: v.why }, kickoff: v.first ? { first: v.first, stop: v.stop, have: [] } : null, fresh: true })
export const taste = () => S.D.taste.map(t => { const e = last('taste', t.name); return e ? { ...t, v: e.value, sure: true, fresh: true } : t })
export const notes = () => [...pending('capture').concat(pending('fix')).map(e => ({ id: e.id, kind: e.type === 'fix' ? '수정 요청' : e.kind || '메모', created: e.at, text: e.text, why: e.why, link: e.link, ref: e.ref, sorted: '정리 전', fresh: true, ev: e.type === 'capture' ? e : null })), ...S.D.notes].sort((a, b) => String(b.created).localeCompare(String(a.created)))
export const answer = ref => last('answer', ref)
/** 하루 카드. 아직 저장하지 않은 답도 함께 보여 준다 */
export const cards = () => (S.D.cards ?? []).map(c => { const e = last('card', c.id), d = S.D.work?.find(w => w.slug === c.ref)?.draft; return { ...c, draft: d, ...(e ? { value: e.value, text: e.text ?? '', fresh: !!e.value } : {}) } })
/** 프로젝트가 어느 단계인지. 방금 고른 답을 먼저 반영한다 */
const AFTER = { idea: { yes: { step: 2, say: '초안을 만들 차례예요' }, no: { stop: true, say: '방금 접었어요' }, more: { say: '자료를 더 찾을 차례예요' } }, draft: { yes: { step: 4, say: 'PC로 옮길 차례예요' }, no: { stop: true, say: '방금 접었어요' }, more: { step: 2, say: '초안을 고칠 차례예요' } } }
export const work = () => { const C = new Map(cards().filter(c => c.ref && c.fresh).map(c => [c.ref, c])); return (S.D.work ?? []).map(w => { const c = C.get(w.slug); return c ? { ...w, ...AFTER[c.kind]?.[c.value] } : w }) }
/* 노트와 노트 연결. 삭제한 것은 깃허브에 반영하기 전에도 바로 숨긴다 */
const toThought = (ev, v, src) => ({ id: 'h-new-' + ev.id, ev: ev.id, fresh: true, kind: src.kind, from: src.from, url: src.url ?? '', date: src.date, depth: '본문', title: v.title, line: v.line, fields: v.fields, goal: v.goal, how: v.how, moves: v.moves, keys: v.keys, batch: src.batch ?? '', think: v.think, mine: src.mine ?? '', pairs: v.pair?.text ? [v.pair] : [], doubts: v.doubt ? [v.doubt] : [], links: v.links ?? [] })
/** 화면에서 바로 정리한 노트. 다음 정리 때 깃허브로 옮긴다 */
export const freshNotes = () => [...pending('capture').filter(e => e.note?.title).map(e => toThought(e, e.note, { kind: '메모', from: '직접 쓴 메모', url: safeUrl(e.link ?? ''), date: local(e.at), mine: e.text.length <= 600 ? e.text : '' })), ...pending('note.add').filter(e => e.value?.title).map(e => toThought(e, e.value, { kind: e.item?.kind ?? '메모', from: e.item?.kind === '대화' ? `${e.item.where}, "${e.item.title}"` : e.item?.where ?? '', url: safeUrl(e.item?.url ?? ''), date: String(e.item?.at ?? '').slice(0, 10), batch: e.batch }))].reverse()
export const thoughts = () => { const out = new Set(pending('note.drop').map(e => e.ref)), b = new Set(pending('batch.drop').map(e => e.ref)); return [...freshNotes(), ...S.T].filter(t => !out.has(t.id) && !b.has(t.batch)) }
export const links = () => { const no = new Set(pending('link.no').map(e => e.ref)); const ok = new Set(thoughts().map(t => t.id)); const mine = freshNotes().flatMap(t => t.links.map(l => ({ a: t.id, b: l.id, kind: l.kind, why: l.why, so: l.so, date: t.date }))); return [...mine, ...S.K].filter(l => !no.has(l.a + ' ' + l.b) && ok.has(l.a) && ok.has(l.b)) }

/* 저장: 먼저 화면에 보여 주고 이어서 저장한다. 저장에 실패하면 이 기기에 두었다가 다시 보낸다 */
const KEY = 'sb.queue'
const queue = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]') } catch { return [] } }
const setQueue = q => { try { localStorage.setItem(KEY, JSON.stringify(q)); return true } catch { return false } }
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
export async function push(e) {
  const ev = { id: newId(), at: new Date().toISOString(), done: false, ...e }; S.pend.push(ev); const kept = setQueue([...queue(), ev])
  if (!S.db) return { ev, saved: false, kept }
  try { await S.db.doc('events/' + ev.id).set(ev); setQueue(queue().filter(x => x.id !== ev.id)); return { ev, saved: true, kept } } catch (x) { console.warn('저장 실패', x?.code, x?.message); return { ev, saved: false, kept, why: x?.code } }
}
/** 이미 저장한 기록에 정리 결과를 덧붙여 다시 저장한다 */
export async function save(ev) { S.pend = S.pend.map(e => (e.id === ev.id ? ev : e)); setQueue([...queue().filter(x => x.id !== ev.id), ev]); if (!S.db) return; try { await S.db.doc('events/' + ev.id).set(ev); setQueue(queue().filter(x => x.id !== ev.id)) } catch (x) { console.warn('저장 실패', x?.code) } }
/** 연결이 끊긴 동안 삭제한 기록은 번호를 적어 두었다가 다음에 지운다 */
const GONE = 'sb.gone', gone = () => { try { return JSON.parse(localStorage.getItem(GONE) || '[]') } catch { return [] } }, setGone = l => { try { localStorage.setItem(GONE, JSON.stringify(l.slice(-200))) } catch {} }
export async function undo(id) { S.pend = S.pend.filter(e => e.id !== id); setQueue(queue().filter(x => x.id !== id)); setGone([...gone(), id]); if (S.db) await S.db.doc('events/' + id).delete().then(() => setGone(gone().filter(x => x !== id)), () => {}) }
export async function flush() {
  const send = async ev => { await S.db.doc('events/' + ev.id).set(ev); setQueue(queue().filter(x => x.id !== ev.id)) }, wipe = async id => { await S.db.doc('events/' + id).delete(); setGone(gone().filter(x => x !== id)) }
  if (S.web) return Promise.allSettled([...queue().map(send), ...gone().map(wipe)]) // 한 번에 보내서 깃허브에 한 번만 저장한다
  try { for (const ev of queue()) await send(ev); for (const id of gone()) await wipe(id) } catch {}
}
export function merge(all) { const out = new Set(gone()), docs = all.filter(d => !out.has(d.id)); const seen = new Set(docs.map(d => d.id)); S.pend = [...docs, ...queue().filter(e => !seen.has(e.id))].sort((a, b) => String(a.at).localeCompare(String(b.at))) }
export const waiting = () => queue().length + gone().length
