// 사람이 사는 법: 할 일 고르기, 대화, 드나들기, 한 틱
import { CAST, FOLK, type Npc } from '../data/folk';
import { CUE, TALK, type Cue } from '../data/lines';
import { DOORS, GATE, PLACES } from '../data/places';
import { at, beside, find, go, near, seat, step, stop, travel, walkTo } from './act';
import { DT, J, bond, has, hour, log, nameOf, pick, pk, rel, rnd, say, sheet, slot, type Person, type World } from './world';

const HUNGRY = 62; // 이 아래로 내려가면 먹을 생각을 한다
const SAME = 25; // 바로 전에 한 일은 덜 하고 싶다
const CHAT_GAP = 60; // 같은 사람에게 다시 다가가 말을 걸기까지(게임 시간 분)

// 실제 1초에 흐르는 게임 시간(분). 모두 집에 들어간 밤은 빨리 지나간다
export const pace = (w: World): number => (w.people.every((p) => p.hidden === 'home') ? 36 : 3);
// 지난 시간(초)만큼 돌릴 틱 수. 탭을 오래 떠났다 와도 밀린 시간이 몰아치지 않게 0.1초까지만 센다
export function ticksFor(acc: number, dt: number, speed: number): [n: number, acc: number] {
  acc += Math.min(0.1, dt) * speed;
  let n = 0;
  while (acc >= DT - 1e-9) { acc -= DT; n++; }
  return [n, Math.max(0, acc)];
}
// 오늘 모험을 떠나는 날인가. 하루에 둘씩 번갈아 간다
export const away = (w: World, id: Npc) => (FOLK.indexOf(id) + w.day) % 3 === 0;
const wakeAt = (w: World, p: Person) => (has(w, p, 'easy') ? 8.5 : 7);
const bedAt = (w: World, p: Person) => (has(w, p, 'timid') ? 20 : 23);
const cue = (w: World, p: Person, c: Cue) => { if (p.id !== 'me') say(p, pick(w, CUE[p.id][c])); };

