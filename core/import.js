// 외부 자료 읽기: 북마크, 카카오톡 나와의 채팅, ChatGPT와 Claude 대화. 화면(브라우저)과 명령(Node)이 함께 쓴다.
// 파일은 기기 안에서만 읽고 항목 목록을 돌려준다. 가져올 항목은 화면에서 직접 선택한다.
// 항목: { id, kind: '북마크'|'메모'|'대화', at, title, text, url, where, last, hold, score }

const pad = n => String(n).padStart(2, '0')
const flat = s => String(s ?? '').normalize('NFC').replace(/\s+/g, ' ').trim()
/** 짧고 겹치지 않는 번호. 같은 내용이면 언제 읽어도 같은 번호가 나온다 */
export function idOf(s) { const A = '23456789abcdefghjkmnpqrstuvwxyz'; let a = 0x811c9dc5, b = 0x9e3779b9; for (const c of String(s)) { const x = c.codePointAt(0); a = Math.imul(a ^ x, 16777619); b = Math.imul(b ^ x, 2246822519) ^ (b >>> 13) } let o = ''; for (let n of [a >>> 0, b >>> 0]) for (let i = 0; i < 5; i++) { o += A[n % A.length]; n = Math.floor(n / A.length) } return 'x-' + o }
const KST = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul', dateStyle: 'short', timeStyle: 'short' })
const seoul = ms => KST.format(new Date(ms))
const stamp = ms => (Number.isFinite(ms) && ms > 0 && ms < 4.1e12 ? seoul(ms) : '')

/* 글자 읽기: BOM, UTF-8, 안 되면 옛 한글(CP949). 한두 글자만 깨진 파일은 깨진 글자가 적은 쪽으로 읽는다 */
export function decode(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b); if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b)
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b).replace(/^\uFEFF/, '') } catch { const [u, k] = ['utf-8', 'euc-kr'].map(x => new TextDecoder(x).decode(b).replace(/^\uFEFF/, '')); const bad = s => s.split('\uFFFD').length; return bad(u) < bad(k) ? u : k }
}

