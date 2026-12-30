// 따로 둔 북마크 화면. 이 목록이 있을 때만 불러온다. 칸 이름과 설명은 자료(shelfSay)에 들어 있다.
import { S, esc, ic } from './store.js'
import { btn, pick, top } from './views.js'
import { X, host, waiting, web } from './marks.js'

const NONE = '모름', say0 = () => S.D.shelfSay, cols = () => say0().cols, num = n => n.toLocaleString('ko')

/* 따로 둔 북마크: 이 화면 밖에서는 X.shelf를 쓰지 않는다. 검색어와 고른 조건도 기기에 저장하지 않는다 */
const vals = (x, k) => { const v = k === 'm' ? (x.m ? [x.m] : []) : x[k]; return v.length ? v : [NONE] }
export function shelfRows() {
  const q = (X.f.q ?? '').toLowerCase().trim(), bare = q.replace(/[\s-]/g, '')
  return (X.shelf ?? []).filter(x => cols().every(([k]) => !X.f[k] || vals(x, k).includes(X.f[k])) && (!q || x.c.toLowerCase().replace('-', '').includes(bare) || [x.m, ...x.w].some(v => v.toLowerCase().includes(q))))
}
const tally = (L, k) => { const n = new Map(); for (const x of L) for (const v of vals(x, k)) n.set(v, (n.get(v) ?? 0) + 1); return [...n].sort((a, b) => (a[0] === NONE) - (b[0] === NONE) || b[1] - a[1] || a[0].localeCompare(b[0], 'ko')) }
const say = (k, v) => (k === 's' ? v.replace(':', ': ') : v)
export function shelfView() {
  const Y = say0(), about = `<p class="lead" style="font-size:16px">${esc(Y.about)}</p>`
  if (!X.open) return `<div class="narrow">${top('따로 둔 북마크', esc(Y.sub))}<p class="note gap">${esc(Y.what)} ${num(S.D.shelf ?? 0)}개가 있어요. 다른 메뉴로 이동하면 다시 닫혀요.</p><div class="row gap">${btn('목록 열기', 'data-do="shelfopen"', { icon: 'archive' })}</div></div>`
  if (!X.shelf) return `<div class="narrow">${top('따로 둔 북마크')}${waiting('shelf')}</div>`
  const all = X.shelf; const opt = (k, l) => pick('s' + k, [['', `모든 ${l}`], ...tally(all, k).map(([v, n]) => [v, `${say(k, v)} ${n}`])], X.f[k] ?? '', l)
  const groups = new Map(); for (const [v, n] of tally(all, 's')) { if (v === NONE) continue; const [g, w] = v.split(':'); groups.set(g, [...(groups.get(g) ?? []), [v, w, n]]) }
  return `<div class="page shelf">${top('따로 둔 북마크', `모두 ${num(all.length)}개예요. 비어 있는 정보는 "모름"으로 표시했어요.`, btn('닫기', 'data-do="shelfclose"', { icon: 'x' }))}${about}
  <div class="styles">${Y.groups.filter(g => groups.has(g)).map(g => `<div><h2>${g}</h2><div class="row">${groups.get(g).map(([v, w, n]) => btn(`${w} ${n}`, `data-do="shelfpick" data-k="s" data-v="${esc(v)}"`, { on: X.f.s === v })).join('')}</div></div>`).join('')}</div>
  <div class="row filters"><div class="ask" style="flex:1 1 220px">${ic('search')}<input class="field" id="sq" type="search" placeholder="${esc(Y.find)}" aria-label="${esc(Y.find)}" autocomplete="off" value="${esc(X.f.q ?? '')}"></div>${cols().map(([k, l]) => opt(k, l)).join('')}</div><div id="shelf">${shelfList()}</div></div>`
}
export function shelfList() {
  const L = shelfRows(), n = X.f.more ?? 40, on = cols().some(([k]) => X.f[k]) || X.f.q; const often = (k, l) => { const T = tally(L, k).filter(([v]) => v !== NONE && v !== X.f[k]).slice(0, 4); return T.length ? `<li><b>${l}:</b> ${T.map(([v, c]) => `${esc(say(k, v))} ${c}`).join(', ')}</li>` : '' }
  const link = (k, v) => (v === NONE ? `<span class="none">${NONE}</span>` : `<button class="id" data-do="shelfpick" data-k="${k}" data-v="${esc(v)}">${esc(k === 's' ? v.split(':')[1] : v)}</button>`); const cell = (l, h) => `<td data-l="${l}"><span>${h}</span></td>`
  const row = x => `<tr><th scope="row">${x.c ? esc(x.c) : `<span class="none">${NONE}</span>`}</th>${cols().map(([k, l]) => cell(l, vals(x, k).map(v => link(k, v)).join(' '))).join('')}${cell('주소', x.u.length ? x.u.map((u, i) => `<a href="${esc(web(u))}" target="_blank" rel="noopener noreferrer">${esc(host(u))}${x.u.filter(y => host(y) === host(u)).length > 1 ? ` ${i + 1}` : ''}</a>`).join(' ') : `<span class="none">${esc(x.n || '없음')}</span>`)}</tr>`
  return `<div class="row"><p class="note">${num(L.length)}개</p>${on ? btn('조건 지우기', 'data-do="shelfclear"', { icon: 'x' }) : ''}</div>${on && L.length > 1 ? `<div class="lift"><h2>고른 ${num(L.length)}개에 많이 나온 것</h2><ul>${cols().map(([k, l]) => often(k, l)).join('')}</ul></div>` : ''}
  ${L.length ? `<table><thead><tr><th scope="col">${esc(say0().code)}</th>${[...cols().map(x => x[1]), '주소'].map(l => `<th scope="col">${l}</th>`).join('')}</tr></thead><tbody>${L.slice(0, n).map(row).join('')}</tbody></table>${L.length > n ? btn('더 보기', 'data-do="shelfmore"') : ''}` : '<p class="note gap">조건에 맞는 자료가 없어요.</p>'}`
}
