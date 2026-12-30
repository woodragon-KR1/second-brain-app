// 입력한 기록을 바로 정리한다. 메모를 저장하면 화면에서 요약, 키워드, 관련 노트까지 만들고, 깃허브에는 다음 정리 때 저장한다.
// 링크는 화면에서 본문을 열 수 없어서 다음 정리 때 읽는다.
import { S, auto, esc, ic, look, pending, push, save, thoughts, undo } from './store.js'
import { FIELDS, KINDS } from './core/weave.js'
import { ask, askPrompt, notePrompt, pull, sorry } from './ask.js'

const t = (x, n) => String(x ?? '').replace(/[ \t]+/g, ' ').trim().slice(0, n), one = (x, n) => t(x, n * 2).replace(/\s+/g, ' ').replace(/\|/g, '/').slice(0, n), arr = x => (Array.isArray(x) ? x : [])
/** Claude의 답을 노트 모양으로 다듬는다. 꼭 필요한 값이 없으면 오류로 처리한다 */
export function toNote(o, near = []) {
  if (o?.todo) return { todo: one(o.todo, 120) }; if (o?.skip) return { skip: one(o.skip, 120) }
  const names = new Set(S.M.map(m => m.name)), by = new Map(near.map(n => [n.id, n])); const fields = arr(o?.fields).map(String).filter(f => FIELDS.includes(f)).slice(0, 2), moves = arr(o?.moves).map(String).filter(m => names.has(m)).slice(0, 3)
  const v = { title: one(o?.title, 44).replace(/\.$/, ''), line: one(o?.line, 200), goal: one(o?.goal, 90), how: one(o?.how, 160), think: t(o?.think, 1200).replace(/\n{3,}/g, '\n\n'), fields, moves, keys: [...new Set(arr(o?.keys).map(k => one(k, 30).replace(/,/g, ' ')).filter(Boolean))].slice(0, 7), pair: { f: FIELDS.includes(o?.pair?.f) ? o.pair.f : '', text: one(o?.pair?.text, 300) }, doubt: one(o?.doubt, 250) }
  v.links = arr(o?.links).map(l => ({ id: String(l?.id ?? '').replace(/[[\]]/g, ''), kind: String(l?.kind ?? ''), why: one(l?.why, 200), so: one(l?.so, 140) })).filter(l => by.has(l.id) && KINDS.includes(l.kind) && l.why.length >= 30 && l.so.length >= 12 && (l.kind !== '같은 패턴' || by.get(l.id).moves.some(m => moves.includes(m)))).slice(0, 2)
  if (!v.title || !v.line || !v.think || !v.goal || !v.how || !fields.length || !moves.length) throw { code: 'bad' }; return v
}
/** 연결해 볼 기존 노트를 고른다. 단어가 겹치는 노트 10개는 요약까지, 나머지는 분야가 다른 연결도 찾을 수 있게 제목만 최대 60개 보낸다 */
function nearOf(text) { const all = thoughts().filter(n => !n.fresh), by = new Map(all.map(n => [n.id, n])); const near = look(text.slice(0, 600), { limit: 60, ok: d => d.kind === '노트' }).map(h => by.get(h.doc.id)).filter(Boolean).slice(0, 10); const got = new Set(near); const rest = all.filter(n => !got.has(n)); const step = Math.max(1, rest.length / 60); return { near, far: Array.from({ length: Math.min(60, rest.length) }, (_, i) => rest[Math.floor(i * step)]) } }
/** 답의 형식이 틀리면 한 번만 다시 요청한다 */
export async function organize(item) { const { near, far } = nearOf([item.title, item.text].join(' ')); const run = async () => toNote(pull((await ask(notePrompt(item, near, far), { cache: false })).text), [...near, ...far]); try { return await run() } catch (x) { if (x?.code !== 'bad') throw x; return run() } }

