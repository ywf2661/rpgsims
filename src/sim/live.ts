// 사람이 사는 법: 할 일 고르기, 대화, 드나들기, 한 틱
import { aimTick, did, strive } from './aim';
import { CAST, VOICE, type Npc } from '../data/folk';
import type { Kind } from '../data/furniture';
import type { Goal, Need } from '../data/hero';
import { CUE, INVITE, MINE, SOUP, TALK, THANK, type Cue } from '../data/lines';
import { GATE, PLACES, isHouse, isShop, wild, type ShopId } from '../data/places';
import { BREAD, BREAD_FILL } from '../data/shops';
import { meet, venture } from './band';
import { note, topic } from './news';
import { scene } from './scene';
import { check, dare, drive, earn, hope } from './wish';
import { arcs, pull } from './arc';
import { cheer, greet } from './react';
import { chestLeft, feud, peek } from './den';
import { CAVES, FLOOR_LV, chestOf, depthOf, hash, isCave } from './floor';
import { hurtHome } from './delve';
import { arrive, welcome } from './comer';
import { tend } from './farm';
import { stock } from './kit';
import { broach, excuse, offToday } from './errand';
import { daily, growTown, toil } from './town';
import { SEASON, seasonOf } from '../data/season';
import { skyOf, wet } from './season';
import { comeBack, decideStay, depart, muse, tale, walkOut } from './depart';
import { growNests, nestWants } from './nest';
import { bloom, host, roam } from './guests';
import { hammer, raiseHome } from './home';
import { bedRate, cookRate, cozyTier } from './deco';
import { COZY } from '../data/decor';
import { flock, stir } from './event';
import { evening } from './mishap';
import './odd'; // 별과 호박을 KINDS에 넣는다
import { brawl, crew, limit, low, mend } from './fight';
import { next } from './orders';
import { asleep, at, beside, find, go, near, seat, step, stop, travel, walkTo } from './act';
import type { Cell } from './path';
import { DT, J, jitter, stand, bedIn, bedroom, bond, dawn, fact, has, homeIn, homeOf, houseOf, hour, openShop, living, log, maxHp, me, nameOf, of, pick, pk, rel, rnd, say, setHp, hpOf, maxHpOf, ours, sheet, shut, sizeOf, slot, spawn, stat, type Act, type Foe, type Furn, type Person, type Tone, type World } from './world';

export const HUNGRY = 62; // 이 아래로 내려가면 먹을 생각을 한다
export const TIRED = 25; // 이 아래로 내려가면 낮에도 집에 가서 눈을 붙인다
const SAME = 25; // 바로 전에 한 일은 덜 하고 싶다
const CHAT_GAP = 60; // 같은 사람에게 다시 다가가 말을 걸기까지(게임 시간 분)

export const MEAL = 4; // 주점 밥값
const BUDGET = 8; // 스스로 쓰는 은화는 하루에 이만큼까지
export const WAGE = 12;
const NIGHT = 23;
const HUNT_END = 16; // 이때가 지나면 초원에서 돌아온다
const KING_LV = 3; // 혼자서 대왕슬라임을 노리는 레벨
export const DEN_LV = 2; // 동료와 함께 던전에 들어가는 레벨. 더 깊은 층은 floor.ts의 FLOOR_LV
const DRAIN = { [-1]: 0.7, 0: 1, 1: 1.4 }; // 욕구가 주는 빠르기

// 실제 1초에 흐르는 게임 시간(분). 내가 자는 동안은 빨리 지나간다
export function pace(w: World): number {
  if (w.call) return 3; // 누가 국을 들고 오는 동안은 천천히
  const m = me(w);
  return (m ? asleep(m) : w.people.every((p) => p.hidden === 'home' || asleep(p))) ? 36 : 3;
}
// 지난 시간(초)만큼 돌릴 틱 수. 탭을 오래 떠났다 와도 밀린 시간이 몰아치지 않게 0.1초까지만 센다
export function ticksFor(acc: number, dt: number, speed: number): [n: number, acc: number] {
  acc += Math.min(0.1, dt) * speed;
  let n = 0;
  while (acc >= DT - 1e-9) { acc -= DT; n++; }
  return [n, Math.max(0, acc)];
}
export { away } from './band';
// 나는 침대가 좋을수록 일찍 일어난다(7시 → 6시 반 → 6시)
const wakeAt = (w: World, p: Person) => (has(w, p, 'easy') ? 8.5 : 7) - (p.id === 'me' ? (bedRate(w) - 1) * 2 : 0);
const bedAt = (w: World, p: Person) => (has(w, p, 'timid') ? 20 : NIGHT) // 집에 들어갈 때;
const cue = (w: World, p: Person, c: Cue) => say(p, pick(w, CUE[p.id][c]));

