// 홈: 하루 카드, 지금 만드는 것, 더 보기, 쓴 돈, 해 온 일. 글자열(HTML)을 돌려주고 들어온 값은 esc()를 거친다.
import { S, auto, burst, cards, day, esc, ic, ideas, pending, taste, thoughts, waiting, work } from './store.js'
import { btn, composer, head, state, top } from './views.js'
import { fresh } from './organize.js'
import { monthNow } from './model.js'

export const KIND = { idea: '아이디어', draft: '완성한 초안', ask: '확인할 것' }
const ICON = { idea: 'lightbulb', draft: 'rocket', ask: 'message-circle-question' }
export const PICKS = [['yes', '맞아'], ['no', '아니야'], ['more', '더 파 봐']]
/** 답을 누르면 이어서 하는 일 */
const NEXT = {
  idea: { yes: '초안을 만들게요.', no: '이 아이디어는 접을게요.', more: '자료를 더 찾아서 다시 올릴게요.' },
  draft: { yes: 'PC에서 이어 갈 폴더를 만들게요.', no: '이 초안은 접을게요.', more: '초안을 고쳐서 다시 올릴게요.' },
  ask: { yes: '맞는 것으로 적어 둘게요.', no: '틀린 것으로 적고 고칠게요.', more: '기록을 더 찾아보고 다시 여쭐게요.' }
}
/** 맞아를 누르기 전에 알려 주는 말 */
const WILL = { idea: '맞아를 누르면 초안을 만들어요.', draft: '맞아를 누르면 PC에서 이어 갈 폴더를 만들어요.', ask: '맞아를 누르면 내 취향에 확인한 것으로 적어요.' }
const HINT = { yes: '덧붙일 말이 있으면 적어 주세요', no: '어떤 점이 아니었나요?', more: '어떤 점을 더 볼까요?' }
/** 단계 이름. 아이디어에서 끝까지 다섯 칸 */
export const STEPS = ['아이디어', '초안', '킥오프', 'PC', '끝']

const VERB = { game: '해 보기', html: '열어 보기', text: '이어 읽기', image: '크게 보기', video: '재생하기' }
/** 초안 미리 보기. 글이면 첫 문장을, 그림이면 그림을 보여 준다 */
function peek(d, slug) {
  if (!d) return ''; const say = VERB[d.view] ?? '열어 보기'
  if (d.peek) return `<button class="peek" data-go="d-${esc(slug)}"><q>${esc(d.peek)}</q><span class="id">${say}</span></button>`
  const art = S.art[slug]; return `<button class="shot" data-go="d-${esc(slug)}" aria-label="초안 ${say}">${art ? `<img src="${esc(art)}" alt="">` : ''}<span class="btn">${say}</span></button>`
}
const fact = (h, t) => (t ? `<p><b>${h}</b>${esc(t)}</p>` : '')
const noteLinks = L => (L?.length ? `<p class="from"><b>바탕이 된 기록</b>${L.map(id => { const e = S.E.get(id), t = !e && thoughts().find(x => x.id === id); return e ? ['e-' + id, e.claim] : t ? [t.id, t.title] : null }).filter(Boolean).slice(0, 2).map(([r, t]) => `<button class="id" data-go="${esc(r)}">${esc(t.length > 46 ? t.slice(0, 45) + '…' : t)}</button>`).join('')}</p>` : '')

