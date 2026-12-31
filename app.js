// 시작점: 자료를 읽고, 저장하는 곳을 열고, 누르는 것을 받는다.
import { S, answer, book, cards, esc, flush, fromBoard, ideas, links, load, look, merge, newId, pending, push, save, sayEv, taste, thoughts, todos, undo, waiting, work } from './store.js'
import * as V from './views.js'
import * as H from './home.js'
import * as N from './notes.js'
import * as G from './pictures.js'
import * as M from './marks.js'
import { statusView } from './status.js'
import * as B from './back.js'
import * as W from './web.js'
import { device, locked } from './key.js'
import { freshRows, organizeAll, sortBatch, sortOne } from './organize.js'
import { ask, askPrompt, cellPrompt, pull, sorry, toBoard, trailPrompt, usePrompt, weavePrompt, wordsPrompt } from './ask.js'
import { MINE, hasWord, pack, readFile } from './core/import.js'
import { ic } from './store.js'
import * as Y from './model.js'

const $ = s => document.querySelector(s); const main = $('#main')
let Q = null // 따로 둔 북마크 화면(shelf.js). 목록이 있을 때만 불러온다
const VIEW = { today: H.today, work: H.workView, kickoff: H.workView, more: H.more, log: H.logView, spend: H.spendView, model: Y.modelView, find: V.find, week: V.week, todo: V.todo, insights: V.insight, weave: V.weave, wiki: V.wiki, topics: V.topics, index: V.index, taste: G.tasteView, use: G.useView, graph: G.graphView, refs: V.refs, marks: M.marksView, shelf: () => Q?.shelfView() ?? H.today(), ledger: V.ledger, books: V.books, inbox: V.inbox, notes: N.notesView, map: N.mapView, links: N.linksView, import: N.importView, status: statusView, device: () => (S.web ? device() : H.today()) }
const DEEP = { 'd-': H.draftView, 'h-': N.note, 'p-': V.principle, 't-': V.topic, 'i-': V.idea, 'e-': V.entry, 'b-': V.project }
const render = r => (Object.hasOwn(VIEW, r) ? VIEW[r]() : DEEP[r.slice(0, 2)] ? DEEP[r.slice(0, 2)](r.slice(2)) : H.today())
const ID = /^(say-.+|gq|iq|holdw|note-why|cap|why|kind|proj|q|rq|mq|lq|ans|todo|hor|want|fix|stage-why|about-.+|why-.+|k-(?!w-).+)$/

/** 현재 화면을 다시 그린다. 작성 중인 글과 커서 위치는 그대로 둔다 */
function paint({ jump = false } = {}) {
  const f = document.activeElement, box = f?.closest?.('#main,#side'); const sel = !box || f === main ? '' : f.id ? '#' + CSS.escape(f.id) : Object.entries(f.dataset).map(([k, v]) => `[data-${k}="${CSS.escape(v)}"]`).join(''); const keep = sel ? { sel, box, a: f.selectionStart, b: f.selectionEnd } : null
  const y = main.scrollTop, tx = main.querySelector('.tabs')?.scrollLeft
  main.innerHTML = render(S.route); $('#side').innerHTML = H.menu(); fill(); main.scrollTop = jump ? 0 : y
  for (const b of document.querySelectorAll('#bar [data-go]')) H.here(b.dataset.go, S.route) || (b.dataset.go === 'more' && H.here('notes', S.route)) ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')
  const tabs = main.querySelector('.tabs'); if (tabs && tx) tabs.scrollLeft = tx
  if (keep) { const e = keep.box.querySelector(keep.sel); if (e) { e.focus({ preventScroll: true }); try { if (keep.a != null) e.setSelectionRange(keep.a, keep.b) } catch {} } }
}
const fill = () => { for (const e of main.querySelectorAll('input[id],textarea[id]')) if (ID.test(e.id) && S.draft[e.id] != null) e.value = S.draft[e.id] }
const part = (sel, html) => { const e = $(sel); if (e) e.innerHTML = html }
const saveDraft = () => { try { localStorage.setItem('sb.draft', JSON.stringify(S.draft)) } catch {} window.claude?.hot?.snapshot?.(() => ({ draft: S.draft, weave: S.weave, f: S.f, open: [...S.open] })) }
const clear = (...ids) => { for (const i of ids) { delete S.draft[i]; const e = document.getElementById(i); if (e) e.value = '' } saveDraft() }
let bye; function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(bye); bye = setTimeout(() => e.classList.remove('on'), 3200) }
const told = (r, ok) => toast(S.demo ? "예시 화면이라 저장하지 않아요" : r.saved ? ok : S.web && r.kept ? W.SAY[r.why] ?? W.SAY.unavailable : r.why === 'quota_exceeded' ? '저장 공간이 가득 찼어요. Claude에게 정리를 요청해 주세요.' : r.kept ? '이 기기에 저장했어요. 연결되면 자동으로 올릴게요.' : '저장하지 못했어요. 내용을 복사해 두세요.')
const seen = {}; let back = true
/** 연결된 노트로 이동하면 지금까지 본 노트 목록에 더하고, 다른 화면에서 들어오면 목록을 새로 시작한다 */
function walk(r) { if (!r.startsWith('h-')) return; const old = back ? seen[r]?.trail : null; if (old?.includes(r)) { S.trail = old.slice(0, old.indexOf(r) + 1); return } const i = S.trail.indexOf(r); if (i >= 0) S.trail = S.trail.slice(0, i + 1); else S.trail = S.f.step === r && S.trail.length ? [...S.trail, r].slice(-8) : [r]; S.f.step = '' }
const go = r => { back = false; const same = location.hash.slice(1) === encodeURI(r) || location.hash.slice(1) === r; if (same || B.swap('#' + r)) return route(); location.hash = r }
function route() { const was = back; let r = 'today'; try { r = decodeURIComponent(location.hash.slice(1)) || 'today' } catch {} seen[S.route] = { y: main.scrollTop, more: S.f.more, trail: [...S.trail] }; if (r !== S.route) { S.f.more = back ? seen[r]?.more : undefined; S.f.fix = '' } walk(r); S.route = r; if (r !== 'shelf') { M.X.open = false; M.X.f = {} } S.f.wide = false; paint({ jump: true }); if (back && seen[r]) main.scrollTop = seen[r].y; back = true; if (r === 'status' && S.web && !S.size) (S.demo ? Promise.resolve(19 * 1024) : W.size()).then(kb => { S.size = kb; if (S.route === 'status') paint() }, () => {}); if (r === 'marks') more('marks'); if (r === 'today') for (const c of cards()) if (c.draft && !c.draft.peek) art(c.ref, `drafts/${c.ref}/${c.draft.shot}`, 'src'); if (r.startsWith('d-')) openDraft(r.slice(2)); B.sync(was) }
/** 메뉴를 열 때만 읽는 자료를 불러온다 */
const file = f => S.web && !S.demo ? W.file(f) : fetch('data/' + f).then(r => { if (!r.ok) throw new Error(f + ' ' + r.status); return r.json() })
const more = k => M.need(k, file, () => { if (S.route === k) paint() })
/** 초안 파일을 불러온다. 그림은 주소로, 글은 화면에 보일 모양으로, 게임과 영상은 원본 그대로 둔다 */
const text = f => (S.web && !S.demo ? W.text(f) : fetch('data/' + f).then(r => { if (!r.ok) throw new Error(f + ' ' + r.status); return r.text() }))
const MIME = { svg: 'image/svg+xml', html: 'text/html' }
async function art(k, f) {
  if (S.art[k]) return; try { const t = await text(f), type = f.split('.').at(-1); S.art[k] = t.startsWith('data:image/') ? t.trim() : `data:${MIME[type] ?? 'text/plain'};charset=utf-8,${encodeURIComponent(t)}`; if (S.route === 'today') for (const e of document.querySelectorAll(`.shot[data-go="d-${CSS.escape(k)}"]`)) e.querySelector('img') ?? e.insertAdjacentHTML('afterbegin', `<img src="${esc(S.art[k])}" alt="">`) } catch (x) { console.warn('미리 보기를 불러오지 못함', x?.code ?? x?.message) }
}
async function openDraft(slug) {
  const d = work().find(w => w.slug === slug)?.draft, k = d && `drafts/${slug}/${d.main}`; if (!d || (S.art[k] && !S.art[k].bad)) return
  try { const t = await text(k); S.art[k] = d.view === 'text' ? { html: V.md(t) } : d.view === 'image' ? { src: t.startsWith('data:image/') ? t.trim() : `data:image/svg+xml;charset=utf-8,${encodeURIComponent(t)}` } : { code: t } } catch (x) { S.art[k] = { bad: '초안을 불러오지 못했어요. 인터넷에 연결된 뒤 다시 열어 주세요.' } } if (S.route === 'd-' + slug) paint()
}
/** 게임과 영상은 따로 막아 둔 틀(run.html) 안에서만 실행한다. 틀 안에서는 노트와 키를 읽을 수 없고 인터넷에도 연결되지 않는다 */
window.addEventListener('message', e => { const f = $('#stage'); if (e.data !== 'sb-ready' || !f || e.source !== f.contentWindow) return; const slug = S.route.slice(2), d = work().find(w => w.slug === slug)?.draft, b = S.art[`drafts/${slug}/${d?.main}`]; if (b?.code) f.contentWindow.postMessage({ html: b.code }, '*') })
async function copy(t, ok) {
  try { await navigator.clipboard.writeText(t); return toast(ok) } catch {}
  const e = document.createElement('textarea'); e.value = t; e.style.cssText = 'position:fixed;opacity:0'; document.body.append(e); e.select(); let done = false; try { done = document.execCommand('copy') } catch {} e.remove(); toast(done ? ok : '브라우저 설정 때문에 복사하지 못했어요.')
}

