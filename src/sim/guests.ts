// 손님: 마을 밖에서 걸어 들어와 뜻밖의 일을 만든다. 용사 파티, 떠돌이 상인, 왕국의 관리. 그리고 친한 이웃의 동업 제안
// 손님은 마을 사람(Person)이 아니다. 이름, 모습, 자리, 걸음, 말풍선만 가지고 저장하지 않는다(설계 10절)
import { BAND, CLERK, DEAL, GUEST, LINES, NAMES, PARTY, PEDDLER, TALK, type Gid } from '../data/guests';
import { ODD, type Odd } from '../data/crops';
import { KINDS as FURN } from '../data/furniture';
import type { Look } from '../data/folk';
import type { Npc } from '../data/folk';
import { GATE, type PlaceId } from '../data/places';
import { asleep, go, step, stop, travel, walkTo } from './act';
import { KINDS, look, odds, pal, type On } from './event';
import { chore, chores } from './farm';
import { gain } from './fight';
import { DT, J, bond, center, fact, hour, jitter, living, log, nameOf, openShop, person, pick, rel, rnd, say, slot, stat, type Furn, type Person, type World } from './world';

export { pal } from './event';
// at: 머무는 곳, until: 떠나는 때, out: 떠나는 중, inn: 여관에 묵으러 갔다, said: 마지막으로 말한 차례
export type Guest = Omit<Person, 'id'> & { id: Gid; at: PlaceId; until: number; out: boolean; inn: boolean; said: number };
type Want = [score: number, name: string, act: () => boolean];

const DAY = 1440;
const body = (g: Guest) => g as unknown as Person; // 걸음은 사람과 같은 것을 쓴다. 가구 자리(by)에 손님 이름이 들어간다
const SAY_EVERY = 6; // 손님이 말하는 차례(분)

// 겉모습: 용사 파티는 내 옷 색과 다른 한 가지 색으로 맞춘다
export function lookOf(w: World, id: Gid): Look {
  const l = GUEST[id].look;
  return PARTY.includes(id) ? { ...l, color: ((((w.hero?.color ?? 0) + 2) % 4) as Look['color']) } : l;
}
// 손님 하나를 그곳에 세운다
function spawn(w: World, id: Gid, place: PlaceId, cell: [number, number], at: PlaceId, until: number): Guest {
  const g: Guest = { ...person('me', place, cell), id, at, until, out: false, inn: false, said: -1 };
  w.vis = [...w.vis.filter((q) => q.id !== id), g];
  return g;
}
// 광장에서 서는 자리
const STAND: Partial<Record<Gid, [number, number]>> = { merchant: [12, 9], clerk: [10, 9] };
// 어귀에서 나타나 걸어 들어온다. now면 그곳 문 앞에 바로 선다
function arrive(w: World, ids: Gid[], at: PlaceId, until: number, now: boolean): void {
  for (const id of ids) {
    if (now) { spawn(w, id, at, STAND[id] ?? entry(at), at, until); continue; }
    spawn(w, id, 'village', GATE, at, until);
  }
}
const entry = (p: PlaceId): [number, number] => (p === 'tavern' ? [10, 1] : p === 'village' ? GATE : [5, 1]);
// 떠나는 때를 정한다
const bye = (w: World, ids: Gid[], mins: number) => { for (const g of w.vis) if (ids.includes(g.id)) g.until = Math.min(g.until, w.t + mins); };
function depart(w: World, g: Guest): void {
  const b = body(g);
  stop(w, b);
  Object.assign(g, { out: true, say: '' });
  if (g.place !== 'village' && !travel(w, b, 'village')) { w.vis = w.vis.filter((q) => q !== g); return; }
  g.steps.push({ k: 'do', run: () => { if (!walkTo(w, b, GATE)) w.vis = w.vis.filter((q) => q !== g); } });
}
// 머무는 곳에서 할 일: 주점이면 식탁에 앉고, 여관이면 침대에 눕고, 광장이면 그 자리에 선다
function settle(w: World, g: Guest): void {
  const b = body(g);
  if (g.place !== g.at) { if (!travel(w, b, g.at)) Object.assign(g, { place: g.at, x: entry(g.at)[0] + 0.5, z: entry(g.at)[1] + 0.5 }); return; }
  if (g.inn) {
    const bed = w.furn.find((f) => f.place === g.at && f.kind === 'bed' && !f.by[0]);
    if (bed && go(w, b, bed, 0, { anim: 'lay', dur: 600, mins: true })) return;
  }
  const on = w.ev.on;
  const near = on && on.place === g.at ? on : null;
  if (g.at === 'tavern') {
    const s = w.furn.filter((f) => f.place === 'tavern' && FURN[f.kind].seat).flatMap((f) => f.by.map((who, i): [Furn, number, number] => [f, i, who ? Infinity : Math.hypot(slot(f, i).x - (near?.x ?? 7.5), slot(f, i).z - (near?.z ?? 4.5))])).filter(([, , d]) => d < Infinity).sort((a, b) => a[2] - b[2])[0];
    if (s && go(w, b, s[0], s[1], { anim: 'sit', dur: 30, mins: true })) return;
  }
  const spot = STAND[g.id];
  if (spot && g.at === 'village' && Math.hypot(g.x - spot[0] - 0.5, g.z - spot[1] - 0.5) > 0.3) { if (walkTo(w, b, spot)) return; }
  g.steps.push({ k: 'stay', anim: 'idle', dur: 20, mins: true, face: { x: g.x, z: g.z + 3 } });
}

