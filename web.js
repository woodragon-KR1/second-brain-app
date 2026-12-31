// 홈 화면에 추가한 앱: 이 기기에 넣은 키로 노트를 받아 오고, 메모를 깃허브에 저장한다. claude.ai 안의 페이지에서는 쓰지 않는다.
import { hub, isKey } from './core/hub.js'
const tag = () => document.querySelector('meta[name="sb-web"]')
export const isWeb = () => !!tag()
const FRESH = () => ({ set: new Map(), del: new Set() })
export const SAY = { offline: '인터넷이 끊겨서 이 기기에 저장했어요. 연결되면 깃허브로 보낼게요.', login: '깃허브 키가 끝나서 이 기기에 저장했어요. 새 키를 넣으면 깃허브로 보낼게요.', setup: '이 키로는 저장할 수 없어서 이 기기에 두었어요. 키의 권한을 확인해 주세요.', full: '정리하지 않은 메모가 너무 많아서 이 기기에 두었어요. Claude에게 정리를 요청해 주세요.', busy: '깃허브가 잠시 막아서 이 기기에 저장했어요. 나중에 다시 보낼게요.', unavailable: '깃허브에 저장하지 못해서 이 기기에 두었어요. 잠시 뒤에 다시 보낼게요.' }
const BAD = { offline: '인터넷에 연결되지 않아서 확인하지 못했어요.', login: '깃허브가 이 키를 받지 않아요. 키를 다시 복사해서 넣어 주세요.', setup: '이 키로 노트가 있는 저장소를 열 수 없어요. 저장소 선택과 Contents 권한을 확인해 주세요.', busy: '깃허브가 잠시 요청을 막고 있어요. 조금 뒤에 다시 해 주세요.', none: '이 키로 열리는 저장소에서 노트를 찾지 못했어요. 키를 만들 때 고른 저장소와 Contents 권한을 확인해 주세요.', key: '깃허브 키가 아니에요. github_pat_으로 시작하는 글자를 모두 복사해 주세요.' }
export const bad = x => BAD[x?.code] ?? '깃허브에 연결하지 못했어요. 조금 뒤에 다시 해 주세요.'

/* 키와 받은 노트는 이 기기에만 둔다 */
const KEY = 'sb.key', BOX = 'sb-data'
export const saved = () => { try { const k = JSON.parse(localStorage.getItem(KEY)); return k?.key && k.repo ? k : null } catch { return null } }
const box = async () => { try { return await caches.open(BOX) } catch { return null } }, name = (sha, f) => `${location.origin}/sb-data/${sha}/${f}`
const kept = async (sha, f) => { const r = await (await box())?.match(name(sha, f)).catch(() => null); return r ? r.text() : null }
const keep = async (sha, f, text) => { try { await (await box())?.put(name(sha, f), new Response(text, { headers: { 'content-type': 'application/json' } })) } catch (x) { console.warn('기기에 남기지 못함', x?.message) } }
const FIRST = ['main.json', 'ledger.json', 'refs.json', 'thoughts.json']

/** 키를 확인하고 이 기기에 저장한다. 노트가 든 저장소는 스스로 찾는다 */
export async function link(key, repo = '') {
  key = key.trim(); if (!isKey(key)) throw { code: 'key' }; const all = await hub({ key }).mine(); const near = repo ? [repo] : all; let found = '', last = null
  for (const r of near.slice(0, 40)) { try { await hub({ key, repo: r }).head(); found = r; break } catch (x) { last = x; if (x.code !== 'setup') throw x } }
  if (!found) throw all.length || repo ? { code: 'none' } : last ?? { code: 'setup' }; if (saved()?.repo !== found) localStorage.removeItem('sb.head'); localStorage.setItem(KEY, JSON.stringify({ key, repo: found, at: new Date().toISOString(), wide: all.filter(r => r !== found).length })); return saved()
}
/** 이 기기에 저장한 키, 노트, 적던 글을 모두 지운다 */
export async function forget() { for (const k of Object.keys(localStorage)) if (k.startsWith('sb.')) localStorage.removeItem(k); try { await caches.delete(BOX) } catch {} }