const briefText = id => { const a = S.draft['about-' + id]?.trim(); return [`# 작업 시작 전 요약: ${book(id).name}`, '', a ? `이번 작업: ${a}` : '', '아래는 내 세컨드 브레인에 있는 기록이에요. 이미 결정한 내용은 다시 제안하지 말고, 같은 실수를 반복하지 않도록 참고해 주세요.', '', ...V.briefOf(id).flatMap(s => [`## ${s.title}${s.hint ? ` (${s.hint})` : ''}`, '', ...s.items.map(e => `- ${e.claim} (${sayEv(e.evidence)}, ${e.date}, ${e.id})${e.scope ? ` / 적용 범위: ${e.scope}` : ''}`), ''])].filter((x, i, l) => x || l[i - 1]).join('\n') }
const ideaText = i => [`# ${i.title}`, '', i.line, '', `핵심 질문: ${i.ask}`, '', '## 파라미터 (0은 왼쪽, 100은 오른쪽)', ...i.knobs.map(k => `- ${k.name}: ${k.a} ↔ ${k.b} | 대중 ${k.pop}, 개성 ${k.own}${k.mine != null ? `, 내 선택 ${k.mine}` : ''}${k.why ? ` | ${k.why}` : ''}`), '', '## 균형점', `- 대중: ${i.balance.pop}`, `- 개성: ${i.balance.own}`, `- 이유: ${i.balance.why}`, '', ...(i.kickoff ? ['## 첫 프로토타입', i.kickoff.first, '', `확인 방법: ${i.kickoff.see ?? ''}`, `중단 기준: ${i.kickoff.stop ?? ''}`, `배포할 곳: ${i.kickoff.where ?? ''}`, ''] : []), '## 근거가 된 기록', ...i.records.map(r => S.E.get(r.id)).filter(Boolean).map(e => `- ${e.claim} (${e.id})`), '', '첫 프로토타입만 만들어 주세요. 공개하거나 돈이 드는 일은 먼저 물어봐 주세요.'].join('\n')

