// 머물러 보기와 떠나기(설계: 오고 가는 사람 6절 눌러앉기, 7절). 돌아오기는 아직 없다
import { COMERS, FOLK, VOICE, type Npc } from '../data/folk';
import { BYE, CALL, FAR, HINT, KEPT, LET, MISFIT, SEE_OFF, TALE, WB, WHY } from '../data/depart';
import { GATE, wild } from '../data/places';
import { at, stop, travel, walkTo } from './act';
const FRIEND = 25; // 친구(home.ts의 FRIEND와 같다. 그쪽을 부르면 불러오는 차례가 엉킨다)
import { note } from './news';
import { room } from './comer';
import { J, WHYS, hour, living, log, me, nameOf, person, pk, rel, rnd, say, stat, type Leave, type Person, type Why, type World } from './world';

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
const CALL_ODDS: [lonely: number, friends: number] = [1 / 45, 1 / 90]; // 새 사람에게 날마다 사정이 생길 확률
const FOLK_FROM = 10; // 원래 여섯은 이날부터
const FOLK_GAP = 20; // 원래 여섯의 사정 사이는 이만큼 넘게 떨어진다(날)
const FOLK_ODDS = 1 / 15; // 그 뒤 날마다 여섯 중 하나에게 사정이 생길 확률

