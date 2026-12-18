// 바람: 마을 사람마다 지금 원하는 것 하나. 아침에 생기고, 며칠에 걸쳐 스스로 좇고, 이루면 소식이 된다
import { CAST, type Npc } from '../data/folk';
import { isHouse, wild } from '../data/places';
import { find, go, stop, travel, walkTo } from './act';
import { approach, busy, canWork, chat, metLately, work } from './live';
import { note } from './news';
import { offToday } from './errand';
import { J, gearOf, has, homeOf, hour, living, log, mate, nameOf, rel, rnd, type Id, type Person, type World } from './world';

export type WishK = 'buy' | 'slay' | 'friend' | 'mend';
// to: 친해지거나 화해할 사람, n: 모은 은화, day: 품은 날, tried: 대왕슬라임에게 덤빈 날, help: 내가 도왔다
export type Wish = { k: WishK; to?: Id; n: number; day: number; tried?: number; help?: true };
export const WISHES: WishK[] = ['buy', 'slay', 'friend', 'mend'];
export const COST = 40; // 새 무기 값
const PAY = 12; // 일거리 하나에 모이는 은화
const GIVE_UP = 5; // 이만큼(날) 못 이루면 그만둔다
const FRIEND = 25;
const FOE = -12; // 이 아래면 화해하고 싶다
const SLAY: [from: number, to: number] = [9, 15]; // 대왕슬라임에게 덤비러 나가는 때

const I = (s: string) => J(s, '이', '가');
const With = (id: Id) => J(nameOf(id), '과', '와');
const others = (w: World, id: Npc): Id[] => [...living(w).filter((q) => q !== id), ...(w.hero ? ['me' as const] : [])];

// 아침에 일어나면 바람이 없는 사람에게 하나 생긴다. 이룬 다음 날은 쉰다
export function hope(w: World, id: Npc): void {
  if (w.wish[id] || (w.wished[id] ?? -9) >= w.day - 1) return;
  const t = (k: Parameters<typeof has>[2], n: number) => (has(w, { id }, k) ? n : 0);
  const likes = (q: Id) => has(w, { id: q }, CAST[id].likes);
  const friend = others(w, id).filter((q) => rel(w, id, q) < FRIEND - 10 && rel(w, id, q) >= FOE).sort((a, b) => +likes(b) - +likes(a) || rel(w, id, b) - rel(w, id, a))[0];
  const foe = others(w, id).filter((q) => rel(w, id, q) < FOE).sort((a, b) => rel(w, id, a) - rel(w, id, b))[0];
  const ways: [WishK, number, Id?][] = [
    ['buy', !CAST[id].worker && gearOf(w, id, 'weapon') < 2 ? 1 + t('greedy', 4) : 0], // 싸우지 않는 사람은 무기와 대왕슬라임을 바라지 않는다
    ['slay', CAST[id].worker ? 0 : t('brave', 4)],
    ['friend', friend ? 1 + t('kind', 2) + t('timid', 2) + t('talky', 1) : 0, friend],
    ['mend', foe ? 2 + t('easy', 2) + t('kind', 2) : 0, foe],
  ];
  const all = ways.reduce((a, [, n]) => a + n, 0);
  let r = rnd(w) * all;
  if (!all) return; // 바랄 것이 없다
  const [k, , to] = ways.find(([, n]) => (r -= n) < 0) ?? ways[0];
  w.wish[id] = { k, n: 0, day: w.day, ...(to ? { to } : {}) };
  const A = I(nameOf(id));
  log(w, k === 'buy' ? `${A} 새 무기를 사려고 은화를 모으기 시작했다.` : k === 'slay' ? `${A} 대왕슬라임을 혼자 잡겠다고 벼른다.` : `${A} ${With(to!)} ${k === 'friend' ? '친해지고' : '화해하고'} 싶어 한다.`, [id, ...(to ? [to] : [])], 0);
}
// 속마음(누르면 보인다)
export function mind(w: World, id: Npc): string {
  const h = w.wish[id];
  if (!h) return '';
  if (h.k === 'buy') return `새 무기를 사려고 은화를 모은다(${Math.min(h.n, COST)}/${COST}닢)`;
  if (h.k === 'slay') return '대왕슬라임을 혼자 잡고 싶어 한다';
  return `${With(h.to!)} ${h.k === 'friend' ? '친해지고' : '화해하고'} 싶어 한다`;
}
// 바람을 이룬다
function done(w: World, id: Npc, text: string, ids: Id[] = [id]): void {
  for (const x of ids) if (x !== 'me') { delete w.wish[x]; w.wished[x] = w.day; }
  log(w, text, ids, 1);
}

