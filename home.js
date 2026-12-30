// 홈: 하루 카드, 지금 만드는 것, 더 보기, 쓴 돈, 해 온 일. 글자열(HTML)을 돌려주고 들어온 값은 esc()를 거친다.
import { S, cards, day, esc, ic, ideas, pending, taste, thoughts, waiting, work } from './store.js'
import { btn, composer, head, state, top } from './views.js'
import { fresh } from './organize.js'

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
  return `<div class="said"><p>${ic('circle-check')}<span><b>${v[1]}</b>${esc(c.kind !== 'ask' && c.value !== 'no' && auto() === 'off' ? '자동으로 만들기를 켜면 이어서 할게요.' : NEXT[c.kind][c.value])}</span>${c.fresh ? `<button class="id" data-do="cardback" data-v="${esc(c.id)}">되돌리기</button>` : ''}</p>${c.text ? `<p class="mine">${esc(c.text)}</p>` : ask ? `<form class="row" data-form="cardsay" data-v="${esc(c.id)}"><input class="field" id="say-${esc(c.id)}" placeholder="${HINT[c.value]}" aria-label="한 줄 의견" autocomplete="off"><button class="btn">남기기</button></form>` : ''}</div>`
}
function deck() {
  const C = cards(); if (!C.length) return `<div class="deck none"><p>지금은 고를 카드가 없어요.</p><p class="note">${esc(whenNext())}</p></div>`
  const left = C.filter(c => !c.value), now = left.find(c => c.id === S.f.card) ?? left[0]
  const one = c => `<article class="c${c === now ? ' on' : ''}${c.value ? ' did' : ''}" id="card-${esc(c.id)}">${c.value ? `${label(c)}<h2>${esc(c.title)}</h2>${said(c)}` : c === now ? `${label(c)}<h2>${esc(c.title)}</h2><p class="say">${esc(c.line)}</p>${cardBody(c)}` : `<button data-do="cardopen" data-v="${esc(c.id)}">${label(c)}<h2>${esc(c.title)}</h2>${ic('chevron-down')}</button>`}</article>`
  return `<div class="deck">${C.map(one).join('')}</div>${left.length ? '' : `<p class="note over">오늘 고를 것은 끝났어요. ${esc(whenNext())}</p>`}`
}
const auto = () => S.D.auto?.on ?? 'off'
const whenNext = () => (auto() === 'on' ? '다음 카드는 내일 아침에 올려요.' : '자동으로 만들기를 켜면 매일 아침에 새 카드가 올라와요.')

/* 지금 만드는 것 */
const track = w => `<span class="track5" role="img" aria-label="${STEPS[w.step - 1]} 단계">${STEPS.map((_, i) => `<i class="${i + 1 < w.step ? 'past' : i + 1 === w.step ? 'now' : ''}"></i>`).join('')}</span>`
const row = w => `<button class="w${w.stop ? ' stop' : ''}" data-go="${w.draft ? 'd-' : 'i-'}${esc(w.slug)}"><span class="nm"><b>${esc(w.title)}</b><small>${esc(w.say)}</small></span>${w.stop ? '' : track(w)}</button>`
const steps = `<div class="steps" aria-hidden="true">${STEPS.map(s => `<span>${s}</span>`).join('')}</div>`
function making() {
  const W = work().filter(w => !w.stop && w.step < 5).sort((a, b) => b.step - a.step); if (!W.length) return ''
  return `<section class="made">${`<div class="head"><h2>지금 만드는 것</h2>${work().length > 4 ? '<small><button class="id" data-go="work">모두 보기</button></small>' : ''}</div>`}${steps}${W.slice(0, 4).map(row).join('')}</section>`
}
export function workView() {
  const W = work(), go = W.filter(w => !w.stop && w.step < 5).sort((a, b) => b.step - a.step), end = W.filter(w => !w.stop && w.step === 5), stop = W.filter(w => w.stop)
  return `<div class="narrow made">${top('프로젝트', '아이디어가 어디까지 왔는지 보여 줘요.')}${go.length ? steps + go.map(row).join('') : '<p class="note">지금 만드는 것이 없어요.</p>'}${end.length ? head('끝난 것') + end.map(row).join('') : ''}${stop.length ? head('접어 둔 것', '같은 제안이 다시 오지 않게 이유와 함께 남겨요') + stop.map(row).join('') : ''}</div>`
}

/* 홈 */
export const money = v => `${(Math.round(v * 100) / 100).toLocaleString('ko', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 })}달러`
export const it = (icon, small, b, act, to) => `<button class="it" ${to}>${ic(icon)}<span><small>${esc(small)}</small><b>${esc(b)}</b></span><i class="btn">${act}</i>${ic('chevron-right')}</button>`
const hello = () => { const h = new Date().getHours(); return h < 5 ? '늦은 시간까지 수고 많으세요' : h < 11 ? '좋은 아침이에요' : h < 17 ? '좋은 오후예요' : '좋은 저녁이에요' }
const bold = t => t.match(/\*\*(.+?)\*\*/)?.[1] ?? t.split('\n')[0]
export function today() {
  const w = S.D.weeks[0], log = S.D.log?.[0], m = S.D.spend, n = cards().filter(c => !c.value).length
  return `<div class="narrow home"><h1 class="hello">${hello()}</h1><p class="count">${n ? `오늘 고를 것이 ${n}개 있어요.` : '오늘 고를 것은 없어요.'}</p>${S.web && S.net ? `<p class="state" data-state>${state()}</p>` : ''}${deck()}<div class="jot">${composer()}${fresh()}</div>${making()}<div class="today">
  ${log ? it('brain', log.day === (S.D.built ?? '').slice(0, 10) ? '밤사이 한 일' : `${day(log.day)}에 한 일`, log.say, '모두 보기', 'data-go="log"') : ''}
  ${w ? it('calendar-days', '이번 주 교훈', bold(w.lesson).replace(/\.$/, ''), '요약 보기', 'data-go="week"') : ''}
  ${m ? it('coins', auto() === 'on' ? '이번 달 쓴 돈' : '자동으로 만들기', auto() === 'on' ? `${money(m.usd)}, 한도 ${money(m.cap)}` : '아직 꺼져 있어요', auto() === 'on' ? '내역 보기' : '알아보기', 'data-go="spend"') : ''}</div></div>`
}