/** 링크가 거의 전부인 기록인지 확인한다 */
export const bare = e => { const own = String(e.text ?? '').replace(/https?:\/\/\S+/g, '').trim(); return !!e.link && (e.kind === '자료' || own.length < 40) }
const asks = e => e.kind === '질문' || (!e.kind && /[?？]\s*$/.test(e.text))
/** 저장한 메모 하나를 정리한다. 링크만 있으면 다음 정리에 맡긴다 */
export async function sortOne(ev, paint) {
  if (S.web || ev.type !== 'capture' || ev.note || ev.reply || S.sorting.has(ev.id) || bare(ev)) return; S.sorting.add(ev.id); delete S.failed[ev.id]; paint()
  try {
    let more; if (asks(ev)) more = { reply: (await ask(askPrompt(ev.text, look(ev.text, { limit: 40, ok: d => d.key !== ev.id })), { cache: false })).text.trim() }
    else { const v = await organize({ kind: ev.kind, auto: !ev.kind, title: '', text: ev.text, why: ev.why }); if (v.todo) { const short = ev.text.length <= 120 && !ev.text.includes('\n'); await push({ type: 'todo.add', text: short ? ev.text : v.todo, project: ev.project || '', horizon: '이번 주' }); if (short) { S.sorting.delete(ev.id); await undo(ev.id); return paint('할 일로 등록했어요') } } more = { note: v.todo ? { skip: `할 일로 등록했어요: ${v.todo}` } : v } }
    const now = S.pend.find(e => e.id === ev.id); if (now) await save({ ...now, ...more })
  } catch (x) { S.failed[ev.id] = sorry(x) }
  S.sorting.delete(ev.id); paint()
}
export const unsorted = () => pending('capture').filter(e => !e.note && !e.reply && !bare(e))
/** 아직 정리하지 않은 메모를 차례대로 정리한다. 한 번에 최대 10개 */
export async function organizeAll(paint) { for (const e of unsorted().slice(0, 10)) { await sortOne(e, paint); if (S.failed[e.id]) break } }

/* 방금 저장한 기록 */
export function freshRows() {
  const L = pending('capture').filter(e => Date.now() - Date.parse(e.at) < 864e5).slice(-3).reverse(); if (!L.length) return ''
  const row = e => { const n = e.note; return n?.title ? `<article class="line"><button data-go="h-new-${esc(e.id)}"><b>${esc(n.title)}</b></button><p class="note">${esc(n.line)}</p><div class="meta"><span class="pill good">새 노트</span>${n.keys.slice(0, 4).map(k => `<span>${esc(k)}</span>`).join('')}${n.links.length ? `<span>연결 ${n.links.length}개</span>` : ''}</div></article>` : `<article class="line"><p>${esc(e.text.slice(0, 140))}</p>${status(e)}</article>` }
  return `<div class="head"><h2>방금 저장한 기록</h2><small><button class="id" data-go="inbox">모두 보기</button></small></div>${L.map(row).join('')}${S.web ? `<p class="note">${LATER()}</p>` : ''}`
}
/** 설치한 앱에서는 Claude를 부르지 않는다. 자동으로 만들기를 켜면 저장한 기록을 깃허브에서 바로 정리한다 */
export const LATER = () => (auto() === 'on' ? '저장한 기록은 몇 분 안에 노트로 정리돼요. 질문에는 답을 달아 드려요.' : '자동으로 만들기를 켜면 저장한 기록을 몇 분 안에 노트로 정리해요.')
export const fresh = () => `<div id="fresh">${freshRows()}</div>`
/** 메모함에 표시할 정리 상태 */
export function status(e) {
  if (S.sorting.has(e.id)) return '<p class="note" role="status">Claude가 정리하고 있어요.</p>'
  if (e.reply) return `<div class="quote"><p>${esc(e.reply).replace(/\*\*/g, '').replace(/\n+/g, '<br>')}</p><small class="note">Claude의 답변</small></div>`
  if (e.note?.skip) return `<p class="note">${esc(e.note.skip)}</p>`
  if (e.note) return `<p class="note">노트로 정리했어요: <button class="id" data-go="h-new-${esc(e.id)}">${esc(e.note.title)}</button></p>`
  if (bare(e)) return '<p class="note">링크는 본문을 읽고 노트로 정리해요.</p>'
  if (S.web) return `<p class="note">${auto() === 'on' ? '곧 노트로 정리돼요.' : '아직 정리하지 않은 기록이에요.'}</p>`
  return `<p class="note">${esc(S.failed[e.id] ?? '아직 정리하지 않았어요.')} <button class="id" data-do="sort" data-v="${esc(e.id)}">지금 정리</button></p>`
}

