// 나의 작은 바람(설계 4절): 칸 셋, 아침에 차고 이루거나 접으면 두 시간 뒤 다시 찬다. 우연은 hash만 쓴다(rnd를 부르면 상관없는 시험이 깨진다)
import { AIMS, GOAL_AIMS, HERE, LEFT, PAY, WON, type AimK } from '../data/aims';
import { CAST, type Npc } from '../data/folk';
import { CROPS, type Crop } from '../data/crops';
import { OUTFIT } from '../data/looks';
import { JOBS, keys } from '../data/hero';
import { wild, type PlaceId } from '../data/places';
import { asleep } from './act';
import { GIFT, TREAT } from './deal';
import { hash, FLOOR_LV } from './floor';
import { bedOf, choreWhy, cost, crops, inSeason, ready, worth } from './farm';
import { nestOf } from './nest';
import { builtOf } from './town';
import { attempt, order, orderWhy, type Order } from './orders';
import { J, has, hour, jitter, living, log, me, nameOf, rel, type Furn, type Person, type World } from './world';

export type Aim = { k: AimK; to?: Npc | Crop; day: number }; // day: 생긴 날
// cells: 칸 셋, day: 아침에 채운 날, n: 오늘 새로 생긴 수, next: 빈 칸이 다시 차는 때(0이면 없음), done: 오늘 이루거나 접은 것
export type Aims = { cells: (Aim | null)[]; day: number; n: number; next: number; done: string[] };
export const newAims = (day = 0): Aims => ({ cells: [null, null, null], day, n: 0, next: 0, done: [] });

const DAY_MAX = 6; // 하루에 새로 생기는 바람(아침 것까지)
const AGAIN = 120; // 이루거나 접은 칸이 다시 차기까지(분)
const FRIEND = 25;
const KNOWN = -12;
const key = (a: { k: AimK; to?: string }) => `${a.k}:${a.to ?? ''}`;
const isCrop = (to: string): to is Crop => Object.hasOwn(CROPS, to);
export const life = (a: Aim) => (AIMS[a.k].size === 2 ? 3 : 2); // 큰 바람은 사흘, 나머지는 오늘과 내일
export const leftOf = (w: World, a: Aim) => LEFT[Math.max(0, Math.min(2, a.day + life(a) - 1 - w.day))];
const nameTo = (to?: string) => (!to ? '' : isCrop(to) ? CROPS[to].name : nameOf(to as Npc));
const text = (a: Aim, f: 'cell' | 'want' | 'done') => { const n = nameTo(a.to); return AIMS[a.k][f](n, (x, y) => J(n, x, y)); };
export const cellText = (a: Aim) => text(a, 'cell');
export const wantText = (a: Aim) => text(a, 'want');

