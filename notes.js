// 노트와 가져오기 화면. 노트를 왜 연결했는지 글로 보여 준다. 지도는 pictures.js에 있다.
import { S, day, esc, ic, links, pending, safeUrl, thoughts } from './store.js'
import { FIELDS, KINDS, KIND_SAY, grid, linksOf, sides, steps } from './core/weave.js'
import { btn, gone, head, md, pick, tabs, top } from './views.js'
import { sorter } from './organize.js'

const SHORT = { 자연과학: '자연' }
export const tabsOf = cur => `<div class="tabs">${[['notes', '노트'], ['graph', '노트 지도'], ['map', '패턴 표'], ['links', '노트 연결']].map(([r, l]) => `<button data-go="${r}" aria-pressed="${r === cur}">${l}</button>`).join('')}</div>`
const T = id => thoughts().find(t => t.id === id)
const fields = t => t.fields.map(f => `<span class="pill">${esc(f)}</span>`).join('')
export const card = (t, n = links().filter(l => l.a === t.id || l.b === t.id).length) => `<button data-go="${t.id}"><b>${esc(t.title)}</b><p>${esc(t.line)}</p><span class="meta">${t.fresh ? '<span class="pill good">새 노트</span>' : ''}${fields(t)}<span>${esc(t.moves.join(', '))}</span>${n ? `<span>연결 ${n}개</span>` : ''}</span></button>`

/** 뺀 것은 다음 정리 전까지 되돌릴 수 있다 */
const taken = (type, say) => pending(type).slice(-3).map(e => `<p class="note">${esc(e.ref.split(' ').map(id => S.T.find(t => t.id === id)?.title ?? '').join(' ↔ '))} ${say} <button class="id" data-do="undo" data-v="${esc(e.id)}">되돌리기</button></p>`).join('')

/* 노트 목록 */
export function notesView() {
  const all = thoughts(); const f = S.f.nf ?? '', m = S.f.nm ?? '', k = S.f.nk ?? ''; const L = all.filter(t => (!f || t.fields.includes(f)) && (!m || t.moves.includes(m)) && (!k || t.kind === k)); const n = S.f.more ?? 40; const moves = S.M.filter(x => all.some(t => t.moves.includes(x.name))); const said = S.M.find(x => x.name === m); const kinds = [...new Set(all.map(t => t.kind))]
  return `<div class="narrow">${top('노트', '메모와 자료를 하나씩 읽고 핵심과 활용 방법을 정리했어요.', S.web ? '' : btn('가져오기', 'data-go="import"', { icon: 'upload' }))}${tabsOf('notes')}${taken('note.drop', '노트를 삭제했어요.')}
  <div class="row filters">${pick('nf', [['', '모든 분야'], ...FIELDS.map(x => [x, `${x} ${all.filter(t => t.fields.includes(x)).length}`])], f, '분야')}${pick('nm', [['', '모든 패턴'], ...moves.map(x => [x.name, `${x.name} ${all.filter(t => t.moves.includes(x.name)).length}`])], m, '패턴')}${kinds.length > 1 ? pick('nk', [['', '모든 종류'], ...kinds.map(x => [x, x])], k, '종류') : ''}</div>
  ${said ? `<p class="lead" style="font-size:18px">${esc(said.say)}</p>` : ''}<div class="list">${L.slice(0, n).map(t => card(t)).join('') || '<p class="note">조건에 맞는 노트가 없어요.</p>'}</div>${L.length > n ? btn('더 보기', 'data-do="more"') : ''}</div>`
}

