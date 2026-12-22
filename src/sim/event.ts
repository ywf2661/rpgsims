// 뜻밖의 일: 다섯 걸음(낌새, 벌어짐, 고르기, 수습, 흔적)으로 흘러가는 뼈대. 일마다의 조건과 결과는 KINDS가 갖는다
import { did } from './aim';
import type { Npc } from '../data/folk';
import type { Say } from '../data/events';
import type { Odd } from '../data/crops';
import { wild, type PlaceId } from '../data/places';
import { asleep, stop, travel, walkTo } from './act';
import { add } from './town';
import { J, bond, has, hour, level, log, me, nameOf, pick, rel, rnd, say, type Anim, type Id, type Person, type World } from './world';

export type EvK = 'slime' | 'fire' | 'theft' | 'dry' | 'band' | 'peddler' | 'clerk' | 'deal' | 'star' | 'pumpkin';
export const EVK: EvK[] = ['slime', 'fire', 'theft', 'dry', 'band', 'peddler', 'clerk', 'deal', 'star', 'pumpkin'];
export type Mood = 'bad' | 'good' | 'odd'; // 사고, 반가운 일, 엉뚱한 일
// 지금 벌어진 일. t: 그 걸음이 시작된 때. bed: 밭 뙈기, lot: 빈터, who: 범인, pick: 내가 고른 것
export type On = { k: EvK; step: 'hint' | 'on' | 'act'; t: number; place: PlaceId; x: number; z: number; bed?: number; lot?: number; who?: Npc | 'drifter'; pick?: string; far?: true; seed?: Odd; more?: true }; // more: 꾀어냈던 슬라임이 더 많이 왔다, far: 수습하러 멀리 다녀오는 중, who: 범인이나 동업하자는 사람, seed: 상인이 파는 씨앗의 정체
// 며칠 남는 흔적. until: 사라지는 때(t)
export type Mark = { k: 'dug' | 'burnt' | 'tavern' | 'brew'; until: number; bed?: number; lot?: number; v?: string };
// next: 다음 일을 찾아볼 때, last: 일마다 마지막으로 벌어진 때, bad: 바로 전 일이 사고였나(처음에는 사고가 아닌 것부터), feast: 한턱낸 날
// 손님(guests.ts): hero: 용사 파티가 다녀간 횟수와 밥을 사 준 횟수, name: 왕국의 장부에 오른 마을 이름, pal: 동업(그 사람, 끝나는 때, 떼어 주는 몫, 끝났다고 적었나)
// 별과 호박(odd.ts): star: 떨어진 별을 어떻게 했나, pump: 호박집을 만든 날, then: 이어지는 일
export type Events = { next: number; last: Partial<Record<EvK, number>>; bad: boolean; on: On | null; marks: Mark[]; feast: number; hero?: { n: number; fed: number }; name?: string; pal?: Pal; star?: Star; pump?: number; then?: Then[] };
// stone: 광장에 그대로, pit: 캐 갔다, azel: 아젤이 가져갔다, lamp: 아젤의 등불, boom: 아젤의 실험이 터졌다
export type Star = { c: 'stone' | 'pit' | 'azel' | 'lamp' | 'boom'; t: number };
// 이어지는 일: at이 되면 먼저 한다. slime과 peddler는 그 일이 벌어지고, 나머지는 THEN이 한다. who: 눈감아 준 도둑
export type Then = { k: 'slime' | 'peddler' | 'note' | 'azel'; at: number; who?: Npc };
export const THENK: Then['k'][] = ['slime', 'peddler', 'note', 'azel'];
export type Pal = { id: Npc; until: number; cut: number; over?: true };
export const newEvents = (day: number): Events => ({ next: day * 1440 + 600, last: {}, bad: true, on: null, marks: [], feast: 0 });