// 틱마다: 손님이 걷고, 말하고, 때가 되면 떠난다. 동업이 끝나는 날을 적는다
export function roam(w: World, min: number): void {
  const on = w.ev.on;
  const K = on && KINDS[on.k];
  if (on?.step === 'on' && K?.come && !w.vis.length) K.come(w, true); // 저장을 읽었다
  const o = w.ev.pal;
  if (o && !o.over && w.t >= o.until) {
    o.over = true;
    log(w, DEAL.over(J(nameOf(o.id), '과', '와')), ['me', o.id], 0);
    w.ev.next = Math.min(w.ev.next, w.t); // 같은 사람이 다시 하자고 한다
  }
  if (!w.vis.length) return;
  const h = hour(w);
  const inn = openShop(w, 'inn');
  const talk = talkOf(w);
  w.vis.forEach((g, i) => {
    if (g.sayT > 0 && (g.sayT -= DT) <= 0) g.say = '';
    if (!g.out && w.t >= g.until) depart(w, g);
    if (!g.out && !g.inn && inn && PARTY.includes(g.id) && (h >= 21 || h < 7)) { g.inn = true; g.at = inn; stop(w, body(g)); } // 여관에서 묵는다
    if (!g.steps.length) { if (g.out) { w.vis = w.vis.filter((q) => q !== g); return; } settle(w, g); }
    const n = Math.floor(w.t / SAY_EVERY);
    const lines = talk?.[g.id];
    if (lines && n !== g.said && (n + i) % 4 === 0 && !g.out && g.anim !== 'walk' && g.anim !== 'lay') { g.said = n; say(body(g), lines[(n >> 2) % lines.length]); }
    step(body(g), min);
  });
}
// 지금 손님이 하는 말
function talkOf(w: World): Partial<Record<Gid, string[]>> | undefined {
  if (w.vis.some((g) => g.id === 'merchant')) return TALK.peddler;
  if (w.vis.some((g) => g.id === 'clerk')) return TALK.clerk;
  const n = w.ev.hero?.n ?? 0;
  const v = w.ev.on?.k === 'band' ? n + 1 : n; // 일이 끝나면 다녀간 횟수가 하나 늘어 있다
  const band = TALK[`band${Math.max(1, Math.min(3, v))}`];
  if (w.ev.star?.c !== 'stone') return band;
  return Object.fromEntries(PARTY.map((id) => [id, [...(band[id] ?? []), ...(TALK.star[id] ?? [])]])); // 광장의 별 이야기를 섞는다
}

