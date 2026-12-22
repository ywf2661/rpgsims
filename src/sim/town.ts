// 마을 살림: 곳간에 모인 것이 쌓이면 마을이 커지고, 새 건물을 골라 짓는다. 단계는 내려가지 않는다
import { did } from './aim';
import { CROPS } from '../data/crops';
import { CAST, COMERS, FOLK, POST, type Npc } from '../data/folk';
import { HOPE, RAISE } from '../data/lines';
import { DOORS, LOTS, SHOPS, WIDE, type Wide } from '../data/places';
import { SHOP_ROOMS } from '../data/shops';
import { KINDS } from '../data/furniture';
import { at, find, go, stop, travel, walkTo } from './act';
import { crops, list } from './farm';
import { marked } from './event';
import { nestLabel } from './nest';
import { FIRE } from '../data/events';
import { J, fact, has, hour, living, log, me, nameOf, openShop, opened, opensAt, pick, rnd, say, shut, type Furn, type Person, type World } from './world';

export type Build = 'bakery' | 'smithy' | 'inn';
export type Built = { k: Build; at: number; open: boolean }; // at: 짓기 시작한 때(t), open: 다 지어 문을 열었다
// due: 무엇을 지을지 모이는 날(없으면 0), called: 모였다고 알린 날, coin: 오늘 보탠 은화, built: 차례가 곧 자리(LOTS)다
export type Town = { good: number; stage: number; due: number; called: number; coin: [day: number, n: number]; built: Built[] };
export const newTown = (): Town => ({ good: 0, stage: 0, due: 0, called: 0, coin: [1, 0], built: [] });
export const SHOP: Record<Build, { name: string; who: Npc; good: string }> = {
  bakery: { name: '빵집', who: 'rowen', good: '밀과 호박을 더 비싸게 팔 수 있어요.' },
  smithy: { name: '대장간', who: 'dorga', good: '무기와 갑옷을 더 싸게 살 수 있어요.' },
  inn: { name: '여관', who: 'miren', good: '묵어가는 사람 덕에 살림이 더 빨리 늘어요.' },
};
export const NEED = [40, 120]; // 다음 단계가 되는 살림
export const STAGE = ['작은 마을', '북적이는 마을', '큰 마을'];
const GREW = ['마을이 커져서 제법 북적인다.', '어느새 큰 마을이 되었다.'];
const DAY = 1440;
const DAILY = 4; // 이웃들이 저마다 일해서 날마다 오르는 살림
const LODGE = 2; // 여관이 있으면 날마다 더 오르는 살림
const COIN = 10;
const COIN_GOOD = 3;
const COIN_MAX = 30; // 하루에 보탤 수 있는 은화
const HELP = 240; // 한 시간 거들면 앞당겨지는 시간(분)
const [OPEN, SHUT] = [9, 17]; // 모이고 일하는 시간
const PLAZA = [10, 9]; // 모이는 곳. 게시판 앞

// 불에 그을린 건물(뜻밖의 일)
export const burnt = (w: World, i: number) => marked(w, 'burnt', (m) => m.lot === i);
export const scorched = (w: World, f: Furn) => f.kind === 'house' && burnt(w, LOTS.findIndex(([x, z]) => x === f.x && z === f.z));
export const shop = (w: World, k: Build) => !!openShop(w, k);
// 가게를 맡는 사람: 그 가게 일을 하는 새 사람이 살면 그 사람, 아니면 원래 사람
// 가게를 맡는 사람: 그 가게를 하러 온 새 사람, 없으면 원래 맡던 사람, 그 사람도 떠났으면 다른 원래 이웃
export const keeper = (w: World, k: Build): Npc => { const at = living(w); return at.find((id) => COMERS.includes(id) && CAST[id].shop === k) ?? (at.includes(SHOP[k].who) ? SHOP[k].who : (at.find((id) => FOLK.includes(id) && !Object.values(SHOP).some((o) => o.who === id)) ?? at.find((id) => FOLK.includes(id)) ?? SHOP[k].who)); };
export const builtOf = (w: World, f: Furn): Built | undefined => w.town.built[LOTS.findIndex(([x, z]) => x === f.x && z === f.z)];
// 짓는 모습. 0: 뼈대, 1: 지붕 없는 벽, 2: 다 지었다
export const phase = (w: World, b: Built): 0 | 1 | 2 => (b.open || w.t >= b.at + 2 * DAY ? 2 : w.t >= b.at + DAY ? 1 : 0);