// title: 묻는 창과 알림의 제목과 그 아래 글, say: 낌새와 벌어질 때의 글, choices: 고르는 것과 그 글, why: 못 고르는 이유, hint: 쉬운 정도, pose: 수습하는 몸짓, act: 내가 수습한 결과, auto: 이웃이 수습한 결과, begin: 벌어질 때
export type Kind = {
  mood: Mood;
  title: (w: World) => [title: string, more: string];
  say: Say;
  weight: (w: World) => number;
  spot: (w: World) => Omit<On, 'k' | 'step' | 't'> | null;
  choices: Record<string, string> | ((w: World) => Record<string, string>); // 함수면 그때마다 다르다(관리가 내놓는 이름)
  why: (w: World, c: string) => string | null;
  hint: (w: World, c: string) => string;
  pose: (c: string) => Anim;
  act: (w: World, c: string) => void;
  auto: (w: World) => void;
  begin?: (w: World) => void;
  go?: (w: World, p: Person, c: string) => boolean; // 그 자리에서 몸짓하는 대신 다녀온다. 다 하면 finish를 부른다
  hours?: [from: number, to: number]; // 시작하는 시간. 없으면 9~18시
  come?: (w: World, now: boolean) => void; // 손님을 부른다. now면 걸어오지 않고 그 자리에 바로 선다(저장을 읽은 뒤)
  starts?: (w: World) => string[]; // 벌어질 때 일지. 없으면 say.start
};
// 지금 동업하는 사이(끝났으면 null)
export const pal = (w: World): Pal | null => { const o = w.ev.pal; return o && !o.over && w.t < o.until ? o : null; };
export const choicesOf = (w: World, K: Kind) => (typeof K.choices === 'function' ? K.choices(w) : K.choices);
export const KINDS: Partial<Record<EvK, Kind>> = {};
// 흔적이 사라질 때 할 일
export const FADE: Partial<Record<Mark['k'], (w: World, m: Mark) => void>> = {};
// 벌어지는 일이 아닌 이어지는 일(쪽지, 아젤의 별)
export const THEN: Partial<Record<Then['k'], (w: World, d: Then) => void>> = {};
// 이어지는 일을 줄에 세운다. 벌어지는 일이면 그때 다음 일을 찾아보게 한다
export function later(w: World, d: Then): void {
  w.ev.then = [...(w.ev.then ?? []), d];
}

const HINT = 20; // 낌새에서 벌어지기까지(분)
const WAIT = 180; // 이만큼 안 가면 이웃들이 수습한다(분)
const ACT = 30; // 내가 수습하는 시간(분)
const NEAR = 4; // 이만큼 가까이 가면 멈추고 묻는다(칸)
const AGAIN = 7 * 1440; // 같은 일은 이레 안에 다시 안 온다
const [FROM, TO] = [9, 18]; // 시작하는 시간
const LATE = 21; // 저녁 일(용사 파티)이 시작할 수 있는 끝
const GOOD = 5; // 내가 수습하면 오르는 살림
const HELP = 3; // 함께 수습한 사람끼리 오르는 사이
const AROUND = 3.5; // 이만큼 곁에 있으면 함께 수습한 사람이다
const FAR = 300; // 다녀오는 수습이 끊겨도 이만큼 지나면 끝난다(분)