// ── 할 일 고르기 ──
type Want = [score: number, name: string, act: () => boolean];
function decide(w: World, p: Person): void {
  if (p.id !== 'me' && w.gone[p.id as Npc]) { walkOut(w, p); return; } // 떠나는 사람은 어귀로 간다
  const h = hour(w);
  if (h >= bedAt(w, p) || h < wakeAt(w, p)) {
    if (p.id !== 'me') { if (!bedtime(w, p)) p.steps.push({ k: 'stay', anim: 'idle', dur: 2 }); return; }
    if (p.place !== bedroom(w)) { travel(w, p, bedroom(w)); return; }
    if ((h >= NIGHT || h < wakeAt(w, p)) && sleep(w, p)) return;
  }
  if (hammer(w, p)) return; // 집 짓는 날에는 도우러 온 친구(동료라도)와 나는 망치질이 먼저다
  if (p.id !== 'me' && ((w.party.includes(p.id) && !offToday(w, p.id)) || w.guests.includes(p.id)) && follow(w, p)) return; // 오늘 빠진 동료는 제 일을 한다
  if (p.id !== 'me' && dare(w, p)) return; // 대왕슬라임을 혼자 잡고 싶은 사람
  if (p.id !== 'me' && venture(w, p)) return; // 모험을 떠난 사람은 바깥에서 괴물을 잡는다
  if (wild(p.place)) { if (p.id === 'me') outside(w, p); else travel(w, p, 'village'); return; } // 파티를 떠났거나 모험을 마친 사람은 돌아간다
  const want = wants(w, p).map(([n, name, act]): Want => [n - (name === p.last && name !== 'pal' ? SAME : 0), name, act]).sort((a, b) => b[0] - a[0]);
  const did = want.find(([, , act]) => act());
  p.last = did?.[1] ?? '';
  if (!did) p.steps.push({ k: 'stay', anim: 'idle', dur: 2 });
}
function wants(w: World, p: Person): Want[] {
  const h = hour(w);
  const t = (k: Parameters<typeof has>[2], n: number) => (has(w, p, k) ? n : 0);
  const g = (k: Goal, n: number) => (p.id === 'me' && w.hero?.goal === k ? n : 0);
  const [inn, smithy] = [openShop(w, 'inn'), openShop(w, 'smithy')];
  const rain = wet(w); // 비나 눈이 오면 낮에도 지붕 밑을 찾는다
  const want: Want[] = [
    [(14 + rnd(w) * 14) * (rain ? 0.5 : 1), '', () => stroll(w, p)],
    // 집에서는 혼자라 앉아도 외로움이 안 풀린다
    [(p.place === 'home' || isHouse(p.place) ? 14 : (88 - p.social) * 0.9) + rnd(w) * 14 + ((p.place === 'tavern' || p.place === inn) && h >= 17 ? 40 : 0), p.place === 'village' ? 'sit' : '', () => sit(w, p)],
    [10 + rnd(w) * 10 + t('talky', 30) + g('trader', 20), 'chat', () => visit(w, p)],
  ];
  const hungry = p.food < HUNGRY;
  if (p.id === 'me' && p.sleep < TIRED) want.push([(100 - p.sleep) * 1.25, '', () => (p.place === bedroom(w) ? sleep(w, p) : travel(w, p, bedroom(w)))]);
  if (p.id === 'me' && w.hp < maxHp(w) / 3 && p.sleep < 90) want.push([60, '', () => (p.place === bedroom(w) ? sleep(w, p) : travel(w, p, bedroom(w)))]);
  if (hungry) want.push([(100 - p.food) * 1.25, '', () => eat(w, p)]);
  if (p.id === 'me' && w.hurt && w.hp < maxHp(w)) want.push([70, '', () => (p.place === bedroom(w) ? rest(w, p) : travel(w, p, bedroom(w)))]); // 다치면 체력이 다 찰 때까지 집에서 쉰다
  else if (ours(p.place) && h < bedAt(w, p) && !hungry) want.push([50, '', () => travel(w, p, 'village')]);
  else if (isHouse(p.place) && h < bedAt(w, p) && !hungry) want.push([45, '', () => travel(w, p, 'village')]); // 집 안에서는 사과하거나 말을 걸 일(50 넘게)이 있으면 그것부터
  if (p.place === 'tavern' && h < 17 && !hungry && !rain) want.push([50, '', () => travel(w, p, 'village')]);
  if (isShop(p.place) && !hungry && !(p.place === inn && (h >= 17 || rain))) want.push([45, '', () => travel(w, p, 'village')]); // 가게에서는 볼일을 보면 나온다. 일꾼은 일하는 동안 더 머물고 싶다(town.ts의 keep)
  if (p.place === 'village') {
    if (h >= 17) want.push([45 + rnd(w) * 20, '', () => travel(w, p, inn && p.id !== 'me' && jitter(w, p, 'inn') < 0.35 ? inn : 'tavern')]); // 여관이 있으면 몇은 여관에서 모인다
    else if (rain && h >= 9 && p.id !== 'me' && hash(w.root, w.day, p.id, 'rain') % 2) want.push([50, '', () => travel(w, p, inn && jitter(w, p, 'inn') < 0.35 ? inn : 'tavern')]); // 비 오는 낮에는 그날 정해진 절반쯤이 주점으로
    if (smithy && p.id !== 'me' && h >= 9 && h < 17) want.push([4 + jitter(w, p, 'smithy') * 16 + t('brave', 10), 'smithy', () => drop(w, p, smithy)]); // 대장간에 들러 구경한다
    want.push([12 + rnd(w) * 12 + t('brave', 25) + g('master', 20) - (p.sleep < 50 ? 30 : 0) - (rain ? 20 : 0), 'train', () => train(w, p)], [15 + rnd(w) * 15 + g('trader', 20), 'browse', () => browse(w, p)]);
    if (canWork(w, p)) want.push([10 + t('greedy', 35) + g('rich', 20), '', () => work(w, p)]);
    if (p.id === 'me' && h >= 8 && h < HUNT_END - 1 && fit(w, p) && prey(w, p, 'meadow')) {
      const n = 12 + rnd(w) * 15 + t('brave', 25) + t('hot', 15) + t('greedy', 12) + g('master', 25) + g('rich', 10) - t('timid', 20) - t('easy', 8) - (rain ? 15 : 0);
      want.push([n, 'hunt', () => travel(w, p, 'meadow')]);
    }
  }
  if (p.place === 'farm') want.push([50, '', () => travel(w, p, 'village')]); // 할 일이 없으면 밭에 머물지 않는다
  if (p.id !== 'me' && houseOf(w, p.id)) want.push([8 + jitter(w, p, 'home') * 12 + t('quiet', 10) + t('easy', 8), 'home', () => unwind(w, p)], [12 + jitter(w, p, 'invite') * 12 + t('talky', 10) + t('kind', 8), 'invite', () => invite(w, p)]);
  if (p.id !== 'me') want.push(...drive(w, p), ...pull(w, p));
  else want.push(...tend(w, p), ...stock(w, p), ...strive(w, p));
  want.push(...toil(w, p), ...nestWants(w, p), ...flock(w, p), ...evening(w, p), ...host(w, p), ...bloom(w, p));
  return want;
}
// ── 집 ──
const [REST_FROM, REST_TO] = [9, 17]; // 집에서 쉬는 때
const VISIT_FROM = 16; // 이웃을 부르는 때(잘 시간 한 시간 전까지)
const VISIT = 40; // 놀러 가서 앉아 있는 시간(분)
const indoors = (w: World) => w.people.filter((q) => q.id !== 'me' && !q.hidden && isHouse(q.place)).length;
// 낮에 가끔 집에 들어가 취미 자리에서 쉰다. 집 안에 사람이 몰리면(사는 사람의 4분의 1) 광장이 비니 들어가지 않는다
export function unwind(w: World, p: Person): boolean {
  const h = houseOf(w, p.id);
  const s = h && homeIn(w, h).spots[p.id as Npc];
  if (!h || !s || hour(w) < REST_FROM || hour(w) >= REST_TO) return false;
  const rest = () => walkTo(w, p, s.cell) && !!p.steps.push({ k: 'stay', anim: s.anim, dur: s.mins, mins: true, face: { x: s.face[0] + 0.5, z: s.face[1] + 0.5 } });
  if (p.place === h) return rest();
  if (indoors(w) >= Math.ceil(living(w).length / 4) || !travel(w, p, h)) return false;
  p.steps.push({ k: 'do', run: () => void rest() });
  return true;
}
// 오후에 친한 이웃을 집으로 불러 식탁에 앉아 이야기한다(앉은 둘은 talk가 이야기시킨다). 하루 한 번
export function invite(w: World, p: Person): boolean {
  const h = houseOf(w, p.id);
  const hr = hour(w);
  if (!h || hr < VISIT_FROM || hr >= bedAt(w, p) - 1 || w.days[`invite:${p.id}`] === w.day) return false;
  const q = near(w, p, 12).find((q) => q.id !== 'me' && !w.party.includes(q.id) && !w.guests.includes(q.id) && !busy(q) && !asleep(q) && !q.bowl && hr < bedAt(w, q) - 1 && rel(w, p.id, q.id) >= FRIEND);
  if (!q || !travel(w, p, h)) return false;
  stop(w, q);
  if (!travel(w, q, h)) { stop(w, p); return false; }
  fact(w, `invite:${p.id}`);
  say(p, pick(w, INVITE[VOICE[p.id as Npc]]), 2.4, q.id, 1);
  const sitDown = (x: Person): Person['steps'][number] => ({ k: 'do', run() {
    const s = seat(w, x, true);
    if (!s || !go(w, x, ...s, { anim: 'sit', dur: VISIT, mins: true })) return;
    x.seat = slot(...s);
    if (x === q) bond(w, p.id, q.id, 2);
  } });
  p.steps.push(sitDown(p));
  q.steps.push(sitDown(q));
  return true;
}