const DO = {
  /* 하루 카드 */
  cardopen(b) { S.f.card = b.dataset.v; paint(); $('#card-' + b.dataset.v)?.scrollIntoView?.({ block: 'nearest' }) },
  async card(b) { const { v, x } = b.dataset, c = cards().find(k => k.id === v); S.f.said = v; S.f.card = ''; const r = push({ type: 'card', ref: v, of: c.ref ?? '', kind: c.kind, value: x, text: '' }); paint(); $('#card-' + v)?.scrollIntoView?.({ block: 'start' }); const got = await r; paint(); if (!got.saved) told(got, '') },
  async cardback(b) { const v = b.dataset.v, L = pending('card').filter(e => e.ref === v); S.f.card = v; S.f.said = ''; for (const e of L) undo(e.id); if (S.web) push({ type: 'card', ref: v, value: '', text: '' }); paint(); toast('다시 고를 수 있어요') },
  async auto(b) { const v = b.dataset.v, r = push({ type: 'auto', value: v }); paint({ jump: true }); told(await r, { trial: '시험을 시작할게요', on: '켰어요. 이제 이어서 만들게요', off: '멈췄어요' }[v]) },
  sday(b) { S.f.sday = b.dataset.v; paint() },
  /* 모델과 노력 수준 */
  mopen(b) { const v = b.dataset.v; S.f.mopen = S.f.mopen === v ? '' : v; paint() },
  mpick(b) { const { v, m, e } = b.dataset; Y.setJob(v, m ? { m } : { e }); paint() },
  mreset(b) { Y.resetJob(b.dataset.v); paint() },
  mcancel() { delete S.f.mset; paint(); toast('저장된 값으로 돌렸어요') },
  async msave() { const v = Y.toSave(), r = push({ type: 'models', value: v }); delete S.f.mset; S.f.mopen = ''; paint({ jump: true }); told(await r, '저장했어요. 다음에 하는 일부터 이 값으로 해요') },
  burstusd(b) { S.f.busd = +b.dataset.v; paint() },
  burstend(b) { S.f.bend = +b.dataset.v; paint() },
  async burst(b) { const p = H.burstPick(), r = push({ type: 'burst', value: b.dataset.v ? { usd: Math.min(200, Math.round((S.D.spend.usd + p.usd) * 100) / 100), until: p.end[0].toISOString() } : null }); paint({ jump: true }); told(await r, b.dataset.v ? '시작할게요. 몇 분 걸려요' : '그만할게요. 이미 맡긴 것까지만 받아요') },
  start(b) { copy(work().find(w => w.slug === b.dataset.v)?.start ?? '', '복사했어요. PC의 Claude Code에 붙여 넣으세요') },
  async changeback(b) { told(await push({ type: 'change.undo', ref: b.dataset.v }), '되돌릴게요'); paint() },
  wide() { S.f.wide = !S.f.wide; $('.stage')?.classList.toggle('wide', S.f.wide) },
  replay() { const f = $('#stage'); if (f) f.replaceWith(Object.assign(f.cloneNode(), {})) },
  write() { if (!['today', 'inbox'].includes(S.route)) go('today'); setTimeout(() => $('#cap')?.focus(), 60) },
  open(b) { const id = b.dataset.v; S.open.has(id) ? S.open.delete(id) : S.open.add(id); redraw(b.closest('article'), id) },
  fix(b) { main.querySelectorAll('form[data-form=fix]').forEach(f => f.remove()); delete S.draft.fix; S.f.fix = S.f.fix === b.dataset.v ? '' : b.dataset.v; redraw(b.closest('article'), b.dataset.v); $('#fix')?.focus() },
  copy(b) { copy(b.dataset.v, '기록 번호를 복사했어요') },
  set(b) { S.f[b.dataset.k] = b.dataset.v; S.f.more = undefined; paint() },
  more() { S.f.more = (S.f.more ?? 40) + 60; paint() },
  brief(b) { copy(briefText(b.dataset.v), '복사했어요. Claude 대화창에 붙여 넣으세요') },
  copyidea(b) { copy(ideaText(ideas().find(i => i.slug === b.dataset.v)), '복사했어요. Claude 대화창에 붙여 넣으세요') },
  ref(b) { S.draft.rq = b.dataset.v; S.f.rg = ''; go('refs') },
  refledger(b) { S.f.ref = S.f.ref === b.dataset.v ? '' : b.dataset.v; part('#refs', V.refList()) },
  src(b) { S.f.src = S.f.src === b.dataset.v ? '' : b.dataset.v; paint(); main.querySelector(`[data-do=src][data-v="${CSS.escape(b.dataset.v)}"]`)?.scrollIntoView?.({ block: 'nearest' }) },
  /* 북마크 */
  markfind() { S.draft.mq = S.draft.q ?? ''; S.f.mg = ''; go('marks') },
  async markread(b) { const x = M.X.marks.find(k => k.u === b.dataset.v); const r = await push({ type: 'capture', kind: '자료', text: `${x.t}\n${x.u}`, why: '', project: '', link: x.u }); part('#marks', M.marksList()); $('#side').innerHTML = H.menu(); told(r, '다음 정리 때 본문을 읽고 노트로 만들게요') },
  shelfopen() { M.X.open = true; paint({ jump: true }); more('shelf') },
  shelfclose() { M.X.open = false; M.X.f = {}; paint({ jump: true }) },
  shelfpick(b) { const { k, v } = b.dataset; M.X.f = { ...M.X.f, [k]: M.X.f[k] === v ? '' : v, more: undefined }; paint() },
  shelfclear() { M.X.f = {}; paint() },
  shelfmore() { M.X.f.more = (M.X.f.more ?? 40) + 60; part('#shelf', Q.shelfList()) },
  install() { S.install?.request?.() },
  relogin() { go('device') },
  forget() { if (!S.sure) { S.sure = true; return paint() } S.sure = false; return W.forget().then(() => { location.hash = ''; location.reload() }) },
  forgetno() { S.sure = false; paint() },
  reload() { location.reload() },
  async undo(b) { await undo(b.dataset.v); paint(); toast('취소했어요') },
  async tick(b) { const r = await push({ type: 'todo.done', ref: b.dataset.v, value: b.checked }); paint(); told(r, b.checked ? '완료했어요' : '완료를 취소했어요') },
  async verdict(b) { const { v, x } = b.dataset; const r = await push({ type: 'verdict', ref: v, value: x, text: (S.draft['why-' + v] ?? '').trim() }); clear('why-' + v); paint(); told(r, '의견을 저장했어요') },
  async stage(b) { const { v, x } = b.dataset; if (v.startsWith('new-')) return toast('방금 만든 아이디어는 다음 정리 후에 진행할 수 있어요'); const r = await push({ type: 'stage', ref: v, value: x, text: (S.draft['stage-why'] ?? '').trim() }); clear('stage-why'); paint(); told(r, x === '진행' ? '진행하기로 저장했어요' : '저장했어요') },
  async knobs(b) { const v = b.dataset.v; if (v.startsWith('new-')) return toast('방금 만든 아이디어는 다음 정리 후에 조절할 수 있어요'); const value = Object.fromEntries([...main.querySelectorAll('[data-of]')].filter(e => e.dataset.of === v + '-').map(e => [e.dataset.knob, +e.value])); told(await push({ type: 'knobs', ref: v, value }), '내 선택을 저장했어요'); for (const e of main.querySelectorAll('[data-of]')) delete S.draft[e.id]; paint() },
  async missed() { told(await push({ type: 'missed', text: S.draft.q }), '등록했어요. 다음 정리 때 반영할게요') },
  shuffle() { const f = V.farPair(Math.floor(Math.random() * 1e6)); S.weave = { a: f.a, b: f.b, v: {}, out: null }; paint(); saveDraft() },
  pair(b) { let { a, b: c } = b.dataset; if (!c) { for (let i = 0; i < 400 && !c; i++) { const f = V.farPair(i * 13 + V.daySeed()); if (f.a === a) c = f.b; else if (f.b === a) c = f.a } } S.weave = { a, b: c, v: {}, out: null }; saveDraft(); go('weave') },
  async imagine() {
    const w = S.weave; const [a, b] = [S.P.get(w.a), S.P.get(w.b)]; const ks = [...a.knobs, ...b.knobs].filter(k => w.v[k.name] != null).map(k => ({ ...k, v: w.v[k.name] })); S.busy = 'weave'; w.say = '다른 분야의 사례를 찾고 있어요.'; w.out = null; paint()
    try { let n = 0; const r = await ask(weavePrompt(a, b, (S.draft.want ?? '').trim(), ks), { modelTier: 'complex', cache: false, onText: ({ text }) => { if (text.length > n + 80) { n = text.length; part('#weave-say', n < 500 ? '파라미터를 고르고 있어요.' : n < 1200 ? '극단값을 실험하고 있어요.' : '균형점을 찾고 있어요.') } } }); const v = toBoard(pull(r.text), a.slug, b.slug); w.out = { v, view: fromBoard(v, 'draft', new Date().toISOString()) }; w.say = '' } catch (x) { w.say = x?.code === 'bad' ? '결과를 제대로 받지 못했어요. 다시 시도해 주세요.' : sorry(x) }
    S.busy = ''; if (S.route === 'weave') paint(); saveDraft()
  },
  async keep() { const v = S.weave.out.v; const r = await push({ type: 'weave', value: v }); S.weave.out = null; go('i-new-' + r.ev.id); told(r, '아이디어를 저장했어요') },
  drop() { S.weave.out = null; paint(); saveDraft() },
  /* 정리 */
  sort(b) { const e = S.pend.find(x => x.id === b.dataset.v); if (e) return sortOne(e, sortPaint) },
  sortall() { return organizeAll(sortPaint) },
  sortbatch(b) { return sortBatch(b.dataset.v, () => S.route === 'import' && paint()) },
  sortstop() { if (S.job) { S.job.on = false; S.job.say = '지금 정리하는 항목까지 마치고 멈춰요.' } paint() },
  /* 노트 */
  cell(b) { S.f.cell = S.f.cell === b.dataset.v ? '' : b.dataset.v; paint(); $('#cell')?.scrollIntoView?.({ block: 'nearest' }) },
  move(b) { Object.assign(S.f, { nm: b.dataset.v, nf: '', nk: '', more: undefined }); S.route === 'notes' ? paint() : go('notes') },
  step(b) { S.f.step = b.dataset.v; go(b.dataset.v) },
  backto(b) { go(b.dataset.v) },
  trailclear() { S.trail = S.trail.slice(-1); S.ai.trail = null; paint() },
  async trailask() {
    const T = S.trail.map(id => thoughts().find(t => t.id === id)).filter(Boolean); const k = T.map(t => t.id).join(' '); const L = T.slice(1).map((t, i) => links().find(l => (l.a === t.id && l.b === T[i].id) || (l.b === t.id && l.a === T[i].id))).filter(Boolean); const A = (S.ai.trail = { k, text: '', titles: T.map(t => t.title) }); paint(); const mine = () => S.ai.trail === A && S.route.startsWith('h-')
    try { const r = await ask(trailPrompt(T, L), { modelTier: 'complex', cache: false, onText: ({ text }) => { A.text = text; if (mine()) part('#trail-say', V.md(text)) } }); A.text = r.text; A.done = true } catch (x) { A.text = sorry(x); A.failed = true } if (mine()) paint()
  },
  async trailkeep() { const A = S.ai.trail; const r = await push({ type: 'capture', kind: '인사이트', text: `${A.text}\n\n함께 본 노트: ${A.titles.join(', ')}`, why: '노트를 이어 읽으며 Claude가 찾은 아이디어' }); A.done = false; paint(); told(r, '인사이트로 저장했어요') },
  async cellask() { const [m, f] = S.f.cell.split('|'); const A = (S.ai.cell = { k: S.f.cell, text: '' }); paint(); try { A.text = (await ask(cellPrompt(S.M.find(x => x.name === m), f), {})).text } catch (x) { A.text = sorry(x); A.failed = true } if (S.route === 'map' && S.ai.cell === A) paint() },
  async linkno(b) { const [x, y] = b.dataset.v.split(' '); if (x.startsWith('h-new-')) { await editFresh(x, v => ({ ...v, links: v.links.filter(l => l.id !== y) })); paint(); return toast('연결을 삭제했어요') } const r = await push({ type: 'link.no', ref: b.dataset.v }); paint(); told(r, '연결을 삭제했어요') },
  async keepso(b) { const [x, y] = b.dataset.v.split(' '); const l = links().find(k => k.a === x && k.b === y); if (!l) return; told(await push({ type: 'todo.add', text: l.so, horizon: '언젠가' }), '할 일의 "언젠가"에 추가했어요'); $('#side').innerHTML = H.menu() },
  async notefix(b) { const text = (S.draft['note-why'] ?? '').trim(); if (!text) return $('#note-why').focus(); const r = await push({ type: 'fix', ref: b.dataset.v, text }); if (r.saved || r.kept) clear('note-why'); told(r, '수정 요청을 보냈어요') },
  async notedrop(b) { if (b.dataset.v.startsWith('h-new-')) { await editFresh(b.dataset.v, () => ({ skip: '노트를 삭제했어요.' })); go('notes'); return toast('노트를 삭제했어요') } const r = await push({ type: 'note.drop', ref: b.dataset.v, text: (S.draft['note-why'] ?? '').trim() }); clear('note-why'); go('notes'); told(r, '노트를 삭제했어요') },
  /* 그림 */
  gfield(b) { const v = b.dataset.v; G.zoomTo(v); if (!v) $(`#notemap [data-do=gfield]`)?.focus({ preventScroll: true }); else $('#mapback button')?.focus({ preventScroll: true }) },
  gnode(b) { S.g.sel = { n: b.dataset.v }; S.g.near = []; G.redrawMap() },
  glink(b) { S.g.sel = { l: b.dataset.v }; S.g.near = []; G.redrawMap() },
  gnext() { S.g.at = (S.g.at + 1) % S.g.near.length; S.g.sel = { l: S.g.near[S.g.at] }; G.redrawMap(); $('[data-do=gnext]')?.focus({ preventScroll: true }) },
  glist(b) { Object.assign(S.f, { nf: b.dataset.v, nm: '', nk: '', more: undefined }); go('notes') },
  gpair(b) { S.g = { ...S.g, pair: b.dataset.v, field: '', sel: null, skip: 0 }; G.redrawMap(); $('#mapback button')?.focus({ preventScroll: true }) },
  gmore() { S.g.skip = (S.g.skip ?? 0) + 6; G.redrawMap(); $('[data-do=gmore]')?.focus({ preventScroll: true }) },
  gclose() { S.g.sel = null; G.redrawMap() },
  gshow(b) { S.g = { field: '', sel: { n: b.dataset.v }, near: [], at: 0 }; S.f.gk = ''; delete S.draft.gq; go('graph') },
  use(b) { S.f.use = S.f.use === b.dataset.v ? '' : b.dataset.v; paint(); seeCell() },
  useblank() { const { of, B, P } = G.useTable(); const L = P.flatMap(p => B.filter(b => !of(p, b)).map(b => p.slug + '|' + b.id)); S.f.use = L[Math.floor(Math.random() * L.length)] ?? ''; paint(); seeCell() },
  async useask() { const k = S.f.use, [slug, id] = k.split('|'); const A = (S.ai.use = { k, text: '' }); paint(); const mine = () => S.ai.use === A && S.route === 'use' && S.f.use === k; try { A.text = (await ask(usePrompt(S.P.get(slug), book(id).name, V.briefOf(id).flatMap(s => s.items).filter(e => e.book === id).slice(0, 14)), { onText: ({ text }) => { A.text = text; if (mine()) part('#use-say', V.md(text)) } })).text; A.done = true } catch (x) { A.text = sorry(x); A.failed = true } if (mine()) paint() },
  async usekeep() { const A = S.ai.use, [slug, id] = A.k.split('|'); const r = await push({ type: 'capture', kind: '인사이트', project: id, text: A.text, why: `"${S.P.get(slug).title}" 원리를 ${book(id).name}에 적용하는 방법` }); A.done = false; paint(); told(r, '인사이트로 저장했어요') },
  tpick(b) { S.f.tt = b.dataset.v; part('#rose', G.rose()); part('#tpanel', G.tastePanel()); $(`#rose [data-v="${CSS.escape(b.dataset.v)}"]`)?.focus({ preventScroll: true }) },
  /* 가져오기 */
  unfile(b) { const [f] = S.imp.files.splice(+b.dataset.v, 1); for (const i of f.items ?? []) S.imp.pick.delete(i.id); paint() },
  itab(b) { S.imp.tab = b.dataset.v; S.imp.n = 30; part('#picked', N.picked()) },
  imore() { S.imp.n = (S.imp.n ?? 30) + 60; part('#picked', N.picked()) },
  iall() { const on = S.imp.tab !== 'go'; for (const i of N.shownItems()) on ? S.imp.pick.add(i.id) : S.imp.pick.delete(i.id); part('#picked', N.picked()) },
  async unbatch(b) { const x = S.imports[b.dataset.v]; const r = await push({ type: 'batch.drop', ref: x.batch }); told(r, '가져온 자료를 삭제했어요. 노트는 다음 정리 때 삭제돼요'); x.gone = true; for (const id of (x.ids ?? '').split(' ')) S.done.delete(id); paint(); if (S.db) { for (let i = 0; i < (x.parts ?? 0); i++) await S.db.doc(`raw/${x.batch}-${i}`).delete().catch(() => {}); await S.db.doc('imports/' + x.id).delete().catch(() => {}) } },
  isend: sendItems,
  async whoami(b) { const [k, name] = [+b.dataset.v, b.dataset.x]; const f = S.imp.files[k]?.file; if (!f) return; const row = await readRow(f, name); S.imp.files[k] = { ...row, who: name }; paint() },
  async askme() { const q = (S.draft.q ?? '').trim(); if (!q) return; const A = (S.ai.answer = { q, text: '' }); part('#found', V.found()); try { const r = await ask(askPrompt(q, look(q, { limit: 40 })), { onText: ({ text }) => { A.text = text; if (S.ai.answer === A && S.route === 'find') part('#answer', V.md(text)) } }); A.text = r.text } catch (x) { A.text = sorry(x) } if (S.ai.answer === A && S.route === 'find') part('#found', V.found()) },
  async words() { const q = (S.draft.q ?? '').trim(); if (!q) return; const W = (S.ai.words = { q, list: [] }); part('#found', V.found()); try { const r = await ask(wordsPrompt(q), { modelTier: 'quick' }); W.list = pull(r.text).map(x => String(x).slice(0, 40)).slice(0, 12); if (!W.list.length) throw { code: 'bad' } } catch (x) { S.ai.words = null; toast(sorry(x)) } if (S.route === 'find') part('#found', V.found()) }
}
const editFresh = (id, f) => { const e = S.pend.find(x => 'h-new-' + x.id === id); return e && save(e.type === 'capture' ? { ...e, note: f(e.note) } : { ...e, value: f(e.value) }) }
/** 정리 결과가 나오면 화면에 반영한다. 글을 쓰는 중이면 왼쪽 메뉴와 결과 부분만 바꾼다 */
function sortPaint(say) { if (say) toast(say); const f = document.activeElement; if (main.contains(f) && f.matches('textarea,input') && $('#fresh')) { $('#fresh').innerHTML = freshRows(); $('#side').innerHTML = H.menu() } else if (['today', 'inbox', 'notes'].includes(S.route)) paint(); else $('#side').innerHTML = H.menu() }
const nap = ms => new Promise(r => setTimeout(r, ms))
async function put(path, d) { for (let i = 0; ; i++) { try { return await S.db.doc(path).set(d) } catch (x) { if (x?.code === 'quota_exceeded' || i >= 3) throw x; await nap(600 * 2 ** i) } } }
const ownWords = () => (S.draft.holdw ?? '').split(',').map(x => x.trim()).filter(x => x.length > 1)
const sent = () => new Set(Object.values(S.imports).flatMap(x => (x.ids ?? '').split(' ')))
/** 파일 하나를 읽어 목록의 한 줄로 만든다 */
async function readRow(f, me = '') {
  const I = S.imp, row = { name: f.name }
  try {
    const r = await readFile(f, { extra: ownWords(), me }); const was = sent(), had = new Set(I.files.flatMap(x => (x.items ?? []).map(i => i.id))); const fresh = r.items.filter(i => !S.done.has(i.id) && !was.has(i.id) && !had.has(i.id)); Object.assign(row, { label: r.label, format: r.format, total: r.total, items: fresh, dup: r.items.length - fresh.length, ask: r.ask, file: r.ask ? f : null }); for (const i of fresh) if (!i.hold && !N.thin(i)) I.pick.add(i.id)
  } catch (x) { row.err = /[가-힣]/.test(x?.message ?? '') ? x.message : '이 파일을 읽지 못했어요: ' + f.name; console.warn(x?.message) } return row
}
/** 파일을 이 기기에서 읽는다. 여기까지는 다른 곳으로 보내지 않는다 */
async function takeFiles(list) {
  const I = S.imp; if (I.busy || I.sending) return toast('진행 중인 작업이 끝난 뒤 다시 넣어 주세요')
  for (const [n, f] of [...list].entries()) {
    I.busy = `${f.name.slice(0, 30)} 읽는 중 (${n + 1}/${list.length})`; if (S.route === 'import') paint(); await nap(30); const row = await readRow(f)
    const memo = row.format === '메모' && I.files.find(x => x.format === '메모'); if (memo) { memo.items.push(...row.items); memo.total += row.total; memo.dup += row.dup } else I.files.push(row)
  }
  I.busy = ''; I.tab = 'go'; if (S.route === 'import') paint()
}
/** 선택한 항목만 이 페이지의 저장 공간에 넣는다. 가져온 자료 정보를 먼저 저장하기 때문에 중간에 끊겨도 한꺼번에 삭제할 수 있다 */
async function sendItems() {
  const I = S.imp; if (I.sending || I.busy) return; if (!S.db) return toast('저장 공간에 연결된 뒤에 가져올 수 있어요'); const show = () => S.route === 'import' && part('#picked', N.picked()); const LIMIT = 15000; const jobs = []; const was = sent()
  for (const f of I.files) { const mine = (f.items ?? []).filter(i => I.pick.has(i.id) && (!was.has(i.id) || f.half?.has(i.id))).map(({ hold, held, ...i }) => i); for (let k = 0; k * LIMIT < mine.length; k++) jobs.push({ f, k, items: mine.slice(k * LIMIT, (k + 1) * LIMIT) }) }
  if (!jobs.length) return toast('이미 모두 가져왔어요'); I.sending = '가져오는 중'; show(); let all = 0
  try {
    for (const { f, k, items } of jobs) {
      f.batches ??= []; const batch = (f.batches[k] ??= `x-${newId()}`); const at = new Date().toISOString(); const docs = pack(items); const before = S.imports[batch]?.parts ?? 0; f.half = new Set([...(f.half ?? []), ...items.map(i => i.id)])
      const tag = { id: batch, batch, at, memo: items.filter(i => i.kind !== '북마크').length, label: f.label, sent: items.length, parts: Math.max(docs.length, before), left: items.length, thought: 0, skipped: 0, done: false, ids: items.map(i => i.id).join(' ') }; await put('imports/' + batch, tag); S.imports[batch] = tag
      for (const [j, d] of docs.entries()) { I.sending = `${f.label} 가져오는 중 (${j + 1}/${docs.length})`; show(); await put(`raw/${batch}-${j}`, { id: `${batch}-${j}`, batch, label: f.label, at, done: false, items: d }); await nap(120) }
      for (let j = docs.length; j < before; j++) await S.db.doc(`raw/${batch}-${j}`).delete(); all += items.length; f.left = (f.left ?? jobs.filter(x => x.f === f).length) - 1
    }
    const gone = new Set(jobs.map(x => x.f)); I.files = I.files.filter(f => !gone.has(f) && !f.err); for (const x of jobs) for (const i of x.items) I.pick.delete(i.id); toast(`${all.toLocaleString('ko')}개를 가져왔어요`)
  } catch (x) { console.warn('가져오기 중단', x?.code); for (const f of I.files) f.left = undefined; toast(x?.code === 'quota_exceeded' ? '저장 공간이 가득 찼어요. 항목 수를 줄여 주세요.' : '일부만 가져왔어요. 다시 누르면 이어서 가져와요.') }
  I.sending = ''; if (S.route === 'import') paint()
}
const redraw = (el, id) => { const t = document.createElement('template'); t.innerHTML = V.line(S.E.get(id), { q: el.dataset.q, b: !!el.dataset.b, k: !!el.dataset.kd }); const n = t.content.firstChild; el.replaceWith(n); n.querySelector('button')?.focus({ preventScroll: true }) }
/** 입력 칸을 비우고 화면에 먼저 보여 준 다음 저장을 기다린다. 저장에 실패하면 글을 되돌려 놓는다 */
async function send(e, id, ok) { const text = S.draft[id]; clear(id, ...(id === 'cap' ? ['why'] : [])); const p = push(e); paint(); const r = await p; if (!r.saved && !r.kept) { S.draft[id] = text; paint() } told(r, ok); if (r.ev.type === 'capture') sortOne(r.ev, sortPaint) }
const FORM = {
  async key(f) {
    const i = f.querySelector('input'), b = f.querySelector('button'), say = t => { S.keySay = t; part('#keysay', esc(t)) }; if (!i.value.trim() || b.disabled) return; b.disabled = true; say('확인하고 있어요.')
    try { await W.link(i.value); i.value = ''; S.keySay = ''; location.reload() } catch (x) { b.disabled = false; say(W.bad(x)) }
  },
  capture() { const text = (S.draft.cap ?? '').trim(); if (!text) return $('#cap').focus(); const link = text.match(/https?:\/\/\S+/)?.[0] ?? '', kind = S.draft.kind || '', project = S.draft.proj || '', why = (S.draft.why ?? '').trim(); S.draft.kind = ''; S.draft.proj = ''; return send(kind === '할 일' ? { type: 'todo.add', text, project, horizon: '이번 주' } : { type: 'capture', text, kind, why, project, link }, 'cap', '저장했어요') },
  async cardsay(f) { const v = f.dataset.v, id = 'say-' + v, text = (S.draft[id] ?? '').trim(); if (!text) return $('#' + CSS.escape(id)).focus(); const e = pending('card').filter(x => x.ref === v).at(-1); clear(id); S.f.said = ''; if (e) await save({ ...e, text }); paint(); toast('의견을 남겼어요') },
  todo() { const text = (S.draft.todo ?? '').trim(); return text ? send({ type: 'todo.add', text, horizon: S.draft.hor || '이번 주' }, 'todo', '추가했어요') : $('#todo').focus() },
  answer(f) { const text = (S.draft.ans ?? '').trim(); return text ? send({ type: 'answer', ref: f.dataset.v, ask: f.dataset.ask, text }, 'ans', '답변을 저장했어요') : $('#ans').focus() },
  fix(f) { const text = (S.draft.fix ?? '').trim(); if (!text) return $('#fix').focus(); S.f.fix = ''; return send({ type: 'fix', ref: f.dataset.v, text }, 'fix', '수정 요청을 보냈어요') }
}
/** 표 아래의 설명이 고른 칸을 가리지 않도록 스크롤을 맞춘다 */
function seeCell() { const c = main.querySelector('.use [aria-pressed=true]'), s = $('#use'); if (!c || !s) return; const a = c.getBoundingClientRect(), b = s.getBoundingClientRect(); c.scrollIntoView?.({ block: a.bottom > b.top ? 'center' : 'nearest', inline: 'nearest' }) }
/** 뒤로가기로 닫을 수 있는 것. 아래에 열리는 것부터 적는다 */
B.setup([
  { name: 'shelf', on: () => S.route === 'shelf' && M.X.open, close: () => DO.shelfclose() },
  { name: 'field', on: () => S.route === 'graph' && !!(S.g.field || S.g.pair), close: () => G.zoomTo('') },
  { name: 'point', on: () => S.route === 'graph' && !!S.g.sel, close: () => DO.gclose() },
  { name: 'cell', on: () => S.route === 'map' && !!S.f.cell, close: () => { S.f.cell = ''; paint() } },
  { name: 'use', on: () => S.route === 'use' && !!S.f.use, close: () => { S.f.use = ''; paint() } },
  { name: 'wide', on: () => S.route.startsWith('d-') && !!S.f.wide, close: () => DO.wide() }])