/** 카드 한 장. 홈에서는 한 번에 한 장만 펼친다 */
export function cardBody(c, { full = false } = {}) {
  return `${full ? '' : peek(c.draft, c.ref)}<div class="facts">${fact('할 만한 이유', c.why)}${fact(c.kind === 'draft' ? '가장 큰 위험' : '약한 점', c.weak)}${fact('다음 단계', c.next)}${noteLinks(c.from)}</div>
  <div class="picks">${PICKS.map(([v, l]) => btn(l, `data-do="card" data-v="${esc(c.id)}" data-x="${v}"`, { main: v === 'yes' })).join('')}</div><p class="note">${WILL[c.kind]}</p>`
}
const label = c => `<small>${ic(ICON[c.kind])}${KIND[c.kind]}${c.form ? `, ${esc(c.form)}` : ''}</small>`
export function said(c) {
  const v = PICKS.find(p => p[0] === c.value); const ask = S.f.said === c.id && !c.text
  return `<div class="said"><p>${ic('circle-check')}<span><b>${v[1]}</b>${esc(c.kind !== 'ask' && c.value !== 'no' && !(c.kind === 'draft' && c.value === 'yes') && auto() !== 'on' ? '자동으로 만들기를 켜면 이어서 할게요.' : NEXT[c.kind][c.value])}</span>${c.fresh ? `<button class="id" data-do="cardback" data-v="${esc(c.id)}">되돌리기</button>` : ''}</p>${c.text ? `<p class="mine">${esc(c.text)}</p>` : ask ? `<form class="row" data-form="cardsay" data-v="${esc(c.id)}"><input class="field" id="say-${esc(c.id)}" placeholder="${HINT[c.value]}" aria-label="한 줄 의견" autocomplete="off"><button class="btn">남기기</button></form>` : ''}</div>`
}
function deck() {
  const C = cards(); if (!C.length) return `<div class="deck none"><p>지금은 고를 카드가 없어요.</p><p class="note">${esc(whenNext())}</p></div>`
  const left = C.filter(c => !c.value), now = left.find(c => c.id === S.f.card) ?? left[0]
  const one = c => `<article class="c${c === now ? ' on' : ''}${c.value ? ' did' : ''}" id="card-${esc(c.id)}">${c.value ? `${label(c)}<h2>${esc(c.title)}</h2>${said(c)}` : c === now ? `${label(c)}<h2>${esc(c.title)}</h2><p class="say">${esc(c.line)}</p>${cardBody(c)}` : `<button data-do="cardopen" data-v="${esc(c.id)}">${label(c)}<h2>${esc(c.title)}</h2>${ic('chevron-down')}</button>`}</article>`
  return `<div class="deck">${C.map(one).join('')}</div>${left.length ? '' : `<p class="note over">오늘 고를 것은 끝났어요. ${esc(whenNext())}</p>`}`
}
const whenNext = () => (auto() === 'on' ? '다음 카드는 내일 아침에 올려요.' : '자동으로 만들기를 켜면 매일 아침에 새 카드가 올라와요.')

/* 지금 만드는 것 */
const track = w => `<span class="track5" role="img" aria-label="${STEPS[w.step - 1]} 단계">${STEPS.map((_, i) => `<i class="${i + 1 < w.step ? 'past' : i + 1 === w.step ? 'now' : ''}"></i>`).join('')}</span>`
const row = w => `<button class="w${w.stop ? ' stop' : ''}" data-go="${w.draft ? 'd-' : 'i-'}${esc(w.slug)}"><span class="nm"><b>${esc(w.title)}</b><small>${esc(w.say)}</small></span>${w.stop ? '' : track(w)}</button>`
const steps = `<div class="steps" aria-hidden="true">${STEPS.map(s => `<span>${s}</span>`).join('')}</div>`
function making() {
  const W = work().filter(w => !w.stop && w.step < 5).sort((a, b) => b.step - a.step); if (!W.length) return ''
  return `<section class="made">${`<div class="head"><h2>지금 만드는 것</h2>${work().length > 4 ? '<small><button class="id" data-go="work">모두 보기</button></small>' : ''}</div>`}${steps}${W.slice(0, 4).map(row).join('')}</section>`
}
/** 카드로 올리기 전에 거르는 기준과, 그렇게 떨어뜨린 제안 */
const RULES = [['겹치면', '예전 아이디어나 접어 둔 것과 말이 절반 넘게 같으면 올리지 않아요.'], ['약하면', '스스로 반론을 써 보고, 해결하지 못하거나 5점 중 3점보다 낮으면 올리지 않아요. 90일 동안은 비슷한 것도 다시 만들지 않아요.'], ['거절하시면', '이유와 함께 접어 두고, "다시 검토"를 누르시기 전에는 다시 올리지 않아요.'], ['세 번 답하시면', '고르신 것과 적어 주신 이유를 보고 제안하는 방식을 고쳐요. "한 일과 바꾼 것"에서 되돌리실 수 있어요.']]
const sieve = () => { const L = S.D.passed ?? []; return `${head('제안을 거르는 기준')}<ul class="does wide">${RULES.map(([b, t]) => `<li><b>${b}</b>${esc(t)}</li>`).join('')}</ul>${L.length ? `<details class="small"><summary>올리기 전에 떨어뜨린 제안 ${L.length}개와 이유</summary><div class="list">${L.map(p => `<div><b>${esc(p.title)}</b><p>${esc(p.why)}</p><p><small>${day(p.day)}${p.score ? `, 5점 중 ${p.score}점` : ''}</small></p></div>`).join('')}</div></details>` : ''}` }
export function workView() {
  const W = work(), go = W.filter(w => !w.stop && w.step < 5).sort((a, b) => b.step - a.step), end = W.filter(w => !w.stop && w.step === 5), stop = W.filter(w => w.stop)
  return `<div class="narrow made">${top('프로젝트', '아이디어가 어디까지 왔는지 보여 줘요.')}${go.length ? steps + go.map(row).join('') : '<p class="note">지금 만드는 것이 없어요.</p>'}${end.length ? head('끝난 것') + end.map(row).join('') : ''}${stop.length ? head('접어 둔 것', '같은 제안이 다시 오지 않게 이유와 함께 남겨요') + stop.map(row).join('') : ''}${sieve()}</div>`
}