// ── 동료 ──
// 마을에서는 저마다 제 일을 한다. 내가 바깥으로 나서면 마을 어귀에 모이고, 바깥에서는 곁에 붙어 다닌다
const CLOSE = 3; // 이만큼 떨어지면 곁으로 간다
const LAG = 4; // 바깥에서 동료가 이만큼 떨어지면 나는 걸음을 멈추고 기다린다
const WAIT = [8, 30]; // 한 번에 기다리는 끝(실제 초): 걷다가, 문 앞에서
const SPOTS: Cell[] = [[-1, -1], [-1, 1], [-2, 0], [-2, -2], [-2, 2]]; // 어귀에서 동료가 설 자리(GATE에서)
// 내가 마을에서 바깥으로 나서는 길인가
const heading = (m: Person) => !wild(m.place) && m.steps.some((s) => s.k === 'do' && !!s.to && wild(s.to));
const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const gate = { x: GATE[0] + 0.5, z: GATE[1] + 0.5 };
// 내가 기다려 줄 사람: 오늘 빠지지 않았고 다치지 않은 깨어 있는 동료. 함께 싸우기로 한 다른 일행은 제 갈 길을 가니 기다리지 않는다
const comers = (w: World) => w.people.filter((p) => p.id !== 'me' && !p.hidden && !asleep(p) && hour(w) < bedAt(w, p) && hour(w) >= wakeAt(w, p)
  && w.party.includes(p.id) && !offToday(w, p.id) && !w.mates[p.id]?.hurt);