window.addEventListener('popstate', e => B.popped(e))
const running = new Set()
function act(b) { const k = [b.dataset.do, b.dataset.v, b.dataset.x, b.dataset.k].join('|'); if (running.has(k)) return; const r = DO[b.dataset.do]?.(b); B.sync(); if (r?.finally) { running.add(k); return r.finally(() => running.delete(k)) } }
document.addEventListener('click', e => { if (e.target.closest('#notemap') && !e.target.closest('[data-do]')) { G.tapMap(e); return B.sync() } const g = e.target.closest('[data-go]'); if (g) { e.preventDefault(); go(g.dataset.go); if (g.dataset.go === 'find' && g.closest('#bar') && !S.draft.q) $('#q')?.focus(); return } const b = e.target.closest('[data-do]'); if (b && b.type !== 'checkbox' && !b.disabled) { e.preventDefault(); return act(b) } })
document.addEventListener('submit', e => { e.preventDefault(); FORM[e.target.dataset.form]?.(e.target) })
let late; document.addEventListener('input', e => {
  const t = e.target; if (ID.test(t.id)) { S.draft[t.id] = t.value; clearTimeout(late); late = setTimeout(saveDraft, 300) }
  if (t.id === 'cap') { const w = $('#why'); if (w) w.hidden = !/^\s*https?:\/\/\S+\s*$/.test(t.value) }
  if (t.id === 'q') { S.f.more = undefined; S.f.kind = ''; part('#found', V.found()) } else if (t.id === 'rq') { S.f.more = undefined; part('#refs', V.refList()) } else if (t.id === 'mq') { S.f.more = undefined; part('#marks', M.marksList()) } else if (t.id === 'sq') { M.X.f.q = t.value; M.X.f.more = undefined; part('#shelf', Q.shelfList()) } else if (t.id === 'lq') { S.f.more = undefined; part('#lines', V.lines()) } else if (t.id === 'gq') { S.g.sel = null; S.g.field = ''; G.redrawMap(); B.sync() } else if (t.dataset.taste) { part('#rose', G.rose({ [t.dataset.taste]: +t.value })); part('#taste-say', esc(G.tasteSay({ ...taste().find(x => x.name === t.dataset.taste), v: +t.value }))) } else if (t.id === 'iq') { S.imp.n = 30; part('#picked', N.picked()) } else if (t.id.startsWith('about-')) { clearTimeout(S.wait); S.wait = setTimeout(() => part('#brief', V.briefView(t.id.slice(6))), 160) } else if (t.dataset.of === 'w-') { S.weave.v[t.dataset.knob] = +t.value; saveDraft() }
})
document.addEventListener('change', async e => {
  const t = e.target; if (t.type === 'checkbox' && t.dataset.do === 'tick') return DO.tick(t)
  if (t.id === 'files') { const l = [...t.files]; t.value = ''; return l.length && takeFiles(l) }
  if (t.dataset.do === 'ipick') { t.checked ? S.imp.pick.add(t.dataset.v) : S.imp.pick.delete(t.dataset.v); const y = main.scrollTop, boxes = () => [...main.querySelectorAll('[data-do=ipick]')], n = boxes().indexOf(t); part('#picked', N.picked()); main.scrollTop = y; const l = boxes(); return l[Math.min(n, l.length - 1)]?.focus({ preventScroll: true }) }
  if (t.id === 'holdw') { const w = ownWords(); for (const i of S.imp.files.flatMap(f => f.items ?? [])) { const was = i.hold; i.hold = i.held || (hasWord(i, w) ? MINE : ''); if (i.hold && !was) { if (S.imp.pick.delete(i.id)) i.back = true } else if (!i.hold && was && i.back) { S.imp.pick.add(i.id); i.back = false } } return part('#picked', N.picked()) }
  if (/^s[mwgs]$/.test(t.id)) { M.X.f = { ...M.X.f, [t.id[1]]: t.value, more: undefined }; return paint() }
  if (['rg', 'mg', 'lb', 'lk', 'lv', 'week', 'nf', 'nm', 'nk'].includes(t.id)) { S.f[t.id] = t.value; S.f.more = undefined; return paint() }
  if (t.id === 'wa' || t.id === 'wb') { S.weave = { ...S.weave, [t.id[1]]: t.value, v: {}, out: null, say: '' }; saveDraft(); return paint() }
  if (t.dataset.taste) { const p = t.closest('.knob').querySelector('.pill'); p.textContent = '직접 설정'; p.classList.add('good'); clearTimeout(t.later); t.later = setTimeout(async () => told(await push({ type: 'taste', ref: t.dataset.taste, value: +t.value }), '취향을 저장했어요'), 700) }
})
for (const n of ['dragover', 'dragleave', 'drop']) document.addEventListener(n, e => { if (S.route !== 'import') return; const d = $('#drop'); if (n !== 'dragleave') e.preventDefault(); d?.classList.toggle('over', n === 'dragover'); if (n === 'drop' && e.dataTransfer?.files?.length) takeFiles([...e.dataTransfer.files]) })
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); go('find'); setTimeout(() => $('#q')?.focus(), 40) } else if (e.altKey && e.code === 'KeyN') { e.preventDefault(); DO.write() } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && e.target.closest?.('form[data-form]')) { e.preventDefault(); FORM[e.target.closest('form').dataset.form]?.(e.target.closest('form')) } else if (e.key === 'Escape' && S.f.wide) { DO.wide(); B.sync() }
})
document.addEventListener('pointermove', G.overMap)
document.addEventListener('keydown', e => { const b = e.target.closest?.('svg [role=button]'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); act(b) } })
let size = 0; window.addEventListener('resize', () => { clearTimeout(size); size = setTimeout(() => { if (['graph', 'taste'].includes(S.route)) paint() }, 160) })
window.addEventListener('hashchange', () => { route(); main.focus({ preventScroll: true }) })