/* 홈 */
export const money = v => `${(Math.round(v * 100) / 100).toLocaleString('ko', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 })}달러`
export const it = (icon, small, b, act, to) => `<button class="it" ${to}>${ic(icon)}<span><small>${esc(small)}</small><b>${esc(b)}</b></span><i class="btn">${act}</i>${ic('chevron-right')}</button>`
const hello = () => { const h = new Date().getHours(); return h < 5 ? '늦은 시간까지 수고 많으세요' : h < 11 ? '좋은 아침이에요' : h < 17 ? '좋은 오후예요' : '좋은 저녁이에요' }
const bold = t => t.match(/\*\*(.+?)\*\*/)?.[1] ?? t.split('\n')[0]
/** 때를 읽기 쉽게: 12월 31일 오후 11시 */
const when = at => { const d = new Date(at), h = d.getHours(), m = d.getMinutes(); return `${d.getMonth() + 1}월 ${d.getDate()}일 ${h < 12 ? '오전' : '오후'} ${h % 12 || 12}시${m ? ` ${m}분` : ''}` }
const leftOf = at => { const m = Math.max(0, Math.round((Date.parse(at) - Date.now()) / 6e4)); return !m ? '거의 끝났어요' : m < 60 ? `${m}분 남았어요` : `${Math.floor(m / 60)}시간 ${m % 60 && m < 600 ? `${m % 60}분 ` : ''}남았어요` }
/** 쓴 돈 줄. 멈췄거나 결정할 것이 있으면 그것부터 보여 준다 */
function coins(m) {
  const a = auto(), stop = S.D.auto?.stop, B = burst(); if (B && !stop) return it('coins', '몰아서 정리하고 있어요', `지금까지 ${money(B.spent)}, ${leftOf(B.until)}`, '보기', 'data-go="spend"'); if (a === 'on') return it('coins', stop ? '자동으로 만들기가 멈췄어요' : '이번 크레딧에서 쓴 돈', stop || `${money(m.usd)}, 한도 ${money(m.cap)}`, '내역 보기', 'data-go="spend"')
  return it('coins', '자동으로 만들기', a === 'trial' ? '작은 시험을 하고 있어요' : a === 'tried' ? '작은 시험이 끝났어요' : '아직 꺼져 있어요', a === 'tried' ? '결과 보기' : '알아보기', 'data-go="spend"')
}
/** 가장 최근 날에 한 일. 떨어뜨린 것과 못 한 것은 자세히 볼 때만 보여 준다 */
const SMALL = ['떨어뜨린 아이디어', '하지 못한 일']
const lastDone = () => { const L = (S.D.log ?? []).filter(l => !SMALL.includes(l.what)); return { l: L[0], n: L.filter(x => x.day === L[0]?.day).length } }
export function today() {
  const w = S.D.weeks[0], { l: log, n: k } = lastDone(), m = S.D.spend, n = cards().filter(c => !c.value).length
  return `<div class="narrow home"><h1 class="hello">${hello()}</h1><p class="count">${n ? `오늘 고를 것이 ${n}개 있어요.` : '오늘 고를 것은 없어요.'}</p>${S.web && S.net ? `<p class="state" data-state>${state()}</p>` : ''}${deck()}<div class="jot">${composer()}${fresh()}</div>${making()}<div class="today">
  ${log ? it('brain', `${log.day === (S.D.built ?? '').slice(0, 10) ? '오늘' : day(log.day) + '에'} 한 일${k > 1 ? ` ${k}가지` : ''}`, log.say, '모두 보기', 'data-go="log"') : ''}
  ${w ? it('calendar-days', '이번 주 교훈', bold(w.lesson).replace(/\.$/, ''), '요약 보기', 'data-go="week"') : ''}
  ${m ? coins(m) : ''}</div></div>`
}