// 낮의 동료: 마을에서는 내가 나설 때만 어귀로 오고, 바깥에서는 나를 따라 장소를 옮기고 곁에 있는다
function follow(w: World, p: Person): boolean {
  const m = me(w)!;
  if (!wild(m.place)) return heading(m) && muster(w, p);
  if (p.place !== m.place) return travel(w, p, m.place);
  if (Math.hypot(p.x - m.x, p.z - m.z) > CLOSE) {
    const path = beside(w, p, m);
    if (path) { p.steps.push({ k: 'walk', path }, { k: 'stay', anim: 'idle', dur: 0.5, face: m }); return true; }
  }
  if (m.on && sit(w, p)) return true; // 내가 앉으면 같이 앉는다
  p.steps.push({ k: 'stay', anim: pick(w, ['idle', 'fold', 'idle'] as const), dur: 1 + rnd(w), face: m });
  return true;
}
// 어귀에 와서 나를 기다린다. 오늘 빠지고 싶으면 거기서 말을 꺼낸다
function muster(w: World, p: Person): boolean {
  if (p.place !== 'village') return travel(w, p, 'village');
  if (dist(p, gate) > 2.5) {
    const k = Math.max(0, w.party.indexOf(p.id as Npc));
    if ([...SPOTS.slice(k), ...SPOTS.slice(0, k)].some(([a, b]) => walkTo(w, p, [GATE[0] + a, GATE[1] + b]))) return true;
  }
  if (broach(w, p)) return true;
  p.steps.push({ k: 'stay', anim: pick(w, ['idle', 'fold', 'idle'] as const), dur: 1 + rnd(w), face: me(w)!.place === 'village' ? me(w)! : undefined });
  return true;
}
// 바깥에서 나는 동료가 뒤처지면 걸음을 멈추고, 문은 모두 곁에 모여야 나선다. 너무 오래면 그냥 간다
function lag(w: World, m: Person): boolean {
  const s = m.steps[0];
  if (!s || w.fight || (s.k !== 'walk' && s.k !== 'do')) return false;
  const door = s.k === 'do' && !!s.to && (wild(m.place) || wild(s.to));
  if (!door && !(s.k === 'walk' && wild(m.place))) return false;
  const late = comers(w).find((p) => p.place !== m.place || dist(p, m) > (door ? CLOSE + 0.5 : LAG)); // 곁에 선 동료(CLOSE 안)는 다 온 것이다
  if (!late) { s.held = 0; return false; }
  if ((s.held = (s.held ?? 0) + DT) > WAIT[door ? 1 : 0]) return false; // 오래 못 오면 곁에 올 때까지 기다리지 않는다
  m.anim = 'idle';
  if (late.place === m.place) m.dir = Math.atan2(late.x - m.x, late.z - m.z);
  return true;
}
// 내가 다른 곳으로 가거나 멀어지면 하던 일을 그만두고 따라온다
function strayed(w: World, p: Person): boolean {
  const m = me(w)!;
  const s = p.steps[0];
  const h = hour(w);
  if (h >= bedAt(w, p) || h < wakeAt(w, p)) return false; // 잘 때는 따라오지 않고 집에 간다
  if (!s || p.steps.some((x) => x.k === 'do') || (s.k === 'use' && s.eat) || p.bowl) return false;
  if (!wild(m.place)) { // 내가 나서면 하던 일을 그만두고 어귀로 온다
    const end = s.k === 'walk' ? s.path[s.path.length - 1] : null;
    return heading(m) && !(p.place === 'village' && dist(end ? { x: end[0] + 0.5, z: end[1] + 0.5 } : p, gate) <= 2.5);
  }
  if (p.place !== m.place) return true;
  return s.k !== 'walk' && !m.on && dist(p, m) > CLOSE; // 내가 LAG에서 기다리기 전에 일어선다
}
// 바깥에서는 괴물을 찾아가 싸운다. 던전 1층에서는 상자도 찾는다
// 지치거나, 배가 고프거나, 많이 다쳤거나, 늦었으면 돌아간다. 다 치우면 동료와 함께일 때만 더 깊이 들어간다
function outside(w: World, p: Person): void {
  const h = hour(w);
  const team = crew(w);
  const hurt = team.find((q) => low(w, q.id, 'trip'));
  if (hurt) hurtHome(w, hurt.id);
  if (p.food < 15 || p.sleep < 15 || hurt || h >= HUNT_END) { travel(w, p, 'village'); return; } // 물러날 때 작전: 누구라도 기준 아래면 돌아간다
  const f = prey(w, p);
  if (w.calm || (f && !walkTo(w, p, [Math.floor(f.x), Math.floor(f.z)]))) { p.steps.push({ k: 'stay', anim: 'idle', dur: 3 }); return; }
  const chest = isCave(p.place) && chestOf(w, p.place);
  if (f || (isCave(p.place) && chest && chestLeft(w, p.place) && walkTo(w, p, chest.stand))) return;
  const pals = team.length > 1 && team.every((q) => hpOf(w, q.id) >= maxHpOf(w, q.id) * (limit(w, 'trip') + 0.1)); // 넉넉할 때만 더 깊이
  // 다음 층: 열렸고, 층 레벨이 되고, 이번 나들이에 아직 안 들어가 봤으면
  const next = p.place === 'meadow' ? 'cave1' : isCave(p.place) ? CAVES[depthOf(p.place)] : undefined;
  const deeper = next && pals && !shut(w, next) && w.lv >= FLOOR_LV[depthOf(next)] && !w.trod.includes(next) && !(next === 'cave2' && w.seen.includes('lair')) && (next !== 'cave1' || h < HUNT_END - 2) && next;
  travel(w, p, deeper || 'village');
}
// place에서 잡으러 갈 괴물. 대왕슬라임은 3레벨부터 노린다
function prey(w: World, p: Person, place = p.place): Foe | undefined {
  const d = (f: Foe) => Math.hypot(f.x - p.x, f.z - p.z);
  return w.foes.filter((f) => f.place === place && (f.kind !== 'king' || w.lv >= KING_LV)).sort((a, b) => d(a) - d(b))[0];
}
// 사냥을 나갈 만큼 멀쩡한가
const fit = (w: World, p: Person) => !w.hurt && w.hp >= maxHp(w) * 0.6 && p.food >= 35 && p.sleep >= 35;
function stroll(w: World, p: Person): boolean {
  const [x, z] = at(p);
  const [W, H] = sizeOf(w, p.place);
  for (let i = 0; i < 8; i++) {
    const to: [number, number] = [Math.max(0, Math.min(W - 1, x + Math.round(rnd(w) * 8 - 4))), Math.max(0, Math.min(H - 1, z + Math.round(rnd(w) * 8 - 4)))];
    if (!walkTo(w, p, to)) continue;
    p.steps.push({ k: 'stay', anim: pick(w, ['idle', 'fold', 'idle'] as const), dur: 1.5 + rnd(w) * 2.5 });
    return true;
  }
  return false;
}
export function sit(w: World, p: Person): boolean {
  const s = seat(w, p, false);
  if (!s || !go(w, p, ...s, { anim: 'sit', dur: 9 + rnd(w) * 6 })) return false;
  p.seat = slot(...s);
  return true;
}
// only: 시킨 일이면 바로 그 가구만 쓴다
const one = (w: World, p: Person, kind: Kind, only?: Furn) => { const s = find(w, p.place, kind).filter(([f]) => !only || f === only); return s.length ? pick(w, s) : null; };
export function train(w: World, p: Person, f?: Furn): boolean {
  const s = one(w, p, 'dummy', f);
  const sword = sheet(w, p.id).job === 'warrior';
  return !!s && go(w, p, ...s, { anim: sword ? 'sword' : 'kata', hold: sword ? 'weapon' : undefined, dur: 7, done() { p.sleep = Math.max(0, p.sleep - 2); if (p.id === 'me') did(w, 'train'); } });
}
export function browse(w: World, p: Person, f?: Furn): boolean {
  const s = one(w, p, f?.kind ?? 'stall', f);
  return !!s && go(w, p, ...s, { anim: 'fold', dur: 8, done() { p.social = Math.min(100, p.social + 5); if (p.id === 'me') did(w, 'browse'); } });
}
// 가게에 들어가 무기 걸이를 구경한다
function drop(w: World, p: Person, s: ShopId): boolean {
  if (p.place === s) return browse(w, p, w.furn.find((f) => f.place === s && f.kind === 'rack'));
  if (!travel(w, p, s)) return false;
  p.steps.push({ k: 'do', run: () => void browse(w, p, w.furn.find((f) => f.place === s && f.kind === 'rack')) });
  return true;
}
export const canWork = (w: World, p: Person) => p.jobs < 2 && hour(w) >= 8 && hour(w) < 18;
export function work(w: World, p: Person, f?: Furn): boolean {
  const s = one(w, p, 'board', f);
  return !!s && go(w, p, ...s, {
    anim: 'use', dur: 120, mins: true,
    done() {
      p.jobs++;
      if (p.id !== 'me') { earn(w, p.id); return; }
      w.gold += WAGE;
      log(w, `게시판 일거리를 마치고 은화 ${WAGE}닢을 받았다.`, ['me'], 1);
      did(w, 'work');
    },
  });
}