export function add(w: World, n: number): void {
  const t = w.town;
  t.good = Math.max(0, t.good + n);
  while (t.stage < NEED.length && t.good >= NEED[t.stage]) {
    log(w, GREW[t.stage++], ['me'], 1);
    fact(w, 'grew');
    t.due ||= hour(w) < OPEN ? w.day : w.day + 1;
    w.note = '마을이 커졌어요! 아침에 모여서 무엇을 지을지 정해요.';
  }
}
export const daily = (w: World) => add(w, DAILY + (shop(w, 'inn') ? LODGE : 0));
// 거둔 것을 보탰을 때 오르는 살림
export const cropGood = (w: World) => Math.round(crops.reduce((n, c) => n + w.farm.bag[c] * CROPS[c].good * (shop(w, 'bakery') && c !== 'carrot' ? 1.25 : 1), 0));

// ── 곳간 ──
export type Gift = 'coin' | 'crop';
export function giveWhy(w: World, what: Gift): string | null {
  if (what === 'crop') return cropGood(w) ? null : '보탤 것이 없어요.';
  if (w.town.coin[0] === w.day && w.town.coin[1] + COIN > COIN_MAX) return `은화는 하루에 ${COIN_MAX}닢까지 보탤 수 있어요.`;
  return w.gold < COIN ? '은화가 모자라요.' : null;
}
export function give(w: World, p: Person, what: Gift): boolean {
  const s = find(w, p.place, 'barn')[0];
  return !!s && go(w, p, ...s, { anim: 'use', dur: 2, done() {
    const no = giveWhy(w, what);
    if (no) { w.note = no; return; }
    did(w, 'give');
    if (what === 'crop') {
      const n = cropGood(w);
      log(w, `곳간에 ${J(list(w), '을', '를')} 보탰다.`, ['me'], 1);
      for (const c of crops) w.farm.bag[c] = 0;
      return add(w, n);
    }
    w.gold -= COIN;
    w.town.coin = [w.day, (w.town.coin[0] === w.day ? w.town.coin[1] : 0) + COIN];
    log(w, `곳간에 은화 ${COIN}닢을 보탰다.`, ['me'], 1);
    add(w, COIN_GOOD);
  } });
}

// ── 짓기 ──
// 지은 건물을 빈터에 세운다. 길을 막는 것과 앞에 서는 자리는 가구와 같다
export function raise(w: World): void {
  w.town.built.forEach((_, i) => {
    const [x, z] = LOTS[i];
    if (w.furn.some((f) => f.kind === 'house' && f.x === x && f.z === z)) return;
    w.furn.push({ id: 900 + i, place: 'village', kind: 'house', x, z, r: 0, by: [null, null] });
    SHOP_ROOMS[w.town.built[i].k].furn.forEach(([kind, fx, fz, r], j) => w.furn.push({ id: 1000 + 10 * i + j, place: SHOPS[i], kind, x: fx, z: fz, r, by: KINDS[kind].slots.map(() => null) })); // 가게 안
    for (const p of w.people) {
      const [a, b] = at(p);
      if (p.place !== 'village' || a < x || a > x + 3 || b < z || b > z + 2) continue;
      stop(w, p);
      p.z = z + 3.5; // 그 자리에 있던 사람은 앞으로 비켜선다
    }
  });
}
export const left = (w: World): Build[] => (Object.keys(SHOP) as Build[]).filter((k) => !w.town.built.some((b) => b.k === k));
const around = (w: World, r: number) => w.people.filter((p) => p.id !== 'me' && !p.hidden && p.place === 'village' && Math.hypot(p.x - PLAZA[0], p.z - PLAZA[1]) < r);
export function found(w: World, k: Build): void {
  const t = w.town;
  t.built.push({ k, at: w.t, open: false });
  t.due = t.built.length < t.stage ? w.day + 1 : 0;
  log(w, `마을에 ${J(SHOP[k].name, '을', '를')} 짓기로 했다.`, ['me'], 1);
  around(w, 6).slice(0, 2).forEach((p, i) => { p.later = { t: 0.6 + i * 1.6, text: RAISE[p.id as Npc], to: 'me', tone: 1 }; });
  raise(w);
}
// 숲을 걷어 낸 땅에 쉼터 벤치를 놓는다. 새로 놓은 땅의 차례를 돌려준다(저장을 열 때도 부른다)
export function widen(w: World): number[] {
  const fresh: number[] = [];
  WIDE.slice(0, opened(w)).forEach((r, i) => {
    if (w.furn.some((f) => f.id === 950 + i)) return;
    w.furn.push({ id: 950 + i, place: 'village', kind: 'bench', x: r.bench[0], z: r.bench[1], r: 0, by: [null, null] });
    fresh.push(i);
  });
  return fresh;
}
const meeting = (w: World) => !!me(w) && !!w.town.due && w.day >= w.town.due && hour(w) >= OPEN && hour(w) < SHUT;
// 틱마다: 다 지은 건물을 열고, 모이는 날이면 알리고 묻는다
export function growTown(w: World): void {
  for (const b of w.town.built) {
    if (b.open || phase(w, b) < 2) continue;
    b.open = true;
    fact(w, 'built');
    for (const p of w.people) if (p.id !== 'me' && w.furn.some((f) => f.kind === 'house' && builtOf(w, f) === b && f.by.includes(p.id))) stop(w, p); // 망치질을 마친다
    const [name, who] = [SHOP[b.k].name, keeper(w, b.k)];
    log(w, `${J(name, '이', '가')} 문을 열었다. ${J(nameOf(who), '이', '가')} 일을 맡았다.`, ['me'], 1);
    w.note = `${J(name, '이', '가')} 문을 열었어요!`;
  }
  for (const i of widen(w)) {
    log(w, `마을 ${WIDE[i].side} 숲을 걷어 내고 집터를 닦았다.`, ['me'], 1);
    fact(w, 'wide');
    w.note = `마을 ${WIDE[i].side}이 넓어졌어요!`;
  }
  const m = me(w);
  if (!m || !meeting(w)) return;
  if (w.town.called !== w.day) { w.town.called = w.day; w.note = '마을 사람들이 게시판 앞에서 나를 기다려요.'; }
  if (w.fight || w.ask || w.plea || m.place !== 'village' || Math.hypot(m.x - PLAZA[0], m.z - PLAZA[1]) > 4.5) return;
  if (around(w, 5).length >= 2 || hour(w) >= SHUT - 2) w.ask = 'build'; // 늦도록 안 모이면 나 혼자 정한다
}

