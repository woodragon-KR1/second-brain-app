// 화면마다 그리는 함수. 모두 글자열(HTML)을 돌려주고, 들어온 값은 esc()를 거친다.
import { S, answer, book, day, esc, ic, ideas, insights, local, look, notes, pending, safeUrl, sayEv, thoughts, todos } from './store.js'
import { initial, marks } from './core/search.js'
import { pickBrief } from './core/brief.js'
import { askOfDay, card, ofMoves } from './notes.js'
import { LATER, fresh, status, unsorted } from './organize.js'

/* 작은 조각들 */
const LV = { '본인 발언': 4, '직접 측정': 3, '경험': 3, '조사': 2, '추정': 1 }
const meter = ev => `<span class="meter" aria-hidden="true">${[4, 6, 8, 11].map((h, i) => `<i style="height:${h}px"${i < LV[ev] ? ' class="on"' : ''}></i>`).join('')}</span>`
const hl = (t, q) => { if (!q) return esc(t); const m = marks(S.ix, q, t); let out = '', at = 0; for (const [a, b] of m) { out += esc(t.slice(at, a)) + '<mark>' + esc(t.slice(a, b)) + '</mark>'; at = b } return out + esc(t.slice(at)) }
const IDS = /^[a-z]+-[2-9a-z]{5}$/
const idBtn = id => (S.E.has(id) ? `<button class="id" data-go="e-${id}">${id}</button>` : esc(id))
/** 위키 글의 아주 작은 마크다운: 굵게, 링크, 번호, 목록 */
export function md(text) {
  const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\[([^\]]+)\](?:\(([^)]*)\))?/g, (m, a, u) => { if (IDS.test(a)) return idBtn(a); const p = u?.match(/(?:principles\/|^)([\w-]+)\.md$/)?.[1]; if (p && S.P.has(p)) return `<button class="id" data-go="p-${p}">${a}</button>`; const url = u && safeUrl(u.replace(/&amp;/g, '&')); return url ? `<a href="${esc(url)}" target="_blank" rel="noopener">${a}</a>` : u ? a : m })
  return String(text ?? '').split(/\n{2,}/).filter(b => b.trim()).map(b => { const L = b.split('\n'); if (/^#+ /.test(L[0])) return `<h2>${inline(L[0].replace(/^#+ /, ''))}</h2>${L.slice(1).join('').trim() ? `<p>${inline(L.slice(1).join(' '))}</p>` : ''}`; if (L.every(l => /^(- |\d+\. |  )/.test(l))) return `<ul>${L.map(l => `<li>${inline(l.replace(/^(- |\d+\. |\s+)/, ''))}</li>`).join('')}</ul>`; return `<p>${inline(L.join(' '))}</p>` }).join('')
}
const srcUrl = s => { const p = s.path.split('/').map(encodeURIComponent).join('/'); return `https://github.com/${S.D.owner}/${s.repo}/blob/${s.repo === S.D.self ? 'main' : s.commit}/${p}?plain=1#L${s.line}` }
export function detail(e) {
  return `<div class="more-in">${e.sources.map(s => `<div class="quote"><q>${esc(s.quote)}</q><a href="${esc(srcUrl(s))}" target="_blank" rel="noopener">${ic('external-link')}원문 보기</a></div>`).join('')}
  ${e.scope ? `<p class="more">적용 범위: ${esc(e.scope)}</p>` : ''}${e.note ? `<p class="more">보충: ${esc(e.note)}</p>` : ''}
  <div class="chips">${(e.p ?? []).map(p => `<button class="chip" data-go="p-${p}">${ic('waves')}${esc(S.P.get(p)?.title)}</button>`).join('')}${(e.i ?? []).map(i => `<button class="chip" data-go="i-${esc(i)}">${ic('rocket')}${esc(S.D.ideas.find(x => x.slug === i)?.title)}</button>`).join('')}<button class="chip" data-do="copy" data-v="${e.id}">${ic('copy')}기록 번호 ${e.id}</button><button class="chip" data-do="fix" data-v="${e.id}">${ic('pen-line')}수정 요청</button></div>
  ${S.f.fix === e.id ? `<form class="row" data-form="fix" data-v="${e.id}" style="margin-top:10px"><input class="field" id="fix" placeholder="잘못된 내용을 적어 주세요" aria-label="잘못된 내용" style="flex:1"><button class="btn main">보내기</button></form>` : ''}</div>`
}
export function line(e, { q = '', b = true, k = false } = {}) {
  if (!e) return ''; const on = S.open.has(e.id)
  return `<article class="line" data-q="${esc(q)}" data-b="${b ? 1 : ''}" data-kd="${k ? 1 : ''}" data-id="${e.id}"><button data-do="open" data-v="${e.id}" aria-expanded="${on}">${hl(e.claim, q)}</button><div class="meta"><b>${meter(e.evidence)}${sayEv(e.evidence)}</b><span>${day(e.date)}</span>${b ? `<span>${esc(book(e.book).name)}</span>` : ''}${e.status !== '유효' ? `<span class="pill warn">${esc(e.status)}</span>` : ''}${k ? `<span class="kind">${esc(e.kind)}</span>` : ''}</div>${on ? detail(e) : ''}</article>`
}
export const head = (t, s = '') => `<div class="head"><h2>${esc(t)}</h2>${s ? `<small>${esc(s)}</small>` : ''}</div>`
export const top = (t, s = '', act = '') => `<div class="top"><div><h1>${esc(t)}</h1>${s ? `<p>${s}</p>` : ''}</div>${act ? `<div class="row">${act}</div>` : ''}</div>`
export const btn = (label, attr, { main = false, on = null, icon = '' } = {}) => `<button class="btn${main ? ' main' : ''}" ${attr}${on === null ? '' : ` aria-pressed="${on}"`}>${icon ? ic(icon) : ''}${esc(label)}</button>`
export const tabs = (items, cur, key) => `<div class="tabs">${items.map(([v, l]) => `<button data-do="set" data-k="${key}" data-v="${esc(v)}" aria-pressed="${v === cur}">${esc(l)}</button>`).join('')}</div>`
export const pick = (id, items, cur, label) => `<select class="btn" id="${id}" aria-label="${esc(label)}">${items.map(([v, l]) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`
const bold = t => t.match(/\*\*(.+?)\*\*/)?.[1] ?? t.split('\n')[0]
const rest = t => t.replace(/^\s*\*\*(.+?)\*\*\s*/, '').trim()
export const STAGE = { 구상: '', 초안: '', 킥오프: 'good', 진행: 'good', 보류: 'warn', 폐기: '' }
const stage = i => `<span class="pill ${STAGE[i.stage] ?? ''}">${esc(i.stage)}</span>${i.fresh ? ' <span class="pill">저장 전</span>' : ''}`

/* 오늘의 조합: 근거 기록이 겹치지 않고 아직 조합하지 않은 원리 두 개. 같은 날에는 같은 조합이 나온다 */
export function farPair(seed) {
  const P = S.D.principles; const books = p => new Set(p.records.map(r => S.E.get(r.id)?.book)); const used = new Set(ideas().map(i => [...i.principles].sort().join())); const all = []
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { if (used.has([P[i].slug, P[j].slug].sort().join())) continue; const a = books(P[i]), b = books(P[j]); let n = 0; for (const x of a) if (b.has(x)) n++; all.push({ a: P[i].slug, b: P[j].slug, s: n / Math.min(a.size, b.size) }) }
  all.sort((x, y) => x.s - y.s || (x.a + x.b).localeCompare(y.a + y.b)); const far = all.slice(0, Math.max(1, Math.ceil(all.length / 2))); return far[Math.abs(seed) % far.length]
}
export const daySeed = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5) * 7

/* 오늘 */
const hello = () => { const h = new Date().getHours(); return h < 5 ? '늦은 시간까지 수고 많으세요' : h < 11 ? '좋은 아침이에요' : h < 17 ? '좋은 오후예요' : '좋은 저녁이에요' }
export function composer() {
  const link = /^\s*https?:\/\/\S+\s*$/.test(S.draft.cap ?? '')
  return `<form class="composer" data-form="capture"><textarea id="cap" rows="2" placeholder="메모, 링크, 할 일, 질문을 자유롭게 적어 주세요" aria-label="새 기록"></textarea><input id="why" ${link ? '' : 'hidden'} placeholder="저장한 이유나 마음에 든 점 (선택)" aria-label="저장한 이유">
  <div class="row"><div class="row">${pick('kind', [['', '자동 분류'], ['메모', '메모'], ['인사이트', '인사이트'], ['자료', '자료'], ['할 일', '할 일'], ['질문', '질문']], S.draft.kind ?? '', '종류')}${pick('proj', [['', '프로젝트 없음'], ...S.D.books.filter(b => !b.own).map(b => [b.id, b.name])], S.draft.proj ?? '', '프로젝트')}</div><button class="btn main">저장</button></div></form>`
}
export function today() {
  const w = S.D.weeks[0]; const a = answer('week:' + w.week); const f = farPair(daySeed()); const [x, y] = [S.P.get(f.a), S.P.get(f.b)]
  // 한 줄 전체가 버튼이다. 넓은 화면에서는 오른쪽에 할 일을 적고, 휴대폰에서는 화살표만 둔다
  const it = (icon, small, b, act, to) => `<button class="it" ${to}>${ic(icon)}<span><small>${esc(small)}</small><b>${esc(b)}</b></span><i class="btn">${act}</i>${ic('chevron-right')}</button>`
  return `<div class="narrow"><p class="hello" role="heading" aria-level="1">${hello()}</p>${composer()}${fresh()}<div class="today">
  ${it('calendar-days', '이번 주 교훈', bold(w.lesson).replace(/\.$/, ''), '요약 보기', 'data-go="week"')}
  ${a ? it('circle-check', '이번 주 질문에 답했어요', a.text.split('\n')[0].slice(0, 70), '답변 보기', 'data-go="week"') : it('message-circle-question', '이번 주 질문', bold(w.ask), '답하기', 'data-go="week"')}
  ${it('shuffle', '오늘 조합해 볼 원리', `${x.title} + ${y.title}`, '조합하기', `data-do="pair" data-a="${x.slug}" data-b="${y.slug}"`)}
  ${(l => (l ? it('link', '노트에서 나온 제안', l.so, '노트 보기', `data-go="${l.a}"`) : ''))(askOfDay(daySeed()))}
  ${it('layers', '작업 시작 전 확인', '프로젝트에서 이미 결정한 내용과 교훈을 모아 봐요', '프로젝트 선택', 'data-go="books"')}</div></div>`
}

/* 찾기 */
const KINDS = ['원리', '노트', '원장', '레퍼런스', '아이디어', '인사이트', '주제', '메모']
export function find() {
  return `<div class="narrow"><h1 style="margin-bottom:16px">검색</h1><div class="ask">${ic('search')}<input class="field" id="q" type="search" placeholder="단어나 문장으로 검색하세요. 예: 첫 실행이 너무 오래 걸려" aria-label="검색어" autocomplete="off"></div><div id="found">${found()}</div></div>`
}
export function found() {
  const q = (S.draft.q ?? '').trim(); if (!q) return `<p class="note gap">원리 ${S.D.principles.length}개, 노트 ${thoughts().length}개, 원장 기록 ${S.L.length}개, 레퍼런스 ${S.R.length}개에서 한 번에 찾아요. 비슷한 말도 함께 찾기 때문에 "파도"로 검색하면 "너울"이 들어간 기록도 나와요.</p>`
  const all = look(q, { limit: 80 }); const extra = S.ai.words?.q === q ? S.ai.words.list : []; const seen = new Set(all.map(h => h.doc)); if (extra.length) for (const w of extra) for (const h of look(w, { limit: 6 })) if (!seen.has(h.doc)) { seen.add(h.doc); all.push({ ...h, by: w }) }
  const k = S.f.kind ?? ''; const shown = all.filter(h => !k || h.doc.kind === k); const have = KINDS.filter(x => all.some(h => h.doc.kind === x)); const A = S.ai.answer?.q === q ? S.ai.answer : null
  const row = h => { const d = h.doc; if (d.kind === '원장') return line(S.E.get(d.id.slice(2)), { q: h.by ?? q }); const url = d.url && safeUrl(d.url); return `<article class="line"><${url ? `a href="${esc(url)}" target="_blank" rel="noopener" style="color:inherit;text-decoration:none;font-weight:600"` : `button data-go="${esc(d.id)}" style="font-weight:600"`}>${hl(d.title, q)}</${url ? 'a' : 'button'}>${d.sub ? `<p class="note">${hl(d.sub.slice(0, 160), q)}</p>` : ''}<div class="meta"><span class="pill${['원리', '노트'].includes(d.kind) ? ' good' : ''}">${d.kind}</span>${h.by ? `<span>검색어: ${esc(h.by)}</span>` : ''}</div></article>` }
  return `<div class="row filters">${btn('Claude에게 답변받기', 'data-do="askme"', { icon: 'sparkles' })}${btn('비슷한 말로 더 찾기', 'data-do="words"', { icon: 'shuffle' })}</div>
  ${A ? `<div class="lift on"><h2>내 기록을 바탕으로 한 답변</h2><div class="prose" id="answer">${A.text ? md(A.text) : '<p class="note">기록을 읽고 있어요.</p>'}</div></div>` : ''}${S.ai.words?.q === q ? `<p class="note">${S.ai.words.list.length ? '함께 찾은 말: ' + esc(S.ai.words.list.join(', ')) : '비슷한 말을 고르고 있어요.'}</p>` : ''}
  ${have.length > 1 ? tabs([['', `전체 ${all.length}`], ...have.map(x => [x, `${x} ${all.filter(h => h.doc.kind === x).length}`])], k, 'kind') : ''}
  ${shown.length ? shown.slice(0, S.f.more ?? 30).map(row).join('') + (shown.length > (S.f.more ?? 30) ? btn('더 보기', 'data-do="more"') : '') : `<p class="note gap">"${esc(q)}"에 대한 기록이 없어요. 비슷한 말로 다시 찾아보거나, 검색어를 등록해 두면 다음에는 찾을 수 있게 고쳐 둘게요.</p><div class="row gap">${btn('검색어 등록', 'data-do="missed"')}</div>`}${S.D.marks ? `<div class="row gap">${btn(`북마크 ${S.D.marks.toLocaleString('ko')}개에서도 찾기`, 'data-do="markfind"', { icon: 'bookmark' })}</div>` : ''}`
}

/* 이번 주 */
export function week() {
  const W = S.D.weeks; const w = W.find(x => x.week === S.f.week) ?? W[0]; const a = answer('week:' + w.week)
  const sec = (h, t) => (t ? `<section class="gap"><small class="note">${h}</small><h2 style="font-size:20px;margin:3px 0 8px">${esc(bold(t))}</h2><div class="prose">${md(rest(t))}</div></section>` : '')
  return `<div class="narrow">${top(w.title.replace(/ \(.*$/, ''), esc(w.title.match(/\((.+)\)/)?.[1] ?? ''), W.length > 1 ? pick('week', W.map(x => [x.week, x.title.replace(/ \(.*$/, '')]), w.week, '주 선택') : '')}<p class="lead">${esc(w.line)}</p>${sec('이번 주 교훈', w.lesson)}${sec('작업 방식 제안', w.way)}${sec('시도해 볼 것', w.tryit)}
  <section class="gap lift on"><small class="note">이번 주 질문</small><h2 style="font-size:20px;margin:3px 0 8px">${esc(bold(w.ask))}</h2><div class="prose">${md(rest(w.ask))}</div>${a ? `<p style="margin-top:14px"><b>내 답변</b><br>${esc(a.text).replace(/\n/g, '<br>')}</p><div class="row" style="margin-top:10px">${btn('답변 수정', `data-do="undo" data-v="${a.id}"`)}</div>` : `<form data-form="answer" data-v="week:${w.week}" data-ask="${esc(bold(w.ask))}" style="margin-top:14px"><textarea class="field" id="ans" placeholder="편하게 적어 주세요" aria-label="답변"></textarea><div class="row" style="margin-top:10px"><button class="btn main">답변 저장</button></div></form>`}</section></div>`
}

/* 할 일 */
export function todo() {
  const T = todos(); const H = ['이번 주', '단기', '중기', '장기', '습관', '언젠가']; const HELP = { 단기: '12주 이내', 중기: '1년 이내', 장기: '1년 이상' }
  const row = t => `<label class="check${t.done ? ' done' : ''}"><input type="checkbox" ${t.done ? 'checked' : ''} ${t.id ? '' : 'disabled'} data-do="tick" data-v="${esc(t.id)}"><span>${esc(t.title)}${t.due ? ` <small class="note">${day(t.due)}까지</small>` : ''}${t.fresh ? ` <button class="id" data-do="undo" data-v="${esc(t.ev)}">되돌리기</button>` : ''}</span></label>`
  return `<div class="narrow">${top('할 일')}<form class="row" data-form="todo"><input class="field" id="todo" placeholder="할 일을 입력하세요" aria-label="할 일" style="flex:1 1 240px">${pick('hor', H.map(h => [h, h]), S.draft.hor ?? '이번 주', '기간')}<button class="btn main">추가</button></form>
  ${H.map(h => { const g = T.filter(t => t.horizon === h && !(t.done && !t.fresh)); return g.length ? head(h, HELP[h]) + g.map(row).join('') : '' }).join('') || '<p class="note gap">등록한 할 일이 없어요.</p>'}${T.some(t => t.horizon === '끝낸 일') ? head('완료한 일') + T.filter(t => t.horizon === '끝낸 일').map(row).join('') : ''}</div>`
}

/* 인사이트 */
export function insight() {
  const I = insights(); return `<div class="narrow">${top('인사이트', '여러 기록을 비교해서 얻은 생각이에요. 동의하는지 알려 주시면 다음 제안에 반영해요.')}${I.map(i => `<section class="${i === I[0] ? '' : 'gap'}" style="border-top:1px solid var(--line);padding-top:22px"><h2 style="font-size:19px">${esc(i.title)}</h2><div class="prose" style="margin:8px 0 10px">${md(i.body)}</div><dl>${i.against ? `<dt>반론</dt><dd>${md(i.against)}</dd>` : ''}${i.tryit ? `<dt>시도할 것</dt><dd>${md(i.tryit)}</dd>` : ''}<dt>근거</dt><dd>${i.evidence.map(id => idBtn(id)).join(', ')}</dd></dl>
  <div class="row" style="margin-top:14px"><input class="field" id="why-${esc(i.id)}" placeholder="이유 (선택)" aria-label="이유" style="flex:1 1 220px;min-height:36px;padding:6px 14px;border-radius:10px">${[['동의', '동의해요'], ['시도', '해 볼게요'], ['반대', '아니에요']].map(([v, l]) => btn(l, `data-do="verdict" data-v="${esc(i.id)}" data-x="${v}"`, { on: i.verdict === v })).join('')}</div>${i.reason ? `<p class="note" style="margin-top:8px">${esc(i.reason)}</p>` : ''}</section>`).join('')}</div>`
}

/* 파라미터 */
const side = v => (v < 8 ? ' l' : v > 92 ? ' r' : '')
export const knob = (k, { slug = '', mine = true } = {}) => `<div class="knob"><div><b>${esc(k.name)}</b>${k.why ? `<small>${esc(k.why)}</small>` : ''}</div>${k.pop != null ? `<div class="track" role="img" aria-label="대중 ${k.pop}, 개성 ${k.own}"><span class="pop${side(k.pop)}" style="--v:${+k.pop}"><em>대중</em></span><span class="own${side(k.own)}" style="--v:${+k.own}"><em>개성</em></span></div>` : ''}<div class="ends"><span>${esc(k.a)}</span><span>${esc(k.b)}</span></div>${mine ? `<div class="mine"><label for="k-${esc(slug + k.name)}">내 선택</label><input type="range" min="0" max="100" id="k-${esc(slug + k.name)}" data-knob="${esc(k.name)}" data-of="${esc(slug)}" value="${k.mine ?? k.v ?? Math.round(((k.pop ?? 50) + (k.own ?? 50)) / 2)}"></div>` : ''}</div>`

/* 아이디어 만들기 */
export function weave() {
  const { a, b, out } = S.weave; const A = S.P.get(a), B = S.P.get(b); const P = S.D.principles; const opts = [['', '원리 선택'], ...P.map(p => [p.slug, p.title])]
  const card = (p, id, cur) => `<div class="lift">${pick(id, opts, cur, '원리')}${p ? `<p class="lead" style="font-size:18px;margin:4px 0 10px">${esc(p.line)}</p><p class="note">${esc(p.how)}</p>` : '<p class="note">조합할 원리를 선택해 주세요.</p>'}</div>`
  const ks = [...(A?.knobs ?? []), ...(B?.knobs ?? [])]; const I = ideas().filter(i => i.stage !== '폐기')
  return `<div class="page">${top('아이디어 만들기', '원리 두 개를 조합해요. 파라미터를 양 극단까지 바꿔 보고 균형점을 찾아요.', btn('무작위 조합', 'data-do="shuffle"', { icon: 'shuffle' }))}<div class="pickers">${card(A, 'wa', a)}<span>${ic('plus')}</span>${card(B, 'wb', b)}</div>
  ${A && B && a !== b ? `${head('파라미터 조절', '선택 사항이에요. 바꾼 값만 아이디어에 반영해요')}<div class="cols"><div>${ks.filter((_, i) => i % 2 === 0).map(k => knob({ ...k, v: S.weave.v[k.name] ?? 50 }, { slug: 'w-' })).join('')}</div><div>${ks.filter((_, i) => i % 2).map(k => knob({ ...k, v: S.weave.v[k.name] ?? 50 }, { slug: 'w-' })).join('')}</div></div>
  <div class="row gap"><input class="field" id="want" placeholder="어디에 쓸 아이디어인가요? 예: 짧은 웹 게임 (선택)" aria-label="활용할 곳" style="flex:1 1 320px">${btn(S.busy === 'weave' ? '만드는 중' : out ? '다시 만들기' : 'Claude와 아이디어 만들기', `data-do="imagine"${S.busy ? ' disabled' : ''}`, { main: !out, icon: 'sparkles' })}</div><p class="note" id="weave-say" role="status" style="margin-top:8px">${esc(S.weave.say ?? '')}</p>` : ''}
  ${out ? `<div class="lift on gap">${board({ ...out.view }, { draft: true })}</div>` : ''}
  ${head('지금까지 만든 아이디어')}<div class="list">${I.map(i => `<button data-go="i-${esc(i.slug)}"><b>${esc(i.title)} ${stage(i)}</b><p>${esc(i.line)}</p></button>`).join('')}</div></div>`
}
export function board(i, { draft = false } = {}) {
  const k = i.kickoff; const cell = (t, x) => (x ? `<dt>${t}</dt><dd>${md(x)}</dd>` : '')
  return `<h1>${esc(i.title)}</h1><p class="lead">${esc(i.line)}</p>${draft ? `<div class="row">${btn('저장', 'data-do="keep"', { main: true })}${btn('삭제', 'data-do="drop"')}</div>` : ''}
  <div class="cols"><div>${head('파라미터', draft ? '' : '흰 점은 대중적인 값, 초록 점은 개성을 살린 값')}${i.knobs.map(x => knob(x, { slug: i.slug + '-', mine: !draft })).join('')}${draft ? '' : `<div class="row">${btn('내 선택 저장', `data-do="knobs" data-v="${esc(i.slug)}"`)}</div>`}</div>
  <div>${head('극단값 실험')}<div class="list">${i.extremes.map(x => `<div><b>${esc(x.at)}</b><p>${md(x.text).replace(/^<p>|<\/p>$/g, '')}</p></div>`).join('')}</div>
  ${head('조합한 원리와 기록')}<div class="chips">${i.principles.map(p => `<button class="chip" data-go="p-${esc(p)}">${ic('waves')}${esc(S.P.get(p)?.title)}</button>`).join('')}</div>${i.far.map(f => `<p class="more">다른 분야 사례: ${esc(f)}</p>`).join('')}${i.records.map(r => line(S.E.get(r.id))).join('')}</div></div>
  ${head('균형점')}<div class="vs"><div class="lift"><h2>대중</h2><p>${esc(i.balance.pop)}</p></div><div class="lift on"><h2>개성</h2><p>${esc(i.balance.own)}</p></div></div>${i.balance.why ? `<p class="prose" style="margin-top:14px">${esc(i.balance.why)}</p>` : ''}
  ${k ? `${head(draft || i.stage === '초안' ? '첫 프로토타입' : '킥오프')}<dl>${cell('첫 프로토타입', k.first)}${cell('확인 방법', k.see)}${cell('중단 기준', k.stop)}${k.have?.length ? `<dt>활용할 자산</dt><dd>${k.have.map(h => `${esc(h.text)} ${idBtn(h.id)}`).join('<br>')}</dd>` : ''}${cell('배포할 곳', k.where)}${cell('비용', k.cost)}${cell('리스크', k.worry)}</dl>` : ''}`
}
export function idea(slug) {
  const i = ideas().find(x => x.slug === slug); if (!i) return gone(); const go = i.kickoff && !['진행', '폐기'].includes(i.stage)
  return `<div class="page"><div class="row" style="margin-bottom:10px">${stage(i)}<span class="note">${day(i.date)}</span></div>${board(i)}
  <div class="gap lift"><h2>${i.stage === '진행' ? '진행하기로 한 아이디어예요' : '이 아이디어를 어떻게 할까요?'}</h2><p class="note">${i.stage === '진행' ? '다음 정리 때 Claude가 첫 프로토타입 작업을 시작해요. 바로 시작하려면 아래 내용을 복사해서 Claude에게 보내 주세요.' : '진행을 누르면 다음 정리 때 Claude가 첫 프로토타입을 만들기 시작해요. 공개하거나 돈이 드는 일은 따로 물어봐요.'}</p>${i.reason ? `<p class="more">${esc(i.reason)}</p>` : ''}
  <div class="row" style="margin-top:14px"><input class="field" id="stage-why" placeholder="이유 (선택)" aria-label="이유" style="flex:1 1 220px;min-height:36px;padding:6px 14px;border-radius:10px">${go ? btn('진행', `data-do="stage" data-v="${esc(i.slug)}" data-x="진행"`, { main: true }) : ''}${i.stage !== '보류' ? btn('보류', `data-do="stage" data-v="${esc(i.slug)}" data-x="보류"`) : btn('다시 검토', `data-do="stage" data-v="${esc(i.slug)}" data-x="${i.kickoff ? '킥오프' : '초안'}"`)}${i.stage !== '폐기' ? btn('폐기', `data-do="stage" data-v="${esc(i.slug)}" data-x="폐기"`) : ''}${btn('Claude에게 보낼 내용 복사', `data-do="copyidea" data-v="${esc(i.slug)}"`, { icon: 'copy' })}</div></div></div>`
}
export function kickoff() {
  const I = ideas(); const g = s => I.filter(i => i.stage === s); const card = (i, n) => `<section class="lift${n === 0 ? ' on' : ''}" style="margin-top:14px"><div class="row">${n === 0 ? '<span class="pill good">추천</span>' : ''}${i.fresh ? '<span class="pill">저장 전</span>' : ''}</div><h1 style="margin:6px 0 4px">${esc(i.title)}</h1><p>${esc(i.line)}</p>${n === 0 && i.push ? `<p class="more">${esc(i.push)}</p>` : ''}<dl style="margin:14px 0"><dt>첫 프로토타입</dt><dd>${esc(i.kickoff?.first)}</dd><dt>중단 기준</dt><dd>${esc(i.kickoff?.stop)}</dd><dt>배포할 곳</dt><dd>${esc(i.kickoff?.where)}</dd></dl><div class="row">${btn('자세히 보기', `data-go="i-${esc(i.slug)}"`, { main: n === 0 })}</div></section>`
  const rows = L => `<div class="list">${L.map(i => `<button data-go="i-${esc(i.slug)}"><b>${esc(i.title)} ${stage(i)}</b><p>${esc(i.line)}</p></button>`).join('')}</div>`
  const K = g('킥오프').sort((a, b) => !!b.push - !!a.push)
  return `<div class="narrow">${top('킥오프 제안', '쌓인 기록을 바탕으로 제안하는 새 프로젝트예요. 직접 진행을 눌러야 시작해요.')}${K.map(card).join('') || '<p class="note">지금은 제안이 없어요. 아이디어를 만들어 두면 매주 하나를 골라 프로토타입 계획과 함께 제안해요.</p>'}${g('진행').length ? head('진행 중') + rows(g('진행')) : ''}${g('초안').length ? head('아이디어 초안') + rows(g('초안')) : ''}${g('보류').length ? head('보류') + rows(g('보류')) : ''}</div>`
}

/* 백과사전 */
export const wikiTabs = cur => `<div class="tabs">${[['wiki', '원리'], ['use', '프로젝트 표'], ['topics', '주제'], ['index', '색인'], ['taste', '내 취향']].map(([r, l]) => `<button data-go="${r}" aria-pressed="${r === cur}">${l}</button>`).join('')}</div>`
export const wiki = () => `<div class="narrow">${top('위키', '여러 분야에서 반복해서 나타나는 원리를 정리했어요.')}${wikiTabs('wiki')}<div class="list">${[...S.D.principles].sort((a, b) => b.records.length - a.records.length || a.title.localeCompare(b.title, 'ko')).map(p => `<button data-go="p-${p.slug}"><b>${esc(p.title)}</b><p>${esc(p.line)}</p></button>`).join('')}</div></div>`
export const topics = () => `<div class="narrow">${top('위키', '프로젝트 기록을 주제별로 모았어요.')}${wikiTabs('topics')}<div class="list">${S.D.topics.map(t => `<button data-go="t-${t.slug}"><span class="side"><b>${esc(t.title)}</b><small>${t.ids.length}개</small></span></button>`).join('')}</div></div>`
export function index() {
  const rows = []; const add = (n, w, go, url) => rows.push({ n, w, go, url, k: initial(n) })
  for (const p of S.D.principles) { add(p.title, '', 'p-' + p.slug); for (const a of p.alias) add(a, p.title, 'p-' + p.slug) } for (const t of S.D.topics) add(t.title, '주제', 't-' + t.slug); for (const i of ideas()) add(i.title, '아이디어', 'i-' + i.slug); for (const b of S.D.books) add(b.name, '프로젝트', 'b-' + b.id); for (const r of S.R) if (r.kind === '저장소') add(r.title, '레퍼런스', '', r.url)
  const co = new Intl.Collator('ko'); const ks = [...new Set(rows.map(r => r.k))].sort((a, b) => /[ㄱ-ㅎ]/.test(b) - /[ㄱ-ㅎ]/.test(a) || co.compare(a, b))
  return `<div class="page">${top('위키', '원리, 주제, 프로젝트, 레퍼런스를 가나다순으로 모았어요.')}${wikiTabs('index')}<div class="index">${ks.map(k => `<section><h2>${esc(k)}</h2>${rows.filter(r => r.k === k).sort((a, b) => co.compare(a.n, b.n)).map(r => (r.go ? `<button data-go="${esc(r.go)}">${esc(r.n)}${r.w ? ` <small>${esc(r.w)}</small>` : ''}</button>` : `<button data-do="ref" data-v="${esc(r.n)}">${esc(r.n)} <small>${esc(r.w)}</small></button>`)).join('')}</section>`).join('')}</div></div>`
}
export function principle(slug) {
  const p = S.P.get(slug); if (!p) return gone()
  return `<div class="page">${top(p.title, p.alias.length ? '관련 용어: ' + esc(p.alias.join(', ')) : '', btn('이 원리로 아이디어 만들기', `data-do="pair" data-a="${slug}" data-b=""`, { icon: 'shuffle' }))}<p class="lead">${esc(p.line)}</p><p class="prose" style="max-width:44em">${esc(p.how)}</p>
  <div class="cols"><div>${head('내 프로젝트의 사례')}${p.records.map(r => line(S.E.get(r.id))).join('')}${(L => (L.length ? head('같은 패턴의 노트', (p.moves ?? []).join(', ')) + `<div class="list">${L.map(t => card(t)).join('')}</div>` : ''))(ofMoves(p.moves))}</div><div>${head('분야별 사례', '널리 알려진 예. 출처는 일부만 확인했어요')}<div class="five">${p.fields.map(f => `<div><b>${esc(f.f)}</b><span>${esc(f.text)}</span></div>`).join('')}</div>
  ${head('파라미터')}${p.knobs.map(k => `<div class="knob"><div><b>${esc(k.name)}</b></div><div class="ends"><span>${esc(k.a)}</span><span>${esc(k.b)}</span></div>${k.now ? `<p class="more">참고: ${esc(k.now)}</p>` : ''}</div>`).join('')}
  ${head('적용되지 않는 경우')}<div class="prose">${md(p.limits.map(l => '- ' + l).join('\n'))}</div>${head('조합해 볼 원리')}<div class="list">${p.pairs.map(x => (x.slug ? `<button data-do="pair" data-a="${slug}" data-b="${x.slug}"><b>${esc(x.title)}</b><p>${esc(x.text)}</p></button>` : `<div><p>${esc(x.text)}</p></div>`)).join('')}</div></div></div></div>`
}
export function topic(slug) {
  const t = S.D.topics.find(x => x.slug === slug); if (!t) return gone(); const es = t.ids.map(i => S.E.get(i)).filter(Boolean); const by = ['결정', '교훈', '사실', '외부 자료', '열린 질문'].map(k => [k, es.filter(e => e.kind === k).sort((a, b) => LV[b.evidence] - LV[a.evidence] || b.date.localeCompare(a.date))]).filter(x => x[1].length); const cur = by.some(x => x[0] === S.f.tk) ? S.f.tk : by[0][0]
  return `<div class="narrow">${top(t.title, `기록 ${es.length}개`)}${t.text ? `<div class="prose">${md(t.text)}</div>` : ''}<div class="gap">${tabs(by.map(([k, g]) => [k, `${k} ${g.length}`]), cur, 'tk')}</div>${by.find(x => x[0] === cur)[1].map(e => line(e)).join('')}</div>`
}

/* 레퍼런스 */
const G = { '출처 표시 후 사용': 'good', '참고만 가능': 'warn', '상업적 사용 불가': 'warn', 'GPL 조건': 'warn', '조건부 사용': 'warn', '확인 필요': 'warn' }
/** 정리한 레퍼런스와 북마크를 오가는 탭 */
export const refTabs = cur => `<div class="tabs">${[['refs', `정리한 레퍼런스 ${S.R.length.toLocaleString('ko')}`], ['marks', `북마크 ${(S.D.marks ?? 0).toLocaleString('ko')}`]].map(([r, l]) => `<button data-go="${r}" aria-pressed="${r === cur}">${l}</button>`).join('')}</div>`
export function refs() {
  const g = S.f.rg ?? ''; const groups = [...new Set(S.R.map(r => r.group))]
  return `<div class="narrow">${top('레퍼런스', '북마크와 저장한 링크예요. 라이선스와 사용 조건도 함께 볼 수 있어요.')}${refTabs('refs')}<div class="row filters"><div class="ask" style="flex:1 1 260px">${ic('search')}<input class="field" id="rq" type="search" placeholder="레퍼런스 검색" aria-label="레퍼런스 검색" autocomplete="off"></div>${pick('rg', [['', '모든 분류'], ...groups.map(x => [x, `${x} ${S.R.filter(r => r.group === x).length}`])], g, '분류')}</div><div id="refs">${refList()}</div></div>`
}
export function refList() {
  const q = (S.draft.rq ?? '').trim(), g = S.f.rg ?? ''; const by = new Map(S.R.map(r => ['r-' + r.id, r])); let L = q ? look(q, { limit: 200, ok: d => d.kind === '레퍼런스' }).map(h => by.get(h.doc.id)) : S.R; if (g) L = L.filter(r => r.group === g); const n = S.f.more ?? 40
  return L.length ? `<div class="list">${L.slice(0, n).map(r => `<div><b><a href="${esc(safeUrl(r.url))}" target="_blank" rel="noopener" style="color:inherit;text-decoration:none">${hl(r.title, q)}</a></b>${r.line ? `<p>${hl(r.line.length > 210 ? r.line.slice(0, 210) + '…' : r.line, q)}</p>` : ''}${r.why ? `<p>저장한 이유: ${esc(r.why)}</p>` : ''}<div class="meta">${r.grade ? `<span class="pill ${G[r.grade] ?? ''}">${esc(r.grade)}</span>` : ''}<span>${esc(r.kind === '저장소' ? r.group : r.kind)}</span>${r.license ? `<span>${esc(r.license)}</span>` : ''}${r.ledger.length ? `<button class="id" data-do="refledger" data-v="${esc(r.id)}">원장 기록 ${r.ledger.length}개</button>` : ''}</div>${S.f.ref === r.id ? r.ledger.map(id => line(S.E.get(id), { b: false })).join('') : ''}</div>`).join('')}</div>${L.length > n ? btn('더 보기', 'data-do="more"') : ''}` : '<p class="note gap">조건에 맞는 레퍼런스가 없어요.</p>'
}

/* 원장 */
export function ledger() {
  return `<div class="narrow led">${top('원장', '결정, 교훈, 사실을 모두 모은 목록이에요. 누르면 원문과 출처를 볼 수 있어요.')}<div class="row"><div class="ask" style="flex:1 1 260px">${ic('search')}<input class="field" id="lq" type="search" placeholder="원장 검색" aria-label="원장 검색" autocomplete="off"></div>${pick('lb', [['', '모든 프로젝트'], ...S.D.books.map(b => [b.id, `${b.name} ${b.n}`])], S.f.lb ?? '', '프로젝트')}${pick('lk', [['', '모든 종류'], ...['결정', '교훈', '사실', '외부 자료', '열린 질문'].map(k => [k, k])], S.f.lk ?? '', '종류')}${pick('lv', [['', '모든 근거'], ...['본인 발언', '직접 측정', '경험', '조사', '추정'].map(k => [k, sayEv(k)])], S.f.lv ?? '', '근거')}</div><div id="lines">${lines()}</div></div>`
}
export function lines() {
  const q = (S.draft.lq ?? '').trim(); const ok = e => (!S.f.lb || e.book === S.f.lb) && (!S.f.lk || e.kind === S.f.lk) && (!S.f.lv || e.evidence === S.f.lv)
  const L = (q ? look(q, { limit: 300, ok: d => d.kind === '원장' }).map(h => S.E.get(h.doc.id.slice(2))) : [...S.L].sort((a, b) => b.date.localeCompare(a.date))).filter(ok); const n = S.f.more ?? 40
  return `<p class="note filters">${L.length}개</p>${L.slice(0, n).map(e => line(e, { q, k: true })).join('')}${L.length > n ? btn('더 보기', 'data-do="more"') : ''}`
}
export function entry(id) {
  const e = S.E.get(id); if (!e) return gone(); S.open.add(id); const near = (e.p ?? []).flatMap(p => S.P.get(p).records.map(r => S.E.get(r.id))).filter((x, i, a) => x && x.id !== id && a.indexOf(x) === i && !book(e.book).hide.includes(x.book)).slice(0, 6)
  return `<div class="narrow"><p class="note" style="margin-bottom:6px"><button class="id" data-go="b-${e.book}">${esc(book(e.book).name)}</button> · ${esc(e.kind)}</p>${line(e)}${near.length ? head('같은 원리의 다른 기록') + near.map(x => line(x)).join('') : ''}</div>`
}

/* 프로젝트 */
export const books = () => `<div class="narrow">${top('프로젝트', '프로젝트를 선택하면 작업을 시작하기 전에 확인할 내용을 보여 줘요.')}<div class="list">${[...S.D.books].sort((a, b) => a.own - b.own || b.last.localeCompare(a.last)).map(b => `<button data-go="b-${b.id}"><span class="side"><b>${esc(b.name)}</b><small>기록 ${b.n}개, 최근 ${day(b.last)}</small></span></button>`).join('')}</div></div>`
export const briefOf = id => pickBrief(id, { about: S.draft['about-' + id] ?? '', entries: S.L, hide: new Set(book(id).hide) })
export function project(id) {
  const b = S.D.books.find(x => x.id === id); if (!b) return gone()
  return `<div class="page">${top(b.name, `기록 ${b.n}개, 최근 ${day(b.last)}`, btn('Claude에게 보낼 내용 복사', `data-do="brief" data-v="${id}"`, { main: true, icon: 'copy' }))}<div class="ask job"><label for="about-${id}">이번 작업</label><input class="field" id="about-${id}" placeholder="무엇을 할지 적으면 관련 있는 기록을 먼저 보여 줘요" autocomplete="off">${ic('corner-down-left')}</div><div id="brief" class="gap">${briefView(id)}</div></div>`
}
export function briefView(id) {
  const secs = briefOf(id); const h = book(id).hide; const w = s => s.items.reduce((n, e) => n + 60 + e.claim.length, 60); const L = [], R = []; let l = 0, r = 0; for (const s of secs) { if (l <= r) { L.push(s); l += w(s) } else { R.push(s); r += w(s) } }
  const col = a => `<div>${a.map(s => head(s.title, s.hint) + s.items.map(e => line(e, { b: s.key === 'others' })).join('')).join('')}</div>`
  return `<div class="cols">${col(L)}${col(R)}</div>${h.length ? `<p class="note gap">${esc(h.map(x => book(x).name).join(', '))}의 내용은 여기에 표시하지 않아요. 두 프로젝트의 정보를 섞지 않기로 정했기 때문이에요.</p>` : ''}`
}

/* 메모함 */
export function inbox() {
  const N = notes(); const wait = N.filter(n => n.sorted === '정리 전'), done = N.filter(n => n.sorted !== '정리 전'); const row = n => `<div><p style="color:var(--ink);font-size:15.5px">${esc(n.text).replace(/\n/g, '<br>').replace(/(https:\/\/[^\s<]+)/g, u => `<a href="${u}" target="_blank" rel="noopener">${u}</a>`)}</p>${n.why ? `<p>${esc(n.why)}</p>` : ''}<div class="meta"><span class="pill">${esc(n.kind)}</span><span>${day(local(n.created) || n.created)}</span>${n.ref ? idBtn(n.ref) : ''}${n.fresh ? `<button class="id" data-do="undo" data-v="${esc(n.id)}">삭제</button>` : ''}</div>${n.ev ? status(n.ev) : n.note ? `<p class="note">노트로 정리했어요: <button class="id" data-go="${esc(n.note)}">${esc(thoughts().find(t => t.id === n.note)?.title ?? '삭제한 노트')}</button></p>` : ''}</div>`
  return `<div class="narrow">${top('메모함', S.web ? LATER : '메모는 저장하면 바로 정리해요. 링크는 다음 정리 때 본문을 읽어요.')}${composer()}${wait.length ? head('새로 저장한 기록', wait.length + '개') + (!S.web && unsorted().length > 1 ? `<div class="row">${btn('모두 지금 정리', 'data-do="sortall"', { icon: 'sparkles' })}</div>` : '') + `<div class="list">${wait.map(row).join('')}</div>` : '<p class="note gap">새로 저장한 기록이 없어요.</p>'}${done.length ? head('이전 기록') + `<div class="list">${done.slice(0, 60).map(row).join('')}</div>` : ''}</div>`
}
export const gone = () => `<div class="narrow"><h1>페이지를 찾을 수 없어요</h1><p class="note" style="margin:8px 0 16px">이름이 바뀌었거나 삭제된 페이지예요.</p>${btn('검색하기', 'data-go="find"')}</div>`

/* 왼쪽 메뉴 */
export function menu() {
  const r = S.route; const it = (go, icon, label, n = '') => `<button data-go="${go}"${r === go || (go === 'wiki' && /^(p-|t-|topics|index|taste|use$)/.test(r)) || (go === 'weave' && /^i-/.test(r)) || (go === 'ledger' && /^e-/.test(r)) || (go === 'notes' && /^(h-|graph$|map$|links$)/.test(r)) || (go === 'refs' && r === 'marks') ? ' aria-current="page"' : ''}>${ic(icon)}<span>${esc(label)}</span>${n !== '' ? `<i>${n}</i>` : ''}</button>`
  const P = S.D.books.filter(b => !b.own).sort((a, b) => b.last.localeCompare(a.last)).slice(0, 4); const n = pending('capture').length + S.D.notes.filter(x => x.sorted === '정리 전').length; const w = insights().filter(i => i.verdict === '제안').length; const k = ideas().filter(i => i.stage === '킥오프').length
  return `<button class="write" data-do="write">${ic('plus')}<span>새 기록</span></button>${it('today', 'sun', '홈')}${it('find', 'search', '검색', 'Ctrl K')}${it('week', 'calendar-days', '주간 요약')}${it('todo', 'list-checks', '할 일')}${it('insights', 'lightbulb', '인사이트', w || '')}
  <h2>아이디어</h2>${it('weave', 'shuffle', '아이디어 만들기')}${it('kickoff', 'rocket', '킥오프 제안', k || '')}<h2>프로젝트</h2>${P.map(b => it('b-' + b.id, b.icon ?? 'folder', b.name)).join('')}${it('books', 'ellipsis', '전체 보기')}
  <div class="foot"><div></div>${it('wiki', 'book-open', '위키')}${it('notes', 'brain', '노트', thoughts().length)}${it('refs', 'bookmark', '레퍼런스', S.R.length)}${it('ledger', 'library', '원장', S.L.length)}${it('inbox', 'inbox', '메모함', n || '')}${it('import', 'upload', '가져오기')}${it('status', 'layers', '자료 현황')}${S.D.shelf ? it('shelf', 'archive', '따로 둔 북마크') : ''}${S.web ? it('device', 'link', '이 기기 연결') : ''}${S.install ? `<button data-do="install">${ic('monitor-down')}<span>${S.web ? '홈 화면에 추가' : 'PC 앱으로 설치'}</span></button>` : ''}<p class="state" id="state">${state()}</p></div>`
}
const NET = { offline: '인터넷이 끊겼어요. 적은 내용은 이 기기에 저장돼요', login: '깃허브 키가 끝났어요. 이 기기에만 저장돼요.', setup: '이 키로는 저장할 수 없어요. 이 기기에만 저장돼요.', full: '정리하지 않은 메모가 너무 많아요. 이 기기에만 저장돼요', busy: '깃허브가 잠시 막고 있어요. 이 기기에 저장돼요', unavailable: '깃허브에 연결하지 못했어요. 이 기기에 저장돼요' }
export const state = () => S.demo ? `${ic('layers')}<span>지어낸 예시 자료예요. 적은 내용은 저장되지 않아요.</span>` : S.web ? `${ic(S.net ? 'triangle-alert' : 'git-branch')}<span>${['login', 'setup'].includes(S.net) ? `${NET[S.net]} <button class="id" data-do="relogin">키 바꾸기</button>` : S.net ? NET[S.net] : S.mode === 'on' ? `메모는 깃허브에 저장돼요. 마지막 정리 ${day(S.D.built)}` : '깃허브에 연결하는 중'}</span>` :
  `${ic(S.mode === 'on' ? 'git-branch' : 'refresh-cw')}<span>${S.mode === 'on' ? `마지막 정리 ${day(S.D.built)}` : S.mode === 'wait' ? '저장 공간에 연결하는 중' : '이 기기에만 저장돼요'}</span>`