// 잘 때가 된 마을 사람: 집이 있으면 들어가서 자기 침대에 눕는다. 자고 나면 동료는 다 낫는다. 집이 없는 새 사람은 다락방으로 사라진다
export function bedtime(w: World, p: Person): boolean {
  const h = bedIn(w, p.id); // 집이 없는 새 사람은 여관이 있으면 여관 침대에서
  if (!h) { goHide(w, p, 'home'); return true; }
  if (p.place !== h) return travel(w, p, h);
  const s = find(w, h, 'bed')[0];
  if (!s) return false;
  const act: Act = { anim: 'lay', dur: Infinity, bed: true, done() {
    Object.assign(p, { food: 100, sleep: 100, social: 70 }); // 아침을 먹고 개운하게 일어난다(숨어서 자던 때와 같다)
    if (pace(w) > 3) { const [x, z] = PLACES[h].exits[0].arrive; Object.assign(p, { place: 'village', x: x + 0.5, z: z + 0.5 }); } // 아무도 못 보면 바로 문밖에 선다(tuck의 반대)
    const o = p.id === 'me' ? undefined : w.mates[p.id];
    if (o && !o.hurt) setHp(w, p.id, maxHpOf(w, p.id));
  } };
  if (pace(w) > 3) { s[0].by[s[1]] = p.id; p.steps.push({ k: 'use', f: s[0], i: s[1], ...act }); return true; } // 아래 tuck
  return go(w, p, ...s, act);
}
// 내가 자는 동안(시간이 36배로 간다)은 아무도 못 보니, 잘 때가 된 사람은 걷지 않고 바로 자기 침대에 눕는다
// 걸으면 마을을 건너는 데 게임 시간으로 몇 시간이 걸려 새벽까지 길에 있다
function tuck(w: World, p: Person): void {
  const h = bedIn(w, p.id)!;
  stop(w, p);
  const [x, z] = PLACES[h].exits[0].cell;
  Object.assign(p, { place: h, x: x + 0.5, z: z + 0.5 });
  bedtime(w, p);
}
export function sleep(w: World, p: Person): boolean {
  const s = find(w, p.place, 'bed')[0];
  return !!s && go(w, p, ...s, { anim: 'lay', dur: Infinity, bed: true });
}
// 다친 몸으로 잠깐씩 누워 있는다. 자는 것처럼 시간이 빨리 간다
function rest(w: World, p: Person): boolean {
  const s = find(w, p.place, 'bed')[0];
  return !!s && go(w, p, ...s, { anim: 'lay', dur: 20, bed: true });
}

