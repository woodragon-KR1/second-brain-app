// 자료 현황 화면: 종류별 원본 기간과 개수, 뺀 이유, 기준을 다시 확인한 결과, 정리에서 약한 부분
import { S, day, esc, ic, links, thoughts } from './store.js'
import { btn, head, top } from './views.js'

const num = n => n.toLocaleString('ko'), sum = L => L.reduce((s, n) => s + n, 0)
const HOW = { used: ['정리에 쓴 것', ''], read: ['읽고 뺀 것', '내용을 읽은 다음 뺐어요'], title: ['제목만 보고 뺀 것', '제목이나 주소만 보고 뺐어요. 내용은 읽지 않았어요'], rule: ['프로그램이 걸러 낸 것', '짧은 글, 파일, 정해 둔 단어를 기준으로 뺐어요. 내용은 읽지 않았어요'], left: ['아직 읽지 않은 것', '위키와 결정 기록을 골라 읽었고, 나머지는 읽지 않았어요'] }
const OUT = ['read', 'title', 'rule', 'left']
const month = d => `${+d.slice(0, 4)}년 ${+d.slice(5, 7)}월`
export const span = (a, b) => (a.slice(0, 7) === b.slice(0, 7) ? month(a) : `${month(a)}부터 ${month(b)}까지`)
const by = (s, how) => sum(s.out.filter(o => o.how === how).map(o => o.n))
/** 이 원본에서 만든 노트. 화면에서 바로 정리한 노트는 여기에 넣지 않는다 */
const made = s => S.T.filter(t => s.batches.includes(t.batch))