// ── 스스로 하는 일 ──
type Want = [score: number, name: string, act: () => boolean];
function huddle(w: World, p: Person): boolean {
  if (Math.hypot(p.x - PLAZA[0], p.z - PLAZA[1]) > 3.4) return walkTo(w, p, [PLAZA[0] - 2 + Math.floor(rnd(w) * 5), PLAZA[1] + Math.floor(rnd(w) * 3)]);
  if (p.id !== 'me' && !p.say && rnd(w) < 0.3) say(p, HOPE[p.id]);
  p.steps.push({ k: 'stay', anim: pick(w, ['idle', 'fold'] as const), dur: 3, face: { x: PLAZA[0], z: PLAZA[1] - 2 } });
  return true;
}
export function toil(w: World, p: Person): Want[] {
  const want: Want[] = [];
  const h = hour(w);
  if (meeting(w)) want.push([65, '', () => (p.place === 'village' ? huddle(w, p) : travel(w, p, 'village'))]);
  const r = clearing(w);
  if (r && p.id !== 'me' && p.place === 'village' && h >= OPEN && h < 18 && w.days[`chop:${p.id}`] !== w.day) want.push([55, 'chop', () => chop(w, p, r)]);
  if (p.id !== 'me' && h >= OPEN && h < SHUT) want.push(...keep(w, p));
  if (p.id !== 'me') want.push(...posted(w, p));
  if (p.id === 'me' || p.place !== 'village' || h < 8 || h >= SHUT) return want;
  for (const f of w.furn.filter((q) => q.kind === 'house')) {
    const b = builtOf(w, f)!;
    const i = b.open ? -1 : f.by.indexOf(null);
    if (i >= 0) want.push([28 + rnd(w) * 14 + (has(w, p, 'kind') ? 8 : 0), 'build', () => go(w, p, f, i, { anim: 'use', dur: 8 })]);
  }
  // 맡을 가게가 아직 없고 따로 일 자리도 없는 일꾼(대장장이)은 집집을 돌며 무릎 꿇고 고친다
  // ponytail: 광장의 모루 같은 자기 자리는 없다. 소품이 생기면 그 앞에서 일하게 한다
  const c = CAST[p.id as Npc];
  if (c.worker && !POST[p.id as Npc] && !w.town.built.some((b) => b.open && b.k === c.shop)) want.push([34 + rnd(w) * 16, 'fix', () => mend(w, p)]);
  return want;
}
// 가게를 맡지 않은 새 사람은 정해 둔 때에 자기 자리(folk.ts의 POST)에서 일한다
function posted(w: World, p: Person): Want[] {
  const post = POST[p.id as Npc];
  const h = hour(w);
  if (!post || !post.hours.some(([a, b]) => h >= a && h < b) || w.town.built.some((b) => b.open && keeper(w, b.k) === p.id)) return [];
  const [stand, face] = post.at[Math.floor(rnd(w) * post.at.length)];
  const work = () => walkTo(w, p, stand) && !!p.steps.push({ k: 'stay', anim: post.anim, dur: 30, mins: true, face: { x: face[0] + 0.5, z: face[1] + 0.5 } });
  if (p.place === post.place) return [[42 + rnd(w) * 16, 'post', work]];
  return [[44 + rnd(w) * 16, 'post', () => travel(w, p, post.place) && !!p.steps.push({ k: 'do', run: () => void work() })]];
}
// 일꾼은 문을 연 자기 가게에 들어가 자기 자리(SHOP_ROOMS의 work)에서 일한다. 안에 있으면 웬만해서는 머문다
function keep(w: World, p: Person): Want[] {
  const i = w.town.built.findIndex((b) => b.open && keeper(w, b.k) === p.id);
  const s = SHOPS[i];
  if (i < 0 || shut(w, s)) return [];
  const f = w.furn.find((q) => q.place === s && q.kind === SHOP_ROOMS[w.town.built[i].k].work);
  if (!f || (f.by[0] && f.by[0] !== p.id)) return [];
  if (p.place === s) return [[40 + rnd(w) * 16, '', () => go(w, p, f, 0, { anim: 'use', dur: 20 })]]; // 가게를 나가는 마음(45)과 엇비슷해 가끔 나와서 쉰다
  return [[46 + rnd(w) * 16, '', () => travel(w, p, s) && !!p.steps.push({ k: 'do', run: () => void go(w, p, f, 0, { anim: 'use', dur: 20 }) })]];
}
// 오늘 고른 건물 몫의 숲. 다음 날 아침에 열린다
function clearing(w: World): Wide | null {
  const i = w.town.built.length - 1;
  const b = w.town.built[i];
  return b && i < WIDE.length && w.t < opensAt(b.at) && Math.floor(b.at / DAY) === Math.floor(w.t / DAY) ? WIDE[i] : null;
}
// 숲 가장자리에서 한 시간 나무를 벤다. 사람마다 자리가 다르다
function chop(w: World, p: Person, r: Wide): boolean {
  const [stand, [fx, fz]] = r.chop[Math.max(0, living(w).indexOf(p.id as Npc)) % r.chop.length];
  if (!walkTo(w, p, stand)) return false;
  p.steps.push({ k: 'stay', anim: 'use', dur: 60, mins: true, face: { x: fx + 0.5, z: fz + 0.5 }, start: () => fact(w, `chop:${p.id}`) });
  return true;
}
function mend(w: World, p: Person): boolean {
  const [x, z] = DOORS[Math.floor(rnd(w) * DOORS.length)];
  if (!walkTo(w, p, [x + Math.floor(rnd(w) * 3) - 1, z + 1])) return false;
  p.steps.push({ k: 'stay', anim: 'kneel', dur: 12, face: { x: x + 0.5, z: z - 0.5 } });
  return true;
}
// 내가 짓는 일을 거든다
export function help(w: World, p: Person, f: Furn): boolean {
  const q = !f.by.includes(null) && w.people.find((o) => o.id === f.by[1]);
  if (q) stop(w, q); // 이웃 둘이 망치질하고 있으면 한 사람이 비켜 준다
  return go(w, p, f, f.by.indexOf(null), { anim: 'use', dur: 60, mins: true, done() {
    const b = builtOf(w, f)!;
    if (b.open) return;
    b.at -= HELP;
    p.sleep = Math.max(0, p.sleep - 3);
    log(w, `${SHOP[b.k].name} 짓는 일을 거들었다.`, ['me'], 1);
    did(w, 'help');
  } });
}

