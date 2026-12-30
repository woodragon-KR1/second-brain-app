// API를 쓰는 일 열 가지와, 일마다 고를 수 있는 모델과 노력 수준. 앱의 화면과 깃허브에서 도는 작업이 이 표를 함께 쓴다.
// 모델의 값과 노력 수준은 공식 문서(Models overview, Effort)에서 2026-12-31에 확인했다. 금액은 백만 토큰당 달러다.
const ALL = ['low', 'medium', 'high', 'xhigh', 'max']
export const MODELS = [
  { id: 'claude-haiku-5-5', name: 'Haiku 5.5', say: '가장 빠르고 아주 싸요. 단순한 정리에 맞아요.', in: 0.1, out: 0.5, long: { over: 100000, in: 0.5, out: 2.5 }, efforts: ALL, fallback: false },
  { id: 'claude-sonnet-5-6', name: 'Sonnet 5.6', say: '빠르고, 값이 Opus의 절반이에요.', in: 2, out: 10, efforts: ALL },
  { id: 'claude-opus-5-6', name: 'Opus 5.6', say: '글과 코드를 모두 잘해요. 지금 기본값이에요.', in: 4, out: 20, efforts: ALL },
  { id: 'claude-fable-5-2', name: 'Fable 5.2', say: '가장 똑똑하고, 값이 Opus의 두 배예요.', in: 8, out: 40, efforts: ALL }
]
/** x는 보통을 1로 볼 때 쓰는 글의 양. 공식 문서에 배수가 없어서 직접 잡은 추정이다 */
export const EFFORTS = [
  { id: 'low', name: '낮음', say: '짧게 생각해요. 빠르고 싸지만 놓치는 것이 생길 수 있어요.', x: 0.6 },
  { id: 'medium', name: '보통', say: '대부분의 일에 맞아요.', x: 1 },
  { id: 'high', name: '높음', say: '어려운 일을 더 오래 생각해요.', x: 1.6 },
  { id: 'xhigh', name: '아주 높음', say: '오래 걸려요. 높음으로 부족할 때만 골라 보세요.', x: 2.5 },
  { id: 'max', name: '최대', say: '가장 오래 걸리고 비싸요. 결과는 조금만 나아질 때가 많아요.', x: 4 }
]
/** m, e는 기본값. 2026-12-31에 우용이 정한 대로 모델은 모두 Opus 5.6이고, 노력 수준은 처음 값(b)보다 한 단계씩 높다.
 * n은 한 달에 하는 횟수, in과 out은 노력 수준이 b일 때 한 번에 읽고 쓰는 토큰(추정), half는 밤에 맡겨서 반값으로 하는 일 */