/* 움직임 표: 가로는 갈래, 세로는 움직임. 빈칸은 아직 모으지 않은 자리 */
export function mapView() {
  const all = thoughts(); const g = grid(all, S.M.map(m => m.name)).map(r => ({ ...r, n: r.cells.reduce((s, c) => s + c.length, 0) })).sort((a, b) => b.n - a.n); const max = Math.max(1, ...g.flatMap(r => r.cells.map(c => c.length))); const [cm, cf] = (S.f.cell ?? '').split('|'); const row = g.find(r => r.move === cm); const M = S.M.find(m => m.name === cm)
  const cell = (r, i) => { const c = r.cells[i].length, on = cm === r.move && cf === FIELDS[i]; return `<td><button data-do="cell" data-v="${esc(r.move)}|${FIELDS[i]}" aria-pressed="${on}" aria-label="${esc(r.move)}, ${FIELDS[i]}, ${c ? `노트 ${c}개` : '빈칸'}" style="--n:${Math.round((c / max) * 100)}%">${c || ''}</button></td>` }
  const open = row && M ? `<div class="lift on" id="cell"><h2>${esc(cm)}: ${esc(cf)}</h2><p class="prose">${esc(M.say)}</p>${row.cells[FIELDS.indexOf(cf)].length ? `<div class="list" style="margin-top:8px">${row.cells[FIELDS.indexOf(cf)].map(id => card(T(id))).join('')}</div>` : `<p class="note" style="margin-top:8px">아직 모은 사례가 없어요. ${esc(cf)} 분야에서 비슷한 사례를 발견하면 메모로 남겨 주세요.</p>${S.ai.cell?.k === S.f.cell ? `<div class="prose" style="margin-top:12px">${S.ai.cell.text ? md(S.ai.cell.text) : '<p class="note">사례를 찾고 있어요.</p>'}</div>` : ''}${S.ai.cell?.k === S.f.cell && !S.ai.cell.failed ? '' : `<div class="row" style="margin-top:12px">${btn('Claude에게 사례 물어보기', 'data-do="cellask"', { icon: 'sparkles' })}</div>`}`}</div>` : ''
  return `<div class="narrow led">${top('노트', '같은 패턴이 어느 분야에서 나타났는지 보여 주는 표예요. 빈칸은 아직 사례를 찾지 못한 곳이에요.')}${tabsOf('map')}${open}<table class="grid"><thead><tr><th scope="col">패턴</th>${FIELDS.map(f => `<th scope="col"><abbr title="${f}">${SHORT[f] ?? f}</abbr></th>`).join('')}</tr></thead><tbody>${g.map(r => `<tr><th scope="row"><button data-do="move" data-v="${esc(r.move)}">${esc(r.move)}</button></th>${FIELDS.map((_, i) => cell(r, i)).join('')}</tr>`).join('')}</tbody></table></div>`
}

/* 이은 까닭 */
const linkRow = (l, t, { no = true, step = false } = {}) => `<article class="tie"><div class="meta"><span class="pill${l.kind === '상반된 결론' ? ' warn' : ' good'}">${esc(l.kind)}</span>${fields(t)}</div><button class="to" ${step ? `data-do="step" data-v="${t.id}"` : `data-go="${t.id}"`}>${esc(t.title)}</button><p>${esc(sides(l.why, l, l.a === t.id ? l.b : l.a))}</p><p class="so">${esc(sides(l.so, l, l.a === t.id ? l.b : l.a, { so: true }))}</p>${no ? `<div class="row"><button class="id" data-do="linkno" data-v="${l.a} ${l.b}">연결 삭제</button><button class="id" data-do="keepso" data-v="${l.a} ${l.b}">할 일에 추가</button></div>` : ''}</article>`
export function linksView() {
  const L = links(); const k = S.f.lkind ?? ''; const shown = L.filter(l => !k || l.kind === k); const n = S.f.more ?? 20
  return `<div class="narrow">${top('노트', '서로 다른 노트를 연결한 이유와, 거기서 나온 제안이에요.')}${tabsOf('links')}${tabs([['', `전체 ${L.length.toLocaleString('ko')}`], ...KINDS.map(x => [x, `${x} ${L.filter(l => l.kind === x).length.toLocaleString('ko')}`])], k, 'lkind')}${k ? `<p class="note">${esc(KIND_SAY[k])}</p>` : ''}${taken('link.no', '연결을 삭제했어요.')}
  ${shown.slice(0, n).map(l => { const a = T(l.a), b = T(l.b); return `<article class="tie"><div class="meta"><span class="pill${l.kind === '상반된 결론' ? ' warn' : ' good'}">${esc(l.kind)}</span></div><button class="to" data-go="${a.id}">${esc(a.title)}</button><button class="to" data-go="${b.id}">${esc(b.title)}</button><p>${esc(sides(l.why, l))}</p><p class="so">${esc(sides(l.so, l, '', { so: true }))}</p><div class="row"><button class="id" data-do="linkno" data-v="${l.a} ${l.b}">연결 삭제</button><button class="id" data-do="keepso" data-v="${l.a} ${l.b}">할 일에 추가</button></div></article>` }).join('')}${shown.length > n ? btn('더 보기', 'data-do="more"') : ''}</div>`
}

