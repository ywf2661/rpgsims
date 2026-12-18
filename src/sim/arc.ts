// 사이의 갈래: 마을 사람끼리 사이가 아주 나쁘거나 아주 좋아지면 한 번뿐인 일이 여러 날에 걸쳐 이어진다
// 크게 싸움(feud): 싸운다 → 이튿날 착하거나 느긋한 쪽이 사과하거나, 아니면 서로 피한다. 내가 달랠 수도 있다
// 붙어 다님(pal): 서로 곁에 가고, 한 사람이 다치면 다른 사람이 국을 들고 간다
import type { Npc } from '../data/folk';
import { isShop, wild, type ShopId } from '../data/places';
import { asleep, beside, stop, travel, walkTo } from './act';
import { approach, busy, goHide } from './live';
import { note, voiceOf, type Voice } from './news';
import { keeper } from './town';
import { J, bond, has, homeOf, hour, living, log, mate, nameOf, rel, rnd, say, shopAt, sizeOf, type Id, type Person, type World } from './world';

export type ArcK = 'feud' | 'pal';
// fought: 싸운 날, sorry: 사과하러 간다, shun: 서로 피한다, on: 붙어 다닌다, fed: 국까지 갖다줬다, done: 끝났다
export type Step = 'fought' | 'sorry' | 'shun' | 'on' | 'fed' | 'done';
export type Arc = { k: ArcK; a: Npc; b: Npc; step: Step; day: number };
export const ARCS: ArcK[] = ['feud', 'pal'];
export const STEPS: Step[] = ['fought', 'sorry', 'shun', 'on', 'fed', 'done'];
const FEUD = -35; // 이 아래면 크게 싸운다
const PAL = 50; // 이 위면 붙어 다닌다
const NEAR = 6; // 이만큼 가까이 있어야 싸운다
const SHY = 8; // 피하는 사람은 이만큼 안으로 오면 자리를 뜬다
const OK = -5; // 화해하면 사이가 이만큼은 된다
const KEEP = 25; // 사이가 이 아래로 내려가면 더는 붙어 다니지 않는다

const I = (s: string) => J(s, '이', '가');
const With = (id: Id) => J(nameOf(id), '과', '와');
const Topic = (id: Id) => J(nameOf(id), '은', '는');
const v = (id: Npc) => voiceOf(id) as Voice;
const by = (w: World, id: Id) => w.people.find((p) => p.id === id)!;
// 마을이나 주점에 나와 있고, 나와 함께 다니지 않는 사람
const free = (w: World, p: Person) => !p.hidden && !wild(p.place) && !w.party.includes(p.id as Npc) && !w.guests.includes(p.id as Npc);
const dist = (p: Person, q: Person) => Math.hypot(p.x - q.x, p.z - q.z);

// 크게 싸울 때 오가는 말, 사과, 달랠 때 대답, 국
const OPEN: Record<Voice, string> = { ban: '너 진짜 왜 그래?', yo: '더는 못 참아요!', old: '어디서 큰소리인가!' };
const BACK: Record<Voice, string> = { ban: '너야말로 왜 그래!', yo: '그쪽이 먼저잖아요!', old: '허, 적반하장이구먼' };
const END: Record<Voice, string> = { ban: '됐어, 말을 말자', yo: '이제 말도 하지 마요', old: '에잉, 말을 말지' };
const SORRY: Record<Voice, string> = { ban: '내가 심했어, 미안', yo: '제가 심했어요', old: '내가 심했네, 미안하네' };
const FORGIVE: Record<Voice, string> = { ban: '나도 미안해', yo: '저도 미안해요', old: '나도 미안하네' };
const HEED: Record<Voice, string> = { ban: '알았어, 풀게', yo: '네, 풀어 볼게요', old: '허허, 그러지' };
const SOUP: Record<Voice, string> = { ban: '스프 끓여 왔어', yo: '스프 끓여 왔어요', old: '스프를 좀 끓여 왔네' };
export const LINES = { OPEN, BACK, END, SORRY, FORGIVE, HEED, SOUP };

export const arcOf = (w: World, k: ArcK, a: Id, b: Id) => w.arcs.find((x) => x.k === k && ((x.a === a && x.b === b) || (x.a === b && x.b === a)));
// 이 사람이 싸우고 아직 안 푼 갈래
export const feudOf = (w: World, id: Id) => w.arcs.find((x) => x.k === 'feud' && x.step !== 'done' && (x.a === id || x.b === id));
const other = (x: Arc, id: Id) => (x.a === id ? x.b : x.a);