function strip(s, Y) {
  const max = Math.max(...Object.values(s.years)); return `<span class="yr" aria-hidden="true">${Y.map(y => { const n = s.years[y] ?? 0; return `<i${n ? ` class="on" style="--a:${(0.22 + 0.78 * Math.sqrt(n / max)).toFixed(2)}" title="${y}년 ${num(n)}${s.unit}"` : ''}></i>` }).join('')}</span>`
}
function detail(s) {
  const seg = [['used', s.used], ...OUT.map(h => [h, by(s, h)])].filter(([, n]) => n); const dated = Object.keys(s.years).length > 1
  const block = h => { const L = s.out.filter(o => o.how === h); return L.length ? `<h3><i class="sw ${h}"></i>${HOW[h][0]} ${num(by(s, h))}${s.unit}</h3><p class="note">${HOW[h][1]}.</p><ul class="why">${L.map(o => `<li><span>${esc(o.why)}</span><b>${num(o.n)}</b></li>`).join('')}</ul>` : '' }
  return `<div class="src"><p>${esc(s.what)}</p><div class="cut" role="img" aria-label="${esc(seg.map(([h, n]) => `${HOW[h][0]} ${num(n)}${s.unit}`).join(', '))}">${seg.map(([h, n]) => `<i class="${h}" style="flex:${n}"></i>`).join('')}</div>
  <h3><i class="sw used"></i>${esc(s.useword)} ${num(s.used)}${s.unit}</h3>${OUT.map(block).join('')}${dated ? `<h3>연도별 개수</h3><p class="note">${Object.entries(s.years).map(([y, n]) => `${y}년 ${num(n)}`).join(', ')}</p>` : ''}${s.note ? `<p class="gapless">${esc(s.note)}</p>` : ''}</div>`
}
function row(s, Y) {
  const on = S.f.src === s.id, n = made(s).length
  return `<div class="srow"><button data-do="src" data-v="${esc(s.id)}" aria-expanded="${on}"><span class="nm"><b>${esc(s.name)}</b>${ic(on ? 'chevron-down' : 'chevron-right')}</span><span class="when">${span(s.from, s.to)}</span>${strip(s, Y)}<small>원본 ${num(s.total)}${s.unit}, ${esc(s.useword)} ${num(s.used)}${s.unit}${n ? `, 노트 ${num(n)}개` : ''}</small></button>${on ? detail(s) : ''}</div>`
}
/** 깃허브 저장소가 쓰는 공간. 깃허브는 1GB 아래를 권한다. S.size는 이 화면을 열 때 깃허브에 물어본 값(KB) */
const LIMIT = 1024 * 1024
export function room(kb = S.size) {
  const mb = kb / 1024, pct = Math.max(1, Math.round((kb / LIMIT) * 100)); const now = !kb ? '' : `<p>깃허브 저장소에 ${mb < 10 ? mb.toFixed(1) : num(Math.round(mb))}MB를 쓰고 있어요. 깃허브가 권하는 1GB의 ${pct}퍼센트예요.</p><div class="fill" role="img" aria-label="1GB의 ${pct}퍼센트를 썼어요"><i style="width:${Math.min(100, pct)}%"></i></div>`
  return `${head('저장 공간')}${now}<p class="note" style="margin-top:10px">${kb > LIMIT * 0.6 ? '큰 파일이 들어갔는지 확인할 때예요. Claude에게 저장소 정리를 요청해 주세요.' : '글과 코드만 넣어서 천천히 늘어요. 영상이나 3D 파일처럼 큰 결과물은 PC의 프로젝트 폴더에 두고, 여기에는 교훈만 남겨요.'}</p>`
}
/** 지금 있는 노트에서 바로 센다. 정리하면 숫자도 바뀐다 */
export function weak() {
  const T = thoughts(), K = links(), n = new Map(T.map(t => [t.id, 0])); for (const l of K) for (const id of [l.a, l.b]) n.set(id, n.get(id) + 1); const few = [...n.values()].filter(v => v === 1).length, none = [...n.values()].filter(v => !v).length
  const keys = new Map(); for (const t of T) for (const k of t.keys) keys.set(k, (keys.get(k) ?? 0) + 1); const once = [...keys.values()].filter(v => v === 1).length; const lost = T.filter(t => !/^\d{4}/.test(t.date)), work = lost.filter(t => t.from.startsWith('업무 ')).length; const nature = T.filter(t => t.fields.includes('자연과학')).length, P = S.D.principles, thin = P.filter(p => (p.notes ?? []).length < 5).length
  return [
    ['연결이 적은 노트가 있어요', `노트끼리의 연결은 ${num(K.length)}개예요. 연결이 하나뿐인 노트가 ${num(few)}개, 하나도 없는 노트가 ${num(none)}개예요. 일요일마다 40쌍씩 비교해서 연결해요.`],
    ['사례가 적은 원리가 있어요', `원리 ${num(P.length)}개 중 ${num(thin)}개는 노트에서 찾은 사례가 다섯 개보다 적어요. 일요일마다 사례가 적은 원리부터 채워요.`],
    ['노트 하나에만 있는 키워드가 많아요', `키워드 ${num(keys.size)}개 중 ${num(once)}개예요. 뜻이 같은 키워드는 일요일마다 합쳐요.`],
    ['날짜를 모르는 노트가 있어요', `${num(lost.length)}개예요. 원본에 날짜가 없거나, 업무 대화 중에서 어느 대화인지 다시 찾지 못한 노트예요. 그중 ${num(work)}개는 업무 대화에서 나왔어요.`],
    ['자연과학 노트가 적어요', `${num(T.length)}개 중 ${num(nature)}개예요. 넣어 주신 자료에 게임과 개발 이야기가 많아서 그래요.`]]
}
export function statusView() {
  const C = S.D.coverage; if (!C) return `<div class="narrow">${top('자료 현황')}<p class="note gap">자료 현황을 아직 만들지 않았어요.</p></div>`
  const L = C.sources, all = sum(L.map(s => s.total)), first = L.map(s => s.from).sort()[0], last = L.map(s => s.to).sort().at(-1); const Y = Array.from({ length: +last.slice(0, 4) - +first.slice(0, 4) + 1 }, (_, i) => +first.slice(0, 4) + i)
  const cut = h => sum(L.map(s => by(s, h)))
  return `<div class="narrow stat">${top('자료 현황', `원본을 ${day(C.checked)}에 다시 세었어요. 노트 수는 지금 있는 노트를 센 값이에요.`)}
  <p class="lead">${span(first, last)}의 자료 ${num(all)}개에서 노트 ${num(thoughts().length)}개를 만들었어요.</p>
  ${head('종류별 기간과 개수', '누르면 뺀 이유가 나와요')}<div class="axis" aria-hidden="true"><span class="yr">${Y.map(y => `<i>${y % 5 === 0 || y === Y[0] ? `<em>${y}</em>` : ''}</i>`).join('')}</span></div><p class="note" style="margin-top:4px">색이 진할수록 그해 자료가 많아요.</p>
  <div class="srcs">${L.map(s => row(s, Y)).join('')}</div>
  ${head('뺀 방법')}<ul class="why big">${OUT.map(h => `<li><span><i class="sw ${h}"></i>${HOW[h][0]}<small>${HOW[h][1]}.</small></span><b>${num(cut(h))}</b></li>`).join('')}</ul>
  ${head('뺀 기준이 맞았는지', '뺀 자료를 조금씩 뽑아 다시 봤어요')}<div class="list">${C.checks.map(k => `<div><div class="side"><b>${esc(k.what)}</b><span class="pill${k.verdict === '적절함' || k.verdict === '고침' || k.verdict === '대체로 적절함' ? ' good' : ' warn'}">${esc(k.verdict)}</span></div><p>${num(k.of)}개 중 ${num(k.looked)}개를 다시 봤고, ${k.wrong ? `${num(k.wrong)}개는 넣는 편이 나았어요` : '모두 빼도 되는 것이었어요'}. ${esc(k.say)}</p></div>`).join('')}</div>
  <p class="note" style="margin-top:10px">뽑아서 본 결과라서 전체 비율과 다를 수 있어요. 다시 넣고 싶은 종류를 Claude에게 알려 주시면 기준을 바꿀게요.</p>
  ${room()}
  ${head('정리에서 약한 부분')}<div class="list">${weak().map(([b, p]) => `<div><b>${esc(b)}</b><p>${esc(p)}</p></div>`).join('')}</div>
  <div class="row gap">${btn('노트 보기', 'data-go="notes"', { icon: 'brain' })}${btn('노트 지도 보기', 'data-go="graph"')}</div></div>`
}