const OPUS = 'claude-opus-5-6'
export const JOBS = [
  { id: 'memo', g: '메모와 북마크', part: '메모 정리', name: '메모 정리와 질문 답변', say: '적으신 메모와 링크를 노트로 만들고, 질문에 답해요.', m: OPUS, e: 'high', b: 'medium', n: 90, in: 11000, out: 2300 },
  { id: 'mark', g: '메모와 북마크', part: '북마크 읽기', name: '북마크 읽기', say: '밤마다 북마크를 20개쯤 읽고 노트로 만들어요.', m: OPUS, e: 'high', b: 'medium', n: 600, in: 10000, out: 1500, half: true },
  { id: 'idea', g: '아이디어', part: '아이디어', name: '아이디어 떠올리기', say: '노트를 조합해서 새로 만들 것 여섯 개를 생각해요.', m: OPUS, e: 'xhigh', b: 'high', n: 22, in: 15000, out: 10500 },
  { id: 'critic', g: '아이디어', part: '아이디어', name: '아이디어 반박하기', say: '떠올린 아이디어의 약점을 찾아 약한 것을 떨어뜨려요.', m: OPUS, e: 'xhigh', b: 'high', n: 22, in: 10000, out: 6500 },
  { id: 'page', g: '아이디어', part: '아이디어', name: '아이디어 다듬기', say: '남은 아이디어를 카드와 문서로 쓰고, “더 파 봐”를 고르시면 웹에서 자료를 찾아요.', m: OPUS, e: 'high', b: 'medium', n: 60, in: 8500, out: 5300 },
  { id: 'draft', g: '초안', part: '초안', name: '초안 만들기', say: '글, 게임, 그림, 영상의 첫 초안을 만들고 고쳐요.', m: OPUS, e: 'xhigh', b: 'high', n: 30, in: 76000, out: 56000 },
  { id: 'check', g: '초안', part: '초안', name: '초안 확인과 킥오프 제안', say: '초안의 화면을 보고 고칠 점을 찾고, 킥오프 카드를 써요.', m: OPUS, e: 'high', b: 'medium', n: 30, in: 90000, out: 10500 },
  { id: 'link', g: '매주 정리', part: '매주 정리', name: '노트 연결', say: '비슷한 원리를 가진 노트를 서로 연결해요.', m: OPUS, e: 'high', b: 'medium', n: 4.3, in: 60000, out: 20000 },
  { id: 'word', g: '매주 정리', part: '매주 정리', name: '키워드 정리', say: '뜻이 같은 키워드를 하나로 합쳐요.', m: OPUS, e: 'medium', b: 'low', n: 4.3, in: 45000, out: 12000 },
  { id: 'rule', g: '매주 정리', part: '매주 정리', name: '원리, 주간 요약, 취향', say: '원리에 사례를 더하고, 주간 요약을 쓰고, 고르신 답을 보고 제안 방식을 고쳐요.', m: OPUS, e: 'xhigh', b: 'high', n: 4.3, in: 180000, out: 85000 }
]
export const GROUPS = [...new Set(JOBS.map(j => j.g))]
export const modelOf = id => MODELS.find(m => m.id === id)
export const effortOf = id => EFFORTS.find(e => e.id === id)
export const jobOf = id => { const j = JOBS.find(j => j.id === id); if (!j) throw new Error('모르는 일: ' + id); return j }
/** 이 모델에서 이 노력 수준을 고를 수 있는지 */
export const can = (m, e) => !!modelOf(m)?.efforts.includes(e)
/** 모델을 바꿨을 때 지금 노력 수준이 없으면, 가장 가까운 낮은 수준으로 바꾼다 */
export const nearest = (m, e) => { const L = modelOf(m).efforts; if (L.includes(e)) return e; const at = ALL.indexOf(e); return [...L].reverse().find(x => ALL.indexOf(x) <= at) ?? L[0] }
/** 한 단계 낮은 노력 수준. 이미 만든 것을 조금 고칠 때 쓴다 */
export const lower = (m, e) => { const L = modelOf(m).efforts, i = L.indexOf(e); return L[Math.max(0, i - 1)] }
/** 고른 값만 남긴다. 기본값과 같은 것은 지우고, 표에 없는 일, 모델, 노력 수준은 받지 않는다 */
export function tidy(set) {
  const out = {}; for (const [id, v] of Object.entries(set ?? {})) { const j = jobOf(id); if (!v) continue; if (!modelOf(v.m)) throw new Error('모르는 모델: ' + v.m); if (!can(v.m, v.e)) throw new Error(`${modelOf(v.m).name}에서 고를 수 없는 노력 수준: ${v.e}`); if (v.m !== j.m || v.e !== j.e) out[id] = { m: v.m, e: v.e } } return out
}
/** 이 일에 쓸 모델과 노력 수준. 고른 모델을 쓸 수 없다고 확인된 일은 기본값으로 한다 */
export function pick(id, set = {}, bad = {}) { const j = jobOf(id), v = set[id]; return v && bad[id] !== v.m && can(v.m, v.e) ? { m: v.m, e: v.e } : { m: j.m, e: j.e } }
/** 토큰 수로 금액을 계산한다. 아주 긴 글에 값을 더 받는 모델이 있다 */
export const price = (m, tokIn, tokOut) => { const p = modelOf(m), r = p.long && tokIn > p.long.over ? p.long : p; return (tokIn * r.in + tokOut * r.out) / 1e6 }
/** 한 달 예상 금액. base는 실제로 쓴 기록에서 계산한 토큰 수다. 기록이 없는 일은 표에 적힌 추정을 쓴다 */
export function monthly(id, set = {}, base = {}, bad = {}) { const j = jobOf(id), v = pick(id, set, bad), b = base[id] ?? j, from = base[id] ? j.e : j.b; return (b.month ?? j.n) * price(v.m, b.in, b.out * (effortOf(v.e).x / effortOf(from).x)) * (j.half ? 0.5 : 1) }
export const total = (set, base, bad) => JOBS.reduce((s, j) => s + monthly(j.id, set, base, bad), 0)