/* 더 보기: 자주 쓰지 않는 화면을 한곳에 모은다 */
export function more() {
  const n = pending('capture').length + S.D.notes.filter(x => x.sorted === '정리 전').length
  const G = [['기록 보기', [['notes', 'brain', '노트', thoughts().length], ['graph', 'waves', '노트 지도'], ['wiki', 'book-open', '위키'], ['refs', 'bookmark', '레퍼런스'], ['books', 'folder', '저장소별 기록'], ['ledger', 'library', '원장']]],
    ['돌아보기', [['week', 'calendar-days', '주간 요약'], ['log', 'refresh-cw', '한 일과 바꾼 것'], ['taste', 'sliders-horizontal', '내 취향'], ['insights', 'lightbulb', '인사이트'], ['spend', 'coins', '쓴 돈'], ['model', 'gauge', '모델과 노력 수준']]],
    ['넣기와 정리', [['todo', 'list-checks', '할 일'], ['inbox', 'inbox', '메모함', n || ''], ['import', 'upload', '가져오기'], ['weave', 'shuffle', '직접 조합하기'], ['status', 'layers', '자료 현황'], ...(S.D.shelf ? [['shelf', 'archive', '따로 둔 북마크']] : []), ...(S.web ? [['device', 'link', '이 기기 연결']] : [])]]]
  return `<div class="narrow all">${top('더 보기')}${G.map(([t, L]) => `<h2>${t}</h2><div class="tiles">${L.map(([r, i, l, k]) => `<button data-go="${r}">${ic(i)}<span>${l}</span>${k ? `<i>${k.toLocaleString('ko')}</i>` : ''}</button>`).join('')}</div>`).join('')}${S.install ? `<div class="row gap">${btn(S.web ? '홈 화면에 추가' : 'PC 앱으로 설치', 'data-do="install"', { icon: 'monitor-down' })}</div>` : ''}<p class="state" data-state>${state()}</p></div>`
}

/** 왼쪽 메뉴. 휴대폰에서는 숨기고 아래쪽 메뉴를 쓴다 */
const IN = { work: /^(d-|i-|kickoff$)/, notes: /^(h-|graph$|map$|links$)/, more: /^(p-|t-|e-|b-|topics|index|taste|use$|wiki|refs|marks|shelf|ledger|books|inbox|import|status|device|week|log|insights|spend|model|weave)/ }
export const here = (go, r) => go === r || !!IN[go]?.test(r)
export function menu() {
  const r = S.route, b = (go, icon, l, n = '') => `<button data-go="${go}"${here(go, r) ? ' aria-current="page"' : ''}>${ic(icon)}<span>${esc(l)}</span>${n !== '' ? `<i>${n}</i>` : ''}</button>`; const W = work().filter(w => !w.stop && w.step < 5).sort((a, b) => b.step - a.step).slice(0, 5)
  return `<button class="write" data-do="write">${ic('plus')}<span>새 기록</span></button>${b('today', 'sun', '홈', cards().filter(c => !c.value).length || '')}${b('work', 'rocket', '프로젝트')}${b('notes', 'brain', '노트')}${b('find', 'search', '검색', 'Ctrl K')}${b('todo', 'list-checks', '할 일')}${b('more', 'ellipsis', '더 보기')}
  ${W.length ? `<h2>지금 만드는 것</h2>${W.map(w => { const go = (w.draft ? 'd-' : 'i-') + w.slug; return `<button data-go="${esc(go)}"${r === go ? ' aria-current="page"' : ''}><span>${esc(w.title)}</span><i>${STEPS[w.step - 1]}</i></button>` }).join('')}` : ''}<div class="foot"><div></div><p class="state" data-state>${state()}</p></div>`
}