// ── 용사 파티 ──
const TREAT = 16;
const LORE = 40; // 이야기를 들으면 얻는 경험치
const visit = (w: World) => Math.min(3, (w.ev.hero?.n ?? 0) + 1);
// 세 번째: 밥을 한 번이라도 샀으면 마왕과 친구가 되고, 두 번 샀으면 기념품을 준다
function finale(w: World, fed: number): void {
  log(w, fed ? BAND.friend : BAND.slew, ['me'], 1);
  if (fed < 2) return;
  w.home.bag.chalice = (w.home.bag.chalice ?? 0) + 1;
  log(w, BAND.gift, ['me'], 1);
}
function stay(w: World, c: string | null): void {
  const v = visit(w);
  const fed = (w.ev.hero?.fed ?? 0) + (c === 'treat' ? 1 : 0);
  w.ev.hero = { n: v, fed };
  if (v === 3) finale(w, fed);
}
KINDS.band = {
  mood: 'odd', say: LINES.band, hours: [17, 21],
  weight: (w) => (w.day >= 3 && (w.ev.hero?.n ?? 0) < 3 ? 1 : 0),
  spot: (w) => {
    const f = w.furn.filter((q) => q.place === 'tavern' && q.kind === 'long')[1];
    if (!f) return null;
    const [x, z] = center(f);
    return { place: 'tavern', x, z };
  },
  title: (w) => [BAND.title, BAND.more[visit(w) - 1]],
  choices: BAND.choices,
  why: (w, c) => (c === 'treat' && w.gold < TREAT ? BAND.gold : null),
  hint: (_, c) => (c === 'listen' ? BAND.listen : c === 'treat' ? BAND.treat : BAND.follow),
  pose: (c) => (c === 'listen' ? 'yes' : c === 'treat' ? 'use' : 'talk'),
  act: (w, c) => {
    if (c === 'treat') w.gold -= TREAT;
    log(w, pick(w, LINES.band.end[`${c as 'listen' | 'treat' | 'follow'}${visit(w) as 1 | 2 | 3}`]), ['me'], c === 'follow' ? 0 : 1);
    if (c === 'listen') gain(w, LORE);
    stay(w, c);
  },
  auto: (w) => { log(w, pick(w, LINES.band.end.auto), ['me'], 0); stay(w, null); },
  // 저녁에 어귀로 들어와 주점에 앉는다. 여관이 열려 있으면 여관에서 자고 아침 7시에, 아니면 22시에 떠난다
  come: (w, now) => arrive(w, PARTY, 'tavern', (w.day - 1) * DAY + (openShop(w, 'inn') ? 31 : 22) * 60, now),
};

// ── 떠돌이 상인 ──
const SEED = 20;
const CHEAP = 10;
const SEEDS: [Odd, number][] = [['gold', 4], ['glow', 3], ['weed', 3]];
const odd = (w: World, s: string[], seed?: Odd) => log(w, pick(w, s), ['me'], seed === 'weed' ? 0 : 1);
KINDS.peddler = {
  mood: 'good', say: LINES.peddler,
  weight: (w) => (w.day >= 2 && !w.farm.odd ? (w.ev.star?.c === 'stone' ? 2 : 1) : 0), // 수상한 씨앗을 들고 있으면 안 온다. 광장에 별이 있으면 두 배
  spot: () => ({ place: 'village', x: 12.5, z: 10.2 }),
  // 벌어질 때 씨앗의 정체를 정한다
  begin: (w) => {
    let r = rnd(w) * 10;
    w.ev.on!.seed = SEEDS.find(([, n]) => (r -= n) < 0)?.[0] ?? 'weed';
  },
  title: () => [PEDDLER.title, PEDDLER.more],
  choices: PEDDLER.choices,
  why: (w, c) => (c === 'probe' ? null : w.farm.odd ? PEDDLER.have : w.gold < (c === 'haggle' ? CHEAP : SEED) ? PEDDLER.gold : null), // 캐묻기는 언제든 된다(살 수 없으면 듣기만 한다)
  hint: (_, c) => (c === 'buy' ? PEDDLER.buy : c === 'haggle' ? PEDDLER.haggle : PEDDLER.probe),
  pose: (c) => (c === 'buy' ? 'use' : 'talk'),
  act: (w, c) => {
    const e = LINES.peddler.end;
    const seed = w.ev.on?.seed ?? 'weed';
    const sell = (n: number) => { w.gold -= n; w.farm.odd = seed; };
    if (c === 'buy') { sell(SEED); odd(w, e.buy); }
    else if (c === 'haggle') {
      if (rnd(w) < odds(stat(w, 'cha'))) { sell(CHEAP); odd(w, e.cheap); } else log(w, pick(w, e.sulk), ['me'], -1);
    } else if (rnd(w) >= odds(stat(w, 'wis'))) log(w, pick(w, e.dodge), ['me'], 0);
    else if (seed === 'weed') odd(w, e.weed, seed);
    else if (w.farm.odd || w.gold < SEED) odd(w, e.pass);
    else { sell(SEED); odd(w, e.good); }
    bye(w, ['merchant'], 10);
  },
  auto: (w) => { log(w, pick(w, LINES.peddler.end.auto), ['me'], 0); bye(w, ['merchant'], 0); },
  come: (w, now) => arrive(w, ['merchant'], 'village', w.t + DAY, now),
};
export const seedName = (s: Odd) => ODD[s].name;

