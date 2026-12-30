// 홈 화면에 추가한 앱에서만 쓰는 화면: 처음에 깃허브 키를 넣는 화면과, 이 기기의 연결을 보고 지우는 화면.
import { S, day, esc, local, waiting } from './store.js'
import { btn, head, top } from './views.js'
import { saved } from './web.js'

const MAKE = 'https://github.com/settings/personal-access-tokens/new?name=second-brain&expires_in=180&contents=write', LIST = 'https://github.com/settings/personal-access-tokens'
const out = (u, t, main) => `<a class="btn${main ? ' main' : ''}" href="${u}" target="_blank" rel="noopener noreferrer">${t}</a>`
const form = go => `<form data-form="key" class="gap"><label class="note" for="ghkey">깃허브 키</label><div class="row"><input class="field" id="ghkey" name="ghkey" type="password" placeholder="github_pat_" autocomplete="off" autocapitalize="off" spellcheck="false" style="flex:1 1 260px"><button class="btn main">${go}</button></div><p class="note" id="keysay" role="status">${esc(S.keySay ?? '')}</p></form>`
const how = () => `<ol class="how"><li>아래 버튼을 누르면 이름, 기간, 권한이 채워진 깃허브 화면이 열려요.</li><li><b>Repository access</b>에서 <b>Only select repositories</b>를 누르고, 노트가 있는 비공개 저장소 하나만 고르세요.</li><li><b>Permissions</b>에 <b>Contents</b>가 <b>Read and write</b>로 되어 있는지 보고 <b>Generate token</b>을 누르세요.</li><li>나온 키를 복사해서 위 칸에 붙여 넣고 <b>연결</b>을 누르세요.</li></ol><div class="row gap">${out(MAKE, '깃허브에서 키 만들기')}</div>`

/** 키가 없을 때 보이는 첫 화면. 노트는 하나도 들어 있지 않다 */
export const locked = () => `<div class="narrow"><h1>세컨드 브레인</h1><p class="lead">깃허브 키를 넣은 기기에서만 노트가 열리는 개인 앱이에요.</p>${form('연결')}<p class="note">키는 이 기기에만 저장하고 깃허브에만 보내요. 이 페이지에는 노트가 들어 있지 않아요.</p>${head('키 만드는 방법')}${how()}</div>`

export function device() {
  const k = saved(); if (!k) return locked(); const n = waiting()
  return `<div class="narrow">${top('이 기기 연결', '이 앱은 이 기기에 넣은 깃허브 키로 노트를 열어요.')}
  <div class="list"><div><b>연결한 저장소</b><p>${esc(k.repo)}</p></div><div><b>연결한 날</b><p>${day(local(k.at))}</p></div>${k.wide ? `<div><b>확인할 점</b><p>이 키로 다른 비공개 저장소 ${k.wide}개도 열 수 있어요. 노트가 있는 저장소 하나만 고른 키로 바꾸는 편이 안전해요.</p></div>` : ''}</div>
  ${head('키 바꾸기', '키가 끝났거나 새로 만들었을 때')}${form('바꾸기')}<details class="gap"><summary class="note">키 만드는 방법</summary>${how()}</details>
  ${head('이 기기에서 지우기')}<p class="note">키, 받아 둔 노트, 적던 글을 이 기기에서 모두 지워요. 깃허브에 있는 노트는 그대로예요.${n ? ` <b>아직 깃허브로 보내지 않은 기록 ${n}개도 함께 지워져요.</b>` : ''}</p><div class="row gap">${btn(S.sure ? '정말 지우기' : '키와 노트 지우기', 'data-do="forget"', { icon: 'x' })}${S.sure ? btn('취소', 'data-do="forgetno"') : ''}</div>
  <p class="note gap">휴대폰을 잃어버렸다면 깃허브에서 이 키를 삭제하세요. 그러면 다른 기기에 남은 키도 더는 쓸 수 없어요.</p><div class="row">${out(LIST, '깃허브에서 키 관리하기')}</div></div>`
}
