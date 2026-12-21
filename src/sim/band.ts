// 다른 파티: 모험을 떠난 마을 사람 둘이 바깥에 나와 괴물을 잡는다. 같은 곳에서 마주치면 싸우는 태도대로 한다
import { note } from './news';
import { CAST, FOLK, type Npc } from '../data/folk';
import { JOBS } from '../data/hero';
import { wild, type Wild } from '../data/places';
import { travel, walkTo } from './act';
import type { Meet } from './den';
import type { Mood } from '../data/plan';
import { order } from './orders';
import { CUE } from '../data/lines';
import { J, bond, hour, log, lvOf, nameOf, pick, rnd, say, sheet, statOf, type Foe, type Person, type World } from './world';

// 오늘 모험을 떠나는 날인가. 하루에 둘씩 번갈아 간다. 동료와 마을 일을 하는 사람은 따로 떠나지 않는다
export const away = (w: World, id: Npc) => !CAST[id].worker && !w.party.includes(id) && (FOLK.indexOf(id) + w.day) % 3 === 0;
export const KILLS = 2; // 한 일행이 하루에 잡는 괴물. 내 몫을 남긴다
const DONE = KILLS + 1; // 나와 함께 싸웠으면 오늘 모험은 끝이다
const OUT = 8; // 괴물이 다시 나오는 아침에 떠난다
const BACK = 16.5; // 이때가 되면 마을로 돌아온다
const MEET = 6; // 이만큼 가까우면 마주친 것이다
// 오늘 가는 곳. 날마다 초원과 던전 1층을 번갈아 간다
export const ground = (w: World): Wild => (w.day % 2 ? 'meadow' : 'cave1');
// 함께 떠나는 둘은 같은 번호다
const pairOf = (id: Npc) => FOLK.indexOf(id) % 3;
const kills = (w: World, id: Npc) => (w.bag.day === w.day ? w.bag.n[pairOf(id)] ?? 0 : 0);
function count(w: World, id: Npc, n: number): void {
  if (w.bag.day !== w.day) w.bag = { day: w.day, n: [] };
  w.bag.n[pairOf(id)] = n;
}
const far = (w: World, id: Npc) => ['ranger', 'wizard', 'cleric'].includes(sheet(w, id).job);

// 모험을 떠난 사람의 낮. 할 일을 넣었으면 true. 오늘 모험이 끝났으면 false(마을에서 평소처럼 지낸다)
export function venture(w: World, p: Person): boolean {
  const id = p.id as Npc;
  const h = hour(w);
  if (!away(w, id)) return false;
  if (!wild(p.place)) return h >= OUT && h < BACK && kills(w, id) < KILLS && travel(w, p, ground(w));
  if (h >= BACK || kills(w, id) >= DONE) {
    if (!travel(w, p, 'village')) return false;
    p.steps.push({ k: 'do', run: () => { say(p, pick(w, CUE[id].back)); log(w, `${J(nameOf(id), '이', '가')} 모험에서 돌아왔다.`, [id]); } });
    return true;
  }
  const d = (f: Foe) => Math.hypot(f.x - p.x, f.z - p.z);
  const f = kills(w, id) < KILLS ? w.foes.filter((q) => q.place === p.place && !q.mad && q.kind !== 'king' && q.kind !== 'dragon').sort((a, b) => d(a) - d(b))[0] : undefined;
  if (!f) { p.steps.push({ k: 'stay', anim: 'idle', dur: 3 }); return true; } // 오늘 몫을 다 잡았으면 쉬다가 돌아간다
  if (d(f) > (far(w, id) ? 4.5 : 1.4)) {
    if (!walkTo(w, p, [Math.floor(f.x), Math.floor(f.z)])) p.steps.push({ k: 'stay', anim: 'idle', dur: 2 });
    return true;
  }
  const job = sheet(w, id).job;
  p.dir = Math.atan2(f.x - p.x, f.z - p.z);
  p.steps.push({ k: 'stay', anim: job === 'warrior' ? 'sword' : far(w, id) ? 'spell' : 'punch', dur: 1.6, done: () => hit(w, p, f) });
  return true;
}
// 한 대 친다. 나와 싸우는 괴물은 건드리지 않는다
function hit(w: World, p: Person, f: Foe): void {
  const id = p.id as Npc;
  if (!w.foes.includes(f) || f.mad || p.place !== f.place) return;
  f.hp -= Math.max(1, Math.round((2 + statOf(w, id, JOBS[sheet(w, id).job].stat) + lvOf(w, id)) * 0.6 * (0.8 + rnd(w) * 0.4)));
  f.hitT = 0.3;
  if (f.hp > 0) return;
  w.foes = w.foes.filter((q) => q !== f);
  w.slain.push(f.id);
  if (!kills(w, id)) note(w, 'hunt', id, { f: f.kind }); // 오늘 처음 잡은 것을 마을에 전한다
  count(w, id, kills(w, id) + 1);
}

// 모험을 나온 일행이 괴물을 잡는 곳에서 곁에 가면 하루 한 번 싸우는 태도대로 한다. 지나가는 길에서는 그냥 지나간다
export function meet(w: World, m: Person): void {
  if (w.fight || w.ask || w.plea || w.greet === w.day || !wild(m.place)) return;
  const out = (p: Person) => p.id !== 'me' && !p.hidden && p.place === m.place && m.place === ground(w) && away(w, p.id as Npc) && !w.guests.includes(p.id as Npc);
  const q = w.people.find((p) => out(p) && Math.hypot(p.x - m.x, p.z - m.z) < MEET);
  if (!q) return;
  const band = w.people.filter((p) => out(p) && pairOf(p.id as Npc) === pairOf(q.id as Npc)).map((p) => p.id as Npc);
  Object.assign(w, { greet: w.day, band });
  greet(w, BY_MOOD[w.plan.mood]);
}
const BY_MOOD: Record<Mood, Meet> = { careful: 'greet', normal: 'join', rush: 'race' }; // 묻지 않고 싸우는 태도대로
// 도르가와 핀, 도르가
export const bandName = (ids: Npc[]) => (ids.length > 1 ? `${J(nameOf(ids[0]), '과', '와')} ${nameOf(ids[1])}` : nameOf(ids[0]));
// 고른 대로 한다
export function greet(w: World, c: Meet): void {
  const ids = w.band!;
  w.band = null;
  const two = bandName(ids);
  const q = w.people.find((p) => p.id === ids[0])!;
  say(q, pick(w, CUE[q.id as Npc][c === 'race' ? 'no' : 'yes']), 2, 'me', c === 'race' ? -1 : 1);
  if (c === 'join') {
    log(w, `${two} 일행과 함께 싸우기로 했다.`, ['me', ...ids], 1); // 일지에는 까닭부터 적는다
    w.guests = [...ids];
    for (const id of ids) { bond(w, 'me', id, 3); count(w, id, DONE); w.people.find((p) => p.id === id)!.steps = []; }
  } else if (c === 'greet') {
    log(w, `${two} 일행과 인사를 나눴다.`, ['me', ...ids], 0);
    for (const id of ids) bond(w, 'me', id, 1);
  } else {
    log(w, `${two} 일행보다 먼저 괴물을 잡으러 갔다.`, ['me', ...ids], -1);
    for (const id of ids) bond(w, 'me', id, -4);
    const d = (f: Foe) => Math.hypot(f.x - q.x, f.z - q.z);
    const f = w.foes.filter((f) => f.place === q.place).sort((a, b) => d(a) - d(b))[0];
    if (f) order(w, { k: 'fight', foe: f.id });
  }
}
