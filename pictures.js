// 그림 세 가지: 노트 지도, 원리와 프로젝트 표, 내 취향. 자료는 다른 화면과 같고 보여 주는 방법만 다르다.
import { S, book, esc, links, look, taste, thoughts } from './store.js'
import { apart, bundles, hit, layout, pathOf } from './core/graph.js'
import { KIND_SAY, sides } from './core/weave.js'
import { btn, head, line, md, tabs, top, wikiTabs } from './views.js'
import { tabsOf } from './notes.js'

const $ = s => document.querySelector(s)
/** 받침에 맞춰 '와'나 '과'로 잇는다 */
const both = (a, b) => `${a}${(a.charCodeAt(a.length - 1) - 0xac00) % 28 ? '과' : '와'} ${b}`
const eul = w => w + ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? '을' : '를')
const pill = k => `<span class="pill${k === '상반된 결론' ? ' warn' : ' good'}">${esc(k)}</span>`
const cut = (t, n) => (t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t)
/** 본문의 너비와, 그림 옆에 설명을 둘 자리가 있는지 */
function room() { const W = window.innerWidth, phone = W <= 820; return { phone, w: phone ? W - 36 : Math.min(1044, W - 252 - (W <= 1080 ? 64 : 96) - 16), beside: W > 1240 } }