/* 더 보기: 자주 쓰지 않는 화면을 한곳에 모은다 */
export function more() {
  const n = pending('capture').length + S.D.notes.filter(x => x.sorted === '정리 전').length
  const G = [['기록 보기', [['notes', 'brain', '노트', thoughts().length], ['graph', 'waves', '노트 지도'], ['wiki', 'book-open', '위키'], ['refs', 'bookmark', '레퍼런스'], ['books', 'folder', '저장소별 기록'], ['ledger', 'library', '원장']]],
    ['돌아보기', [['week', 'calendar-days', '주간 요약'], ['log', 'refresh-cw', '한 일과 바꾼 것'], ['taste', 'sliders-horizontal', '내 취향'], ['insights', 'lightbulb', '인사이트'], ['spend', 'coins', '쓴 돈']]],
    ['넣기와 정리', [['todo', 'list-checks', '할 일'], ['inbox', 'inbox', '메모함', n || ''], ['import', 'upload', '가져오기'], ['weave', 'shuffle', '직접 조합하기'], ['status', 'layers', '자료 현황'], ...(S.D.shelf ? [['shelf', 'archive', '따로 둔 북마크']] : []), ...(S.web ? [['device', 'link', '이 기기 연결']] : [])]]]
  return `<div class="narrow all">${top('더 보기')}${G.map(([t, L]) => `<h2>${t}</h2><div class="tiles">${L.map(([r, i, l, k]) => `<button data-go="${r}">${ic(i)}<span>${l}</span>${k ? `<i>${k.toLocaleString('ko')}</i>` : ''}</button>`).join('')}</div>`).join('')}${S.install ? `<div class="row gap">${btn(S.web ? '홈 화면에 추가' : 'PC 앱으로 설치', 'data-do="install"', { icon: 'monitor-down' })}</div>` : ''}<p class="state" data-state>${state()}</p></div>`
}

/** 왼쪽 메뉴. 휴대폰에서는 숨기고 아래쪽 메뉴를 쓴다 */
const IN = { work: /^(d-|i-|kickoff$)/, notes: /^(h-|graph$|map$|links$)/, more: /^(p-|t-|e-|b-|topics|index|taste|use$|wiki|refs|marks|shelf|ledger|books|inbox|import|status|device|week|log|insights|spend|weave)/ }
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
  ${ideas().some(i => i.slug === slug) ? `<div class="row gap">${btn('아이디어 자세히', `data-go="i-${esc(slug)}"`)}</div>` : ''}</div>`
}

/* 한 일과 바꾼 것 */
export function logView() {
  const L = S.D.log ?? [], C = S.D.changes ?? []; const gone = new Set(pending('change.undo').map(e => e.ref))
  return `<div class="narrow">${top('한 일과 바꾼 것', '자동으로 한 일과, 고르신 답을 보고 스스로 바꾼 점을 남겨요.')}${head('스스로 바꾼 것')}${C.length ? `<div class="list">${C.map(c => `<div><b>${esc(c.what)}</b><p>${esc(c.why)}</p><p class="row"><small>${day(c.day)}</small>${c.undone || gone.has(c.id) ? '<small>되돌렸어요</small>' : `<button class="id" data-do="changeback" data-v="${esc(c.id)}">되돌리기</button>`}</p></div>`).join('')}</div>` : '<p class="note">아직 바꾼 것이 없어요.</p>'}${head('한 일')}${L.length ? `<div class="list">${L.map(l => `<div><b>${esc(l.say)}</b><p>${day(l.day)}${l.usd ? `, ${money(l.usd)}` : ''}</p></div>`).join('')}</div>` : '<p class="note">자동으로 만들기를 켜면 여기에 쌓여요.</p>'}</div>`
}
/* 쓴 돈 */
export function spendView() {
  const m = S.D.spend ?? { usd: 0, cap: 0, kinds: [] }, on = auto()
  return `<div class="narrow">${top('쓴 돈', '한도에 닿으면 스스로 멈춰요.')}${on === 'on' ? `<p class="sum"><b>${money(m.usd)}</b> 이번 달, 한도 ${money(m.cap)}</p>` : '<p class="note">자동으로 만들기는 아직 꺼져 있어요. 켜기 전에는 돈을 쓰지 않아요.</p>'}${m.kinds.length ? head('어디에 썼는지') + `<ul class="why">${m.kinds.map(k => `<li>${esc(k.name)}<b>${money(k.usd)}</b></li>`).join('')}</ul>` : ''}</div>`
}