// ── 할 일 고르기 ──
type Want = [score: number, name: string, act: () => boolean];
function decide(w: World, p: Person): void {
  if (p.id === 'me') return;
  const h = hour(w);
  if (h >= bedAt(w, p) || h < wakeAt(w, p)) { goHide(w, p, 'home'); return; }
  if (away(w, p.id) && h >= 9 && h < 17) { goHide(w, p, 'away'); return; }
  const want = wants(w, p).map(([n, name, act]): Want => [n - (name === p.last ? SAME : 0), name, act]).sort((a, b) => b[0] - a[0]);
  const did = want.find(([, , act]) => act());
  p.last = did?.[1] ?? '';
  if (!did) p.steps.push({ k: 'stay', anim: 'idle', dur: 2 });
}
function wants(w: World, p: Person): Want[] {
  const h = hour(w);
  const t = (k: Parameters<typeof has>[2], n: number) => (has(w, p, k) ? n : 0);
  const want: Want[] = [
    [14 + rnd(w) * 14, '', () => stroll(w, p)],
    [(88 - p.social) * 0.9 + rnd(w) * 14 + (p.place === 'tavern' && h >= 17 ? 40 : 0), p.place === 'village' ? 'sit' : '', () => sit(w, p)],
    [10 + rnd(w) * 10 + t('talky', 30), 'chat', () => visit(w, p)],
  ];
  const hungry = p.food < HUNGRY;
  if (hungry) want.push([(100 - p.food) * 1.25, '', () => eat(w, p)]);
  if (p.place === 'tavern' && h < 17 && !hungry) want.push([50, '', () => travel(w, p, 'village')]);
  if (p.place === 'village') {
    if (h >= 17) want.push([45 + rnd(w) * 20, '', () => travel(w, p, 'tavern')]);
    want.push([12 + rnd(w) * 12 + t('brave', 25), 'train', () => train(w, p)], [15 + rnd(w) * 15, 'browse', () => browse(w, p)]);
    if (canWork(w, p)) want.push([10 + t('greedy', 35), '', () => work(w, p)]);
  }
  return want;
}
function stroll(w: World, p: Person): boolean {
  const [x, z] = at(p);
  const { w: W, h: H } = PLACES[p.place];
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
const one = (w: World, p: Person, kind: 'dummy' | 'stall' | 'board' | 'counter' | 'pot') => { const s = find(w, p.place, kind); return s.length ? pick(w, s) : null; };
export function train(w: World, p: Person): boolean {
  const s = one(w, p, 'dummy');
  const sword = sheet(w, p.id).job === 'warrior';
  return !!s && go(w, p, ...s, { anim: sword ? 'sword' : 'kata', hold: sword ? 'weapon' : undefined, dur: 7, done() { p.sleep = Math.max(0, p.sleep - 5); } });
}
export function browse(w: World, p: Person): boolean {
  const s = one(w, p, 'stall');
  return !!s && go(w, p, ...s, { anim: 'fold', dur: 8, done() { p.social = Math.min(100, p.social + 5); } });
}
export const canWork = (w: World, p: Person) => p.jobs < 2 && hour(w) >= 8 && hour(w) < 18;
export function work(w: World, p: Person): boolean {
  const s = one(w, p, 'board');
  if (!s || !go(w, p, ...s, { anim: 'use', dur: 120, mins: true })) return false;
  p.jobs++;
  return true;
}

// ── 먹기 ──
export function eat(w: World, p: Person): boolean {
  if (p.place === 'village') return travel(w, p, 'tavern');
  const s = one(w, p, p.place === 'tavern' ? 'counter' : 'pot');
  return !!s && go(w, p, ...s, { anim: 'use', dur: 1.8, done() { if (p.place === 'tavern') treat(w, p); dine(w, p, 68); } });
}
// 그릇을 들고 식탁을 고른다. 자리가 없으면 서서 먹는다
function dine(w: World, p: Person, n: number): void {
  const full = () => { p.food = Math.min(100, p.food + n); p.bowl = false; };
  p.bowl = true;
  const s = seat(w, p, true);
  if (s && go(w, p, ...s, { anim: 'sit', eat: true, dur: 11, hold: 'bowl', done: full })) { p.seat = slot(...s); return; }
  p.steps.push({ k: 'stay', anim: 'idle', dur: 4, start: () => cue(w, p, 'noSeat'), done: full });
}
// 인심 좋은 사람이 하루 한 번 남의 밥값을 낸다
function treat(w: World, p: Person): void {
  const q = w.people.find((o) => o !== p && o.place === p.place && !o.hidden && has(w, o, 'kind') && o.treat !== w.day);
  if (!q) return;
  q.treat = w.day;
  bond(w, q.id, p.id, 4);
  log(w, `${J(nameOf(q.id), '이', '가')} ${nameOf(p.id)}의 밥값을 냈다.`, [q.id, p.id], 1);
}

// ── 드나들기 ──
function goHide(w: World, p: Person, to: 'home' | 'away'): void {
  if (p.place !== 'village') { travel(w, p, 'village'); return; }
  walkTo(w, p, to === 'home' ? DOORS[FOLK.indexOf(p.id as Npc) >> 1] : GATE);
  p.steps.push({ k: 'do', run: () => { stop(w, p); Object.assign(p, { hidden: to, say: '', later: null }); } });
}
function comeOut(w: World, p: Person): void {
  const h = hour(w);
  if (p.hidden === 'home') {
    if (h < wakeAt(w, p) || h >= bedAt(w, p)) return;
    Object.assign(p, { hidden: '', food: 100, sleep: 100, social: 70 });
    if (rnd(w) < 0.5) cue(w, p, 'morning');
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
  const qs = near(w, p, 12).filter((q) => !busy(q) && !metLately(w, p, q) && rel(w, p.id, q.id) > -30);
  return qs.length > 0 && approach(w, p, pick(w, qs), 3);
}
// 옆으로 걸어가 말을 건다. 그사이 상대가 움직였으면 세 번까지 따라간다
export function approach(w: World, p: Person, q: Person, warm: number, fail?: () => void, tries = 3): boolean {
  const path = beside(w, p, q);
  if (!path) return false;
  p.steps.push({ k: 'walk', path }, {
    k: 'do',
    run() {
      if (q.hidden || q.place !== p.place || busy(q)) return fail?.();
      if (Math.hypot(q.x - p.x, q.z - p.z) > 2.4) { if (tries < 2 || !approach(w, p, q, warm, fail, tries - 1)) fail?.(); return; }
      if (!q.on && !q.bowl) { stop(w, q); q.steps.push({ k: 'stay', anim: 'talk', dur: 4, face: p }); } // 앉거나 먹던 사람은 그대로 듣는다
      p.steps.push({ k: 'stay', anim: 'talk', dur: 4, face: q });
      w.met[pk(p.id, q.id)] = w.t;
      chat(w, p, q, warm);
    },
  });
  return true;
}
// 말 한 번 섞기. warm: 잘 풀렸을 때 가까워지는 만큼
export function chat(w: World, p: Person, q: Person, warm: number): void {
  const bad = rel(w, p.id, q.id) < -12;
  speak(w, p, q, bad);
  const slip = rnd(w) < (has(w, p, 'hot') || has(w, q, 'hot') ? 0.24 : 0.12);
  bond(w, p.id, q.id, (bad ? Math.max(-1, warm - 4) : warm) + taste(w, p, q) + taste(w, q, p) + (slip ? -5 : 0));
  for (const x of [p, q]) { x.talkT = 5; x.social = Math.min(100, x.social + 15); }
}
// p의 취향으로 본 q: 좋아하는 성격이면 +2, 싫어하는 성격이면 −2
const taste = (w: World, p: Person, q: Person) => (p.id === 'me' ? 0 : (has(w, q, CAST[p.id].likes) ? 2 : 0) - (has(w, q, CAST[p.id].hates) ? 2 : 0));
const linesOf = (_w: World, p: Person) => TALK[p.id as Npc];
function speak(w: World, p: Person, q: Person, bad: boolean): void {
  const lines = linesOf(w, p)[bad ? 'bad' : 'good'];
  const left = lines.filter((s) => !w.recent.includes(s));
  const text = left.length ? pick(w, left) : [...lines].sort((a, b) => w.recent.lastIndexOf(a) - w.recent.lastIndexOf(b))[0]; // 다 했으면 가장 오래된 말
  say(p, text);
  if (q.id !== 'me') { q.say = ''; q.later = { t: 1.6, text: pick(w, CUE[q.id][bad ? 'no' : 'yes']) }; }
  w.recent.push(text);
  if (w.recent.length > 16) w.recent.shift();
}
// 가까이 앉은 둘이 말을 섞는다. 자리가 사이를 만든다
function talk(w: World): void {
  const a = w.people.filter((p) => !p.hidden && p.on && p.seat && p.talkT <= 0);
  const pairs = a.flatMap((p, i) => a.slice(i + 1).filter((q) => p.place === q.place && Math.hypot(p.x - q.x, p.z - q.z) < 2.5).map((q): [Person, Person] => (rnd(w) < 0.5 ? [p, q] : [q, p])));
  if (pairs.length) chat(w, ...pick(w, pairs), 1);
}

export function tick(w: World): void {
  const min = DT * pace(w);
  const h0 = hour(w);
  w.t += min;
  if (hour(w) < h0) { w.day++; for (const p of w.people) p.jobs = 0; }
  for (const p of w.people) {
    if (p.sayT > 0 && (p.sayT -= DT) <= 0) p.say = '';
    if (p.later && (p.later.t -= DT) <= 0) say(p, p.later.text, 2);
    p.talkT -= DT;
    if (p.hidden) { comeOut(w, p); continue; }
    p.food = Math.max(0, p.food - min * 0.07);
    p.social = Math.max(0, p.social - min * 0.08);
    p.sleep = Math.max(0, p.sleep - min * 0.083);
    if (!p.steps.length) decide(w, p);
    step(p, min);
  }
  for (const k in w.rel) w.rel[k] *= 1 - min * 0.0001; // 놔두면 하루에 1할 남짓 0으로 돌아간다
  if ((w.beat -= DT) <= 0) { w.beat = 1.7; talk(w); }
}
