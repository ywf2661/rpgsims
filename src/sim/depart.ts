// 머물러 보기와 떠나기(설계: 오고 가는 사람 6절 눌러앉기, 7절). 돌아오기는 아직 없다
import { COMERS, VOICE, type Npc } from '../data/folk';
import { MISFIT } from '../data/depart';
const FRIEND = 25; // 친구(home.ts의 FRIEND와 같다. 그쪽을 부르면 불러오는 차례가 엉킨다)
import { hour, living, rel, rnd, say, type Why, type World } from './world';

const TRY = 2; // 온 날부터 이만큼 지난 날(사흘째) 저녁에 눌러앉을지 정한다
const DUSK = 18;
const OLD = 3; // 온 지 이보다 오래됐는데 정한 적이 없으면(예전 저장) 그냥 눌러앉는다

export const stayed = (w: World, id: Npc) => !COMERS.includes(id) || w.told[`stay:${id}`] !== undefined;
const friendly = (w: World, id: Npc) => living(w).some((q) => q !== id && rel(w, id, q) >= FRIEND);
// 낌새를 보이기 시작한다
export function begin(w: World, id: Npc, why: Why): void {
  w.leave[id] = { day: w.day, why };
}
// 사흘째 저녁: 마을 살림, 친구, 내가 맞이한 것(나와의 사이)에 따라 눌러앉는다. 안 되면 안 맞는다며 낌새를 보인다
export function decideStay(w: World): void {
  for (const id of COMERS) {
    const came = w.came[id];
    if (came === undefined || stayed(w, id) || w.leave[id] || w.gone[id]) continue;
    const d = w.day - came;
    if (d > OLD || w.nest[id]) { w.told[`stay:${id}`] = w.day; continue; }
    if (d < TRY || hour(w) < DUSK) continue;
    const odds = Math.min(0.97, 0.6 + rel(w, 'me', id) / 25 + (friendly(w, id) ? 0.15 : 0) + w.town.stage * 0.05);
    if (rnd(w) < odds) { w.told[`stay:${id}`] = w.day; continue; }
    begin(w, id, 'misfit');
    const p = w.people.find((q) => q.id === id);
    if (p) say(p, MISFIT[VOICE[id]], 3.2);
  }
}