/* 가져온 자료 정리: 메모와 AI 대화는 화면에서, 링크는 다음 정리 때 */
const doneIds = () => new Set([...S.done, ...pending('note.add').map(e => e.ref)])
export function sorter(x) {
  const J = S.job?.batch === x.batch ? S.job : null; if (J?.busy) return `<div class="row" style="margin-top:8px"><span class="note" role="status">${esc(J.say)}</span>${J.on ? '<button class="id" data-do="sortstop">중지</button>' : ''}</div>`
  if (x.done || !(x.left > 0)) return J?.say ? `<p class="note">${esc(J.say)}</p>` : ''
  if (!x.memo) return `<p class="note">${J?.say ? esc(J.say) + ' ' : ''}링크는 정리할 때마다 30개씩 본문을 읽어요.</p>`
  return `<div class="row" style="margin-top:8px"><button class="btn" data-do="sortbatch" data-v="${esc(x.batch)}"${S.job?.busy ? ' disabled' : ''}>${ic('sparkles')}지금 10개 정리</button><span class="note">${J?.say ? esc(J.say) : '정리하는 동안 이 페이지를 열어 두세요.'}</span></div>`
}
export async function sortBatch(batch, paint, max = 10) {
  if (S.job?.busy || !S.db) return; const x = S.imports[batch]; const J = (S.job = { batch, on: true, busy: true, say: '자료를 불러오고 있어요.' }); paint(); let made = 0, skipped = 0, rest = x.memo ?? 0, read = false
  try {
    const items = []; for (let i = 0; i < (x.parts ?? 0); i++) { const d = await S.db.doc(`raw/${batch}-${i}`).get(); items.push(...(d?.data?.()?.items ?? [])) }
    const had = doneIds(); const todo = items.filter(i => i.kind !== '북마크' && !had.has(i.id)).sort((a, b) => (b.score ?? 0) - (a.score ?? 0)); rest = todo.length; read = true; const now = todo.slice(0, max)
    for (const [n, i] of now.entries()) {
      if (!J.on) break; J.say = `${now.length}개 중 ${n + 1}번째를 정리하고 있어요.`; paint(); let v = await organize({ kind: i.kind, title: i.title, text: i.text, last: i.last }); if (v.todo) v = { skip: '할 일: ' + v.todo }
      const r = await push({ type: 'note.add', ref: i.id, batch, item: { kind: i.kind, at: i.at, title: i.title, url: i.url, where: i.where }, value: v }); if (!r.saved && !r.kept) throw { code: r.why ?? 'save' }; v.skip ? skipped++ : made++; rest--
    }
    J.say = `노트 ${made}개를 만들었어요.${skipped ? ` ${skipped}개는 노트로 만들 내용이 없어서 건너뛰었어요.` : ''}${rest ? ` ${rest}개가 남았어요.` : ''}`
  } catch (e) { J.say = `${made ? `노트 ${made}개를 만든 뒤 멈췄어요. ` : ''}${e?.code === 'quota_exceeded' ? '저장 공간이 가득 찼어요.' : sorry(e)}` }
  if (read) { const now = S.imports[batch] ?? x; const n = made + skipped; const tag = { ...now, left: Math.max(0, (now.left ?? 0) - n), thought: (now.thought ?? 0) + made, skipped: (now.skipped ?? 0) + skipped, memo: rest }; S.imports[batch] = tag; if (n) await S.db.doc('imports/' + tag.id).set(tag).catch(() => {}) }
  J.on = J.busy = false; paint()
}