// 스탯이 3이면 셋에 하나, 8이면 다섯에 넷
export const odds = (s: number) => Math.max(0.1, Math.min(0.95, 1 / 3 + (s - 3) * 0.0933));
export const marked = (w: World, k: Mark['k'], f: (m: Mark) => boolean = () => true) => w.ev.marks.some((m) => m.k === k && m.until > w.t && f(m));
const gap = (w: World) => (w.town.stage >= 1 ? 1440 : 2160);
const dist = (p: Person, on: On) => Math.hypot(p.x - on.x, p.z - on.z);
// 내가 싸우거나, 자거나, 다쳤거나, 바깥에 있거나, 다른 것을 묻는 중이면 기다린다
function busy(w: World, m: Person): boolean {
  return !!(w.fight || w.ask || w.plea || w.hurt || asleep(m) || wild(m.place));
}
// 사고 다음과 첫 일은 반가운 일이나 엉뚱한 일. 그런 일이 표에 하나도 없으면 건너뛴다
function begin(w: World): void {
  const e = w.ev;
  if (due(w) || w.t < e.next) return;
  const kinds = EVK.filter((k) => KINDS[k]);
  const soft = e.bad && kinds.some((k) => KINDS[k]!.mood !== 'bad');
  const h = hour(w);
  const can = kinds.flatMap((k): [EvK, number][] => {
    const K = KINDS[k]!;
    const [from, to] = K.hours ?? [FROM, TO];
    if (h < from || h >= to || w.t - (e.last[k] ?? -AGAIN) < AGAIN || (soft && K.mood === 'bad')) return [];
    const n = K.weight(w);
    return n > 0 && K.spot(w) ? [[k, n]] : [];
  });
  if (!can.length) { if (h < TO) e.next = w.t + gap(w); return; } // 조용한 날. 저녁에는 다음 날 아침을 기다린다
  let r = rnd(w) * can.reduce((a, [, n]) => a + n, 0);
  const k = can.find(([, n]) => (r -= n) < 0)?.[0] ?? can.at(-1)![0];
  start(w, k, KINDS[k]!.spot(w)!);
  e.next = w.t + gap(w) * (0.8 + rnd(w) * 0.4);
}
function start(w: World, k: EvK, spot: Omit<On, 'k' | 'step' | 't'>, more?: true): void {
  const e = w.ev;
  e.on = { k, step: 'hint', t: w.t, ...spot, ...(more ? { more } : {}) };
  e.last[k] = w.t;
  e.bad = KINDS[k]!.mood === 'bad';
  murmur(w, KINDS[k]!);
}
// 때가 된 이어지는 일이 있으면 이레 규칙과 사고 다음 규칙을 건너뛰고 먼저 벌인다. 시각은 지킨다. 벌일 자리가 없으면 조용히 지나간다
function due(w: World): boolean {
  const e = w.ev;
  const d = e.then?.find((q) => !THEN[q.k] && q.at <= w.t);
  if (!d) return false;
  const K = KINDS[d.k as EvK];
  const [from, to] = K?.hours ?? [FROM, TO];
  const h = hour(w);
  if (K && (h < from || h >= to)) return false;
  e.then = e.then!.filter((q) => q !== d);
  const spot = K?.weight(w) ? K.spot(w) : null;
  if (!spot) return false;
  start(w, d.k as EvK, spot, d.k === 'slime' ? true : undefined);
  e.next = Math.max(e.next, w.t + gap(w) * 0.8);
  return true;
}
// 낌새: 내 곁에 있는 마을 사람이 한마디 한다
function murmur(w: World, K: Kind): void {
  const m = me(w)!;
  const q = w.people.filter((p) => p.id !== 'me' && !p.hidden && p.place === m.place && !w.party.includes(p.id) && Math.hypot(p.x - m.x, p.z - m.z) < 8).sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z))[0];
  if (q) say(q, pick(w, K.say.cue));
}
// 틱마다: 흔적을 지우고, 때가 되면 일을 벌이고, 걸음을 넘기고, 가까이 오면 묻는다
export function stir(w: World): void {
  const e = w.ev;
  if (e.then?.some((d) => THEN[d.k] && d.at <= w.t)) {
    const now = e.then.filter((d) => THEN[d.k] && d.at <= w.t);
    e.then = e.then.filter((d) => !now.includes(d));
    for (const d of now) THEN[d.k]!(w, d);
  }
  if (e.marks.some((m) => m.until <= w.t)) {
    const gone = e.marks.filter((m) => m.until <= w.t);
    e.marks = e.marks.filter((m) => m.until > w.t);
    for (const m of gone) FADE[m.k]?.(w, m);
  }
  const m = me(w);
  if (!m) return;
  const on = e.on;
  if (!on) {
    const h = hour(w);
    const ready = w.t >= e.next || e.then?.some((q) => !THEN[q.k] && q.at <= w.t); // 이어지는 일은 다음 일을 기다리지 않는다
    if (ready && h >= FROM && h < LATE && !busy(w, m)) begin(w);
    return;
  }
  const K = KINDS[on.k];
  if (!K) { e.on = null; return; }
  if (on.step === 'hint') {
    if (w.t >= on.t + HINT) { Object.assign(on, { step: 'on', t: w.t }); log(w, pick(w, K.starts?.(w) ?? K.say.start), ['me'], K.mood === 'bad' ? -1 : K.mood === 'good' ? 1 : 0); K.begin?.(w); K.come?.(w, false); }
    return;
  }
  if (on.step === 'act') {
    if (w.t >= on.t + (on.far ? FAR : ACT)) settle(w, K, on.pick!);
    return;
  }
  if (w.t >= on.t + WAIT) { K.auto(w); e.on = null; bonds(w, helpers(w, on)); return; } // act와 auto는 w.ev.on을 읽을 수 있다
  if (!w.ask && !w.plea && !w.fight && !asleep(m) && m.place === on.place && dist(m, on) <= NEAR) w.ask = 'event';
}
// 고른 대로 수습을 시작한다. 지금 고를 수 없는 것이면 false
export function choose(w: World, c: string): boolean {
  const on = w.ev.on;
  const K = on && KINDS[on.k];
  if (!on || !K || w.ask !== 'event' || !(c in choicesOf(w, K)) || K.why(w, c)) return false;
  w.ask = null;
  Object.assign(on, { step: 'act', t: w.t, pick: c });
  const m = me(w)!;
  stop(w, m);
  if (K.go?.(w, m, c)) on.far = true;
  else m.steps.push({ k: 'stay', anim: K.pose(c), dur: ACT, mins: true, face: { x: on.x, z: on.z } });
  return true;
}
// 다녀오는 수습을 마쳤다
export function finish(w: World): void {
  const on = w.ev.on;
  const K = on && KINDS[on.k];
  if (on?.step === 'act' && K) settle(w, K, on.pick!);
}
function settle(w: World, K: Kind, c: string): void {
  const on = w.ev.on!;
  // 그 사이에 은화나 거둔 것을 써 버려 고른 일을 못 하게 됐으면 이웃들이 수습한 것으로 끝난다
  if (K.why(w, c)) { K.auto(w); if (w.ev.on === on) w.ev.on = null; bonds(w, helpers(w, on)); return; }
  K.act(w, c);
  did(w, 'ev');
  if (w.ev.on === on) w.ev.on = null;
  add(w, GOOD);
  bonds(w, ['me', ...helpers(w, on)]);
}
// 그곳 곁에서 거든 마을 사람(용감하거나 착한 사람)
const helps = (w: World, p: Person) => has(w, p, 'brave') || has(w, p, 'kind');
function helpers(w: World, on: On): Npc[] {
  return w.people.filter((p) => p.id !== 'me' && !w.party.includes(p.id) && !p.hidden && p.place === on.place && dist(p, on) <= AROUND && helps(w, p)).map((p) => p.id as Npc);
}
// 함께 수습한 사람끼리 사이가 오른다. 앙숙끼리 함께 거들었으면 일지에 적는다
function bonds(w: World, ids: Id[]): void {
  ids.forEach((a, i) => ids.slice(i + 1).forEach((b) => {
    if (a !== 'me' && level(rel(w, a, b)) === '앙숙') log(w, `사이가 나쁜 ${J(nameOf(a), '과', '와')} ${nameOf(b)}도 함께 거들었다.`, [a, b], 1);
    bond(w, a, b, HELP);
  }));
}