// ── 나오는 때 ──
const plots = (w: World) => w.furn.filter((f) => f.kind === 'plot');
const at = (w: World, place: PlaceId, kind: Furn['kind']) => w.furn.find((f) => f.place === place && f.kind === kind);
const person = (w: World, id: Npc) => w.people.find((p) => p.id === id);
const fighters = (w: World) => living(w).filter((id) => !CAST[id].worker && rel(w, 'me', id) >= KNOWN);
const site = (w: World) => w.furn.find((f) => f.place === 'village' && ((f.kind === 'cottage' && nestOf(w, f) && !nestOf(w, f)![1].in) || (f.kind !== 'cottage' && builtOf(w, f) && !builtOf(w, f)!.open)));
// 바람마다 고를 수 있는 상대. 상대가 없는 바람은 [undefined], 못 나오면 []
function targets(w: World, k: AimK): (Npc | Crop | undefined)[] {
  const m = me(w)!;
  const beds = w.farm.beds;
  const r = (id: Npc) => rel(w, 'me', id);
  const ok = (b: boolean) => (b ? [undefined] : []);
  const folk = living(w);
  switch (k) {
    case 'reap': return ok(beds.some((b) => b?.crop && b.ripe < (w.day + 1) * 1440));
    case 'sow': return inSeason(w) && beds.some((b) => b && !b.crop) ? crops.filter((c) => w.gold >= CROPS[c].seed && !beds.some((b) => b?.crop === c)) : [];
    case 'dig': { const f = plots(w).find((p) => !bedOf(w, p)); return ok(!!f && w.gold >= cost(w, f, 'dig')); }
    case 'sell': return ok(worth(w) > 40);
    case 'talk': return folk.filter((id) => r(id) > -30);
    case 'meal': return w.gold >= TREAT ? folk.filter((id) => r(id) >= KNOWN) : [];
    case 'gift': return w.gold >= GIFT ? folk.filter((id) => w.gift[id] !== w.day) : [];
    case 'friend': { const c = folk.filter((id) => r(id) >= 12 && r(id) < FRIEND).sort((a, b) => r(b) - r(a)); return c.slice(0, 1); }
    case 'mend': { const c = folk.filter((id) => r(id) < KNOWN).sort((a, b) => r(a) - r(b)); return c.slice(0, 1); }
    case 'mate': return ok(!w.party.length && fighters(w).length > 0);
    case 'item': return ok(w.gold >= 30);
    case 'robe': return ok(w.gold >= OUTFIT && keys(JOBS).some((j) => !w.closet.includes(j)));
    case 'soup': return ok(true);
    case 'give': return ok(worth(w) > 0 || w.gold >= 10);
    case 'help': return ok(!!site(w));
    case 'feast': return ok(w.gold > 12);
    case 'browse': case 'train': return ok(true);
    case 'work': return ok(m.jobs < 2);
    case 'ev': return ok(w.ev.on?.step === 'on');
    case 'hunt': return ok(!w.hurt);
    case 'king': return ok(w.lv >= 3);
    case 'boss': return ok(w.party.length > 0 && w.lv >= FLOOR_LV[2]);
  }
}
// 고르는 무게: 성격이 맞으면 ×2, 어긋나면 ×½, 인생 목표가 미는 바람이면 ×2
function weight(w: World, k: AimK): number {
  const m = me(w)!;
  const a = AIMS[k];
  let n = 1;
  for (const t of a.up ?? []) if (has(w, m, t)) n *= 2;
  for (const t of a.down ?? []) if (has(w, m, t)) n /= 2;
  if (a.g === 'fight' && has(w, m, 'timid')) n /= 2; // 겁이 많으면 싸움 갈래 모두
  return w.hero && GOAL_AIMS[w.hero.goal].includes(k) ? n * 2 : n;
}
// 빈 칸 하나를 채운다. 갈래는 되도록 겹치지 않고, 싸움은 하나까지, 같은 바람은 둘 없다
function fillOne(w: World, i: number, first: boolean): void {
  const s = w.aims;
  const has3 = s.cells.filter((a): a is Aim => !!a);
  const gs = has3.map((a) => AIMS[a.k].g);
  let pool = (Object.keys(AIMS) as AimK[]).flatMap((k) => targets(w, k).map((to) => ({ k, to })))
    .filter((c) => !has3.some((a) => key(a) === key(c)) && !s.done.includes(key(c)) && !(AIMS[c.k].g === 'fight' && gs.includes('fight')));
  const fresh = pool.filter((c) => !gs.includes(AIMS[c.k].g));
  if (fresh.length) pool = fresh;
  const goal = w.hero ? GOAL_AIMS[w.hero.goal] : [];
  if (first && pool.some((c) => goal.includes(c.k))) pool = pool.filter((c) => goal.includes(c.k));
  if (!pool.length) return;
  const count = (k: AimK) => pool.filter((c) => c.k === k).length; // 상대가 많은 바람이 판을 덮지 않게 바람마다 무게를 나눈다
  const ws = pool.map((c) => weight(w, c.k) / count(c.k));
  let x = (hash(w.root, w.day, s.n, i, 'aim') / 2 ** 32) * ws.reduce((a, b) => a + b, 0);
  const c = pool[ws.findIndex((n) => (x -= n) < 0)] ?? pool[pool.length - 1];
  s.cells[i] = { k: c.k, ...(c.to ? { to: c.to } : {}), day: w.day };
  s.n++;
}