// 낌새를 보이기 시작한다. 일지에 한 번 남는다
export function begin(w: World, id: Npc, why: Why): void {
  w.leave[id] = { day: w.day, why };
  w.told[`hint:${id}`] = Math.round(rel(w, 'me', id)); // 붙잡을 때 그 뒤로 내가 마음 쓴 만큼 본다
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

// ── 붙잡기 ──
// 사이, 매력, 서운해서라면 낌새 뒤로 내가 마음을 쓴 만큼 붙잡힌다. 하루 한 번
export function hold(w: World, id: Npc): void {
  const l = w.leave[id];
  if (!l) return;
  w.told[`hold:${id}`] = w.day;
  const q = w.people.find((p) => p.id === id);
  const v = VOICE[id];
  const r = rel(w, 'me', id);
  const mended = l.why === 'sulk' ? Math.max(0, r - (w.told[`hint:${id}`] ?? r)) / 50 : 0;
  const odds = Math.max(0.05, Math.min(0.95, 0.25 + r / 100 + stat(w, 'cha') * 0.04 + mended));
  if (rnd(w) < odds) {
    delete w.leave[id];
    w.told[`held:${id}`] = w.day;
    if (l.why === 'sulk') delete w.told[`sore:${id}`];
    log(w, `${J(nameOf(id), '을', '를')} 붙잡았다. 마을에 더 있기로 했다.`, ['me', id], 1);
    if (q) { q.later = null; say(q, KEPT[v], 3, 'me', 1); }
    return;
  }
  log(w, `${J(nameOf(id), '을', '를')} 붙잡지 못했다.`, ['me', id], 0);
  if (q) { q.later = null; say(q, LET[v], 3, 'me', 0); }
}

// ── 떠나기 ──
const WAIT = 3; // 낌새가 시작되고 이만큼 지난 날 아침에 떠난다
const [FROM, TO] = [7, 12];
const WAVE = 4; // 배웅하는 이웃 수
// 틱마다: 떠날 날이 된 사람이 마을(바깥이 아닌 곳)에 있으면 떠난다. 사고, 싸움, 묻는 중에는 미룬다
export function depart(w: World): void {
  const h = hour(w);
  if (h < FROM || h >= TO || w.ev.on || w.fight || w.ask || w.plea) return;
  for (const id of Object.keys(w.leave) as Npc[]) {
    const l = w.leave[id]!;
    const p = w.people.find((q) => q.id === id);
    if (w.day < l.day + WAIT || !p || p.hidden || wild(p.place)) continue;
    leave(w, p, id, l);
    return;
  }
}
function leave(w: World, p: Person, id: Npc, l: Leave): void {
  delete w.leave[id];
  const [lo, span] = FOLK.includes(id) ? [20, 21] : [10, 21]; // 원래 여섯은 늘, 새 사람은 셋에 하나 돌아온다
  const back = FOLK.includes(id) || rnd(w) < 1 / 3 ? w.day + lo + Math.floor(rnd(w) * span) : undefined;
  w.gone[id] = back === undefined ? { day: w.day, why: l.why } : { day: w.day, why: l.why, back };
  w.party = w.party.filter((q) => q !== id);
  w.guests = w.guests.filter((q) => q !== id);
  w.arcs = w.arcs.filter((a) => a.a !== id && a.b !== id);
  for (const k of Object.keys(w.wish) as Npc[]) if (k === id || w.wish[k]!.to === id) delete w.wish[k];
  if (w.ev.pal?.id === id && !w.ev.pal.over) Object.assign(w.ev.pal, { over: true, until: w.t }); // 동업도 끝난다
  log(w, goneLine(id, l.why), ['me', id], -1); // 알림이 뜨는 일이라 어디 있든 적는다
  note(w, 'gone', id); // 배웅한 이웃이 안다
  stop(w, p);
  p.later = null;
  say(p, BYE[VOICE[id]], 3.5, undefined, 0);
  // 가까운 이웃이 하던 일을 멈추고 손을 흔든다
  const near = w.people.filter((q) => q.id !== 'me' && q !== p && !w.gone[q.id as Npc] && q.place === p.place && !q.hidden && !(w.fight?.side[q.id]));
  near.sort((a, b) => rel(w, id, b.id) - rel(w, id, a.id));
  for (const q of near.slice(0, WAVE)) {
    stop(w, q);
    q.steps.push({ k: 'stay', anim: 'yes', dur: 4, face: p, start() { say(q, SEE_OFF[VOICE[q.id as Npc]], 3, id, 1); } });
  }
  walkOut(w, p);
}
// 떠난 사람은 마을 어귀로 걸어가 사라진다. 멈춰 서면 decide가 다시 부른다
export function walkOut(w: World, p: Person): void {
  if (p.place !== 'village') { if (!travel(w, p, 'village')) gone(w, p); return; }
  const [x, z] = at(p);
  if ((x === GATE[0] && z === GATE[1]) || !walkTo(w, p, GATE)) { gone(w, p); return; }
  p.steps.push({ k: 'do', run: () => gone(w, p) });
}
const gone = (w: World, p: Person) => { stop(w, p); w.people = w.people.filter((q) => q !== p); };

// ── 돌아오기 ──
// 떠날 때의 말에 「떠났던」을 붙인다
export const backLine = (id: Npc, why: Why): string => `${why === 'call' ? CALL[id].why : WHY[why]} 떠났던 ${J(nameOf(id), '이', '가')} 돌아왔다.`;
// 틱마다: 돌아올 날이 된 사람이 낮에 마을 어귀로 걸어 들어온다. 새 사람은 자리가 나야 한다
export function comeBack(w: World): void {
  const h = hour(w);
  if (!me(w) || w.orders.length || w.fight || w.ev.on || h < 9 || h >= 18) return;
  const id = (Object.keys(w.gone) as Npc[]).find((k) => { const g = w.gone[k]!; return g.back !== undefined && w.day >= g.back && !w.people.some((p) => p.id === k); });
  if (!id) return;
  if (COMERS.includes(id) && COMERS.filter((c) => living(w).includes(c)).length >= room(w)) return;
  const g = w.gone[id]!;
  delete w.gone[id];
  for (const k of ['held', 'sore', 'hold', 'tale']) delete w.told[`${k}:${id}`];
  w.told[`back:${id}`] = w.day;
  w.told[`went:${id}`] = WHYS.indexOf(g.why);
  if (COMERS.includes(id)) w.told[`stay:${id}`] = w.day; // 돌아오면 눌러앉은 것으로 친다
  if (g.why === 'sulk') w.rel[pk('me', id)] = 0; // 시간이 지나 풀렸다
  w.people.splice(w.people.findIndex((q) => q.id === 'me'), 0, person(id, 'village', GATE));
  log(w, backLine(id, g.why), ['me', id], 1); // 알림이 뜨는 일이라 어디 있든 적는다
  note(w, 'back', id);
}
// 돌아온 지 며칠째인가(돌아온 날이 0). 돌아온 적이 없으면 -1
export const backFor = (w: World, id: Npc): number => (w.told[`back:${id}`] === undefined ? -1 : w.day - w.told[`back:${id}`]);
// 돌아와서 나와 처음 말을 나눌 때: p가 q에게 하는 말과 대답. 아니면 null
export function tale(w: World, p: Person, q: Person): { text: string; tone: 1; reply: string; heard: () => void; fixed: true } | null {
  const id = (p.id === 'me' ? q.id : q.id === 'me' ? p.id : null) as Npc | null;
  if (!id || backFor(w, id) < 0 || w.told[`tale:${id}`] !== undefined) return null;
  const why = WHYS[w.told[`went:${id}`] ?? 2]; // 떠났던 까닭(돌아올 때 적는다)
  const line = why === 'call' ? TALE[id] : TALE[why][VOICE[id]];
  const heard = () => { w.told[`tale:${id}`] = w.day; };
  return p.id === 'me' ? { text: WB.ask, tone: 1, reply: line, heard, fixed: true } : { text: line, tone: 1, reply: WB.glad, heard, fixed: true };
}
