// 들어오는 사람(설계: 오고 가는 사람 6절). 떠나기와 돌아오기는 아직 없다
import { note } from './news';
import { CAST, COMERS, type Npc } from '../data/folk';
import { CUE, REACT } from '../data/lines';
import { GATE } from '../data/places';
import { walkTo } from './act';
import { hash } from './floor';
import { J, bond, fact, hour, log, me, nameOf, person, rnd, say, type Person, type World } from './world';

const FIRST = 3; // 첫 새 사람이 오는 날
const GAP = [6, 4, 3]; // 마을 단계마다 오는 간격(일)
const ROOM = [1, 3, 5]; // 마을 단계마다 함께 살 수 있는 새 사람
const SWAY = 0.3; // 간격의 흔들림(±). 저장할 것이 없게 판의 뿌리와 온 사람 수로 정한다
const SQUARE: [number, number] = [16, 11]; // 와서 자기소개를 하는 광장 자리
export const WELCOME = { warm: 8, tour: 12, nod: 2 } as const; // 맞이하기마다 오르는 사이
export const TOUR = 30; // 마을을 구경시켜 주는 데 드는 시간(분)

const sameDay = (w: World, t: number) => Math.floor(t / 1440) + 1 === w.day;
// 마을 어귀에 나타나 마을 사람이 된다
export function come(w: World, id: Npc): Person {
  w.came[id] = w.day;
  const p = person(id, 'village', GATE);
  w.people.splice(w.people.findIndex((q) => q.id === 'me'), 0, p);
  return p;
}
// 때가 되면 다음 새 사람이 낮에 걸어 들어온다. 사고가 난 날, 싸우거나 내가 시킨 일을 하는 중에는 오지 않는다
const stageOf = (w: World) => Math.min(w.town.stage, GAP.length - 1);
// 지금 마을에서 함께 살 수 있는 새 사람 수
export const room = (w: World) => ROOM[stageOf(w)];
// 다음 새 사람이 오는 날(이날부터 올 수 있다)
export function due(w: World): number {
  const days = Object.values(w.came);
  if (!days.length) return FIRST;
  const gap = GAP[stageOf(w)];
  return Math.max(...days) + Math.round(gap * (1 - SWAY + 2 * SWAY * (hash(w.root, 'came', days.length) % 1000) / 999));
}
// 다음에 올 사람. 첫 사람은 대장장이 브람, 그다음은 아직 안 온 사람 중에서
const pickNext = (w: World): Npc | undefined => {
  const left = COMERS.filter((c) => w.came[c] === undefined);
  return left[0] === COMERS[0] ? left[0] : left[Math.floor(rnd(w) * left.length)];
};
export function arrive(w: World): void {
  if (COMERS.every((c) => w.came[c] !== undefined) || !me(w) || w.orders.length || w.fight || w.ev.on || hour(w) < 9 || hour(w) >= 18) return;
  if (COMERS.filter((c) => w.came[c] !== undefined && !w.gone[c]).length >= room(w) || w.day < due(w)) return; // 떠난 새 사람의 자리는 빈다
  if (Object.values(w.ev.last).some((t) => sameDay(w, t))) return;
  const id = pickNext(w)!;
  const p = come(w, id);
  const c = CAST[id];
  fact(w, 'came');
  log(w, `${c.title} ${J(c.name, '이', '가')} 마을에 왔다.`, ['me', id], 1); // 알림이 뜨는 일이라 어디 있든 적는다
  note(w, 'came', id);
  if (walkTo(w, p, SQUARE)) p.steps.push({ k: 'stay', anim: 'talk', dur: 4, start: () => say(p, c.intro!, 4) });
  p.steps.push({ k: 'do', run: () => fact(w, `in:${id}`) }); // 자기소개를 마쳤다
}
// 아직 맞이하지 않은 새 사람 곁에 가면 어떻게 맞을지 묻는다. 온 날에는 자기소개를 마친 뒤에. 맞이한 날은 told에 적는다(저장된다)
const unmet = (w: World) => COMERS.find((id) => w.came[id] !== undefined && w.told[`welcome:${id}`] === undefined);
export function welcome(w: World, m: Person): void {
  const id = unmet(w);
  const p = id && w.people.find((q) => q.id === id);
  if (!p || (w.came[id!] === w.day && w.days[`in:${id}`] !== w.day) || p.hidden || w.fight || p.place !== m.place || Math.hypot(p.x - m.x, p.z - m.z) > 2) return;
  w.ask = 'welcome';
}
export function greetNew(w: World, c: keyof typeof WELCOME): void {
  const id = unmet(w)!;
  w.told[`welcome:${id}`] = w.day;
  bond(w, 'me', id, WELCOME[c]);
  const p = w.people.find((q) => q.id === id)!;
  say(p, c === 'nod' ? CUE[id].yes[0] : REACT[id].talk.best[1], 3, 'me', 1);
  if (c === 'tour') { w.t += TOUR; log(w, `${nameOf(id)}에게 마을을 구경시켜 주었다.`, ['me', id], 1); }
}
export const welcomeTitle = (w: World): [string, string] => { const c = CAST[unmet(w)!]; return [`${J(c.name, '이', '가')} 마을에 왔어요.`, `${J(c.title!, '이래요', '래요')}. 어떻게 맞을까요?`]; };
// 누르면 보이는 한 줄. 온 날부터 사흘 동안
export const newly = (w: World, id: Npc): string => {
  const b = w.told[`back:${id}`] === undefined ? 9 : w.day - w.told[`back:${id}`];
  if (b < 3) return b === 0 ? '오늘 마을에 돌아왔어요.' : `돌아온 지 ${['', '이틀', '사흘'][b]}째예요.`;
  const d = w.came[id] === undefined ? 9 : w.day - w.came[id]!;
  return d === 0 ? '오늘 마을에 새로 왔어요.' : d < 3 ? `마을에 온 지 ${['', '이틀', '사흘'][d]}째예요.` : '';
};