/* 초안 */
export function draftView(slug) {
  const w = work().find(x => x.slug === slug), d = w?.draft; if (!d) return `<div class="narrow"><h1>초안을 찾을 수 없어요</h1><p class="note" style="margin:8px 0 16px">이름이 바뀌었거나 지운 초안이에요.</p>${btn('프로젝트 보기', 'data-go="work"')}</div>`
  const c = cards().find(x => x.ref === slug), k = `drafts/${slug}/${d.main}`, body = S.art[k]
  const show = !body ? '<p class="note" role="status">초안을 불러오고 있어요.</p>' : body.bad ? `<p class="note">${esc(body.bad)}</p>` : d.view === 'text' ? `<div class="read">${body.html}</div>` : d.view === 'image' ? `<img class="big" src="${esc(body.src)}" alt="${esc(w.title)}">` : `<div class="stage${S.f.wide ? ' wide' : ''}"><iframe id="stage" title="${esc(w.title)}" sandbox="allow-scripts" src="run.html"></iframe>${btn('작게 보기', 'data-do="wide"', { icon: 'x' })}</div><div class="row" style="margin-top:10px">${btn('화면 가득 보기', 'data-do="wide"')}${btn('처음부터 다시', 'data-do="replay"', { icon: 'refresh-cw' })}</div>`
  return `<div class="narrow draft">${top(w.title, `${esc(w.form)}${d.made ? `, ${day(d.made)}에 만든 초안` : ''}`)}${show}
  ${c && !c.value ? `<section class="deck solo"><article class="c on">${label(c)}<h2>이대로 시작할까요?</h2><p class="say">${esc(c.line)}</p>${cardBody(c, { full: true })}</article></section>` : c?.value ? `<section class="deck solo"><article class="c did">${label(c)}${said(c)}</article></section>` : `<p class="note gap">${esc(w.say)}</p>`}
  ${w.start ? toPc(w) : ''}${ideas().some(i => i.slug === slug) ? `<div class="row gap">${btn('아이디어 자세히', `data-go="i-${esc(slug)}"`)}</div>` : ''}</div>`
}
/** 킥오프를 통과한 프로젝트를 PC에서 여는 방법 */
const toPc = w => `<section class="lift gap"><h2>PC에서 이어 가기</h2><p>목표, 정한 것, 관련 노트, 다음 할 일을 담은 폴더를 만들어 두었어요. PC의 Claude Projects 폴더에서 Claude Code를 열고 아래 문장을 붙여 넣으면 이어서 시작해요.</p><p class="note">채널에서 “${esc(w.title)} PC로 옮겨 줘”라고 말하면 Claude Code를 여는 카드를 보내 드려요.</p><div class="row">${btn('시작 문장 복사', `data-do="start" data-v="${esc(w.slug)}"`, { main: true, icon: 'copy' })}</div></section>`