/* 저장 공간과 Claude에 연결한다. 둘 다 없어도 기록은 읽을 수 있다 */
const tellState = () => { for (const e of document.querySelectorAll('[data-state]')) e.innerHTML = V.state() }
const setMode = m => { S.mode = m; tellState() }
/** 저장된 기록이 바뀔 때마다 화면에 반영한다 */
function hear(db, on, bad) {
  db.collection('events').where('done', '==', false).onSnapshot(snap => { on(); const sig = () => S.pend.map(e => e.id + (e.note || e.reply || e.value ? '+' : '')).join(' '); const was = sig(); merge(snap.docs.map(d => ({ ...d.data(), id: d.id }))); if (S.mode !== 'on') { setMode('on'); if (waiting()) flush() } if (sig() !== was && !S.busy) { const f = document.activeElement; if (main.contains(f) && f.matches('input:not([type=checkbox]),textarea')) $('#side').innerHTML = H.menu(); else paint() } }, bad)
}
/** 적고 있거나 조절하던 것이 없으면, 새로 정리한 노트를 조용히 화면에 반영한다 */
const calm = () => { const f = document.activeElement; return !S.busy && !S.f.wide && !['import', 'weave', 'shelf', 'taste'].includes(S.route) && !/^d-/.test(S.route) && !(main.contains(f) && f.matches('input:not([type=checkbox]),textarea')) }
async function renew() { try { load(...(await W.open())); S.art = {}; paint(); tellState() } catch (x) { console.warn('새 노트를 반영하지 못함', x?.message) } }
/** 홈 화면에 설치한 앱: 기록을 깃허브에 저장한다. Claude는 부르지 않는다 */
function connectWeb() {
  const db = (S.db = W.webDb({ onCode: c => { if (S.net === c) return; S.net = c; tellState() } })); hear(db, () => {}, () => setMode('off'))
  const again = async () => { if (!(await db.pull()) && waiting()) await flush(); tellState() }
  W.watch({ db, onBack: again, onNew: k => { if (k === 'notes' && calm()) return renew(); const e = $('#news'); if (!e) return; e.querySelector('span').textContent = k === 'notes' ? '새로 정리한 노트가 있어요.' : '새 버전이 나왔어요.'; e.hidden = false } }); W.installer(x => { S.install = x; $('#side').innerHTML = H.menu(); if (S.route === 'more') paint() })
}
/** 키는 있지만 노트를 받지 못했을 때 */
function again(say) { document.body.classList.add('locked'); main.innerHTML = `<div class="narrow"><h1>노트를 열지 못했어요</h1><p class="note" style="margin:8px 0 16px">${esc(say)}</p>${V.btn('다시 열기', 'data-do="reload"', { main: true })}</div>` }
/** 키를 넣기 전에는 메뉴 없이 연결 화면만 보여 준다 */
function lock(say = '') { S.keySay = say; document.body.classList.add('locked'); main.innerHTML = locked(); if (say) $('#ghkey')?.focus() }
async function connect() {
  if (S.demo) return setMode('off'); if (S.web) return connectWeb(); const c = window.claude; if (!c?.use) return setMode('off')
  c.use('sample').then(s => { S.sample = s }, () => {})
  c.use('desktop').then(async d => { if (!d?.fs && (await d?.install?.state?.()) === 'available') { S.install = d.install; $('#side').innerHTML = H.menu() } }).catch(() => {})
  const db = await c.use('db').catch(() => null); if (!db) return setMode('off'); S.db = db; const slow = setTimeout(() => S.mode === 'wait' && setMode('off'), 10000)
  db.collection('imports').onSnapshot(snap => { S.imports = Object.fromEntries(snap.docs.map(d => [d.id, d.data()])); const f = document.activeElement; if (S.route === 'import' && !S.imp.sending && !S.imp.busy && !(main.contains(f) && f.matches('input,textarea'))) paint() }, x => console.warn('가져온 자료 목록에 연결할 수 없음', x?.code))
  hear(db, () => clearTimeout(slow), x => { clearTimeout(slow); console.warn('저장 공간에 연결할 수 없음', x?.code); S.db = null; setMode('off') })
}
async function start(hot = {}) {
  S.web = W.isWeb(); S.demo = S.web && W.demo()
  for (const [b, i] of [['[data-go=today]', 'sun'], ['[data-go=work]', 'rocket'], ['[data-do=write]', 'plus'], ['[data-go=find]', 'search'], ['[data-go=more]', 'ellipsis']]) $('#bar ' + b).insertAdjacentHTML('afterbegin', ic(i))
  if (S.web) { W.serve(); if (window.top !== window.self) return void ($('#wait').textContent = '이 앱은 다른 페이지 안에서 열 수 없어요.'); if (!S.demo && !W.saved()) return lock() }
  try { const L = await (S.web && !S.demo ? W.open() : Promise.all(['main.json', 'ledger.json', 'refs.json', 'thoughts.json'].map(file))); if (S.demo) L[3] = W.lots(L[3]); load(...L) } catch (x) { if (S.web) { console.warn('노트를 열지 못함', x?.code ?? x?.message); return ['offline', 'busy', 'unavailable'].includes(x?.code) ? again(W.bad(x)) : lock(W.bad(x)) } console.error(x); $('#wait').textContent = '기록을 불러오지 못했어요. 페이지를 다시 열어 주세요.'; return }
  if (S.demo) { const v = new URLSearchParams(location.search).get('auto') ?? S.D.auto.on, { run, ...a } = S.D.auto; S.D.auto = v === 'run' ? { ...a, on: 'tried', burst: { ...run, until: new Date(Date.now() + 326 * 6e4).toISOString() } } : { ...a, on: v } }
  if (S.D.shelf) Q = await import('./shelf.js').catch(x => { console.warn('따로 둔 북마크를 열 수 없음', x?.message); S.D.shelf = 0; return null })
  try { S.draft = JSON.parse(localStorage.getItem('sb.draft') || '{}') } catch {} if (hot.draft) S.draft = hot.draft; if (hot.weave) S.weave = hot.weave; if (hot.f) S.f = hot.f; if (hot.open) S.open = new Set(hot.open)
  if (S.web && !S.demo) { const x = W.shared(); if (x) { S.draft.cap = [S.draft.cap, x.text].filter(Boolean).join('\n'); setTimeout(() => $('#cap')?.focus(), 300) } }
  merge([]); if (!S.P.has(S.weave.a) || !S.P.has(S.weave.b)) { const f = V.farPair(V.daySeed()); S.weave = { a: f.a, b: f.b, v: {}, out: null } } route(); connect()
}
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {})