// ── 스스로 하는 일 ──
type Want = [score: number, name: string, act: () => boolean];
// 그곳 둘레의 빈 칸으로 간다. 이미 곁이면 서서 몸짓을 한다
function gather(w: World, p: Person, on: On, anim: Anim): boolean {
  if (dist(p, on) > 3) {
    for (let i = 0; i < 8; i++) {
      const a = rnd(w) * Math.PI * 2;
      const r = 1.5 + rnd(w) * 1.2;
      if (walkTo(w, p, [Math.floor(on.x + Math.cos(a) * r), Math.floor(on.z + Math.sin(a) * r)])) return true;
    }
    return false;
  }
  p.steps.push({ k: 'stay', anim, dur: 3, face: { x: on.x, z: on.z } });
  return true;
}
// 벌어진 곳으로 간다(가 보기). 다른 장소면 그곳에 닿은 뒤에 곁으로 간다
export function look(w: World, p: Person): boolean {
  const on = w.ev.on;
  if (!on) return false;
  if (p.place === on.place) return gather(w, p, on, 'idle');
  if (!travel(w, p, on.place)) return false;
  p.steps.push({ k: 'do', run: () => { if (w.ev.on === on) gather(w, p, on, 'idle'); } });
  return true;
}
// 벌어진 곳과 같은 장소에 있는 마을 사람은 모여든다. 놔두면 용감하거나 말이 많은 나는 가 보고, 겁이 많거나 느긋한 나는 안 간다
export function flock(w: World, p: Person): Want[] {
  const on = w.ev.on;
  if (!on || on.step === 'hint') return [];
  if (p.id === 'me') {
    if (on.step !== 'on' || has(w, p, 'timid') || has(w, p, 'easy')) return [];
    const n = has(w, p, 'brave') || has(w, p, 'talky') ? 90 : 30;
    return [[n, 'look', () => look(w, p)]];
  }
  if (p.place !== on.place || w.party.includes(p.id)) return [];
  const anim: Anim = helps(w, p) ? 'use' : has(w, p, 'timid') ? 'fold' : has(w, p, 'greedy') ? 'kneel' : 'idle';
  return [[85, 'flock', () => gather(w, p, on, anim)]];
}