// ── 먹기 ──
// 스스로 은화를 써도 되나
const thrifty = (w: World) => w.gold >= MEAL && w.spent + MEAL <= BUDGET;
// 배고프면 스스로 밥을 찾아간다. 내 은화가 모자라면 집에서 먹는다
// 낮(10~15시)에 빵집이 열려 있으면 주점 대신 빵집에 간다
function eat(w: World, p: Person): boolean {
  if (p.id === 'me' && p.place !== 'home' && !thrifty(w)) return travel(w, p, 'home');
  const bake = openShop(w, 'bakery');
  const to = bake && hour(w) >= 10 && hour(w) < 15 ? bake : 'tavern';
  if (p.place === bake) return serve(w, p, true);
  return p.place === 'village' || p.place === 'farm' || p.place === 'upstairs' || isShop(p.place) ? travel(w, p, to) : serve(w, p, true); // 2층 침실에는 먹을 것이 없다
}
// 음식을 받아 온다. auto: 스스로 쓴 은화로 센다
// 빵집 계산대에서는 빵을 산다(값싸고 덜 부르다)
export function serve(w: World, p: Person, auto: boolean, f?: Furn): boolean {
  const bake = isShop(p.place);
  const inn = p.place === 'tavern' || bake;
  const cost = bake ? BREAD : MEAL;
  const s = one(w, p, inn ? 'counter' : 'pot', f);
  return !!s && go(w, p, ...s, {
    anim: 'use', dur: 1.8,
    done() {
      if (inn && !treat(w, p) && p.id === 'me') {
        if (w.gold < cost) return;
        w.gold -= cost;
        if (auto) w.spent += cost;
      }
      if (inn) dine(w, p, bake ? BREAD_FILL : 68);
      else { const c = ours(p.place) ? cookRate(w) : 1; dine(w, p, 50 * c, c); if (p.id === 'me' && ours(p.place)) did(w, 'soup'); } // 내 부엌이 좋을수록 배부르고 더 낫는다
    },
  });
}
const heal = (w: World, n: number) => { w.hp = Math.min(maxHp(w), w.hp + n); };
// 그릇을 들고 식탁을 고른다. 자리가 없으면 서서 먹는다
export function dine(w: World, p: Person, n: number, cure = 1): void {
  const full = () => { p.food = Math.min(100, p.food + n); p.bowl = false; if (p.id === 'me') heal(w, (maxHp(w) / 4) * cure); else if (w.mates[p.id]) setHp(w, p.id, hpOf(w, p.id) + (maxHpOf(w, p.id) / 4) * cure); };
  p.bowl = true;
  const s = seat(w, p, true);
  if (s && go(w, p, ...s, { anim: 'sit', eat: true, dur: 11, hold: 'bowl', done: full })) { p.seat = slot(...s); return; }
  p.steps.push({ k: 'stay', anim: 'idle', dur: 4, start: () => cue(w, p, 'noSeat'), done: full });
}
// 인심 좋은 사람이 하루 한 번 남의 밥값을 낸다
function treat(w: World, p: Person): boolean {
  if (p.treat === w.day) return false; // 오늘 낸 사람에게 바로 되갚지 않는다
  const q = w.people.find((o) => o !== p && o.place === p.place && !o.hidden && has(w, o, 'kind') && o.treat !== w.day && (o.id !== 'me' || thrifty(w)));
  if (!q) return false;
  if (q.id === 'me') { w.gold -= MEAL; w.spent += MEAL; }
  q.treat = w.day;
  bond(w, q.id, p.id, 4);
  note(w, 'treat', q.id, { b: p.id });
  log(w, `${J(nameOf(q.id), '이', '가')} ${of(p.id)}밥값을 냈다.`, [q.id, p.id], 1);
  return true;
}

// ── 드나들기 ──
export function goHide(w: World, p: Person, to: 'home' | 'away'): void {
  if (p.place !== 'village') { travel(w, p, 'village'); return; }
  walkTo(w, p, to === 'home' ? homeOf(w, p.id as Npc) : GATE);
  p.steps.push({ k: 'do', run: () => { stop(w, p); Object.assign(p, { hidden: to, say: '', later: null }); } });
}
function comeOut(w: World, p: Person): void {
  const h = hour(w);
  if (p.hidden === 'home') {
    if (h < wakeAt(w, p) || h >= bedAt(w, p) || (p.id !== 'me' && w.mates[p.id]?.hurt)) return; // 다친 동료는 나을 때까지 쉰다
    Object.assign(p, { hidden: '', food: 100, sleep: 100, social: 70 });
    if (p.id !== 'me' && w.mates[p.id]) setHp(w, p.id, maxHpOf(w, p.id)); // 자고 나면 다 낫는다
    if (rnd(w) < 0.5) cue(w, p, 'morning');
    if (p.id !== 'me') { hope(w, p.id); excuse(w, p.id); }
  } else if (h >= 17.5 || h < 9) {
    Object.assign(p, { hidden: '', food: 30 + rnd(w) * 15, sleep: 60, social: 40 + rnd(w) * 15 });
    cue(w, p, 'back');
    log(w, `${J(nameOf(p.id), '이', '가')} 모험에서 돌아왔다.`, [p.id]);
  }
}