// ── 이루기 ──
function win(w: World, i: number): void {
  const s = w.aims;
  const a = s.cells[i]!;
  const n = PAY[AIMS[a.k].size];
  const m = me(w)!;
  w.gold += n;
  w.pops.push({ x: m.x, z: m.z, text: `+${n}`, mine: true });
  if (w.pops.length > 12) w.pops.shift();
  w.note = WON(n);
  log(w, text(a, 'done'), a.to && !isCrop(a.to) ? ['me', a.to] : ['me'], 1);
  s.cells[i] = null;
  s.done.push(key(a));
  s.next = w.t + AGAIN;
}
// 그 일을 마친 곳에서 부른다. 칸에 있는 바람이면 이룬다
export function did(w: World, k: AimK, to?: Npc | Crop): void {
  const i = w.aims.cells.findIndex((a) => a?.k === k && a.to === to);
  if (i >= 0) win(w, i);
}
export function drop(w: World, i: number): void {
  const a = w.aims.cells[i];
  if (!a) return;
  w.aims.cells[i] = null;
  w.aims.done.push(key(a));
  w.aims.next = w.t + AGAIN;
}
// 틱마다: 아침에 채우고, 상태로 보는 바람을 보고, 빈 칸을 다시 채운다
export function aimTick(w: World): void {
  const m = me(w);
  if (!m || !w.hero) return;
  const s = w.aims;
  s.cells = s.cells.map((a) => (a?.to && !isCrop(a.to) && w.gone[a.to] ? null : a)); // 떠난 사람의 바람
  if (s.day < w.day && !asleep(m) && hour(w) >= 5) {
    s.cells = s.cells.map((a) => (a && w.day <= a.day + life(a) - 1 ? a : null)); // 기한이 지난 바람은 조용히 사라진다
    Object.assign(s, { day: w.day, n: 0, next: 0, done: [] });
    let first = true;
    for (let i = 0; i < s.cells.length; i++) if (!s.cells[i]) { fillOne(w, i, first); first = false; }
  }
  s.cells.forEach((a, i) => {
    if (!a) return;
    const r = a.to && !isCrop(a.to) ? rel(w, 'me', a.to) : 0;
    if ((a.k === 'friend' && r >= FRIEND) || (a.k === 'mend' && r > KNOWN) || (a.k === 'mate' && w.party.length)) win(w, i);
  });
  if (s.day === w.day && s.next && w.t >= s.next && !asleep(m) && hour(w) < 21) {
    const i = s.cells.indexOf(null);
    if (i >= 0 && s.n < DAY_MAX) fillOne(w, i, false);
    s.next = s.cells.includes(null) && s.n < DAY_MAX ? w.t + AGAIN : 0;
  }
}