// 하루가 바람 쪽으로 기운다: live.ts의 wants에 더할 일들
type Want = [score: number, name: string, act: () => boolean];
export function drive(w: World, p: Person): Want[] {
  const id = p.id as Npc;
  const h = w.wish[id];
  if (!h || p.id === 'me' || wild(p.place)) return [];
  if (h.k === 'buy') {
    if (h.n >= COST && p.place === 'village' && hour(w) >= 8 && hour(w) < 18) return [[90, '', () => buy(w, p)]];
    return canWork(w, p) && p.place === 'village' ? [[45, '', () => work(w, p)]] : [];
  }
  if (h.k === 'slay') return [];
  const q = w.people.find((x) => x.id === h.to)!;
  if (q.hidden || wild(q.place) || q.place === 'home' || (isHouse(q.place) && q.place !== p.place)) return []; // 남의 집까지 쫓아가지 않는다
  if (q.place !== p.place) return [[22, '', () => travel(w, p, q.place)]];
  if (busy(q) || metLately(w, p, q)) return [];
  return [[50, 'chat', () => approach(w, p, q, () => chat(w, p, q, h.k === 'mend' ? 10 : 6))]]; // 화해하려면 먼저 숙이고 들어간다
}
// 일거리를 마치면 은화가 모인다
export function earn(w: World, id: Npc): void {
  const h = w.wish[id];
  if (h?.k === 'buy') h.n += PAY;
}
// 내가 선물하면 바람에 보탠다
export function chip(w: World, id: Npc, n: number): void {
  const h = w.wish[id];
  if (h?.k !== 'buy') return;
  h.n += n;
  h.help = true;
}
function buy(w: World, p: Person): boolean {
  const s = find(w, p.place, 'stall')[0];
  return !!s && go(w, p, ...s, {
    anim: 'fold', dur: 6,
    done() {
      const id = p.id as Npc;
      const h = w.wish[id];
      if (h?.k !== 'buy') return;
      const o = mate(w, id);
      o.weapon = Math.min(2, (o.weapon ?? 0) + 1);
      note(w, 'bought', id);
      if (h.help) note(w, 'help', 'me', { b: id });
      done(w, id, `${I(nameOf(id))} 모은 은화로 새 무기를 샀다.`);
    },
  });
}

// 대왕슬라임을 바라면 낮에 초원에 나가 혼자 덤빈다. 하루 한 번. 할 일을 넣었으면 true
export function dare(w: World, p: Person): boolean {
  const id = p.id as Npc;
  const h = w.wish[id];
  const hr = hour(w);
  if (p.id === 'me' || h?.k !== 'slay' || (h.tried ?? 0) >= w.day || (w.party.includes(id) && !offToday(w, id)) || w.guests.includes(id) || mate(w, id).hurt || hr < SLAY[0] || hr >= SLAY[1]) return false;
  const king = w.foes.find((f) => f.kind === 'king' && !f.mad);
  if (!king) { h.tried = w.day; return false; } // 오늘은 없다
  if (p.place !== king.place) return travel(w, p, king.place);
  if (Math.hypot(king.x - p.x, king.z - p.z) > 1.6) return walkTo(w, p, [Math.floor(king.x), Math.floor(king.z)]) || (p.steps.push({ k: 'stay', anim: 'idle', dur: 2 }), true);
  p.dir = Math.atan2(king.x - p.x, king.z - p.z);
  p.steps.push({ k: 'stay', anim: 'sword', dur: 6, done: () => duel(w, p) });
  return true;
}
// 레벨과 무기에 따라 이긴다. 지면 그날 저녁까지 집에서 쉬고 이튿날은 덤비지 않는다
function duel(w: World, p: Person): void {
  const id = p.id as Npc;
  const h = w.wish[id];
  const king = w.foes.find((f) => f.kind === 'king' && !f.mad && f.place === p.place);
  if (h?.k !== 'slay' || !king) return;
  h.tried = w.day;
  const o = mate(w, id);
  if (rnd(w) < 0.2 + (o.lv - 1) * 0.1 + (o.weapon ?? 0) * 0.1) {
    w.foes = w.foes.filter((f) => f !== king);
    w.slain.push(king.id);
    note(w, 'slew', id, { f: 'king' });
    done(w, id, `${I(nameOf(id))} 혼자서 대왕슬라임을 잡았다.`);
    return;
  }
  note(w, 'lost', id, { f: 'king' });
  log(w, `${I(nameOf(id))} 혼자 대왕슬라임에게 덤볐다가 쓰러졌다.`, [id], -1);
  o.hurt = (w.day - 1) * 1440 + 17 * 60; // 저녁에는 털고 일어난다
  h.tried = w.day + 1; // 이튿날은 몸을 사린다
  stop(w, p);
  const [x, z] = homeOf(id);
  Object.assign(p, { place: 'village', x: x + 0.5, z: z + 0.5, hidden: 'home', say: '', later: null }); // 실려 간다
}
// 나와 함께 대왕슬라임을 잡으면 바람을 이룬다
export function slewWith(w: World, ids: Id[]): void {
  for (const id of ids) {
    if (id === 'me' || w.wish[id]?.k !== 'slay') continue;
    note(w, 'help', 'me', { b: id });
    done(w, id, `${I(nameOf(id))} 나와 함께 대왕슬라임을 잡았다.`);
  }
}
// 친해지거나 화해하면 이루고, 오래 못 이루면 그만둔다
export function check(w: World): void {
  for (const id of living(w)) {
    const h = w.wish[id];
    if (!h) continue;
    const to = h.to!;
    const both = to !== 'me' && w.wish[to]?.k === h.k && w.wish[to]?.to === id; // 서로 같은 것을 바랐다
    const ids = both ? [id, to] : [id];
    if (h.k === 'friend' && rel(w, id, to) >= FRIEND) done(w, id, both ? `${With(id)} ${I(nameOf(to))} 바라던 대로 친해졌다.` : `${I(nameOf(id))} 바라던 대로 ${With(to)} 친해졌다.`, ids);
    else if (h.k === 'mend' && rel(w, id, to) >= 0) { note(w, 'mend', id, { b: to }); done(w, id, to === 'me' ? `${I(nameOf(id))} 나와 화해했다.` : `${With(id)} ${I(nameOf(to))} 화해했다.`, ids); }
    else if (w.day - h.day >= GIVE_UP) delete w.wish[id];
  }
}