// ── 화면에 보일 글 ──
function soon(w: World, b: Built): string {
  const n = Math.floor((b.at + 2 * DAY) / DAY) - Math.floor(w.t / DAY);
  return n < 1 ? '오늘 안에 다 지어요.' : n === 1 ? '내일이면 다 지어요.' : '이틀 뒤면 다 지어요.';
}
export function status(w: World): { name: string; next: string; left: number; part: number; site: string } {
  const { good, stage, built } = w.town;
  const from = stage ? NEED[stage - 1] : 0;
  const to = NEED[stage];
  const b = built.find((q) => !q.open);
  return {
    name: w.ev.name ? `${w.ev.name} · ${STAGE[stage]}` : STAGE[stage], next: STAGE[stage + 1] ?? '', left: to ? Math.max(0, to - good) : 0,
    part: to ? Math.max(0, Math.min(1, (good - from) / (to - from))) : 1,
    site: b ? `${J(SHOP[b.k].name, '을', '를')} 짓는 중이에요. ${soon(w, b)}` : '',
  };
}
// 곳간이나 건물을 눌렀을 때의 이름과 설명
export function label(w: World, f: Furn): [name: string, note: string] | null {
  if (f.kind === 'cottage') return nestLabel(w, f);
  if (f.kind === 'barn') return ['곳간', `마을 살림 ${w.town.good}`];
  const b = f.kind === 'house' && builtOf(w, f);
  return b ? [SHOP[b.k].name, scorched(w, f) ? FIRE.burnt : b.open ? SHOP[b.k].good : soon(w, b)] : null;
}