// ── 하러 가기 ──
// 그곳에 없으면 먼저 그곳으로 간다
const there = (w: World, place: PlaceId | null, o: Order): Order[] => (place && place !== me(w)!.place ? [{ k: 'go', to: place }, o] : [o]);
const go = (w: World, place: PlaceId): Order[] => (me(w)!.place === place ? [] : [{ k: 'go', to: place }]);
const use = (w: World, place: PlaceId, kind: Furn['kind'], act: 'eat' | 'train' | 'work' | 'browse'): Order[] => { const f = at(w, place, kind); return f ? there(w, place, { k: 'use', f: f.id, act }) : []; };
// 바람을 이루는 시킨 일. 비면 그 자리에서 내가 골라야 한다(HERE)
export function orderOf(w: World, a: Aim): Order[] {
  const npc = a.to && !isCrop(a.to) ? person(w, a.to) : undefined;
  const near = npc && !npc.hidden && !wild(npc.place) ? npc.place : null; // 상대가 있는 곳
  switch (a.k) {
    case 'reap': {
      const f = plots(w).filter((p) => bedOf(w, p)?.crop).sort((p, q) => bedOf(w, p)!.ripe - bedOf(w, q)!.ripe)[0];
      const b = f && bedOf(w, f)!;
      return f ? there(w, 'farm', { k: 'farm', f: f.id, d: ready(w, b!) && !choreWhy(w, f, 'again') ? 'again' : 'reap' }) : [];
    }
    case 'sow': { const f = plots(w).find((p) => bedOf(w, p) && !bedOf(w, p)!.crop); return f ? there(w, 'farm', { k: 'farm', f: f.id, d: a.to as Crop }) : []; }
    case 'dig': { const f = plots(w).find((p) => !bedOf(w, p)); return f ? there(w, 'farm', { k: 'farm', f: f.id, d: 'dig' }) : []; }
    case 'sell': { const f = at(w, 'village', 'stall'); return f ? there(w, 'village', { k: 'sell', f: f.id }) : []; }
    case 'talk': case 'friend': case 'mend': return a.to ? there(w, near, { k: 'talk', to: a.to as Npc }) : [];
    case 'gift': return there(w, near, { k: 'deal', to: a.to as Npc, d: 'gift' });
    case 'meal': return there(w, npc?.place === 'tavern' ? 'tavern' : null, { k: 'deal', to: a.to as Npc, d: 'meal' });
    case 'mate': { const id = fighters(w).sort((x, y) => rel(w, 'me', y) - rel(w, 'me', x))[0]; const q = id && person(w, id); return q ? there(w, !q.hidden && !wild(q.place) ? q.place : null, { k: 'deal', to: id, d: 'ask' }) : []; }
    case 'item': return go(w, 'home');
    case 'robe': case 'browse': return a.k === 'robe' ? go(w, 'village') : use(w, 'village', 'stall', 'browse');
    case 'soup': return use(w, 'home', 'pot', 'eat');
    case 'give': { const f = at(w, 'village', 'barn'); return f ? there(w, 'village', { k: 'give', f: f.id, what: worth(w) ? 'crop' : 'coin' }) : []; }
    case 'help': { const f = site(w); return f ? there(w, f.place, { k: 'use', f: f.id, act: 'help' }) : []; }
    case 'feast': return go(w, 'tavern');
    case 'work': return use(w, 'village', 'board', 'work');
    case 'train': return use(w, 'village', 'dummy', 'train');
    case 'ev': return [{ k: 'look' }];
    case 'hunt': case 'king': return go(w, 'meadow');
    case 'boss': return go(w, 'cave1');
  }
}
// 「하러 가기」를 못 하는 까닭. 할 수 있으면 null
export function aimWhy(w: World, a: Aim): string | null {
  const os = orderOf(w, a);
  return os.length ? orderWhy(w, os[0]) : HERE[a.k] ?? '지금은 할 수 없어요.';
}
// 「하러 가기」: 시킨 일 줄에 넣는다. 못 넣으면 까닭
export function pursue(w: World, i: number): string | null {
  const a = w.aims.cells[i];
  if (!a) return null;
  const no = aimWhy(w, a);
  if (no) return no;
  for (const o of orderOf(w, a)) { const r = order(w, o); if (r) return r; }
  return null;
}
// 놔두면 하는 일: 바람마다 한 줄. 손으로만 바람, 밤은 넣지 않는다
export function strive(w: World, p: Person): [score: number, name: string, act: () => boolean][] {
  const h = hour(w);
  if (p.id !== 'me' || h < 8 || h >= 21) return [];
  return w.aims.cells.flatMap((a, i): [number, string, () => boolean][] => {
    if (!a || AIMS[a.k].hand) return [];
    const os = orderOf(w, a);
    if (!os.length) return [];
    const n = 40 + jitter(w, p, `aim${i}`) * 10 + ((AIMS[a.k].up ?? []).some((t) => has(w, p, t)) ? 10 : 0) + (os.length === 1 ? 12 : 0); // 그곳에 와 있으면 마저 한다
    return [[n, 'aim', () => attempt(w, p, os[0])]];
  });
}