/* 묶음 파일(ZIP). 필요한 파일만 꺼내므로 그림이 든 큰 묶음도 통째로 읽지 않는다 */
async function slice(blob, from, to) { return new Uint8Array(await blob.slice(from, to).arrayBuffer()) }
export async function unzip(blob, want) {
  const tail = await slice(blob, Math.max(0, blob.size - 66000), blob.size); let e = -1
  for (let i = tail.length - 22; i >= 0; i--) if (tail[i] === 0x50 && tail[i + 1] === 0x4b && tail[i + 2] === 5 && tail[i + 3] === 6) { e = i; break }
  if (e < 0) throw new Error('ZIP 파일이 아니거나 파일이 손상됐어요'); const v = new DataView(tail.buffer, tail.byteOffset); let n = v.getUint16(e + 10, true), size = v.getUint32(e + 12, true), start = v.getUint32(e + 16, true); const big = (dv, p) => Number(dv.getBigUint64(p, true))
  if (e >= 20 && v.getUint32(e - 20, true) === 0x07064b50) { const z = new DataView((await slice(blob, big(v, e - 12), big(v, e - 12) + 56)).buffer); if (z.byteLength >= 56 && z.getUint32(0, true) === 0x06064b50) { n = big(z, 32); size = big(z, 40); start = big(z, 48) } } // 큰 묶음(ZIP64)
  const dir = await slice(blob, start, start + size); const d = new DataView(dir.buffer, dir.byteOffset); const out = []
  for (let p = 0, k = 0; k < n && p + 46 <= dir.length; k++) {
    if (d.getUint32(p, true) !== 0x02014b50) break
    const flag = d.getUint16(p + 8, true), how = d.getUint16(p + 10, true), nl = d.getUint16(p + 28, true), xl = d.getUint16(p + 30, true), cl = d.getUint16(p + 32, true); let packed = d.getUint32(p + 20, true), at = d.getUint32(p + 42, true)
    for (let x = p + 46 + nl, end = x + xl; x + 4 <= end; x += 4 + d.getUint16(x + 2, true)) if (d.getUint16(x, true) === 1) { let y = x + 4; if (d.getUint32(p + 24, true) === 0xffffffff) y += 8; if (packed === 0xffffffff) { packed = big(d, y); y += 8 } if (at === 0xffffffff) at = big(d, y) }
    const raw = dir.subarray(p + 46, p + 46 + nl); const name = flag & 0x800 ? new TextDecoder().decode(raw) : decode(raw); p += 46 + nl + xl + cl; if (!want(name)) continue
    if (flag & 1) throw new Error('암호가 걸린 ZIP 파일이에요. 암호를 해제한 파일을 넣어 주세요')
    const h = new DataView((await slice(blob, at, at + 30)).buffer); const from = at + 30 + h.getUint16(26, true) + h.getUint16(28, true); const body = blob.slice(from, from + packed)
    if (how !== 0 && how !== 8) throw new Error('지원하지 않는 압축 방식이에요')
    out.push({ name, bytes: how === 0 ? new Uint8Array(await body.arrayBuffer()) : new Uint8Array(await new Response(body.stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()) })
  }
  return out
}

/* ── 북마크 ── */
const TRACK = /^(utm_[a-z_]+|fbclid|gclid|gbraid|wbraid|dclid|msclkid|yclid|igshid|igsh|mc_[ce]id|_ga|_gl|_hsenc|_hsmi|mkt_tok|spm|scm|ref_src|ref_url|trk|si|feature|NaPm|nclick)$/i
/** 같은 쪽인지 견주는 데만 쓰는 주소. 유튜브, 네이버 블로그, 엑스의 여러 모양을 하나로 모은다 */
export function sameUrl(raw) {
  let u; try { u = new URL(String(raw).trim()) } catch { return String(raw).trim() }
  let host = u.hostname.toLowerCase().replace(/\.$/, '').replace(/^(www\d?|m|mobile)\./, ''); let path = u.pathname.replace(/\/index\.(html?|php|jsp|asp)$/i, '/').replace(/\/+$/, ''); const all = [...u.searchParams]; let q = all.filter(([k]) => !TRACK.test(k)); const get = k => all.find(([x]) => x === k)?.[1]
  if (host === 'youtu.be') { q = [['v', path.slice(1).split('/')[0]]]; host = 'youtube.com'; path = '/watch' }
  if (host === 'youtube.com') { const m = /^\/(embed|shorts|live)\/([\w-]{6,})$/.exec(path); if (m) { q = [['v', m[2]]]; path = '/watch' } if (path === '/watch') q = q.filter(([k]) => k === 'v') }
  if (host === 'blog.naver.com') { if (/^\/PostView\.(nhn|naver)$/i.test(path) && get('blogId') && get('logNo')) { path = `/${get('blogId')}/${get('logNo')}`; q = [] } else if (/^\/[\w-]+$/.test(path) && get('logNo')) { path += '/' + get('logNo'); q = [] } }
  if (host === 'twitter.com') host = 'x.com'; if (host === 'x.com') { const m = /^\/[^/]+\/status\/(\d+)/.exec(path); if (m) { path = '/i/status/' + m[1]; q = [] } }
  q.sort(([a, x], [b, y]) => a.localeCompare(b) || x.localeCompare(y)); const h = u.hash.replace(/:~:.*$/, ''); return `${host}${path}${q.length ? '?' + new URLSearchParams(q) : ''}${/^#[!/]/.test(h) || /[/=]/.test(h.slice(1)) ? h : ''}`
}
export const siteOf = raw => { try { return new URL(raw).hostname.toLowerCase().replace(/^(www\d?|m|mobile)\./, '') } catch { return '' } }
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }
const ents = s => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => { if (e[0] !== '#') return ENT[e.toLowerCase()] ?? m; const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1); return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : m })
const unix = v => { const n = Number(v); return !v || !(n > 0) ? 0 : n > 1e14 ? n / 1000 : n > 1e11 ? n : n * 1000 }
export function readBookmarkHtml(html) {
  const out = [], stack = [], pushed = []; let folder = null, depth = 0; const re = /<(\/?)(dl|h3|a|dd)\b([^>]*)>/gi; let m
  const END = { '</h3': /<\/h3/gi, '</a': /<\/a/gi }; const until = (tag, from) => { const r = END[tag]; r.lastIndex = from; return r.exec(html)?.index ?? html.length }
  while ((m = re.exec(html))) {
    const [, close, t, at] = m; const tag = t.toLowerCase(); const attr = k => { const x = at.match(new RegExp(`\\b${k}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i')); return ents(x?.[1] ?? x?.[2] ?? x?.[3] ?? '') }
    if (tag === 'dl' && !close) { depth++; pushed[depth] = folder !== null; if (folder !== null) stack.push(folder); folder = null }
    else if (tag === 'dl') { if (pushed[depth]) stack.pop(); depth = Math.max(0, depth - 1) }
    else if (tag === 'h3' && !close) { const e = until('</h3', re.lastIndex); folder = flat(ents(html.slice(re.lastIndex, e).replace(/<[^>]+>/g, ''))); re.lastIndex = e }
    else if (tag === 'a' && !close) { const e = until('</a', re.lastIndex); out.push({ url: attr('HREF'), title: flat(ents(html.slice(re.lastIndex, e).replace(/<[^>]+>/g, ''))), ms: unix(attr('ADD_DATE')), path: [...stack], note: '' }); re.lastIndex = e }
    else if (tag === 'dd' && !close && out.length) { const x = html.slice(re.lastIndex).match(/^[^<]*/)[0]; out.at(-1).note = flat(ents(x)) }
  }
  return out
}
const ROOTS = { bookmark_bar: '북마크바', other: '기타 북마크', synced: '모바일 북마크' }
export function readChromeJson(data) {
  const out = []; const walk = (n, path) => { if (path.length > 60 || !n) return; if (n.type === 'url') { let ms = 0; try { ms = Number((BigInt(n.date_added || 0) - 11644473600000000n) / 1000n) } catch { /* 날짜 없음 */ } out.push({ url: n.url, title: flat(n.name), ms, path, note: '' }) } else for (const c of n.children ?? []) walk(c, c.type === 'folder' ? [...path, flat(c.name)] : path) }
  for (const [k, n] of Object.entries(data.roots ?? {})) if (n && typeof n === 'object') walk(n, [ROOTS[k] ?? k]); return out
}
const DULL = /^(home|homepage|홈|홈페이지|index|untitled|제목 ?없음|무제|new tab|새 ?탭|login|log in|sign in|로그인|메인|main|loading.*|네이버|naver|다음|daum|youtube|유튜브|google|구글|facebook|페이스북|instagram|인스타그램|twitter|x|트위터|github|위키백과|나무위키|나무위키:대문)$/i
const TOOLSITE = /^(mail|accounts?|login|auth|calendar|drive|docs|keep|photos|outlook|cloud|admin|console|dashboard|my|pay|bank|obank|spib)\.|(bank|card|pay)\.(com|co\.kr)$|^(coupang|gmarket|11st|auction|musinsa|29cm|kurly|ssg|aliexpress|amazon|ebay)\./
function bookmarks(raw) {
  const days = new Map(); let dated = 0; for (const b of raw) if (b.ms > 0) { dated++; const d = seoul(b.ms).slice(0, 10); days.set(d, (days.get(d) ?? 0) + 1) } const [top, n] = [...days].sort((a, b) => b[1] - a[1])[0] ?? ['', 0]; const fake = dated >= 20 && n > dated / 2 ? top : '' // 옮겨 온 날이 모든 줄에 찍힌 파일
  const by = new Map(); let skipped = 0
  for (const b of raw) {
    if (!/^https?:\/\/[^\s/]+/i.test(b.url ?? '')) { skipped++; continue } const k = sameUrl(b.url); const day = b.ms > 0 && seoul(b.ms).slice(0, 10) !== fake ? stamp(b.ms) : ''; const was = by.get(k); const where = b.path.join(' / ')
    if (was) { if (day && (!was.at || day < was.at)) was.at = day; if (DULL.test(was.title) && !DULL.test(b.title)) was.title = b.title; if (where.length > was.where.length) was.where = where; if (b.note && !was.text) was.text = b.note; was.times++; continue }
    by.set(k, { id: idOf('북마크' + k), kind: '북마크', at: day, title: b.title || siteOf(b.url), text: b.note, url: b.url.trim(), where, last: '', times: 1 })
  }
  const items = [...by.values()]; for (const i of items) { const site = siteOf(i.url); let path = ''; try { const u = new URL(i.url); path = u.pathname.replace(/\/$/, '') + u.search } catch { /* 이미 걸러짐 */ } let s = 2; if (!path) s -= 1.5; if (DULL.test(i.title)) s -= 1; if (TOOLSITE.test(site)) s -= 2; if (/\/(search|login|cart|order|signin)\b/i.test(path)) s -= 2; if (i.where.includes(' / ')) s += 0.5; if (i.text) s += 1; if (i.title.length >= 14) s += 0.5; if (i.times > 1) s += 0.3; i.score = s; delete i.times }
  return { items, skipped, total: raw.length, fake }
}

/* ── 카카오톡 ── */
const K = { head: /^(.+?)(?: 님과)? 카카오톡 대화$/, saved: /^저장한 날짜\s*:/, pcDay: /^-{5,} (\d{4})년 (\d{1,2})월 (\d{1,2})일 [월화수목금토일]요일 -{5,}$/, pc: /^\[(.+?)\] \[(?:(오전|오후) )?(\d{1,2}):(\d{2})\] ?(.*)$/, and: /^(\d{4})년 (\d{1,2})월 (\d{1,2})일 (?:(오전|오후) )?(\d{1,2}):(\d{2}), (.+?) : ?(.*)$/, ios: /^(\d{4})\. (\d{1,2})\. (\d{1,2})\. (?:(오전|오후) )?(\d{1,2}):(\d{2}), (.+?) : ?(.*)$/, mark: /^(?:(\d{4})년 (\d{1,2})월 (\d{1,2})일|(\d{4})\. (\d{1,2})\. (\d{1,2})\.)(?: [월화수목금토일]요일| (?:(?:오전|오후) )?\d{1,2}:\d{2}(?:, .*)?)$/, csv: /^"?Date"?,"?User"?,"?Message"?\s*$/i }
const h24 = (ap, h) => (!ap ? h : ap === '오후' ? (h % 12) + 12 : h % 12)
/** 카카오톡에서 나온 파일 같은가. 모양을 못 읽으면 메모로 받지 않고 멈춘다. 남의 말이 섞여 들어오면 안 되기 때문이다 */
const likeKakao = (t, name) => { const L = t.split(/\r?\n/); return /kakao/i.test(name) || L.slice(0, 5).some(l => /카카오톡 대화|KakaoTalk Chats|^저장한 날짜|^Date Saved/i.test(l)) || L.slice(0, 400).filter(l => /^\[[^\]]{1,40}\] \[[^\]]*\d{1,2}:\d{2}[^\]]*\]/.test(l) || /^.{6,34}\d{1,2}:\d{2}(?: ?[AP]M)?, .{1,40}? : /i.test(l)).length >= 3 }
function csv(text) { const rows = []; let row = [], f = '', q = false; for (let i = 0; i < text.length; i++) { const c = text[i]; if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++ } else q = false } else f += c } else if (c === '"') q = true; else if (c === ',') { row.push(f); f = '' } else if (c === '\n') { row.push(f); rows.push(row); row = []; f = '' } else f += c } if (f || row.length) { row.push(f); rows.push(row) } return rows }
export function readKakao(input) {
  const text = input.replace(/\r\n?/g, '\n'); const lines = text.split('\n'); const first = lines.slice(0, 80); const out = []; let room = ''
  if (K.csv.test(lines[0])) { for (const r of csv(text).slice(1)) { const m = /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})/.exec(r[0] ?? ''); if (m && r.length >= 3) out.push({ at: `${m[1]} ${m[2]}`, who: r[1].trim(), text: r.slice(2).join(',').trim() }) } return { room, msgs: out } }
  const how = first.some(l => K.pc.test(l)) && first.some(l => K.pcDay.test(l)) ? 'pc' : first.some(l => K.and.test(l)) ? 'and' : first.some(l => K.ios.test(l)) ? 'ios' : ''; if (!how) return null
  const h = K.head.exec(lines[0].trim()); let i = 0; if (h) { room = h[1].trim(); i = 1; while (i < lines.length && (K.saved.test(lines[i]) || !lines[i].trim())) i++ }
  let day = '', cur = null; const push = () => { if (cur) { cur.text = cur.text.trim(); out.push(cur) } cur = null }
  for (; i < lines.length; i++) {
    const l = lines[i]; let m
    if (how === 'pc') { if ((m = K.pcDay.exec(l))) { push(); day = `${m[1]}-${pad(m[2])}-${pad(m[3])}`; continue } if (day && (m = K.pc.exec(l))) { push(); cur = { at: `${day} ${pad(h24(m[2], +m[3]))}:${m[4]}`, who: m[1].trim(), text: m[5] }; continue } }
    else { if ((m = K[how].exec(l))) { push(); cur = { at: `${m[1]}-${pad(m[2])}-${pad(m[3])} ${pad(h24(m[4], +m[5]))}:${m[6]}`, who: m[7].trim(), text: m[8] }; continue } if (K.mark.test(l)) { const next = lines[i + 1] ?? ''; if (!next.trim() || K[how].test(next) || K.mark.test(next)) { push(); continue } } }
    if (cur) cur.text += '\n' + l
  }
  push(); return { room, msgs: out }
}
const EMPTY = /^([0-9a-f]{24,}\.\w{3,4}|사진|사진 \d+장|동영상|이모티콘|음성메시지|삭제된 메시지입니다\.?|파일: .+|지도: .+|연락처: .+|#검색.*|보이스톡.*|페이스톡.*)$/
const mins = at => Date.parse(at.replace(' ', 'T') + ':00Z') / 6e4
/** 방에 이름이 둘 이상이거나 방 이름이 내 이름과 다르면, 누가 나인지 고르기 전에는 아무것도 꺼내지 않는다. 고르면 그 이름의 줄만 읽는다 */
function kakaoMemos({ room, msgs: all }, me = '') {
  const by = new Map(); for (const m of all) if (m.who) by.set(m.who, (by.get(m.who) ?? 0) + 1); const names = [...by].map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n); const self = !room || room === names[0]?.name || /나와의 ?채팅|내게 ?쓰/.test(room)
  if (!me && (names.length > 1 || !self)) return { items: [], ask: names.slice(0, 5), room, total: all.length }; const msgs = me ? all.filter(m => m.who === me) : all
  const seen = new Map(); for (const m of msgs) { if (!m.text || EMPTY.test(m.text)) continue; const l = seen.get(m.at) ?? seen.set(m.at, []).get(m.at); const t = flat(m.text); const hit = l.find(x => { const y = flat(x.text); return y === t || (Math.min(y.length, t.length) >= 400 && (y.startsWith(t) || t.startsWith(y))) }); if (hit) { if (m.text.length > hit.text.length) hit.text = m.text } else l.push({ ...m }) } // 폰에서 내보내면 500자에서 잘리므로 긴 쪽을 남긴다
  const list = [...seen.values()].flat().sort((a, b) => a.at.localeCompare(b.at)); const items = []; let cur = null; const where = '카카오톡 나와의 채팅'
  for (const m of list) {
    const url = m.text.match(/^https?:\/\/\S+$/)?.[0] ?? ''; if (cur && !url && !cur.url && mins(m.at) - mins(cur.end) <= 3 && cur.text.length < 3000) { cur.text += '\n' + m.text; cur.end = m.at; continue }
    if (cur?.url && !url && mins(m.at) - mins(cur.end) <= 3) { cur.text += (cur.text ? '\n' : '') + m.text; cur.end = m.at; continue } // 링크 바로 뒤에 적은 말은 그 링크에 대한 말이다
    cur = { kind: url ? '북마크' : '메모', at: m.at, end: m.at, title: '', text: url ? '' : m.text, url, where, last: '' }; items.push(cur)
  }
  for (const i of items) { delete i.end; const link = i.url || (i.text.match(/https?:\/\/\S+/)?.[0] ?? ''); i.title = i.kind === '북마크' ? siteOf(i.url) : flat(i.text).slice(0, 60); i.id = i.kind === '북마크' ? idOf('북마크' + sameUrl(i.url)) : idOf('메모' + i.at + flat(i.text).slice(0, 200)); const n = flat(i.text.replace(/https?:\/\/\S+/g, '')).length; i.score = i.kind === '북마크' ? 2 + (n > 5 ? 1.5 : 0) : (n < 8 ? 0 : n < 25 ? 1.5 : 3) + (link ? 0.5 : 0) - (/^[\d\s,.+\-*/=:()원]+$/.test(i.text) ? 3 : 0) }
  const one = new Map(); for (const i of items) { const w = one.get(i.id); if (!w) one.set(i.id, i); else if (i.text && !w.text.includes(i.text)) { w.text += (w.text ? '\n' : '') + i.text; w.score = Math.max(w.score, i.score) } } // 같은 링크에 따로 적은 말을 모은다
  return { items: [...one.values()], total: msgs.length, room }
}

/* ── ChatGPT와 Claude 대화 ── */
const cap = (s, n) => (s.length <= n ? s : s.slice(0, Math.floor(n * 0.6)) + '\n(가운데 줄임)\n' + s.slice(-Math.floor(n * 0.4)))
export function readGpt(list) {
  return list.filter(c => c?.mapping).map(c => {
    const path = []; let id = c.current_node; const been = new Set(); while (id && c.mapping[id] && !been.has(id)) { been.add(id); path.push(c.mapping[id]); id = c.mapping[id].parent } if (!path.length) path.push(...Object.values(c.mapping).reverse())
    const says = path.reverse().map(n => n.message).filter(m => m && !m.metadata?.is_visually_hidden_from_conversation && ['text', 'multimodal_text'].includes(m.content?.content_type)).map(m => ({ who: m.author?.role, text: (m.content.parts ?? []).map(p => (typeof p === 'string' ? p : p?.content_type === 'audio_transcription' ? p.text : '')).filter(Boolean).join('\n').trim() })).filter(m => m.text)
    return talk('ChatGPT', c.conversation_id || c.id, c.title, (c.create_time ?? 0) * 1000, says.filter(m => m.who === 'user'), says.filter(m => m.who === 'assistant'))
  }).filter(Boolean)
}
export function readClaude(list) {
  return list.filter(c => Array.isArray(c?.chat_messages)).map(c => {
    const says = c.chat_messages.map(m => ({ who: m.sender, text: ((m.content ?? []).filter(b => b?.type === 'text').map(b => b.text).join('\n') || m.text || '').trim() })).filter(m => m.text)
    return talk('Claude', c.uuid, c.name, Date.parse(c.created_at), says.filter(m => m.who === 'human'), says.filter(m => m.who === 'assistant'))
  }).filter(Boolean)
}
/** 내 말은 넉넉히, AI의 말은 마지막 답만 조금. AI가 한 말이 내 생각으로 둔갑하지 않게 따로 둔다 */
function talk(from, key, title, ms, mine, theirs) {
  if (!mine.length) return null; const text = cap(mine.map(m => cap(m.text, 4000)).join('\n\n'), 14000); const n = flat(text).length
  return { id: idOf(from + (key || title + ms)), kind: '대화', at: stamp(ms), title: flat(title) || flat(text).slice(0, 60), text, url: '', where: from, last: cap(theirs.at(-1)?.text ?? '', 1800), score: (n < 30 ? 0 : n < 120 ? 1.5 : 3) + (mine.length >= 4 ? 1 : 0) - (/```|Traceback|npm ERR|^\s*(at |File ")/m.test(text) && n < 600 ? 1.5 : 0) }
}

/** 메모 파일 하나가 항목 하나. 예전 앱의 노트라면 앱이 붙인 속성과 AI 요약 칸은 떼어 낸다 */
function memoFile(t0, name, ms) {
  const t = t0.replace(/\r\n?/g, '\n')
  const front = t.match(/^---\n([\s\S]*?)\n---\n?/)?.[0] ?? ''; const text = t.slice(front.length).replace(/<!-- wsb:(\S+?):start -->[\s\S]*?<!-- wsb:\1:end -->/g, '').trim(); if (flat(text).length < 4) return null
  const day = (front.match(/^(?:created|date|captured): *"?(\d{4}-\d{2}-\d{2})/m)?.[1]) ?? name.match(/(20\d{2})[-_. ]?([01]\d)[-_. ]?([0-3]\d)/)?.slice(1).join('-') ?? (ms ? stamp(ms) : ''); const title = flat(front.match(/^title: *"?(.+?)"?$/m)?.[1] ?? text.match(/^# (.+)$/m)?.[1] ?? name.replace(/^.*\//, '').replace(/\.\w+$/, '')); const n = flat(text).length
  return { id: idOf('메모' + title + flat(text).slice(0, 200)), kind: '메모', at: day, title, text: cap(text, 14000), url: '', where: '메모 파일', last: '', score: n < 30 ? 1 : 3 }
}

/* ── 넘기기 전에 거르기 ── */
export const HOLDS = [
  ['비밀번호나 식별 번호', /\d{6}\s?-\s?[1-8]\d{6}|\b(?:\d{4}[ -]?){3}\d{4}\b|\b\d{2,6}-\d{2,6}-\d{4,}\b|비밀 ?번호|비번|패스워드|암호(?!화|학)|\bpasswor?d\b|\bpw\b|인증 ?번호|주민 ?번호|\bapi[ _-]?key\b|\bsk-[A-Za-z0-9_-]{16,}|\bgh[pousr]_\w{16,}|\bgithub_pat_|\bhf_\w{16,}|\bAKIA[0-9A-Z]{12,}|\bAIza[\w-]{20,}|\bxox[abps]-|PRIVATE KEY|계좌|현관|도어락/i],
  ['금융 정보', /연봉|월급|급여|대출|주담대|잔금|중도금|이체|통장|카드값|세금|연말정산|보험료|빚(을|이|도)? ?(갚|내|지)/],
  ['건강', /병원|진단|처방|증상|수술|검진|우울|불안장애|상담 ?센터|정신과|임신|생리(통|일|중)/],
  ['개인 정보', /주민등록|여권|\b01[016789][-. ]?\d{3,4}[-. ]?\d{4}\b|\+82[-. ]?1\d|\d+동 ?\d+호|[가-힣]{2,}(?:로|길) ?\d+(?:-\d+)?,? ?\d+층|이혼|싸웠|장례|부고/],
  ['회사 업무', /대외비|기밀|계약서|\bNDA\b|회의록|품의|결재|인사평가|거래처/i]
]
/** 사적인 것 같은 항목에 까닭을 붙인다. 붙은 것은 본인이 따로 고르지 않으면 넘어가지 않는다 */
export const MINE = '직접 정한 제외 단어'
/** 정해 두신 말이 제목, 글, 답, 자리, 주소 어디에든 들어 있는가 */
export const hasWord = (i, words) => { const t = [i.title, i.text, i.last, i.where, i.url].join('\n').toLowerCase(); return words.some(x => x && t.includes(x.toLowerCase())) }
export function holdOf(i, extra = []) { const t = [i.title, i.text, i.last, i.where].join('\n'); for (const [why, re] of HOLDS) if (re.test(t)) return why; if (/[?&#](token|access_token|key|api_?key|auth|session|sig|signature|password|pw|code)=[^&]{6,}/i.test(i.url)) return HOLDS[0][0]; return hasWord(i, extra) ? MINE : '' }

/** 파일 하나를 읽는다. file: { name, size, slice, arrayBuffer } (화면의 File, Node의 Blob) */
export async function readFile(file, { name = file.name ?? '', extra = [], me = '' } = {}) {
  const head = await slice(file, 0, 4); let r
  if (head[0] === 0x50 && head[1] === 0x4b) {
    let got = await unzip(file, n => /(^|\/)conversations(-\d+)?\.json$/i.test(n)); if (!got.length) got = await unzip(file, n => (/\.(txt|csv)$/i.test(n) && /kakao/i.test(n)) || /bookmarks?.*\.html?$/i.test(n)); if (!got.length) throw new Error('이 ZIP 파일에서 대화나 북마크를 찾지 못했어요')
    const parts = got.map(g => readText(decode(g.bytes), g.name, 0, me)); r = { ...parts[0], items: parts.flatMap(p => p.items), total: parts.reduce((s, p) => s + p.total, 0), skipped: parts.reduce((s, p) => s + (p.skipped ?? 0), 0), ask: parts.find(p => p.ask)?.ask }
  } else r = readText(decode(new Uint8Array(await file.arrayBuffer())), name, file.lastModified, me)
  const seen = new Set(); r.items = r.items.filter(i => !seen.has(i.id) && seen.add(i.id)); for (const i of r.items) { i.held = holdOf(i); i.hold = i.held || holdOf(i, extra) } return r
}
export function readText(text, name = '', ms = 0, me = '') {
  const t = text.trimStart()
  if (/^<!DOCTYPE NETSCAPE-Bookmark-file/i.test(t) || (/<DL>/i.test(t) && /<A\s[^>]*HREF=/i.test(t))) { const b = bookmarks(readBookmarkHtml(t)); return { format: '북마크', label: '브라우저 북마크', ...b } }
  if (/^[[{]/.test(t)) {
    let d; try { d = JSON.parse(t) } catch { if (!/\.(txt|md|markdown)$/i.test(name)) throw new Error('JSON 파일이 손상돼서 읽지 못했어요: ' + name) }
    if (d && typeof d === 'object') {
    if (d.roots) { const b = bookmarks(readChromeJson(d)); return { format: '북마크', label: '브라우저 북마크', ...b } }
    const list = Array.isArray(d) ? d : [d]
    if (list.some(c => c?.mapping)) { const items = readGpt(list); return { format: 'ChatGPT', label: 'ChatGPT 대화', items, total: list.length, skipped: list.length - items.length } }
    if (list.some(c => Array.isArray(c?.chat_messages))) { const items = readClaude(list); return { format: 'Claude', label: 'Claude 대화', items, total: list.length, skipped: list.length - items.length } }
    if (!/\.(txt|md|markdown)$/i.test(name)) throw new Error('지원하는 JSON 형식이 아니에요. ChatGPT나 Claude에서 내보낸 conversations.json을 넣어 주세요')
    }
  }
  const k = readKakao(t); if (k?.msgs.length) { const r = kakaoMemos(k, me); return { format: '카카오톡', label: '카카오톡 나와의 채팅', skipped: 0, ...r } }
  if (likeKakao(t, name)) throw new Error('카카오톡 파일로 보이지만 형식을 확인하지 못했어요. 다른 사람의 메시지가 섞일 수 있어서 읽지 않았어요. PC 카카오톡의 언어를 한국어로 설정하고 다시 내보내 주세요')
  if (/\.(txt|md|markdown)$/i.test(name)) { const i = memoFile(t, name, ms); return { format: '메모', label: '메모 파일', items: i ? [i] : [], total: 1, skipped: i ? 0 : 1 } }
  throw new Error('지원하지 않는 파일이에요. 북마크 HTML, 카카오톡 대화, ChatGPT와 Claude 대화, 메모(txt, md) 파일을 넣어 주세요')
}
/** 넘길 것을 저장하기 좋은 크기로 자른다. 한 묶음은 200KB 아래(페이지 저장소의 한도는 256KB) */
export function pack(items, max = 200000) { const enc = new TextEncoder(); const out = []; let cur = [], n = 0; for (const i of items) { const s = enc.encode(JSON.stringify(i)).length + 1; if (cur.length && n + s > max) { out.push(cur); cur = []; n = 0 } cur.push(i); n += s } if (cur.length) out.push(cur); return out }
/** 생각할 차례: 값진 것부터, 다만 한 곳(폴더나 방)에서만 나오지 않게 돌아가며 고른다 */
export function order(items) {
  const g = new Map(); for (const i of [...items].sort((a, b) => b.score - a.score || String(b.at).localeCompare(String(a.at)))) { const k = i.kind + '|' + (i.kind === '북마크' ? i.where || siteOf(i.url) : i.where + String(i.at).slice(0, 7)); (g.get(k) ?? g.set(k, []).get(k)).push(i) }
  const out = []; for (let r = 0, more = true; more; r++) { more = false; const row = []; for (const l of g.values()) if (l[r]) { row.push(l[r]); more = true } out.push(...row.sort((a, b) => b.score - a.score)) } return out
}