/* 한 일과 바꾼 것 */
export function logView() {
  const L = S.D.log ?? [], C = S.D.changes ?? []; const gone = new Set(pending('change.undo').map(e => e.ref)); const days = [...new Set(L.map(l => l.day))]
  const one = l => (l.go ? `<button data-go="${esc(l.go)}"><b>${esc(l.say)}</b><p>${esc(l.what)}</p></button>` : `<div><b>${esc(l.say)}</b><p>${esc([l.what, l.why].filter(Boolean).join('. '))}</p></div>`)
  const of = d => { const D = L.filter(l => l.day === d), big = D.filter(l => !SMALL.includes(l.what)), small = D.filter(l => SMALL.includes(l.what)); return `<h3>${day(d)}</h3>${big.length ? `<div class="list">${big.map(one).join('')}</div>` : ''}${small.length ? `<details class="small"><summary>올리지 않은 것 ${small.length}개와 이유</summary><div class="list">${small.map(one).join('')}</div></details>` : ''}` }
  return `<div class="narrow">${top('한 일과 바꾼 것', '자동으로 한 일과, 고르신 답을 보고 스스로 바꾼 점을 남겨요.')}${head('스스로 바꾼 것')}${C.length ? `<div class="list">${C.map(c => `<div><b>${esc(c.what)}</b><p>${esc(c.why)}</p><p class="row"><small>${day(c.day)}</small>${c.undone || gone.has(c.id) ? '<small>되돌렸어요</small>' : `<button class="id" data-do="changeback" data-v="${esc(c.id)}">되돌리기</button>`}</p></div>`).join('')}</div>` : '<p class="note">아직 바꾼 것이 없어요. 카드 세 장쯤 답하시면 제안하는 방식을 고쳐 볼게요.</p>'}${head('한 일')}${L.length ? days.map(of).join('') : '<p class="note">자동으로 만들기를 켜면 여기에 쌓여요.</p>'}</div>`
}