/* 노트 한 쪽 */
export function note(id) {
  const t = T('h-' + id); if (!t) return gone(); const all = thoughts(), L = links(); const been = S.trail.filter(x => x !== t.id && T(x)); const next = steps(t.id, all, L, been); const back = linksOf(t.id, L).filter(l => been.includes(l.to)); const P = S.D.principles.filter(p => (p.moves ?? []).some(m => t.moves.includes(m))); const url = safeUrl(t.url)
  return `<div class="page">${trail()}${top(t.title, '')}<p class="lead">${esc(t.line)}</p><div class="cols"><div>${head('해설')}<div class="prose">${md(t.think)}</div>${t.mine ? `<div class="quote"><q>${esc(t.mine).replace(/\n/g, '<br>')}</q><small class="note">내가 쓴 메모</small></div>` : ''}${head('남은 질문')}<div class="prose">${t.doubts.map(d => `<p>${esc(d)}</p>`).join('')}</div>${t.also?.length ? `${head('함께 본 자료')}<div class="prose">${t.also.map(x => `<p><a href="${esc(x.u)}" target="_blank" rel="noopener noreferrer">${esc(x.t)}</a></p>`).join('')}</div>` : ''}</div>
  <div>${head('핵심')}<dl><dt>목적</dt><dd>${esc(t.goal)}</dd><dt>방법</dt><dd>${esc(t.how)}</dd><dt>다른 분야 사례</dt><dd>${t.pairs.map(p => `<b>${esc(p.f)}</b> ${esc(p.text)}`).join('<br>')}</dd><dt>출처</dt><dd>${url ? `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(t.from)}</a>` : esc(t.from)}<br><small class="note">${t.date && t.date !== '모름' ? day(t.date) + ', ' : ''}${t.depth === '본문' ? '본문까지 읽음' : '소개만 읽음'}</small></dd></dl>
  <div class="chips">${fields(t)}${t.moves.map(m => `<button class="chip" data-do="move" data-v="${esc(m)}">${ic('waves')}${esc(m)}</button>`).join('')}</div><p class="more">키워드: ${esc(t.keys.join(', '))}</p>${P.length ? `<div class="chips">${P.slice(0, 4).map(p => `<button class="chip" data-go="p-${p.slug}">${ic('book-open')}${esc(p.title)}</button>`).join('')}</div>` : ''}</div></div>
  ${head('연결된 노트', next.length ? '아직 보지 않은 분야부터 보여 줘요' : '')}${next.length || back.length ? `<div class="row">${btn('지도에서 보기', `data-do="gshow" data-v="${t.id}"`)}</div>` : ''}${taken('link.no', '연결을 삭제했어요.')}${next.map(l => linkRow(l, T(l.to), { step: true })).join('')}${back.length ? `<p class="note">이미 본 노트와도 연결돼 있어요: ${back.map(l => `<button class="id" data-go="${l.to}">${esc(T(l.to).title)}</button>`).join(', ')}</p>` : ''}${next.length || back.length ? '' : '<p class="note">아직 연결된 노트가 없어요.</p>'}
  <div class="row gap"><input class="field" id="note-why" placeholder="잘못된 내용이나 추가할 생각을 적어 주세요" aria-label="잘못된 내용이나 추가할 생각" style="flex:1 1 260px">${btn('보내기', `data-do="notefix" data-v="${t.id}"`)}${btn('노트 삭제', `data-do="notedrop" data-v="${t.id}"`)}</div></div>`
}
/** 지나온 길. 노트 둘을 넘어가면 그 길을 엮어 달라고 할 수 있다 */
function trail() {
  const p = S.trail.map(T).filter(Boolean); if (p.length < 2) return ''; const k = p.map(t => t.id).join(' '); const A = S.ai.trail?.k === k ? S.ai.trail : null
  return `<div class="lift trail"><small class="note">지금까지 본 노트</small><p>${p.map((t, i) => (i === p.length - 1 ? `<b>${esc(t.title)}</b>` : `<button class="id" data-do="backto" data-v="${t.id}">${esc(t.title)}</button>`)).join(' <span aria-hidden="true">›</span> ')}</p>${A ? `<div class="prose" id="trail-say">${A.text ? md(A.text) : '<p class="note">노트를 함께 읽고 있어요.</p>'}</div>${A.done ? `<div class="row" style="margin-top:10px">${btn('인사이트로 저장', 'data-do="trailkeep"')}</div>` : ''}` : ''}<div class="row" style="margin-top:10px">${A && !A.failed ? '' : btn('이 노트들로 아이디어 찾기', 'data-do="trailask"', { icon: 'sparkles' })}${btn('목록 비우기', 'data-do="trailclear"')}</div></div>`
}
export const ofMoves = (moves, n = 5) => thoughts().filter(t => t.moves.some(m => (moves ?? []).includes(m))).slice(0, n)
/** 오늘의 물음: 이은 까닭 가운데 하나를 날마다 하나씩 */
export const askOfDay = seed => { const L = links(); return L.length ? L[(seed * 31) % L.length] : null }