/* 노트 지도 */
const ZOOM = 0.7 // 한 분야를 크게 볼 때는 제목 자리를 남기려고 점을 조금 줄인다
const SHOW = { '': () => true, x: e => e.cross, c: e => e.kind === '상반된 결론' }
const showing = () => SHOW[S.f.gk ?? 'x'] ?? SHOW.x
let memo = { k: '' }
function graph() {
  const T = thoughts(), L = links(), { phone, w: W, beside } = room(); const w = Math.round(beside ? W - 336 : W), h = Math.round(phone ? Math.min(w * 1.12, 460, Math.max(310, (window.innerHeight - 60) * 0.52)) : Math.max(420, Math.min(w * 0.76, 580))); const k = [w, h, T.length, T[0]?.id, L.length, L[0]?.a, S.pend.length].join(' ')
  if (memo.k !== k) memo = { k, G: layout(T, L, { w, h, max: phone ? 11 : 13 }), T: new Map(T.map(t => [t.id, t])) }
  return memo
}
const pairOf = e => e.a.id + ' ' + e.b.id
/** 선이 이보다 많으면 전체 지도에서는 분야끼리 묶어서 굵은 선 하나로 그린다. 노트나 굵은 선을 고르면 그 연결만 하나씩 그린다 */
const MANY = 400
const crowd = G => G.edges.filter(showing()).length > MANY
const inPair = e => { const p = (S.g.pair ?? '').split('|'); return p.length === 2 && ((e.a.f === p[0] && e.b.f === p[1]) || (e.a.f === p[1] && e.b.f === p[0])) }
/** 지금 하나씩 그릴 선 */
function drawn(G) {
  const on = showing(), g = S.g, one = selEdge(G), mine = e => g.sel?.n && (e.a.id === g.sel.n || e.b.id === g.sel.n)
  if (crowd(G)) return G.edges.filter(e => (g.sel ? e === one || mine(e) : on(e) && inPair(e))); return G.edges.filter(e => on(e) || e === one || mine(e)).filter(e => !g.field || e.a.f === g.field || e.b.f === g.field)
}
/** 지금 보여 줄 범위. 분야를 고르면 그 분야의 원이 가득 차게 한다 */
function frame(G) { const c = G.fields.find(x => x.f === S.g.field && x.n); if (!c) return [0, 0, G.w, G.h]; const side = Math.max(c.r * 2 + G.s * 5, 60), w = Math.max(side, side * (G.w / G.h)), h = w * (G.h / G.w); return [c.x - w / 2, c.y - h / 2 - G.s * 0.6, w, h] }
const found = () => { const q = (S.draft.gq ?? '').trim(); return q ? look(q, { limit: 60, ok: d => d.kind === '노트' }).map(h => h.doc.id) : null }
/** 크게 볼 때만 제목을 쓴다. 연결이 많은 노트부터 쓰고, 다른 제목과 겹치면 쓰지 않는다 */
function names(G, by, z, phone) {
  const fs = 12.5 / z, out = [], put = [], [vx, , vw] = frame(G); const N = G.nodes.filter(n => n.f === S.g.field)
    .sort((a, b) => b.deg - a.deg); if (N.length > 250) return '' // 점이 빽빽하면 제목이 읽히지 않아서 아래 목록에만 쓴다
  const free = b => b.x > vx && b.x + b.w < vx + vw && !put.some(p => b.x < p.x + p.w && p.x < b.x + b.w && b.y < p.y + p.h && p.y < b.y + b.h) && !G.nodes.some(m => { const r = m.r * ZOOM; return m.x + r > b.x && m.x - r < b.x + b.w && m.y + r > b.y + fs * 0.25 && m.y - r < b.y + b.h - fs * 0.25 })
  for (const n of N) {
    if (out.length >= (phone ? 14 : 30)) break; const t = cut(by.get(n.id).title, phone ? 12 : 18), w = t.length * fs * 0.88, h = fs * 1.35, r = n.r * ZOOM, e = fs * 0.3
    const b = [[n.x - w / 2, n.y + r + e], [n.x - w / 2, n.y - r - e - h], [n.x + r + e, n.y - h / 2], [n.x - r - e - w, n.y - h / 2]].map(([x, y]) => ({ x, y, w, h })).find(free); if (!b) continue
    put.push(b); out.push(`<text class="nt" x="${(b.x + w / 2).toFixed(1)}" y="${(b.y + fs).toFixed(1)}" style="font-size:${fs.toFixed(2)}px">${esc(t)}</text>`)
  }
  return out.join('')
}
export function mapSvg() {
  const { G, T: by } = graph(); const [x, y, w, h] = frame(G), z = G.w / w, many = crowd(G), g = S.g, F = found(), hits = F && new Set(F)
  const E = drawn(G), B = many && !g.field && !g.pair && !g.sel && !hits ? bundles(G, showing()) : [], top = B[0]?.n ?? 1; const live = new Set(E.flatMap(e => [e.a.id, e.b.id])); const sel = g.sel, hot = e => sel && (sel.n ? e.a.id === sel.n || e.b.id === sel.n : pairOf(e) === sel.l)
  const near = new Set(sel ? E.filter(hot).flatMap(e => [e.a.id, e.b.id]).concat(sel.n ?? []) : []); const cls = n => `d${n.deg ? '' : ' lone'}${hits ? (hits.has(n.id) ? ' got' : ' dim') : sel ? (near.has(n.id) ? ' on' : ' dim') : g.pair ? (live.has(n.id) ? ' on' : ' dim') : !many && n.deg && !live.has(n.id) ? ' off' : ''}`
  const fx = c => Math.min(G.w - 58, Math.max(58, c.x)) // 분야 이름이 그림 밖으로 잘리지 않게 한다
  const say = `노트 ${G.nodes.length}개를 분야별로 모은 지도. ${G.fields.map(c => `${c.f} ${c.n}개`).join(', ')}. ${B.length ? `선은 분야 사이의 연결을 묶은 것이다. ${B.map(b => `${both(...b.f)} ${b.n}개`).join(', ')}.` : `선 ${E.length}개는 이유를 적어 둔 연결이다.`} 같은 내용을 글로 보려면 노트 연결 탭을 연다.`
  return `<svg id="notemap" class="notemap" viewBox="${[x, y, w, h].map(v => v.toFixed(1)).join(' ')}" style="aspect-ratio:${G.w}/${G.h}" role="group" aria-label="${esc(say)}"><g>${B.map(b => { const d = pathOf(b), k = Math.sqrt(b.n / top); return `<g class="bn" role="button" tabindex="0" data-do="gpair" data-v="${b.f.join('|')}" aria-label="${eul(both(...b.f))} 이은 연결 ${b.n}개 보기"><path class="wide" d="${d}"/><path class="b" d="${d}" style="stroke-width:${(1 + 8 * k).toFixed(1)}px;stroke-opacity:${(0.18 + 0.32 * k).toFixed(2)}"/></g>` }).join('')}${E.map(e => `<path class="e ${e.kind === '상반된 결론' ? 'c' : e.cross ? 'x' : 'n'}${sel ? (hot(e) ? ' on' : ' dim') : hits ? ' dim' : ''}" d="${pathOf(e)}" data-e="${e.i}"/>`).join('')}</g><g>${G.nodes.map(n => `<circle class="${cls(n)}" cx="${n.x.toFixed(1)}" cy="${n.y.toFixed(1)}" r="${(n.r * (g.field ? ZOOM : 1) * (hits?.has(n.id) || sel?.n === n.id ? 1.35 : 1)).toFixed(2)}" data-n="${n.i}"/>`).join('')}</g>${g.field ? names(G, by, z, room().phone) : G.fields.map(c => `<g class="fl" role="button" tabindex="0" data-do="gfield" data-v="${c.f}" aria-label="${c.f} 분야만 크게 보기"><rect x="${(fx(c) - 52).toFixed(1)}" y="${(c.y - c.r - 32).toFixed(1)}" width="104" height="32"/><text x="${fx(c).toFixed(1)}" y="${(c.y - c.r - 10).toFixed(1)}">${c.f} <tspan>${c.n}</tspan></text></g>`).join('')}</svg>`
}
const selEdge = G => (S.g.sel?.l ? G.edges.find(e => pairOf(e) === S.g.sel.l) : null)
function mapSide() {
  const { G, T: by } = graph(); const sel = S.g.sel, t = id => by.get(id); const shut = `<button class="id" data-do="gclose">선택 해제</button>`
  const e = selEdge(G); if (e) { const l = e.l, n = S.g.near.length; return `<div class="meta">${pill(l.kind)}<span>${e.cross ? both(e.a.f, e.b.f) : `${e.a.f} 분야 안`}</span>${shut}</div>${[l.a, l.b].map(id => `<button class="to" data-do="gnode" data-v="${id}">${esc(t(id).title)}</button>`).join('')}<p>${esc(sides(l.why, l))}</p><p class="so">${esc(sides(l.so, l, '', { so: true }))}</p><div class="row">${btn('할 일에 추가', `data-do="keepso" data-v="${l.a} ${l.b}"`)}${n > 1 ? btn(`겹친 선 ${n}개 중 ${S.g.at + 1}번째, 다음`, 'data-do="gnext"') : ''}</div>` }
  if (sel?.n && t(sel.n)) { const x = t(sel.n), E = G.edges.filter(k => k.a.id === x.id || k.b.id === x.id); return `<div class="meta">${x.fields.map(f => `<span class="pill">${esc(f)}</span>`).join('')}${shut}</div><h2>${esc(x.title)}</h2><p>${esc(x.line)}</p><div class="row">${btn('노트 열기', `data-go="${x.id}"`, { main: true })}</div>${E.length ? `<h3>연결된 노트 ${E.length}개</h3>${E.map(k => `<button class="to sm" data-do="glink" data-v="${pairOf(k)}">${esc(t(k.a.id === x.id ? k.b.id : k.a.id).title)}<small>${esc(k.kind)}</small></button>`).join('')}` : '<p class="note">아직 연결된 노트가 없어요.</p>'}` }
  const F = found(); if (F) return F.length ? `<h3>찾은 노트 ${F.length}개</h3>${F.slice(0, 8).map(id => t(id)).filter(Boolean).map(x => `<button class="to sm" data-do="gnode" data-v="${x.id}">${esc(x.title)}</button>`).join('')}${F.length > 8 ? '<p class="note">지도에서 색이 진한 점이 찾은 노트예요.</p>' : ''}` : '<p class="note">찾은 노트가 없어요. 다른 단어로 찾아보세요.</p>'
  const f = S.g.field; if (f) { const N = G.nodes.filter(n => n.f === f).sort((a, b) => b.deg - a.deg); return `<h3>${f} 노트 ${N.length}개</h3>${N.slice(0, 8).map(n => `<button class="to sm" data-do="gnode" data-v="${n.id}">${esc(t(n.id).title)}${n.deg ? `<small>연결 ${n.deg}개</small>` : ''}</button>`).join('')}${N.length > 8 ? `<div class="row">${btn('노트 목록에서 모두 보기', `data-do="glist" data-v="${f}"`)}</div>` : ''}${crowd(G) ? '<p class="note">점을 누르면 그 노트의 연결이 선으로 나와요.</p>' : ''}` }
  const big = crowd(G); if (S.g.pair) { const E = drawn(G).sort((a, b) => (b.kind === '상반된 결론') - (a.kind === '상반된 결론') || b.a.deg + b.b.deg - a.a.deg - a.b.deg), at = (S.g.skip ?? 0) % Math.max(1, E.length); return `<h3>${eul(both(...S.g.pair.split('|')))} 이은 연결 ${E.length}개</h3>${E.slice(at, at + 6).map(k => `<button class="to sm" data-do="glink" data-v="${pairOf(k)}">${esc(t(k.a.id).title)}<small>↔ ${esc(t(k.b.id).title)}</small></button>`).join('')}${E.length > 6 ? `<div class="row">${btn('다른 연결 보기', 'data-do="gmore"')}</div>` : ''}` }
  const lone = G.nodes.filter(n => !n.deg).length, many = [...G.nodes].sort((a, b) => b.deg - a.deg).slice(0, 3).filter(n => n.deg > 1), no = apart(G)
  if (big) { const B = bundles(G, showing()), inner = S.f.gk === '' ? G.edges.filter(e => !e.cross).length : 0; return `<h3>보는 방법</h3><p class="note">연결이 많아서 분야끼리 묶어서 그렸어요. 선이 굵을수록 연결이 많아요. 굵은 선을 누르면 그 연결만, 분야를 누르면 그 분야만 크게 보여요.${inner ? ` 같은 분야 안의 연결 ${inner.toLocaleString('ko')}개는 노트를 고르면 나와요.` : ''}</p><h3>분야 사이의 연결</h3>${B.slice(0, 5).map(b => `<button class="to sm" data-do="gpair" data-v="${b.f.join('|')}">${both(...b.f)}<small>${b.n}개</small></button>`).join('')}${many1(G, t)}` }
  return `<h3>보는 방법</h3><ul class="legend"><li><i class="k x"></i>다른 분야끼리 이은 연결</li><li><i class="k n"></i>같은 분야 안의 연결</li><li><i class="k c"></i>결론이 서로 반대인 연결</li><li><i class="k o"></i>연결이 많을수록 큰 점</li>${lone ? `<li><i class="k l"></i>아직 연결이 없는 노트 ${lone}개</li>` : ''}</ul><p class="note">선이나 점을 누르면 이유와 해 볼 만한 일이 나와요. 분야 이름을 누르면 그 분야만 크게 보여요.</p>${many.length ? `<h3>연결이 가장 많은 노트</h3>${many.map(n => `<button class="to sm" data-do="gnode" data-v="${n.id}">${esc(t(n.id).title)}<small>연결 ${n.deg}개</small></button>`).join('')}` : ''}${no.length ? `<h3>아직 연결이 없는 분야</h3><p class="note">${no.slice(0, 4).map(p => both(...p)).join(', ')}</p>` : ''}`
}
const many1 = (G, t) => `<h3>연결이 가장 많은 노트</h3>${[...G.nodes].sort((a, b) => b.deg - a.deg).slice(0, 3).map(n => `<button class="to sm" data-do="gnode" data-v="${n.id}">${esc(t(n.id).title)}<small>연결 ${n.deg}개</small></button>`).join('')}`
export function graphView() {
  const L = links(), by = graph().G.edges
  return `<div class="page">${top('노트', '노트를 분야별로 모으고, 이유를 적어 둔 연결만 선으로 그렸어요.')}${tabsOf('graph')}<div class="mapwrap"><div><div class="mapbar">${tabs([['', `전체 ${L.length.toLocaleString('ko')}`], ['x', `다른 분야끼리 ${by.filter(SHOW.x).length.toLocaleString('ko')}`], ['c', `상반된 결론 ${by.filter(SHOW.c).length.toLocaleString('ko')}`]], S.f.gk ?? 'x', 'gk')}<input class="field" id="gq" type="search" placeholder="지도에서 노트 찾기" aria-label="지도에서 노트 찾기" autocomplete="off"></div><div class="mapbox"><div id="mapsvg">${mapSvg()}</div><div class="mapback" id="mapback"${S.g.field || S.g.pair ? '' : ' hidden'}>${btn('전체 지도 보기', 'data-do="gfield" data-v=""')}</div><p id="maptip" hidden></p></div></div><aside id="mapside" class="mapside${S.g.sel ? ' on' : ''}" aria-live="polite">${mapSide()}</aside></div></div>`
}
/** 지도와 설명만 다시 그린다. 검색 칸과 스크롤 위치는 그대로 둔다 */
export function redrawMap() { const m = $('#mapsvg'); if (!m) return; m.innerHTML = mapSvg(); const s = $('#mapside'); s.innerHTML = mapSide(); s.classList.toggle('on', !!S.g.sel); s.scrollTop = 0; $('#mapback').hidden = !S.g.field && !S.g.pair; $('#maptip').hidden = true; if ((S.g.sel || S.g.pair) && room().phone) m.scrollIntoView?.({ block: 'start', behavior: 'smooth' }) }
const spot = ev => { const r = $('#notemap').getBoundingClientRect(), [x, y, w] = frame(graph().G), k = w / (r.width || 1); return { x: x + (ev.clientX - r.left) * k, y: y + (ev.clientY - r.top) * k, k } }
const reach = ev => { const { x, y, k } = spot(ev), touch = ev.pointerType ? ev.pointerType !== 'mouse' : !!window.matchMedia?.('(pointer: coarse)').matches, on = showing(), f = S.g.field, D = new Set(drawn(graph().G)); return hit(graph().G, x, y, { slack: (touch ? 20 : 10) * k, show: crowd(graph().G) ? e => D.has(e) : e => on(e) && (!f || e.a.f === f || e.b.f === f) }) }
/** 전체 지도에서 점이 너무 작으면, 누른 곳의 분야를 먼저 크게 보여 준다 */
export function tapMap(ev) { const { G } = graph(); if (G.s < 5 && !S.g.field && !S.g.pair) { const p = spot(ev), c = G.fields.find(c => c.n && Math.hypot(c.x - p.x, c.y - p.y) <= c.r + 8); if (c) return zoomTo(c.f) } const h = reach(ev); S.g.near = h.edges.map(pairOf); S.g.at = 0; S.g.sel = h.node ? { n: h.node.id } : h.edges.length ? { l: S.g.near[0] } : null; redrawMap() }
let last = ''
/** 마우스를 올리면 그 노트의 제목을 보여 준다 */
export function overMap(ev) {
  const tip = $('#maptip'), svg = $('#notemap'); if (!tip || !svg || ev.pointerType !== 'mouse') return; const on = svg.contains(ev.target), h = on ? reach(ev) : { node: null, edges: [] }, by = graph().T; const k = h.node ? 'n' + h.node.i : h.edges[0] ? 'e' + h.edges[0].i : ''
  if (k !== last) { last = k; svg.querySelectorAll('.hot').forEach(x => x.classList.remove('hot')); if (k) svg.querySelector(`[data-${k[0]}="${k.slice(1)}"]`)?.classList.add('hot'); svg.style.cursor = k ? 'pointer' : ''; tip.textContent = h.node ? by.get(h.node.id).title : h.edges[0] ? `${cut(by.get(h.edges[0].a.id).title, 26)} ↔ ${cut(by.get(h.edges[0].b.id).title, 26)}` : ''; tip.hidden = !k }
  if (k) { const r = tip.parentElement.getBoundingClientRect(), x = ev.clientX - r.left, right = x > r.width / 2; tip.style.cssText = `top:${Math.round(ev.clientY - r.top + 16)}px;${right ? `right:${Math.round(r.width - x)}px` : `left:${Math.round(x)}px`}` }
}
/** 분야를 크게 보거나 전체로 돌아간다. 움직임을 줄이도록 설정한 기기에서는 바로 바꾼다 */
export function zoomTo(f) {
  const { G } = graph(), a = frame(G); S.g.field = f; S.g.sel = null; S.g.pair = ''; const b = frame(G); redrawMap(); const el = $('#notemap'); if (!el || !window.matchMedia || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const t0 = performance.now(), step = t => { const k = Math.min(1, (t - t0) / 240), v = 1 - (1 - k) ** 3; if (!el.isConnected) return; el.setAttribute('viewBox', a.map((x, i) => (x + (b[i] - x) * v).toFixed(1)).join(' ')); if (k < 1) requestAnimationFrame(step) }; requestAnimationFrame(step)
}

/* 원리와 프로젝트 표 */
const recs = (slug, b) => S.L.filter(e => e.book === b && (e.p ?? []).includes(slug))
export function useTable() {
  const n = new Map(); for (const e of S.L) for (const p of e.p ?? []) { const k = p + '|' + e.book; n.set(k, (n.get(k) ?? 0) + 1) }
  const B = S.D.books.filter(b => !b.own), P = [...S.D.principles], of = (p, b) => n.get(p.slug + '|' + b.id) ?? 0; const wide = p => B.filter(b => of(p, b)).length, many = b => P.filter(p => of(p, b)).length
  return { of, B: B.sort((a, b) => many(b) - many(a) || a.name.localeCompare(b.name, 'ko')), P: P.sort((a, b) => wide(b) - wide(a) || a.title.localeCompare(b.title, 'ko')), wide }
}
export function useView() {
  const { of, B, P, wide } = useTable(); const cur = S.f.use ?? ''; const cell = (p, b) => { const c = of(p, b), v = p.slug + '|' + b.id; return `<td><button data-do="use" data-v="${v}" aria-pressed="${cur === v}" aria-label="${esc(p.title)}, ${esc(b.name)}, ${c ? `기록 ${c}개` : '아직 써 보지 않음'}"${c ? ` class="has" style="--n:${Math.min(100, 30 + c * 22)}%"` : ''}>${c || ''}</button></td>` }
  const all = P.length * B.length, used = P.reduce((s, p) => s + wide(p), 0)
  return `<div class="page">${top('위키', `원리 ${P.length}개를 프로젝트 ${B.length}개 중 어디에 썼는지 보여 줘요. 빈칸 ${all - used}개는 아직 써 보지 않은 조합이에요.`, btn('빈칸 하나 뽑기', 'data-do="useblank"', { icon: 'shuffle' }))}${wikiTabs('use')}<div class="scrollx"><table class="grid use"><thead><tr><th scope="col">원리</th>${B.map(b => `<th scope="col"><button data-go="b-${b.id}"><span>${esc(b.name)}</span></button></th>`).join('')}</tr></thead><tbody>${P.map(p => `<tr><th scope="row"><button data-go="p-${p.slug}">${esc(p.title)}</button></th>${B.map(b => cell(p, b)).join('')}</tr>`).join('')}</tbody></table></div>${useOpen()}</div>`
}
function useOpen() {
  const [slug, id] = (S.f.use ?? '').split('|'), p = S.P.get(slug); if (!p || !id) return ''; const L = recs(slug, id), A = S.ai.use?.k === S.f.use ? S.ai.use : null
  return `<div class="lift on sheet" id="use"><div class="row"><h2>${esc(p.title)}: ${esc(book(id).name)}</h2><button class="id" data-do="use" data-v="${esc(S.f.use)}">닫기</button></div>${L.length ? L.map(e => line(e, { b: false })).join('') : `<p>아직 이 프로젝트에 써 보지 않은 원리예요.</p><p class="note" style="margin-top:6px">${esc(p.line)}</p>${A ? `<div class="prose" id="use-say" style="margin-top:12px">${A.text ? md(A.text) : '<p class="note">프로젝트 기록을 읽고 있어요.</p>'}</div>` : ''}<div class="row" style="margin-top:12px">${A && !A.failed ? '' : btn('Claude에게 적용 방법 물어보기', 'data-do="useask"', { icon: 'sparkles' })}${A?.done ? btn('인사이트로 저장', 'data-do="usekeep"') : ''}${btn('원리 보기', `data-go="p-${slug}"`)}</div>`}</div>`
}

/* 내 취향 */
const lean = t => { const k = Math.abs(t.v - 50) / 50, right = t.v >= 50, [a, b] = t.short ?? [t.a, t.b]; return { k, long: right ? t.b : t.a, short: right ? b : a, say: k >= 0.6 ? '뚜렷하게 선호해요' : k >= 0.2 ? '조금 더 선호해요' : '' } }
function wrap(t, n) { const out = ['']; for (const w of t.split(' ')) { const l = out.at(-1); if (l && (l + ' ' + w).length > n) out.push(w); else out[out.length - 1] = l ? l + ' ' + w : w } return out }
/** 값이 가운데(50)에서 멀수록 긴 조각으로 그린다. 이름은 내가 고른 쪽의 이름이다 */
export function rose(now = {}) {
  const T = taste().map(t => (now[t.name] != null ? { ...t, v: now[t.name], sure: true } : t)); const { phone, w: W, beside } = room(); const w = Math.round(Math.min(620, beside ? W - 372 : W)), small = w < 480, R = Math.round(small ? w * 0.285 : Math.min(172, w * 0.3)), fs = small ? 12.5 : 14.5, pad = fs * 3.4, h = Math.round(2 * R + pad * 2), cx = w / 2, cy = h / 2, r0 = R * 0.1, A = (2 * Math.PI) / T.length, cur = pickedTaste(T)
  const at = (r, a) => `${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`; const wedge = (r, a, d, i = r0) => `M${at(i, a - d)}L${at(r, a - d)}A${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${at(r, a + d)}L${at(i, a + d)}A${i.toFixed(1)} ${i.toFixed(1)} 0 0 0 ${at(i, a - d)}Z`
  const say = T.map(t => `${t.name}: ${lean(t).long}`).join(', ')
  return `<svg class="rose" viewBox="0 0 ${w} ${h}" style="aspect-ratio:${w}/${h};max-width:${w}px" role="group" aria-label="${esc('내 취향 그림. ' + say)}">${[1, 0.55].map(k => `<circle class="ring" cx="${cx}" cy="${cy}" r="${(r0 + (R - r0) * k).toFixed(1)}"/>`).join('')}${T.map((t, i) => {
    const a = -Math.PI / 2 + i * A, l = lean(t), c = Math.cos(a), s = Math.sin(a), L = wrap(l.short, small ? 6 : 10), x = cx + (R + 12) * c, y = cy + (R + 12) * s, lh = fs * 1.3, H = L.length * lh; const y0 = Math.abs(c) < 0.2 ? (s < 0 ? y - H + lh * 0.75 : y + lh * 0.75) : y - H / 2 + lh * 0.75
    return `<g class="pt${t.sure ? ' sure' : ''}${t.name === cur.name ? ' on' : ''}" role="button" tabindex="0" data-do="tpick" data-v="${esc(t.name)}" aria-pressed="${t.name === cur.name}" aria-label="${esc(`${t.name}: ${l.long}`)}"><path class="area" d="${wedge(R + pad, a, A / 2, 1)}"/><path class="leaf" d="${wedge(r0 + (R - r0) * Math.max(0.05, l.k), a, A * 0.4)}"/><text font-size="${fs}" text-anchor="${Math.abs(c) < 0.2 ? 'middle' : c > 0 ? 'start' : 'end'}">${L.map((v, j) => `<tspan x="${x.toFixed(1)}" y="${(y0 + j * lh).toFixed(1)}">${esc(v)}</tspan>`).join('')}</text></g>`
  }).join('')}</svg>`
}
const pickedTaste = (T = taste()) => T.find(t => t.name === S.f.tt) ?? T[0]
export function tastePanel() {
  const t = pickedTaste(); if (!t) return ''; const l = lean(t), i = taste().findIndex(x => x.name === t.name) + 1
  return `<div class="knob"><div><b>${esc(t.name)}</b><span class="pill${t.sure ? ' good' : ''}">${t.sure ? '직접 설정' : '추정'}</span></div><p id="taste-say" style="margin:8px 0 4px">${esc(tasteSay(t))}</p><input type="range" min="0" max="100" value="${t.v}" id="t-now" data-taste="${esc(t.name)}" aria-label="${esc(t.name)}" style="margin-top:6px"><div class="ends"><span>${esc(t.a)}</span><span>${esc(t.b)}</span></div>${t.ids.length ? `<p class="more">근거: ${t.ids.map(id => (S.E.has(id) ? `<button class="id" data-go="e-${id}">${id}</button>` : esc(id))).join(', ')}</p>` : ''}</div>`
}
export const tasteSay = t => { const l = lean(t); return l.say ? `"${l.long}" 쪽을 ${l.say}.` : '어느 쪽도 뚜렷하게 선호하지 않아요.' }
export const tasteView = () => `<div class="page">${top('위키', '지금까지의 선택을 보고 추정한 내 취향이에요. 조각을 누르면 근거를 보고 값을 고칠 수 있어요.')}${wikiTabs('taste')}<div class="mapwrap taste"><div id="rose">${rose()}</div><aside class="mapside"><div class="lift" id="tpanel">${tastePanel()}</div><p class="note" style="margin-top:14px">조각이 길수록 그쪽을 더 뚜렷하게 선호해요. 연한 조각은 추정한 값이고, 진한 조각은 직접 설정한 값이에요.</p></aside></div></div>`