/* 쓴 돈과 켜고 끄기 */
const sw = (v, l, o) => (S.web ? btn(l, `data-do="auto" data-v="${v}"`, o) : v === 'off' ? '' : '<p class="note">켜고 끄는 일은 휴대폰에 설치한 앱에서 할 수 있어요.</p>')
/** 남은 크레딧. 이 앱에서 쓴 돈만 빼서 계산한다 */
const credit = m => (m.credit ? `<p class="credit"><span>남은 크레딧</span><b>약 ${Math.max(0, Math.floor(m.credit - m.usd))}달러</b><small>${when(m.to.replace(' ', 'T'))}에 사라져요. 이 앱에서 쓴 돈만 뺀 값이에요.</small></p>` : '')
/* 몰아서 정리하기 */
const DID = [['made', '북마크로 만든 노트', '개'], ['memos', '메모로 만든 노트', '개'], ['skipped', '남길 내용이 없던 북마크', '개'], ['folded', '내용이 같아서 하나로 합친 노트', '개'], ['joined', '새로 연결한 노트', '쌍'], ['cases', '원리에 더한 사례', '개'], ['rules', '새 원리', '개'], ['words', '하나로 합친 키워드', '개']]
const doneList = b => { const n = { ...b.n, joined: (b.n.tied ?? 0) + (b.n.linked ?? 0) }, L = DID.filter(([k]) => n[k]); return L.length ? `${head('지금까지 한 일')}<ul class="why">${L.map(([k, t, u]) => `<li>${t}<b>${n[k].toLocaleString('ko')}${u}</b></li>`).join('')}</ul>` : '' }
function running(b, m) {
  const now = b.before + b.spent; return `<div class="lift on"><h2>몰아서 정리하고 있어요</h2><p class="sum"><b>${money(now)}</b><span>${money(b.usd)}가 되면 멈춰요</span></p><div class="fill" role="img" aria-label="정한 금액의 ${Math.round((now / b.usd) * 100)}퍼센트를 썼어요"><i style="width:${Math.min(100, (now / b.usd) * 100)}%"></i></div><p>${when(b.until)}까지 해요. ${leftOf(b.until)}.</p></div>${b.fresh ? '<p class="note">몇 분 안에 시작해요.</p>' : doneList(b)}<p class="note">앱을 닫아도 계속해요. 이 화면의 숫자는 15분쯤마다 바뀌고, 할 일이 없으면 일찍 끝나요.</p>${credit(m)}<div class="row gap">${S.web ? btn('그만하기', 'data-do="burst" data-v=""') : ''}</div>`
}
/** 고를 수 있는 끝나는 때: 오늘과 내일의 밤 11시, 내일 아침 7시 */
const ends = () => { const now = new Date(), at = (d, h) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + d, h); return [[at(0, 7), '오늘 아침 7시'], [at(0, 23), '오늘 밤 11시'], [at(1, 7), '내일 아침 7시'], [at(1, 23), '내일 밤 11시']].filter(([d]) => d - now > 36e5).slice(0, 3) }
export const burstPick = () => { const m = S.D.spend, most = Math.floor(Math.min(200, m.credit || 200) - m.usd), U = [10, 30, 50, 100].filter(u => u <= most), E = ends(); return { U, E, usd: U.includes(S.f.busd) ? S.f.busd : U[Math.min(1, U.length - 1)], end: E[Math.min(S.f.bend ?? 0, E.length - 1)] } }
function burstForm(m) {
  if (!S.web) return ''; const p = burstPick(); if (!p.U.length) return ''; const chip = (k, v, l, on) => `<button class="chip" data-do="${k}" data-v="${v}" aria-pressed="${on}">${l}</button>`, B = S.D.auto?.burst
  return `<section class="rush">${head('몰아서 정리하기')}<p>정한 때까지 여러 일을 동시에 해요. 북마크를 읽고, 노트를 연결하고, 원리와 키워드를 정리해요. 새 아이디어는 만들지 않고, 할 일이 없으면 일찍 끝나요.</p><p class="lab" id="b1">더 쓸 금액</p><div class="chips" role="group" aria-labelledby="b1">${p.U.map(u => chip('burstusd', u, `${u}달러`, u === p.usd)).join('')}</div><p class="lab" id="b2">끝나는 때</p><div class="chips" role="group" aria-labelledby="b2">${p.E.map(([, l], i) => chip('burstend', i, l, l === p.end[1])).join('')}</div><div class="row gap">${btn(`${p.end[1]}까지 최대 ${p.usd}달러 쓰기`, 'data-do="burst" data-v="go"')}</div>${B?.done ? `<p class="note">지난번에는 ${money(B.spent)}를 썼어요. ${esc(B.why)}${B.why ? '.' : ''}</p>${doneList(B).replace('지금까지 한 일', '지난번에 한 일')}` : ''}</section>`
}
/** 날마다 쓴 돈. 막대를 누르면 그날 금액이 나온다 */
function bars(m) {
  const L = [], end = m.to.slice(0, 10); for (let t = Date.parse(m.from); ; t += 864e5) { const d = new Date(t).toISOString().slice(0, 10); if (d > end) break; L.push(d) } const by = new Map(m.days.map(d => [d.d, d.usd])), max = Math.max(1, ...by.values()); const pick = S.f.sday ?? [...by.keys()].sort().at(-1); if (!by.size) return ''
  return `${head('날마다 쓴 돈')}<div class="bars" role="group" aria-label="날마다 쓴 돈">${L.map(d => { const u = by.get(d) ?? 0; return `<button data-do="sday" data-v="${d}" aria-pressed="${d === pick}" aria-label="${day(d)} ${money(u)}"><i style="height:${u ? Math.max(3, (u / max) * 100) : 0}%"></i></button>` }).join('')}</div><div class="ends"><span>${day(L[0])}</span><span>${day(L.at(-1))}</span></div><p class="note" role="status">${day(pick)}에 ${money(by.get(pick) ?? 0)}를 썼어요. 하루에 ${money(m.dayCap)}를 넘으면 그날은 멈춰요. 몰아서 정리할 때 쓴 돈은 여기에 세지 않아요.</p>`
}
const kindsOf = m => (m.kinds.length ? `${head('어디에 썼는지')}<ul class="why">${m.kinds.map(k => `<li>${esc(k.name)}<b>${money(k.usd)}</b></li>`).join('')}</ul>` : '')
export function spendView() {
  const m = S.D.spend ?? { usd: 0, cap: 0, kinds: [], days: [] }, a = auto(), A = S.D.auto ?? {}, wait = pending('auto').length > 0, cap = A.cap ?? { trial: 3, day: m.dayCap, month: m.cap }; const stop = A.stop && !wait ? `<p class="warn">${esc(A.stop)}</p>` : ''; const page = body => `<div class="narrow spend">${top('쓴 돈', '한도에 닿으면 스스로 멈춰요.')}${body}<div class="list gap"><button data-go="model"><b>모델과 노력 수준</b><p>일마다 바꿀 수 있어요. 지금 고른 값이면 한 달에 약 ${Math.round(monthNow())}달러가 들 것으로 봐요.</p></button></div></div>`, B = burst(); if (B) return page(`${stop}${running(B, m)}${kindsOf(m)}`)
  if (a === 'on') return page(`${stop}<p class="sum"><b>${money(m.usd)}</b><span>${day(m.from)}부터 쓴 돈, 한도 ${money(m.cap)}</span></p><div class="fill" role="img" aria-label="한도의 ${Math.round((m.usd / m.cap) * 100)}퍼센트를 썼어요"><i style="width:${Math.min(100, (m.usd / m.cap) * 100)}%"></i></div>${credit(m)}${bars(m)}${kindsOf(m)}${burstForm(m)}${head('멈추기')}<div class="row gap">${sw('off', '자동으로 만들기 멈추기')}</div><p class="note">멈추면 새 카드와 북마크 읽기가 멈추고 돈을 쓰지 않아요. 메모는 그대로 저장돼요.</p>`)
  if (a === 'trial') return page(`<div class="lift on"><h2>작은 시험을 하고 있어요</h2><p>끝나면 이 화면에 실제로 쓴 돈과 한 달 예상 금액이 나와요. 화면을 닫아도 계속해요.</p></div><div class="row gap">${sw('off', '그만두기')}</div>`)
  if (a === 'tried' && A.tried) { const T = A.tried; return page(`<p class="sum"><b>${money(T.month)}</b><span>한 달에 들 것으로 계산한 돈</span></p><p>시험에 실제로 쓴 돈은 ${money(T.usd)}예요. 한 달에 ${money(cap.month)}, 하루에 ${money(cap.day)}를 넘으면 스스로 멈춰요.</p><table class="cost"><thead><tr><th>일</th><th>시험</th><th>한 달</th></tr></thead><tbody>${T.items.map(i => `<tr><td>${esc(i.name)}${i.real ? '' : ' <small>(추정)</small>'}</td><td>${i.real ? money(i.usd) : ''}</td><td>${money(i.month)}</td></tr>`).join('')}</tbody></table><p class="note">추정이라고 적은 일은 이번 시험에서 하지 않아서, 처음에 잡은 금액이에요.</p><div class="row gap">${sw('on', `켜기 (한 달 최대 ${money(cap.month)})`, { main: true })}${sw('off', '켜지 않기')}</div><div class="row gap">${sw('trial', `작은 시험 다시 하기 (최대 ${money(cap.trial)})`)}</div>${credit(m)}${burstForm(m)}`) }
  return page(`${stop}<p>자동으로 만들기는 아직 꺼져 있어요. 켜기 전에는 돈을 쓰지 않아요.</p>${head('켜면 하는 일')}<ul class="does"><li><b>바로</b>휴대폰에서 적은 메모를 노트로 정리하고 질문에 답해요.</li><li><b>밤마다</b>북마크를 20개쯤 읽고, 아침에 새 카드를 올려요.</li><li><b>고르시면</b>통과한 아이디어의 초안을 만들고 킥오프를 제안해요.</li><li><b>일요일</b>노트를 서로 연결하고 원리와 취향을 고쳐요.</li></ul>${head('먼저 작게 시험해요')}<p>메모 하나, 북마크 두 개, 통과하신 아이디어의 초안 하나만 만들어 보고 비용을 재요. 최대 ${money(cap.trial)}까지만 써요. 결과를 보고 켤지 정하시면 돼요.</p><div class="row gap">${sw('trial', `작은 시험 시작하기 (최대 ${money(cap.trial)})`, { main: true })}</div><p class="note">저장소에 API 키를 넣은 다음에 눌러 주세요.</p>${credit(m)}${m.usd ? kindsOf(m) + burstForm(m) : ''}`)
}