/** 노트를 연다. 이 기기에 받아 둔 것이 있으면 먼저 보여 준다 */
export async function open() {
  const k = saved(); if (!k) throw { code: 'key' }; const h = hub(k), at = localStorage.getItem('sb.head'); if (at) { const L = await Promise.all(FIRST.map(f => kept(at, f))); if (L.every(Boolean)) return L.map(t => JSON.parse(t)) }
  return (await take(h, await h.head())).map(t => JSON.parse(t))
}
async function take(h, sha) {
  const L = await Promise.all(FIRST.map(async f => (await kept(sha, f)) ?? h.file(f, sha))); await Promise.all(FIRST.map((f, i) => keep(sha, f, L[i]))); localStorage.setItem('sb.head', sha)
  try { const b = await box(); for (const q of (await b?.keys()) ?? []) if (!q.url.includes(`/${sha}/`)) await b.delete(q) } catch {} return L
}
/** 메뉴를 열 때만 읽는 자료. 따로 둔 목록은 기기에 남기지 않는다 */
export async function file(f) { const sha = localStorage.getItem('sb.head'), was = await kept(sha, f); if (was) return JSON.parse(was); const t = await hub(saved()).file(f, sha); if (f !== 'shelf.json') await keep(sha, f, t); return JSON.parse(t) }

/** 저장소가 깃허브에서 쓰는 공간(KB) */
export const size = () => hub(saved()).size()
/** 초안 파일처럼 글자 그대로 쓰는 자료 */
export async function text(f) { const sha = localStorage.getItem('sb.head'), was = await kept(sha, f); if (was != null) return was; const t = await hub(saved()).file(f, sha); await keep(sha, f, t); return t }

/** 화면이 쓰는 저장 공간과 같은 모양으로 감싼다. 짧은 시간에 여러 번 저장하면 한 번에 보낸다 */
export function webDb({ onCode = () => {} } = {}) {
  const h = hub(saved()); let rows = [], bag = FRESH(), wait = [], timer = 0, line = Promise.resolve(); const subs = []; const docs = () => ({ docs: rows.map(e => ({ id: e.id, exists: true, data: () => e })) }), tell = () => subs.forEach(f => f(docs()))
  const run = body => (line = line.then(async () => { try { rows = await h.events(body); onCode(''); return null } catch (x) { onCode(SAY[x.code] ? x.code : 'unavailable'); return x } }))
  const send = async () => { const b = bag, w = wait; bag = FRESH(); wait = []; const x = await run({ set: [...b.set.values()], del: [...b.del] }); for (const [ok, no] of w) x ? no(x) : ok(); if (!x) tell() }
  const later = () => new Promise((ok, no) => { wait.push([ok, no]); clearTimeout(timer); timer = setTimeout(send, 250) })
  const pull = async () => { const x = await run(null); if (!x) tell(); return x }
  return {
    pull,
    /** 새로 정리한 노트가 있으면 받아 두고 true를 돌려준다. 화면은 다시 열 때 바뀐다 */
    async fresh() { try { const sha = await h.head(); if (sha === localStorage.getItem('sb.head')) return false; await take(h, sha); return true } catch { return false } },
    doc: p => { const [c, id] = p.split('/'); const no = async () => { throw { code: 'unavailable' } }; return c !== 'events' ? { get: no, set: no, delete: no } : { set: d => { bag.del.delete(id); bag.set.set(id, d); return later() }, delete: () => { bag.set.delete(id); bag.del.add(id); return later() }, get: async () => ({ exists: rows.some(e => e.id === id), data: () => rows.find(e => e.id === id) }) } },
    collection: c => { const on = async (cb, bad) => { if (c !== 'events') return () => {}; subs.push(cb); const x = await pull(); if (x) bad?.(x); return () => {} }; return { onSnapshot: on, where: () => ({ onSnapshot: on }) } }
  }
}

