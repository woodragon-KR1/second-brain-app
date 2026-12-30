// 안드로이드 뒤로가기: 메뉴나 창을 열면 방문 기록에 한 칸을 더한다. 뒤로가기를 누르면 화면을 옮기지 않고 맨 위에 열린 것부터 닫는다.
let kinds = [], open = []
/** kinds: [{ name, on: 지금 열려 있는지, close: 닫는 방법 }]. 먼저 적은 것이 아래에 열린다 */
export const setup = list => { kinds = list; open = []; if (history.state?.sb) try { history.go(-history.state.sb) } catch {} }
const own = () => open.filter(x => x.own).length
/** 화면 상태와 방문 기록을 맞춘다. 뒤로가기로 돌아온 화면(quiet)에서는 기록을 더하지 않는다 */
export function sync(quiet = false) {
  const now = kinds.filter(k => k.on()).map(k => k.name); let gone = open.filter(x => x.own && !now.includes(x.name)).length; const fresh = now.filter(n => !open.some(x => x.name === n)); open = open.filter(x => now.includes(x.name))
  for (const name of fresh) {
    if (gone) { gone--; open.push({ name, own: true }); continue } let ok = false
    if (!quiet) try { history.pushState({ sb: own() + 1 }, ''); ok = true } catch {} open.push({ name, own: ok })
  }
  if (gone) try { history.go(-gone) } catch {}
}
/** 창을 연 채로 다른 화면으로 가면, 창 때문에 더한 칸을 새 화면으로 바꾼다. 바꿨으면 true */
export function swap(hash) { if (!own()) return false; try { history.replaceState(null, '', hash) } catch { return false } open = []; return true }
/** 뒤로가기로 닫은 것이 있으면 true */
export function popped(e) {
  const at = e.state?.sb ?? 0, n = own(); if (at > n) { try { history.go(n - at) } catch {} return false } if (at === n) return false
  for (let k = n - at; k > 0; k--) { const top = open.findLast(x => x.own); open = open.filter(x => x !== top); kinds.find(x => x.name === top.name).close() } return true
}
