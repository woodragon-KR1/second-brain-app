// 깃허브에서 노트를 받고 메모를 저장한다. 앱이 깃허브에 바로 요청하고, 중간에 다른 서버는 없다.
export const FILE = 'inbox/app.jsonl', DATA = 'app-data'
const ID = /^[\w-]{6,40}$/, MAX = 900 * 1024, ONE = 200 * 1024, API = 'https://api.github.com'
const enc = new TextEncoder(), dec = new TextDecoder(), bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0))
const lines = t => t.split('\n').filter(l => l.startsWith('{')).map(l => { try { return JSON.parse(l) } catch { return null } }).filter(e => e && ID.test(e.id ?? ''))
export const isKey = k => /^(github_pat_|ghp_)\w{20,300}$/.test(k)

export function change(rows, { set = [], del = [] }) { const m = new Map(rows.map(e => [e.id, e])); for (const e of set) m.set(e.id, e); for (const id of del) m.delete(id); return [...m.values()] }
export function badChange(b) {
  if (!b || typeof b !== 'object' || !Array.isArray(b.set) || !Array.isArray(b.del) || b.set.length + b.del.length > 500) return true
  return b.del.some(id => !ID.test(String(id))) || b.set.some(e => !e || typeof e !== 'object' || !ID.test(String(e.id ?? '')) || typeof e.type !== 'string' || JSON.stringify(e).length > ONE)
}
/** 실패한 이유를 화면에서 쓰는 이름으로 바꾼다. login은 키가 끝난 것, setup은 권한이 없는 것 */
const why = r => (r.status === 401 ? 'login' : r.status === 403 && r.headers?.get?.('x-ratelimit-remaining') === '0' ? 'busy' : [403, 404].includes(r.status) ? 'setup' : 'unavailable')

export function hub({ key, repo = '', get = (...a) => fetch(...a), nap = ms => new Promise(r => setTimeout(r, ms)) }) {
  const ask = async (path, { accept = 'application/vnd.github+json', ...o } = {}) => { try { return await get(API + path, { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', ...o, headers: { authorization: 'Bearer ' + key, accept, ...o.headers } }) } catch { throw { code: 'offline' } } }
  const at = path => `/repos/${repo}/contents/${path}`
  const load = async () => { const r = await ask(at(FILE) + '?ref=main'); if (r.status === 404) return { rows: [], sha: undefined }; if (!r.ok) throw { code: why(r) }; const d = await r.json(); return { rows: lines(dec.decode(bytes(String(d.content ?? '').replace(/\s/g, '')))), sha: d.sha } }
  return {
    /** 이 키로 열리는 비공개 저장소 이름. 노트가 든 저장소를 찾을 때 쓴다 */
    async mine() { const r = await ask('/user/repos?visibility=private&affiliation=owner&per_page=100'); if (r.status === 401) throw { code: 'login' }; if (!r.ok) return []; const L = await r.json(); return Array.isArray(L) ? L.filter(x => x.private).map(x => x.full_name) : [] },
    /** 노트를 모아 둔 가지의 지금 번호. 바뀌었으면 새로 정리한 것이 있다 */
    async head() { const r = await ask(`/repos/${repo}/branches/${DATA}`); if (!r.ok) throw { code: why(r) }; const sha = (await r.json()).commit?.sha; if (!/^[0-9a-f]{40}$/.test(sha ?? '')) throw { code: 'unavailable' }; return sha },
    /** 저장소가 쓰는 공간(KB). 깃허브가 가끔 다시 세는 값이라 조금 늦을 수 있다 */
    async size() { const r = await ask(`/repos/${repo}`); if (!r.ok) throw { code: why(r) }; return Number((await r.json()).size) || 0 },
    async file(name, sha) { const r = await ask(`${at('data/' + name)}?ref=${sha}`, { accept: 'application/vnd.github.raw+json' }); if (!r.ok) throw { code: why(r) }; return r.text() },
    /** 정리하지 않은 메모 전체를 받는다. body가 있으면 먼저 저장한다. 다른 기기와 겹치면 다시 받아서 합친다 */
    async events(body) {
      if (body && badChange(body)) throw { code: 'bad' }
      for (let i = 0; ; i++) {
        const was = await load(); if (!body) return was.rows; const rows = change(was.rows, body), raw = enc.encode(rows.map(e => JSON.stringify(e) + '\n').join('')); if (raw.length > MAX) throw { code: 'full' }
        let bin = ''; for (let k = 0; k < raw.length; k += 8192) bin += String.fromCharCode(...raw.subarray(k, k + 8192))
        const r = await ask(at(FILE), { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message: body.set.length ? '앱에서 적은 기록 저장' : '앱에서 기록 삭제', content: btoa(bin), sha: was.sha, branch: 'main' }) })
        if (r.ok) return rows; if ((r.status === 409 || r.status === 422) && i < 4) { await nap(150 * 2 ** i); continue } throw { code: why(r) }
      }
    }
  }
}
