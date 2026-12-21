// 머물러 보기와 떠나기(설계: 오고 가는 사람 6절 눌러앉기, 7절). 돌아오기는 아직 없다
import { COMERS, FOLK, VOICE, type Npc } from '../data/folk';
import { CALL, FAR, HINT, MISFIT, WHY } from '../data/depart';
const FRIEND = 25; // 친구(home.ts의 FRIEND와 같다. 그쪽을 부르면 불러오는 차례가 엉킨다)
import { J, hour, living, log, nameOf, rel, rnd, say, type Why, type World } from './world';

const TRY = 2; // 온 날부터 이만큼 지난 날(사흘째) 저녁에 눌러앉을지 정한다
const DUSK = 18;
const OLD = 3; // 온 지 이보다 오래됐는데 정한 적이 없으면(예전 저장) 그냥 눌러앉는다

export const stayed = (w: World, id: Npc) => !COMERS.includes(id) || w.told[`stay:${id}`] !== undefined;
const friendly = (w: World, id: Npc) => living(w).some((q) => q !== id && rel(w, id, q) >= FRIEND);
const FOE = -45; // 이 밑이면 앙숙
const SORE = 7; // 나와 앙숙으로 이만큼 지내면 서운해서 떠날 생각을 한다(날)
const HARD = 3; // 그을린 건물이 이만큼 있으면 새 사람이 힘들어한다(날)
const HARD_ODDS = 0.3;
const HELD = 20; // 붙잡으면 이만큼은 떠나지 않는다(날)
const SETTLED = 5; // 새 사람은 눌러앉은 지 이만큼 지나야 사정이 생긴다(날)
const CALL_ODDS: [lonely: number, friends: number] = [1 / 20, 1 / 40]; // 새 사람에게 날마다 사정이 생길 확률
const FOLK_FROM = 10; // 원래 여섯은 이날부터
const FOLK_GAP = 20; // 원래 여섯의 사정 사이는 이만큼 넘게 떨어진다(날)
const FOLK_ODDS = 1 / 15; // 그 뒤 날마다 여섯 중 하나에게 사정이 생길 확률

// 낌새를 보이기 시작한다. 일지에 한 번 남는다
export function begin(w: World, id: Npc, why: Why): void {
  w.leave[id] = { day: w.day, why };
  log(w, `${J(nameOf(id), '이', '가')} 요즘 마을을 떠날 생각을 하는 것 같다.`, [id], 0);
}
// 아침마다 한 번: 앙숙인 날과 마을이 힘든 날을 적고, 떠날 까닭이 생긴 사람이 있으면 낌새를 보인다. 한 번에 한 사람만
export function muse(w: World): void {
  if (hour(w) < 7 || w.days.muse === w.day) return;
  w.days.muse = w.day;
  const folk = living(w);
  for (const id of folk) { const k = `sore:${id}`; if (rel(w, 'me', id) < FOE) w.told[k] ??= w.day; else delete w.told[k]; }
  if (w.ev.marks.some((m) => m.k === 'burnt' && m.until > w.t)) w.told.hard ??= w.day; else delete w.told.hard;
  if (Object.keys(w.leave).length) return;
  const folkOut = FOLK.some((id) => w.leave[id] || w.gone[id]); // 원래 여섯은 한 번에 하나만 떠나 있다
  const held = (id: Npc) => w.told[`held:${id}`] !== undefined && w.day - w.told[`held:${id}`] < HELD;
  const ok = (id: Npc) => stayed(w, id) && !held(id) && !(FOLK.includes(id) && folkOut);
  const free = (id: Npc) => ok(id) && !w.party.includes(id); // 동료는 서운하다 말고는 떠나지 않는다
  const since = (k: string) => (w.told[k] === undefined ? -1 : w.day - w.told[k]);
  for (const id of folk) if (ok(id) && since(`sore:${id}`) >= SORE && !friendly(w, id)) return begin(w, id, 'sulk');
  if (since('hard') >= HARD) for (const id of folk) if (COMERS.includes(id) && free(id) && rnd(w) < HARD_ODDS) return begin(w, id, 'hard');
  for (const id of folk) if (COMERS.includes(id) && free(id) && since(`stay:${id}`) >= SETTLED && rnd(w) < CALL_ODDS[friendly(w, id) ? 1 : 0]) return begin(w, id, 'call');
  if (folkOut || w.day < FOLK_FROM || w.day - (w.told['call:folk'] ?? -FOLK_GAP) < FOLK_GAP || rnd(w) >= FOLK_ODDS) return;
  const pool = FOLK.filter((id) => folk.includes(id) && free(id) && rel(w, 'me', id) < FRIEND); // 나와 친구면 사정으로는 떠나지 않는다
  if (!pool.length) return;
  const id = pool[Math.floor(rnd(w) * pool.length)];
  w.told['call:folk'] = w.day;
  begin(w, id, 'call');
}
// 낌새가 있는 동안의 혼잣말
export const hint = (w: World, id: Npc): string => { const why = w.leave[id]!.why; return why === 'call' ? CALL[id].hint : HINT[why][VOICE[id]]; };
// 누르면 보이는 한 줄
export const far = (w: World, id: Npc): string => (w.leave[id] ? FAR : '');
// 짐 보따리를 메었나: 새로 와서 사흘 동안, 낌새 둘째 날부터, 떠나며 걷는 동안
export const bundle = (w: World, id: Npc): boolean => {
  const came = w.came[id];
  const l = w.leave[id];
  return !!w.gone[id] || (!!l && w.day > l.day) || (came !== undefined && w.day - came < 3);
};
// 떠난 날의 일지
export const goneLine = (id: Npc, why: Why): string => `${J(nameOf(id), '이', '가')} ${why === 'call' ? CALL[id].why : WHY[why]} 마을을 떠났다.`;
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
