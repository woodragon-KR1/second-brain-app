// 북마크 화면: 주제별 북마크 목록. 자료는 메뉴를 열 때만 읽는다. 따로 둔 북마크는 shelf.js에 있다.
import { S, day, esc, ic, pending, thoughts } from './store.js'
import { btn, pick, refTabs, top } from './views.js'

export const X = { marks: null, shelf: null, busy: '', err: '', open: false, f: {} }
export const web = u => (/^https?:\/\/[^\s"'<>]+$/.test(u) ? u : ''); export const host = u => u.replace(/^https?:\/\/(www\.|m\.)?/, '').split('/')[0]
const num = n => n.toLocaleString('ko')

/** 자료를 한 번만 읽는다. 읽는 동안과 실패했을 때는 화면에 이유를 보여 준다 */
export async function need(k, get, done) {
  if (X[k] || X.busy) return; X.busy = k; X.err = ''; done()
  try { const L = await get(k === 'marks' ? 'bookmarks.json' : 'shelf.json'); X[k] = k === 'marks' ? L.sort((a, b) => b.d.localeCompare(a.d)) : L } catch (x) { console.warn('북마크를 읽지 못함', x?.message); X.err = k }
  X.busy = ''; done()
}
export const waiting = k => (X.err === k ? `<p class="note gap">목록을 불러오지 못했어요. 페이지를 새로 열어 주세요.</p>` : '<p class="note gap">목록을 불러오고 있어요.</p>')

/* 주제별 북마크 */
export function marksView() {
  const g = S.f.mg ?? '', L = X.marks ?? []; const n = new Map(); for (const x of L) n.set(x.g, (n.get(x.g) ?? 0) + 1)
  return `<div class="narrow">${top('레퍼런스', '크롬에서 가져온 북마크예요. 제목을 보고 주제별로 나눴고, 본문까지 읽은 것은 노트로 정리했어요.')}${refTabs('marks')}<div class="row filters"><div class="ask" style="flex:1 1 260px">${ic('search')}<input class="field" id="mq" type="search" placeholder="제목이나 사이트로 검색" aria-label="북마크 검색" autocomplete="off"></div>${pick('mg', [['', '모든 주제'], ...[...n].sort((a, b) => b[1] - a[1]).map(([k, c]) => [k, `${k} ${num(c)}`])], g, '주제')}</div><div id="marks">${marksList()}</div></div>`
}
export function marksList() {
  if (!X.marks) return waiting('marks'); const words = (S.draft.mq ?? '').toLowerCase().split(/\s+/).filter(Boolean), g = S.f.mg ?? '', n = S.f.more ?? 40
  const L = X.marks.filter(x => (!g || x.g === g) && words.every(w => (x.t + ' ' + host(x.u) + ' ' + x.g).toLowerCase().includes(w))); const read = new Map(thoughts().filter(t => t.url).flatMap(t => [[t.url, t.id], ...(t.also ?? []).map(x => [x.u, t.id])])), asked = new Set(pending('capture').map(e => e.link))
  const row = x => `<div><b><a href="${esc(web(x.u))}" target="_blank" rel="noopener noreferrer" style="color:inherit;text-decoration:none">${esc(x.t)}</a></b><div class="meta">${g ? '' : `<span class="pill">${esc(x.g)}</span>`}<span>${esc(host(x.u))}</span>${x.d ? `<span>${day(x.d)}</span>` : ''}${read.has(x.u) ? `<button class="id" data-go="${esc(read.get(x.u))}">정리한 노트 보기</button>` : asked.has(x.u) ? '<span>다음 정리 때 읽어요</span>' : `<button class="id" data-do="markread" data-v="${esc(x.u)}">읽고 정리하기</button>`}</div></div>`
  return `<p class="note">${num(L.length)}개</p>${L.length ? `<div class="list">${L.slice(0, n).map(row).join('')}</div>${L.length > n ? btn('더 보기', 'data-do="more"') : ''}` : '<p class="note gap">조건에 맞는 북마크가 없어요.</p>'}`
}