/** 앱을 다시 볼 때마다 새 메모, 새 노트, 새 버전을 확인한다 */
export function watch({ db, onNew, onBack }) {
  const mine = tag().content; let at = Date.now(); const look = async () => { if (await db.fresh()) return onNew('notes'); try { const r = await fetch('./version.json', { cache: 'no-store' }); if (r.ok && (await r.json()).v !== mine) onNew('app') } catch {} }
  const back = () => { if (document.visibilityState !== 'visible' || Date.now() - at < 20000) return; at = Date.now(); look(); onBack() }
  document.addEventListener('visibilitychange', back); window.addEventListener('online', () => onBack()); setInterval(() => { at = 0; back() }, 3 * 60000); setTimeout(look, 1500); return db
}
/** 설치 버튼을 누를 수 있게 되면 알려 준다 */
export function installer(ready) {
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); ready({ request: async () => { e.prompt(); const r = await e.userChoice.catch(() => null); if (r?.outcome === 'accepted') ready(null) } }) }); window.addEventListener('appinstalled', () => ready(null))
}
/** 예시 화면에서 &lots=2400을 붙이면 노트를 그만큼 늘려서, 노트가 많을 때의 화면을 본다 */
export function lots(notes) {
  const n = Math.min(5000, +new URLSearchParams(location.search).get('lots') || 0); if (!n) return notes; let s = 11; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, F = ['공학', '공학', '공학', '예술', '예술', '사회', '사회', '자연과학', '인문'], KIND = ['같은 패턴', '이어지는 내용', '다른 접근', '같은 패턴', '상반된 결론'], T = notes.thoughts
  const more = Array.from({ length: n }, (_, i) => ({ ...T[i % T.length], id: 'h-' + (i + 60466176).toString(36).slice(-5), fields: [F[Math.floor(R() * F.length)]] })), links = Array.from({ length: Math.round(n * 1.6) }, () => ({ a: more[Math.floor(R() * n)].id, b: more[Math.floor(R() ** 2 * n)].id, kind: KIND[Math.floor(R() ** 1.6 * KIND.length)], why: '두 노트가 같은 방법을 쓴다.', so: '함께 시험해 본다.' })).filter(l => l.a !== l.b)
  return { ...notes, thoughts: more, links }
}
/** 주소 끝에 ?demo를 붙이면 키 없이 지어낸 예시 자료로 연다. 고친 화면을 확인할 때 쓴다. 이 기기에 저장한 키와 메모는 읽지도 바꾸지도 않는다. ?demo=1.2처럼 적으면 그만큼 크게, &dark를 붙이면 어두운 화면으로 보여 준다 */
export function demo() {
  const q = new URLSearchParams(location.search); if (!q.has('demo')) return false; const box = new Map(), z = +q.get('demo'); if (z >= 1 && z <= 2) document.documentElement.style.zoom = z; if (q.has('dark')) document.documentElement.dataset.theme = 'dark'
  Object.defineProperty(window, 'localStorage', { configurable: true, value: { getItem: k => box.get(k) ?? null, setItem: (k, v) => void box.set(k, String(v)), removeItem: k => void box.delete(k) } }); return true
}
/** 다른 앱에서 공유한 글과 주소를 새 기록 칸에 넣는다. 읽은 뒤에는 주소에서 지운다 */
export function shared() {
  const q = new URLSearchParams(location.search); const get = k => (q.get(k) ?? '').trim(); const text = [get('title'), get('text'), get('url')].filter((x, i, l) => x && !l.slice(0, i).some(y => y.includes(x))).join('\n'); const fresh = q.has('new')
  if (location.search) try { history.replaceState(null, '', location.pathname + location.hash) } catch {} return text || fresh ? { text: text.slice(0, 4000), fresh: true } : null
}
export const serve = () => navigator.serviceWorker?.register('./sw.js').catch(x => console.warn('오프라인 준비를 못 함', x?.message))