// ── 왕국의 관리 ──
type Name = keyof typeof NAMES;
// 마을 이름 셋: 있었던 일에서 먼저, 모자라면 정해 둔 것으로
export function names(w: World): Name[] {
  const got: Name[] = [];
  if (w.farm.beds.every(Boolean)) got.push('wide');
  if (w.ev.last.fire !== undefined) got.push('fire');
  if (w.ev.star) got.push('star');
  for (const k of ['sun', 'acorn', 'wind'] as const) if (got.length < 3) got.push(k);
  return got.slice(0, 3);
}
const KEYS = ['a', 'b', 'c'] as const;
// 받침이 없거나 ㄹ이면 「로」, 아니면 「으로」
const ro = (s: string) => { const c = s.charCodeAt(s.length - 1) - 0xac00; return `${s}${c >= 0 && c < 11172 && c % 28 && c % 28 !== 8 ? '으로' : '로'}`; };
function name(w: World, n: Name, lines: string[]): void {
  const v = NAMES[n][0];
  w.ev.name = v;
  log(w, pick(w, lines).replace('{N}', ro(v)), ['me'], 1);
  log(w, CLERK.book, ['me'], 1);
  fact(w, 'named');
  bye(w, ['clerk'], 10);
}
KINDS.clerk = {
  mood: 'good', say: LINES.clerk,
  weight: (w) => (w.town.stage >= 2 && !w.ev.name ? 60 : 0),
  spot: () => ({ place: 'village', x: 10.5, z: 10.2 }),
  title: () => [CLERK.title, CLERK.more],
  choices: (w) => Object.fromEntries(names(w).map((n, i) => [KEYS[i], NAMES[n][0]])),
  why: () => null,
  hint: (w, c) => NAMES[names(w)[KEYS.indexOf(c as 'a')] ?? 'sun'][1],
  pose: () => 'talk',
  act: (w, c) => name(w, names(w)[KEYS.indexOf(c as 'a')] ?? 'sun', LINES.clerk.end.pick),
  auto: (w) => name(w, names(w)[0], LINES.clerk.end.auto),
  come: (w, now) => arrive(w, ['clerk'], 'village', w.t + DAY, now),
};
// 왕국의 장부에 오른 마을 이름
export const townName = (w: World) => w.ev.name ?? '';