// ── 대화 ──
// 다가가서 말을 걸 수 있는 사람인가
export const busy = (q: Person) => !!q.steps[0] && 'mins' in q.steps[0] && !!q.steps[0].mins;
export const metLately = (w: World, p: Person, q: Person) => w.t - (w.met[pk(p.id, q.id)] ?? -Infinity) < CHAT_GAP;
function visit(w: World, p: Person): boolean {
  const qs = near(w, p, 12).filter((q) => !busy(q) && !asleep(q) && !metLately(w, p, q) && rel(w, p.id, q.id) > -30);
  if (!qs.length) return false;
  const q = pick(w, qs);
  return approach(w, p, q, () => (p.id === 'me' ? greet(w, p, q) : chat(w, p, q, warmth(w, p))));
}
// 옆으로 걸어가 마주 선 뒤 meet을 한다. 그사이 상대가 움직였으면 세 번까지 따라간다
export function approach(w: World, p: Person, q: Person, meet: () => void, fail?: () => void, tries = 3): boolean {
  const path = beside(w, p, q);
  if (!path) return false;
  p.steps.push({ k: 'walk', path }, {
    k: 'do',
    run() {
      if (q.hidden || q.place !== p.place || busy(q)) return fail?.();
      if (Math.hypot(q.x - p.x, q.z - p.z) > 2.4) { if (tries < 2 || !approach(w, p, q, meet, fail, tries - 1)) fail?.(); return; }
      if (!q.on && !q.bowl && !(q.id === 'me' && w.busy)) { stop(w, q); q.steps.push({ k: 'stay', anim: 'talk', dur: 4, face: p }); } // 앉거나 먹던 사람은 그대로 듣는다
      p.steps.push({ k: 'stay', anim: 'talk', dur: 4, face: q });
      w.met[pk(p.id, q.id)] = w.t;
      meet();
    },
  });
  return true;
}
// 다가가서 거는 말은 앉아서 나누는 말보다 가까워진다. 내 매력은 여기에 든다
export const warmth = (w: World, p: Person) => (p.id === 'me' ? 4 + Math.floor(stat(w, 'cha') / 2) : 3);
// 말 한 번 섞기. warm: 잘 풀렸을 때 가까워지는 만큼
export function chat(w: World, p: Person, q: Person, warm: number): void {
  const bad = rel(w, p.id, q.id) < -12;
  speak(w, p, q, bad);
  const slip = rnd(w) < (has(w, p, 'hot') || has(w, q, 'hot') ? 0.24 : 0.12);
  const d = (bad ? Math.max(-1, warm - 4) : warm) + taste(w, p, q) + taste(w, q, p) + (slip ? -5 : 0);
  bond(w, p.id, q.id, d);
  if (slip && rel(w, p.id, q.id) < 5) note(w, 'snap', p.id, { b: q.id }); // 친하지 않은 사이의 말실수는 남는다
  if (d && q.later) q.later.tie = d; // 대답이 나올 때 화면에 남긴다
  for (const x of [p, q]) { x.talkT = 5; x.social = Math.min(100, x.social + 15); }
}
// p의 취향으로 본 q: 좋아하는 성격이면 +2, 싫어하는 성격이면 −2
const taste = (w: World, p: Person, q: Person) => (p.id === 'me' ? 0 : (has(w, q, CAST[p.id].likes) ? 2 : 0) - (has(w, q, CAST[p.id].hates) ? 2 : 0));
// p가 q에게 할 말과 q의 맞장구를 고른다. 아무것도 바꾸지 않는다(최근에 한 말만 적는다)
export function opener(w: World, p: Person, q: Person, bad: boolean): { text: string; tone: Tone; reply: string; heard?: () => void; fixed?: true } {
  const back = tale(w, p, q); // 돌아온 사람과 처음 나누는 말이 가장 먼저다
  if (back) return back;
  const t = topic(w, p, q, bad); // 있었던 일이 먼저다
  if (t) return { text: t.text, tone: t.tone, reply: t.reply || pick(w, CUE[q.id].yes), heard: t.heard };
  const s = bad ? null : scene(w, p, q); // 그다음은 지금 상황에 맞는 말
  if (s) return { ...s, reply: s.reply || pick(w, CUE[q.id].yes) };
  const key = bad ? 'bad' : 'good';
  const lines = p.id === 'me' ? w.hero!.traits.flatMap((t) => MINE[t][key]) : TALK[p.id][key];
  const left = lines.filter((s) => !w.recent.includes(s));
  const text = left.length ? pick(w, left) : [...lines].sort((a, b) => w.recent.lastIndexOf(a) - w.recent.lastIndexOf(b))[0]; // 다 했으면 가장 오래된 말
  w.recent.push(text);
  if (w.recent.length > 16) w.recent.shift();
  return { text, tone: bad ? -1 : 1, reply: pick(w, CUE[q.id][bad ? 'no' : 'yes']) };
}
function speak(w: World, p: Person, q: Person, bad: boolean): void {
  const o = opener(w, p, q, bad);
  say(p, o.text, 3.2, q.id, o.tone);
  q.say = '';
  q.later = { t: 1.6, text: o.reply, to: p.id, tone: o.tone };
  o.heard?.();
}
// 가까이 앉은 둘이 말을 섞는다. 자리가 사이를 만든다
function talk(w: World): void {
  const a = w.people.filter((p) => !p.hidden && p.on && p.seat && p.talkT <= 0);
  const pairs = a.flatMap((p, i) => a.slice(i + 1).filter((q) => p.place === q.place && Math.hypot(p.x - q.x, p.z - q.z) < 2.5).map((q): [Person, Person] => (rnd(w) < 0.5 ? [p, q] : [q, p])));
  if (pairs.length) chat(w, ...pick(w, pairs), 1);
}

// ── 병문안 ──
const FRIEND = 25; // 이만큼 가까워야 국을 들고 온다
// 내가 다쳐서 낮에 집에 있으면 가장 친한 사람이 국을 들고 온다. 한 번 다친 동안 한 번
function sickbed(w: World, m: Person): void {
  if (w.call) {
    const q = w.people.find((p) => p.id === w.call)!;
    if (w.soup === w.hurt ? !ours(q.place) : !q.steps.some((s) => s.k === 'do')) { w.call = null; q.bowl = false; } // 왔다 갔거나 못 왔다
    return;
  }
  const h = hour(w);
  if (!w.hurt || w.soup === w.hurt || !ours(m.place) || h < 9 || h >= 19) return;
  const v = (p: Person) => rel(w, 'me', p.id);
  const q = w.people.filter((p) => p.id !== 'me' && !p.hidden && !wild(p.place) && !busy(p) && v(p) >= FRIEND && h < bedAt(w, p) - 1).sort((a, b) => v(b) - v(a))[0];
  if (!q) return;
  stop(w, q);
  if (!travel(w, q, m.place)) return;
  q.steps.push({ k: 'do', run: () => void approach(w, q, m, () => bring(w, q, m)) });
  q.bowl = true;
  w.call = q.id as Npc;
}
function bring(w: World, q: Person, m: Person): void {
  w.soup = w.hurt;
  q.bowl = false;
  say(q, SOUP[q.id as Npc], 3.2, 'me', 1);
  m.later = { t: 1.6, text: THANK, to: q.id, tone: 1 };
  const from = rel(w, 'me', q.id);
  bond(w, 'me', q.id, 10);
  cheer(w, q, from);
  heal(w, maxHp(w) / 4);
  m.food = Math.min(100, m.food + 40);
  log(w, `${J(nameOf(q.id), '이', '가')} 스프를 들고 찾아왔다.`, [q.id, 'me'], 1);
  note(w, 'soup', q.id, { b: 'me' });
}