// tick마다: 갈래가 생기거나 다음 걸음으로 간다
export function arcs(w: World): void {
  const h = hour(w);
  const folk = living(w);
  for (let i = 0; i < folk.length; i++) for (let j = i + 1; j < folk.length; j++) {
    const [a, b] = [folk[i], folk[j]];
    const r = rel(w, a, b);
    if (r <= FEUD && !arcOf(w, 'feud', a, b) && h >= 8 && h < 22) brawl(w, a, b);
    if (r >= PAL && !arcOf(w, 'pal', a, b)) {
      w.arcs.push({ k: 'pal', a, b, step: 'on', day: w.day });
      log(w, `${With(a)} ${Topic(b)} 요즘 늘 붙어 다닌다.`, [a, b], 1);
    }
  }
  for (const x of w.arcs) {
    if (x.k === 'feud') {
      if ((x.step === 'sorry' || x.step === 'shun') && rel(w, x.a, x.b) >= -12) x.step = 'done'; // 다른 일로 풀렸다
      if (x.step !== 'fought' || w.day === x.day || h < 7) continue;
      // 이튿날: 착하거나 느긋한 사람이 있으면 사과하러 가고, 없으면 서로 피한다
      x.step = [x.b, x.a].some((id) => has(w, { id }, 'kind') || has(w, { id }, 'easy')) ? 'sorry' : 'shun';
      if (x.step === 'shun') {
        log(w, `${With(x.a)} ${Topic(x.b)} 서로 피한다.`, [x.a, x.b], -1);
        note(w, 'shun', x.a, { b: x.b });
      }
    } else if (x.step === 'on' && h >= 9 && h < 17) for (const [p, q] of [[x.a, x.b], [x.b, x.a]] as const) if (soup(w, x, by(w, p), q)) break;
  }
}
// 한곳에 가까이 있으면 크게 싸운다. 욱하는 사람이 먼저 언성을 높인다
function brawl(w: World, a: Npc, b: Npc): void {
  const [p, q] = [by(w, a), by(w, b)];
  if (!free(w, p) || !free(w, q) || p.place !== q.place || dist(p, q) > NEAR) return;
  const [x, y] = has(w, q, 'hot') && !has(w, p, 'hot') ? [q, p] : [p, q];
  const [X, Y] = [x.id as Npc, y.id as Npc];
  for (const [s, t] of [[x, y], [y, x]]) { stop(w, s); s.dir = Math.atan2(t.x - s.x, t.z - s.z); s.steps.push({ k: 'stay', anim: 'talk', dur: 5, face: t }); }
  say(x, OPEN[v(X)], 3.2, Y, -1);
  x.later = { t: 3.4, text: END[v(X)], to: Y, tone: -1 };
  y.say = '';
  y.later = { t: 1.6, text: BACK[v(Y)], to: X, tone: -1 };
  w.arcs.push({ k: 'feud', a: X, b: Y, step: 'fought', day: w.day });
  log(w, `${With(X)} ${I(nameOf(Y))} ${x.place === 'tavern' ? '주점' : '마을 한복판'}에서 크게 싸웠다.`, [X, Y], -1);
  note(w, 'brawl', X, { b: Y });
  bond(w, X, Y, -6);
}
// 사과한다. 받아 준다
function sorry(w: World, x: Arc, p: Person, q: Person): void {
  if (x.step !== 'sorry') return;
  say(p, SORRY[v(p.id as Npc)], 3.2, q.id, 1);
  q.later = { t: 1.6, text: FORGIVE[v(q.id as Npc)], to: p.id, tone: 1 };
  make(w, x);
  log(w, `${I(nameOf(p.id))} ${nameOf(q.id)}에게 ${w.day - x.day > 1 ? '지난' : '어제'} 일을 사과했다.`, [p.id, q.id], 1);
  note(w, 'sorry', p.id, { b: q.id });
}
// 화해한다
function make(w: World, x: Arc): void {
  x.step = 'done';
  bond(w, x.a, x.b, Math.max(0, OK - rel(w, x.a, x.b)));
}
// 내가 달랜다(deal.ts의 'soothe'). 나와 친구인 사람의 말은 듣는다
export function soothe(w: World, id: Npc, q: Person): void {
  const x = feudOf(w, id);
  if (!x) return;
  q.later = { t: 1.4, text: HEED[v(id)], to: 'me', tone: 1 };
  make(w, x);
  log(w, `내 말에 ${With(x.a)} ${I(nameOf(x.b))} 화해했다.`, ['me', x.a, x.b], 1);
  note(w, 'calm', 'me', { b: x.a, c: x.b, to: [x.a, x.b] });
  bond(w, 'me', id, 3);
}
// 다친 사람에게 국을 들고 간다. 한 번뿐이다
function soup(w: World, x: Arc, p: Person, id: Npc): boolean {
  const q = by(w, id);
  if (q.hidden !== 'home' || !w.mates[id]?.hurt || !free(w, p) || busy(p) || p.bowl || rel(w, x.a, x.b) < KEEP) return false;
  stop(w, p);
  p.bowl = true; // 국그릇을 들고 간다. 가는 길에 말을 걸어도 멈추지 않는다. 다른 일로 멈추면 나중에 다시 간다
  if (p.place !== 'village') travel(w, p, 'village');
  const door = homeOf(w, id);
  p.steps.push({ k: 'do', run: () => void walkTo(w, p, door) }, { k: 'stay', anim: 'fold', dur: 4, done: () => {
    p.bowl = false;
    if (x.step !== 'on') return;
    x.step = 'fed';
    say(p, SOUP[v(p.id as Npc)], 3.2, null, 1);
    log(w, `${I(nameOf(p.id))} 다친 ${nameOf(id)}에게 스프를 가져다줬다.`, [p.id, id], 1);
    note(w, 'soup', p.id, { b: id });
    bond(w, p.id, id, 5);
    mate(w, id).hp += 10;
  } });
  return true;
}