// ── 동업 제안 ──
const FRIEND = 25;
const WEEK = 7 * DAY;
const CUT = { half: 0.5, more: 0.25 };
const MORE = 4; // 내가 더 가지면 떨어지는 사이
// 다시 하자고 할 사람: 이틀 안에 동업이 끝난 사람
const again = (w: World): Npc | null => { const o = w.ev.pal; return o?.over && w.t - o.until < 2 * DAY && living(w).includes(o.id) ? o.id : null; };
const partner = (w: World): Npc | undefined => again(w) ?? living(w).filter((id) => rel(w, 'me', id) >= FRIEND && !w.party.includes(id)).sort((a, b) => rel(w, 'me', b) - rel(w, 'me', a))[0];
const fill = (s: string, id: Npc) => s.replace(/\{A(.*?)\}/g, (_, j: string) => { const n = nameOf(id); return j === '와' ? J(n, '과', '와') : j === '이' ? J(n, '이', '가') : j === '의' ? `${n}의` : j === '에게' ? `${n}에게` : n; });
const asker = (w: World): Npc => (w.ev.on?.who as Npc | undefined) ?? partner(w) ?? 'rowen';
KINDS.deal = {
  mood: 'good', say: LINES.deal,
  weight: (w) => (pal(w) || !partner(w) ? 0 : again(w) ? 60 : 0.5), // 1이면 28일에 세 번 넘게 벌어져 밭이 늘 동업 중이었다
  spot: (w) => {
    const id = partner(w);
    const f = w.furn.find((q) => q.kind === 'plot');
    if (!id || !f) return null;
    const [x, z] = center(f);
    return { place: f.place, x, z: z + 1.6, who: id };
  },
  title: (w) => [DEAL.title(J(nameOf(asker(w)), '이', '가')), DEAL.more],
  choices: DEAL.choices,
  why: () => null,
  hint: (_, c) => (c === 'half' ? DEAL.half : c === 'more' ? DEAL.moreHint : DEAL.no),
  pose: () => 'talk',
  act: (w, c) => {
    const id = asker(w);
    log(w, fill(pick(w, LINES.deal.end[c as 'half' | 'more' | 'no']), id), ['me', id], c === 'more' ? 0 : 1);
    if (c === 'no') return;
    if (c === 'more') bond(w, 'me', id, -MORE);
    w.ev.pal = { id, until: w.t + WEEK, cut: CUT[c as 'half' | 'more'] };
    for (const b of w.farm.beds) if (b?.crop && b.ripe > w.t) b.ripe = Math.max(w.t, b.ripe - DAY); // 자라던 것도 하루 일찍
  },
  auto: (w) => { const id = asker(w); log(w, fill(pick(w, LINES.deal.end.auto), id), ['me', id], 0); },
};

// ── 스스로 하는 일 ──
// 동업하자는 사람은 밭에서 기다린다. 동업하는 동안은 낮에 밭을 돌본다
export function host(w: World, p: Person): Want[] {
  if (p.id === 'me') return [];
  const on = w.ev.on;
  if (on?.k === 'deal' && on.step === 'on' && on.who === p.id) return [[95, 'pal', () => look(w, p)]];
  const o = pal(w);
  const h = hour(w);
  if (o?.id !== p.id || h < 8 || h >= 17) return [];
  const todo = chores(w);
  if (!todo.length) return [];
  return [[65, 'pal', () => (p.place === 'farm' ? chore(w, p, ...todo[0]) : travel(w, p, 'farm'))]];
}
// 빛나는 꽃이 핀 밤(18~21시)에는 이웃들이 가끔 구경 온다
const BLOOM = [18, 21];
export function bloom(w: World, p: Person): Want[] {
  const h = hour(w);
  if (p.id === 'me' || p.hidden || w.party.includes(p.id) || h < BLOOM[0] || h >= BLOOM[1] || asleep(p)) return [];
  const i = w.farm.beds.findIndex((b) => b?.crop === 'glow' && w.t >= b.ripe);
  const f = i >= 0 ? w.furn.filter((q) => q.kind === 'plot')[i] : undefined;
  if (!f) return [];
  const n = jitter(w, p, 'bloom');
  if (p.place !== 'farm') return [[20 + n * 40, 'bloom', () => travel(w, p, 'farm')]];
  const [x, z] = center(f);
  return [[55 + n * 10, 'bloom', () => (Math.hypot(p.x - x, p.z - z) > 3 ? walkTo(w, p, [Math.floor(x + (n - 0.5) * 3), Math.floor(z + 2)]) : !!p.steps.push({ k: 'stay', anim: 'idle', dur: 20, mins: true, face: { x, z } }))]];
}
export type { On };