// 내 집에서 아침에 일어났다. 아늑하면 그날 욕구가 덜 준다
function wakeHome(w: World): void {
  w.home.rested = w.day;
  const t = cozyTier(w);
  if (t) log(w, `${COZY[t].name}에서 개운하게 일어났다.`, ['me']);
}
// 비 오는 날 아침에는 자라는 뙈기마다 반나절 당겨진다(지금보다 앞으로는 안 간다)
function soak(w: World): void {
  if (skyOf(w) === 'rain') for (const b of w.farm.beds) if (b?.crop && b.ripe > w.t) b.ripe = Math.max(w.t, b.ripe - 720);
}
export function tick(w: World): void {
  if (w.plea || w.ask) return; // 답할 때까지 멈춘다
  const min = DT * pace(w);
  const was = hour(w);
  w.t += min;
  for (const p of w.people) if (p.id !== 'me' && !p.hidden && was < wakeAt(w, p) && hour(w) >= wakeAt(w, p)) { hope(w, p.id); excuse(w, p.id); } // 밤새 집에 못 들어간 사람도 아침 일을 한다(집에서 나올 때와 같다)
  const day = Math.floor(w.t / 1440) + 1;
  if (day > w.day) { w.day = day; w.spent = 0; for (const p of w.people) p.jobs = 0; daily(w); if (day % 7 === 1) log(w, `${J(SEASON[seasonOf(day)].name, '이', '가')} 왔다.`, ['me']); soak(w); }
  const my = me(w);
  if (my && !wild(my.place) && dawn(w) !== w.dawn) { // 바깥에 있는 동안은 되살아나지 않고 던전 층도 그대로다
    w.dawn = dawn(w); w.slain = []; spawn(w);
    for (const p of w.people) if (isCave(p.place)) { p.steps = []; stand(w, p); } // 그날의 층으로 바뀌어 길이 달라졌다
  }
  if (w.hurt && w.t >= w.hurt) { w.hurt = 0; log(w, '다친 데가 다 나았다.', ['me'], 1); }
  mend(w);
  for (const p of w.people) {
    if (p.sayT > 0 && (p.sayT -= DT) <= 0) p.say = '';
    if (p.face && (p.face.t -= DT) <= 0) p.face = null;
    if (p.later && (p.later.t -= DT) <= 0) {
      const { text, to, tone, tie } = p.later;
      if (tie && to) { w.ties.push({ a: to, b: p.id, d: tie }); if (w.ties.length > 12) w.ties.shift(); }
      say(p, text, 2, to, tone);
    }
    p.talkT -= DT;
    if (p.hidden) { comeOut(w, p); continue; }
    if (p !== my && min > DT * 3 && bedIn(w, p.id) && !asleep(p) && !wild(p.place) && (hour(w) >= bedAt(w, p) || hour(w) < wakeAt(w, p))) tuck(w, p);
    const bed = asleep(p);
    const snug = p === my && w.home.rested === w.day ? COZY[cozyTier(w)].drain : 1; // 내 집에서 개운하게 일어난 날
    const fade = (k: Need, n: number) => { p[k] = Math.max(0, Math.min(100, p[k] - min * n * (n > 0 && p.id === 'me' ? DRAIN[w.hero!.needs[k]] * (k === 'social' ? 1 : snug) : 1))); };
    fade('food', bed ? 0.014 : 0.07);
    fade('social', bed ? 0.016 : 0.08);
    fade('sleep', bed ? -0.25 * (p === my && ours(p.place) ? bedRate(w) : 1) : 0.065);
    if (bed && p === my) heal(w, min * maxHp(w) * 0.0025);
    const s = p.steps[0];
    if (bed && s && 'bed' in s && s.dur === Infinity && hour(w) >= wakeAt(w, p) && (p === my ? p.sleep >= 100 && hour(w) < NIGHT : hour(w) < bedAt(w, p))) { s.left = 0; cue(w, p, 'morning'); if (p === my && ours(p.place)) wakeHome(w); }
    if (bed && p === my && s && 'bed' in s && s.dur !== Infinity && w.hp >= maxHp(w)) s.left = 0; // 다 나으면 쉬다가 일어난다
    if (p === my && brawl(w, p)) continue;
    if (p !== my && w.fight?.side[p.id] && p.place === my?.place) continue; // 싸우는 동료는 brawl이 움직인다
    if (p.id !== 'me' && w.party.includes(p.id) && !offToday(w, p.id) && my && strayed(w, p)) stop(w, p);
    if (!p.steps.length && !(p.id === 'me' && next(w, p))) decide(w, p);
    if (!(p === my && lag(w, p))) step(p, min);
  }
  arrive(w);
  decideStay(w);
  muse(w);
  depart(w);
  comeBack(w);
  if (my) { peek(w, my); feud(w, my); meet(w, my); sickbed(w, my); if (!w.ask) welcome(w, my); }
  roam(w, min);
  growTown(w);
  growNests(w);
  raiseHome(w);
  stir(w);
  aimTick(w);
  check(w);
  arcs(w);
  for (const k in w.rel) w.rel[k] *= 1 - min * 0.0001; // 놔두면 하루에 1할 남짓 0으로 돌아간다
  if ((w.beat -= DT) <= 0) { w.beat = 1.7; talk(w); }
}