/* 가져오기 */
const HOW = [
  ['크롬 북마크', '크롬 주소창에 chrome://bookmarks를 입력하고, 오른쪽 위의 점 3개 메뉴에서 "북마크 내보내기"를 누르세요. 저장된 HTML 파일을 여기에 넣으면 돼요. 엣지와 웨일도 같은 형식으로 내보낼 수 있어요.'],
  ['카카오톡 메모', 'PC 카카오톡에서 "나와의 채팅"을 열고, 오른쪽 위 메뉴의 "대화 내용"에서 "대화 내보내기"를 누르세요. 저장된 txt 파일을 여기에 넣으면 돼요. 휴대폰에서 내보내면 긴 글이 잘릴 수 있어요. 다른 사람과의 대화방은 가져오지 않아요.'],
  ['ChatGPT 대화', 'ChatGPT 설정의 "데이터 제어"에서 "데이터 내보내기"를 누르세요. 메일로 받은 ZIP 파일을 압축을 풀지 말고 그대로 넣으면 돼요.'],
  ['Claude 대화', 'claude.ai 설정의 "개인정보 보호"에서 "데이터 내보내기"를 누르세요. 메일로 받은 ZIP 파일을 그대로 넣으면 돼요.'],
  ['메모 파일', 'txt나 md 파일을 여러 개 한꺼번에 넣을 수 있어요. 이전 앱의 메모 폴더에 있는 파일도 읽을 수 있어요.']
]
export const thin = i => i.score < 1.5
export const split = () => { const all = S.imp.files.flatMap(f => f.items ?? []); return { all, go: all.filter(i => S.imp.pick.has(i.id)), hold: all.filter(i => i.hold && !S.imp.pick.has(i.id)), rest: all.filter(i => !i.hold && !S.imp.pick.has(i.id)) } }
export function importView() {
  const I = S.imp; const s = split(); const tab = I.tab ?? 'go'; const num = n => n.toLocaleString('ko')
  const files = I.files.map((f, k) => `<div><b>${esc(f.label ?? f.name)}</b>${f.err ? `<p style="color:var(--warn)">${esc(f.err)}</p>` : f.ask ? `<p>이 파일에는 ${f.ask.length > 1 ? `이름이 ${f.ask.length}개 있어요` : '대화방 이름과 다른 사람의 메시지만 있어요'}. 다른 사람과의 대화방이면 목록에서 제외해 주세요. 나와의 채팅이 맞으면 내 이름을 선택해 주세요. 그 이름으로 쓴 메시지만 읽어요.</p><div class="chips">${f.ask.map(a => `<button class="chip" data-do="whoami" data-v="${k}" data-x="${esc(a.name)}">${esc(a.name)} ${num(a.n)}개</button>`).join('')}</div>` : f.format === '카카오톡' ? `<p>메시지 ${num(f.total)}개를 메모 ${num(f.items.length)}개로 합쳤어요.${f.dup ? ` 이미 가져온 ${num(f.dup)}개는 제외했어요.` : ''}</p>` : `<p>${num(f.items.length)}개를 읽었어요.${f.dup ? ` 이미 가져온 ${num(f.dup)}개는 제외했어요.` : ''}${f.total > f.items.length + (f.dup ?? 0) ? ` 비어 있거나 중복된 ${num(f.total - f.items.length - (f.dup ?? 0))}개는 제외했어요.` : ''}</p>`}<div class="meta"><button class="id" data-do="unfile" data-v="${k}">목록에서 제외</button></div></div>`).join('')
  const past = Object.values(S.imports).filter(x => !x.gone).sort((a, b) => String(b.at).localeCompare(String(a.at)))
  if (S.web) return `<div class="narrow">${top('가져오기')}<p class="note gap">파일 가져오기는 claude.ai 안의 화면에서 할 수 있어요. 파일 원문을 깃허브에 올리지 않으려고 나눠 두었어요.</p>${S.D.page ? `<div class="row" style="margin-top:14px"><a class="btn" href="${esc(S.D.page)}" target="_blank" rel="noopener">claude.ai에서 열기</a></div>` : ''}</div>`
  return `<div class="narrow">${top('가져오기', '북마크, 메모, AI 대화 파일을 넣으면 Claude가 하나씩 읽고 노트로 정리해요.')}
  <label class="drop" id="drop">${ic('upload')}<b>${I.busy ? esc(I.busy) : '파일을 끌어다 놓거나 눌러서 선택하세요'}</b><span class="note">북마크, 카카오톡, ChatGPT, Claude, 메모 파일</span><input type="file" id="files" multiple accept=".html,.htm,.txt,.csv,.md,.json,.zip"></label>
  ${I.files.length ? `<div class="list gap">${files}</div>` : ''}
  ${s.all.length ? `${head('가져올 항목 선택', '가져오기를 누르기 전에는 파일 내용이 이 기기에만 있어요')}
  <div class="row"><input class="field" id="iq" placeholder="폴더 이름이나 단어로 걸러 보기" aria-label="폴더 이름이나 단어로 걸러 보기" autocomplete="off" style="flex:1 1 200px"><input class="field" id="holdw" placeholder="제외할 단어 (쉼표로 구분)" aria-label="이 단어가 들어간 항목 제외" autocomplete="off" style="flex:1 1 200px"></div>
  <div id="picked">${picked()}</div>` : ''}
  ${past.length ? `${head('가져온 자료')}<div class="list">${past.map(x => `<div><b>${esc(x.label)} ${num(x.sent)}개</b><p>${x.done ? `정리를 마쳤어요. 노트 ${num(x.thought ?? 0)}개를 만들었어요.` : x.thought || x.skipped ? `노트 ${num(x.thought ?? 0)}개를 만들었고 ${num(x.skipped ?? 0)}개는 건너뛰었어요. ${num(x.left ?? 0)}개가 남아 있어요.` : '아직 정리하지 않았어요.'}</p><div class="meta"><span>${day(String(x.at).slice(0, 10))}</span><button class="id" data-do="unbatch" data-v="${esc(x.id)}">모두 삭제</button></div>${sorter(x)}</div>`).join('')}</div>` : ''}
  ${head('파일 내보내는 방법')}${HOW.map(([t, x]) => `<details><summary>${t}</summary><p class="note">${esc(x)}</p></details>`).join('')}
  <p class="note gap">가져온 원문은 이 비공개 페이지에만 저장하고, 정리가 끝나면 삭제해요. 깃허브에는 정리한 노트만 올라가요.</p></div>`
}
const inTab = tab => { const s = split(); const q = (S.draft.iq ?? '').trim().toLowerCase(); return (s[tab] ?? s.go).filter(i => !q || [i.title, i.where, i.url, i.text.slice(0, 4000)].join('\n').toLowerCase().includes(q)) }
export const shownItems = () => inTab(S.imp.tab ?? 'go')
export function picked() {
  const s = split(), tab = S.imp.tab ?? 'go', L = inTab(tab), n = S.imp.n ?? 30; const num = x => x.toLocaleString('ko'); const t = (k, l) => `<button data-do="itab" data-v="${k}" aria-pressed="${k === tab}">${l} ${num(s[k].length)}</button>`
  const say = { go: '', hold: '비밀번호, 돈, 건강, 다른 사람, 회사와 관련된 내용으로 보여서 제외했어요. 가져와도 되는 항목만 선택해 주세요.', rest: '내용이 너무 짧거나 직접 제외한 항목이에요.' }[tab]
  return `<div class="tabs" style="margin-top:14px">${t('go', '가져올 항목')}${t('hold', '민감한 내용')}${t('rest', '제외한 항목')}</div>${say ? `<p class="note">${say}</p>` : ''}${L.length > 1 ? `<div class="row"><button class="id" data-do="iall">${tab === 'go' ? `보이는 ${num(L.length)}개 모두 제외` : `보이는 ${num(L.length)}개 모두 선택`}</button></div>` : ''}
  ${L.slice(0, n).map(i => `<label class="check pick"><input type="checkbox" data-do="ipick" data-v="${i.id}" ${S.imp.pick.has(i.id) ? 'checked' : ''}><span>${esc((i.title || i.text).slice(0, 90))}<small class="note">${[i.kind, i.where, i.hold ? '제외한 이유: ' + i.hold : ''].filter(Boolean).map(x => esc(String(x).slice(0, 60))).join(', ')}</small></span></label>`).join('') || '<p class="note" style="margin-top:12px">항목이 없어요.</p>'}${L.length > n ? btn('더 보기', 'data-do="imore"') : ''}
  <div class="lift on gap"><p>${s.go.length ? `<b>${num(s.go.length)}개</b>를 가져와요. 메모와 AI 대화는 가져온 뒤 바로 정리할 수 있고, 링크는 정리할 때마다 30개씩 본문을 읽어요.${s.go.length > 600 ? ' 모두 정리하려면 오래 걸리니 요즘 관심 있는 폴더부터 가져오는 편이 좋아요.' : ''}` : '선택한 항목이 없어요.'}</p><div class="row" style="margin-top:12px">${btn(S.imp.sending || `${num(s.go.length)}개 가져오기`, `data-do="isend"${s.go.length && !S.imp.sending && !S.imp.busy ? '' : ' disabled'}`, { main: true })}</div></div>`
}