// live.ts의 wants에 더할 일들
type Want = [score: number, name: string, act: () => boolean];
export function pull(w: World, p: Person): Want[] {
  const id = p.id as Npc;
  if (p.id === 'me' || !free(w, p)) return [];
  const want: Want[] = [];
  for (const x of w.arcs) {
    if (x.a !== id && x.b !== id) continue;
    const q = by(w, other(x, id));
    if (q.hidden || asleep(q) || wild(q.place)) continue; // 자는 사람은 찾아가지 않는다
    const same = q.place === p.place;
    if (x.k === 'feud' && x.step === 'sorry' && (has(w, p, 'kind') || has(w, p, 'easy'))) {
      if (!same) want.push([40, '', () => travel(w, p, q.place)]);
      else if (!busy(q)) want.push([80, 'chat', () => approach(w, p, q, () => sorry(w, x, p, q))]);
    }
    if (x.k === 'feud' && x.step === 'shun' && same && dist(p, q) < SHY) want.push([70, '', () => shun(w, p, q)]);
    const work = isShop(q.place) && keeper(w, shopAt(w, q.place as ShopId)?.k ?? 'inn') === q.id; // 가게에서 일하는 동안은 따라 들어가지 않는다
    if (x.k === 'pal' && x.step !== 'done' && rel(w, x.a, x.b) >= KEEP && !work) {
      if (!same) want.push([55 + rnd(w) * 15, '', () => travel(w, p, q.place)]);
      else if (dist(p, q) > 3 && !(q.last === 'pal' && q.steps[0]?.k === 'walk')) want.push( // 저쪽이 오고 있으면 기다린다
        [60 + rnd(w) * 15 + (dist(p, q) > 10 ? 20 : 0), 'pal', () => { const path = beside(w, p, q); if (!path) return false; p.steps.push({ k: 'walk', path }, { k: 'stay', anim: 'idle', dur: 1 }); return true; }]);
      else if (dist(p, q) <= 3 && q.steps[0]?.k === 'use') want.push([55 + rnd(w) * 10, 'pal', () => { p.steps.push({ k: 'stay', anim: 'idle', dur: 5, face: q }); return true; }]); // 저쪽이 무얼 하는 동안 곁에서 기다린다
    }
  }
  return want;
}
// 피한다: 주점이면 나가고(저녁이면 일찍 집에 들어간다), 마을이면 먼 데로 간다
function shun(w: World, p: Person, q: Person): boolean {
  if (p.place === 'tavern') { travel(w, p, 'village'); if (hour(w) >= 17) p.steps.push({ k: 'do', run: () => goHide(w, p, 'home') }); return true; }
  const [W, H] = sizeOf(w, p.place); // 숲(아직 안 연 땅)은 빼고 고른다
  const cells: [number, number][] = Array.from({ length: 8 }, () => [Math.floor(rnd(w) * W), Math.floor(rnd(w) * H)]);
  cells.sort((a, b) => Math.hypot(b[0] - q.x, b[1] - q.z) - Math.hypot(a[0] - q.x, a[1] - q.z));
  return cells.some((c) => Math.hypot(c[0] - q.x, c[1] - q.z) > SHY + 2 && walkTo(w, p, c));
}
