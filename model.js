// 모델과 노력 수준: 일마다 어떤 모델로 얼마나 오래 생각할지 고른다. 고른 값은 깃허브에서 도는 작업이 그대로 쓴다.
import { EFFORTS, GROUPS, JOBS, MODELS, can, effortOf, jobOf, modelOf, monthly, nearest, pick, tidy, total } from './core/models.js'
import { S, esc, ic, pending } from './store.js'
import { btn, head, top } from './views.js'

const saved = () => pending('models').at(-1)?.value ?? S.D.auto?.models?.set ?? {}
const base = () => S.D.auto?.models?.base ?? {}
/** 지금 화면에서 고르고 있는 값. 저장하기 전에는 이 화면에만 있다 */
const set = () => S.f.mset ?? saved()
const same = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort())
export const changed = () => !!S.f.mset && !same(S.f.mset, saved())
const won = v => `${v < 1 ? '1달러가 안 돼요' : `약 ${Math.round(v)}달러`}`
export const sayPick = v => `${modelOf(v.m).name}, ${effortOf(v.e).name}`
export const monthNow = () => total(set(), base())

export function setJob(id, o) { const now = { ...set() }; for (const j of id === 'all' ? JOBS : [jobOf(id)]) { const v = { ...pick(j.id, now), ...o }; now[j.id] = { m: v.m, e: nearest(v.m, v.e) } } S.f.mset = tidy(now) }
export const resetJob = id => { const now = { ...set() }; if (id === 'all') return void (S.f.mset = {}); delete now[id]; S.f.mset = now }

/** 모델 네 가지와 노력 수준 다섯 가지. cost는 그 모델을 골랐을 때의 한 달 금액 */
function choose(id, v, cost) {
  return `<div class="mpick"><p class="lab" id="m-${id}">모델</p><div class="opts" role="group" aria-labelledby="m-${id}">${MODELS.map(m => `<button data-do="mpick" data-v="${id}" data-m="${m.id}" aria-pressed="${v?.m === m.id}"><span><b>${m.name}</b><small>${esc(m.say)}</small></span><i>${won(cost({ m: m.id, e: nearest(m.id, v?.e ?? 'high') }))}</i></button>`).join('')}</div>
  <p class="lab" id="e-${id}">노력 수준</p><div class="seg" role="group" aria-labelledby="e-${id}">${EFFORTS.map(e => `<button data-do="mpick" data-v="${id}" data-e="${e.id}" aria-pressed="${v?.e === e.id}"${v && !can(v.m, e.id) ? ' disabled' : ''}>${e.name}</button>`).join('')}</div>${v ? `<p class="note">${esc(effortOf(v.e).say)}${EFFORTS.some(e => !can(v.m, e.id)) ? ` ${modelOf(v.m).name}에서 쓸 수 없는 수준은 누를 수 없어요.` : ''}</p>` : '<p class="note">일마다 값이 달라서 지금은 눌린 것이 없어요. 고르면 모든 일이 같은 값으로 바뀌어요.</p>'}</div>`
}
export function modelView() {
  const now = set(), B = base(), bad = S.D.auto?.models?.bad ?? {}, sum = monthNow(), def = total({}, B), gap = Math.round(sum) - Math.round(def), cap = S.D.auto?.cap?.month ?? 190, web = S.web
  const each = JOBS.map(j => pick(j.id, now)), one = (k, L = each.map(v => v[k])) => (L.every(x => x === L[0]) ? L[0] : null), all = one('m') && one('e') ? { m: one('m'), e: one('e') } : null
  const row = (id, name, say, v, cost, note = '') => { const on = S.f.mopen === id; return `<article class="mrow${on ? ' on' : ''}"><button data-do="mopen" data-v="${id}" aria-expanded="${on}"><span><b>${esc(name)}</b><small>${v ? sayPick(v) : '일마다 다름'}</small></span><i>${cost}</i>${ic('chevron-right')}</button>${note}${on ? `<div class="mbody"><p>${esc(say)}</p>${web ? choose(id, v, x => (id === 'all' ? JOBS.reduce((s, j) => s + monthly(j.id, { [j.id]: x }, B), 0) : monthly(id, { [id]: x }, B))) : ''}${web && (id === 'all' ? Object.keys(now).length : now[id]) ? btn('기본값으로', `data-do="mreset" data-v="${id}"`) : ''}</div>` : ''}</article>` }
  return `<div class="narrow spend models">${top('모델과 노력 수준', '일마다 어떤 모델로 얼마나 오래 생각할지 골라요.')}
  <p class="sum"><b>한 달에 약 ${Math.round(sum)}달러</b><span>${gap ? `기본값보다 ${Math.abs(gap)}달러쯤 ${gap > 0 ? '더 들어요' : '덜 들어요'}` : '기본값으로 했을 때의 예상이에요'}</span></p>${sum > cap ? `<p class="warn">한 달 한도 ${cap}달러를 넘어요. 저장할 수는 있지만, 한도에 닿으면 다음 크레딧이 들어올 때까지 멈춰요.</p>` : ''}
  ${web ? '' : '<p class="note">고르는 일은 휴대폰에 설치한 앱에서 할 수 있어요.</p>'}${row('all', '모든 일을 한 번에', '열 가지 일을 모두 같은 모델과 노력 수준으로 바꿔요.', all, '')}
  ${GROUPS.map(g => `${head(g)}${JOBS.filter(j => j.g === g).map(j => { const v = pick(j.id, now); return row(j.id, j.name, j.say, v, won(monthly(j.id, now, B)), bad[j.id] && saved()[j.id]?.m === bad[j.id] ? `<p class="warn">${modelOf(bad[j.id]).name}를 지금 키로 쓸 수 없어서 ${modelOf(j.m).name}으로 하고 있어요.</p>` : '') }).join('')}`).join('')}
  <p class="note gap">금액은 예상이에요. ${Object.keys(B).length ? '한 번이라도 한 일은 실제로 쓴 양으로, 아직 안 한 일은' : '아직 안 한 일이라'} 처음에 잡은 양으로 계산해요. 노력 수준에 따라 느는 양은 공식 자료가 없어서 제가 어림한 값이에요. 시험 3달러, 하루 10달러, 한 달 ${cap}달러 한도는 무엇을 골라도 그대로예요.</p>
  ${web && Object.keys(now).length ? `<div class="row gap">${btn('모두 기본값으로', 'data-do="mreset" data-v="all"')}</div>` : ''}${changed() ? `<div class="savebar">${btn('저장하기', 'data-do="msave"', { main: true })}${btn('바꾼 것 취소', 'data-do="mcancel"')}</div>` : ''}</div>`
}
/** 저장할 값. 앱과 깃허브가 같은 표로 검사한다 */
export const toSave = () => tidy(set())
