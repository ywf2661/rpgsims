// 세계의 상태와 그것을 읽고 고치는 작은 함수들. 화면은 모른다. 같은 시드와 같은 지시면 같은 결과
import type { Aims } from './aim';
import { note, type News } from './news';
import { ALL, CAST, COMERS, FOLK, type Npc, type Sheet } from '../data/folk';
import { KINDS, type Kind } from '../data/furniture';
import { JOBS, type Hero, type Job, type Stat, type Trait } from '../data/hero';
import { DEN, FOES, type FoeKind } from '../data/foes';
import type { Mat } from '../data/mats';
import { FIRST, ITEMS, TIERS, flat, type ItemId } from '../data/decor';
import { DOORS, GATE, HOUSES, NESTS, PLACES, ROOM, TRAIL, WIDE, isNest, isShop, SHOPS, type Dwelling, type PlaceId, type ShopId, type Wild } from '../data/places';
import { HOMES, NEST_HOMES, PLAIN, type Home, type NestLook } from '../data/homes';
import { QUIT, SULK } from '../data/lines';
import type { Order } from './orders';
import type { Wish } from './wish';
import type { Arc } from './arc';
import { newFarm, type Farm } from './farm';
import { SHOP, newTown, type Build, type Built, type Town } from './town';
import { SHOP_ROOMS } from '../data/shops';
import { newEvents, type Events } from './event';
import { BASE_PLAN, type Plan } from '../data/plan';
import type { Guest } from './guests';
import type { Cell, Grid } from './path';
import { CAVES, caveId, depthOf, floorOf, isCave, type Cave } from './floor';

export const DT = 0.1; // 한 틱(실제 초)
export type Id = Npc | 'me';
export type Anim = 'idle' | 'fold' | 'walk' | 'carry' | 'sit' | 'use' | 'lay' | 'kata' | 'sword' | 'talk' | 'run' | 'punch' | 'spell' | 'hit' | 'kneel' | 'yes';
export type Hold = 'weapon' | 'bowl';
export type Furn = { id: number; place: PlaceId; kind: Kind; x: number; z: number; r: number; by: (Id | null)[]; item?: ItemId }; // item: 내 집 물건(decor.ts의 ITEMS)
// 자리에서 하는 일. dur은 실제 초, mins면 게임 시간(분)
export type Act = {
  anim: Anim; dur: number; mins?: true; bed?: true; eat?: true; hold?: Hold;
  start?(): void; done?(): void;
  icon?: string; // 하는 동안 머리 위에 뜨는 그림
  on?: boolean; left?: number;
};
// 걸음은 저장하지 않는다
export type Step =
  | { k: 'walk'; path: Cell[]; i?: number; held?: number } // held: 동료를 기다린 실제 초(live.ts의 lag)
  | ({ k: 'use'; f: Furn; i: number } & Act)
  | ({ k: 'stay'; face?: { x: number; z: number } } & Act)
  | { k: 'do'; run(): void; to?: PlaceId; held?: number }; // 한 번에 끝나는 일. to: 문을 나서 갈 곳
export type Tone = -1 | 0 | 1;
export type Later = { t: number; text: string; to?: Id; tone?: Tone; tie?: number }; // 조금 뒤에 할 말(대답). tie: 말할 때 화면에 남길 사이 변화
// 반응이 터진 뒤 머리 위에 뜨는 것. t: 남은 틱 초, plus: −3~3, bar: 사이의 전과 후(없으면 막대를 안 그린다)
export type Face = { e: string; t: number; hop: boolean; plus: number; bar: [from: number, to: number] | null };
export type Person = {
  id: Id; place: PlaceId; x: number; z: number; dir: number;
  food: number; sleep: number; social: number;
  steps: Step[]; on: { f: Furn; i: number } | null; seat: { x: number; z: number } | null;
  anim: Anim; hold: Hold | null; bowl: boolean;
  say: string; sayT: number; later: Later | null; talkT: number;
  to: Id | null; tone: Tone; // 지금 말풍선이 누구에게 하는 말인지, 대화가 좋았는지(1) 틀어졌는지(-1)
  hidden: '' | 'home' | 'away'; // home: 자기 집 안, away: 모험을 떠났다
  face: Face | null; // 저장하지 않는다
  last: string; // 바로 전에 고른 일
  jobs: number; treat: number; // 오늘 한 일거리 수, 남의 밥값을 마지막으로 낸 날
};
type Spot = { x: number; z: number };
export type Foe = Spot & { id: number; kind: FoeKind; place: Wild; hp: number; dir: number; home: Spot; to: Spot; cd: number; hitT: number; mad: boolean; grudge?: boolean }; // mad: 나와 싸우는 중, grudge: 앙심으로 한 번 더 덤볐다
// 싸우는 한 사람. foe: 노리는 괴물, pick: 내가 골라 준 적인가, cd: 다음에 칠 때까지, lag: 시작이 늦는 동안, skill: 재주를 다시 쓸 때까지, down: 쓰러졌다, out: 물러나 있다
export type Side = { foe: number | null; pick: boolean; cd: number; lag: number; hurtT: number; skill: number; down: boolean; out: boolean; poison?: number }; // poison: 독이 남은 초
// own: 시키지 않았는데 스스로 나선 싸움인가, wall: 막아서는 동안, won: 잡은 괴물, got: 주운 은화
// cover: 내가 대신 막아 주는 동료, hold: 버티라고 한 동료
export type Fight = { side: Partial<Record<Id, Side>>; own: boolean; guard: number; cool: number; wall: number; won: FoeKind[]; got: number; cover: Npc | null; hold: Npc | null };
export type Ask = 'chest' | 'lair' | 'share' | 'quarrel' | 'meet' | 'build' | 'errand' | 'event' | 'thief' | 'welcome'; // 보물 상자 앞, 던전 주인의 방 앞, 돌아와서 은화 나누기, 동료끼리 다툼, 바깥에서 다른 일행을 만남, 마을에 무엇을 지을지, 동료가 빠지고 싶어 함, 뜻밖의 일, 잡은 도둑이 마을 사람, 새 사람 맞이하기
// 동료가 된 적 있는 마을 사람의 싸움 기록. hurt: 다 나을 때(t), 0이면 멀쩡하다. soup: 내가 국을 가져다준 다침(hurt)
export type Mate = { lv: number; xp: number; hp: number; hurt: number; soup?: number; weapon?: number; armor?: number; worn?: Worn; errand?: Errand }; // weapon, armor: 내가 사 준 장비 단계(0~2), worn: 닳은 칸, errand: 가장 최근의 사정
// 동료의 사정: day에 생겼고, due 아직 말 안 함, off 그날 빠짐, kept 붙잡혀 함께 감
export type Errand = { day: number; k: 'due' | 'off' | 'kept' };
// 새 사람의 집: 집터(SITES의 차례), 짓기 시작한 때(t), 이사했나
export type Nest = { site: number; at: number; in: boolean };
export type Worn = { weapon: number; armor: number }; // 장비마다 닳은 칸(0~WEAR)
// 던전 준비: 더 살 도시락 수, 더 살 물약 수, 다 고치기
export type Pack = { lunch: number; potion: number; fix: boolean };
export type Log = { day: number; at: string; text: string; ids: Id[]; tone: -1 | 0 | 1; won?: { cave: boolean; kinds: FoeKind[] } }; // won: 나들이에서 이긴 싸움(돌아오면 묶는다)
// 떠나는 까닭: 서운하다, 마을이 힘들다, 사정이 생겼다, 마을과 안 맞는다(머물러 본 뒤)
export const WHYS = ['sulk', 'hard', 'call', 'misfit'] as const;
export type Why = (typeof WHYS)[number];
export type Leave = { day: number; why: Why; back?: number }; // back: 떠난 사람이 돌아올 날(없으면 돌아오지 않는다)
export type World = {
  seed: number; root: number; t: number; day: number; // root: 판을 만든 시드(그날의 던전 층), t: 첫날 0시부터 흐른 분
  people: Person[]; furn: Furn[]; rel: Record<string, number>; log: Log[];
  told: Record<string, number>; // 사이가 바뀐 문장을 마지막으로 적은 날
  met: Record<string, number>; // 다가가서 말을 건 마지막 때(t)
  recent: string[]; beat: number; // 최근에 나온 말, 다음 대화 박자까지 남은 초
  hero: Hero | null; gold: number; spent: number; // spent: 오늘 스스로 쓴 은화
  closet: Job[]; // 가진 옷
  orders: Order[]; busy: boolean; idle: number; note: string; // busy: orders[0]을 하는 중, idle: 시킨 일이 끝난 뒤 실제 초, note: 알림(화면이 비운다)
  hp: number; lv: number; xp: number; up: Partial<Record<Stat, number>>; hurt: number; // up: 레벨이 올라 더한 스탯, hurt: 다 낫는 때(t). 안 다쳤으면 0
  foes: Foe[]; slain: number[]; dawn: number; fight: Fight | null; calm: number; trip: number; // slain: 오늘 잡은 괴물, trip: 이번에 초원에서 번 은화
  gear: { weapon: number; armor: number }; potion: number; // 단계 0~2, 물약 수
  worn: Worn; delve: boolean; lunch: number; pack: Pack | null; // 닳은 칸, 이번 나들이에 던전에 들어갔나, 도시락 수, 지난번 준비
  party: Npc[]; gift: Partial<Record<Npc, number>>; asked: Partial<Record<Npc, number>>; // 동료(둘까지), 선물한 날, 파티 제안을 거절당한 날
  plea: Npc | null; pled: boolean; // 위험해서 어떻게 할지 묻는 동료(답할 때까지 시간이 멈춘다), 이번에 나와서 이미 물었나
  ask: Ask | null; seen: Ask[]; loot: number; // 던전에서 묻는 것(답할 때까지 멈춘다), 이번에 나와서 이미 물은 것, 상자를 연 날(dawn)
  errand: Npc | null; // 빠지고 싶다고 말을 꺼낸 동료(저장하지 않는다)
  thief: Npc | null; // 잡고 보니 곳간을 턴 마을 사람(저장하지 않는다)
  been: PlaceId[]; // 내가 가 본 곳(지도)
  feud: [Npc, Npc] | null; feudDay: number; // 다투는 동료 둘, 마지막으로 다툰 날
  days: Record<string, number>; // 그날 생긴 일과 오늘 한 상황 대사(scene.ts). 저장하지 않는다
  went: Npc[]; cut: { n: number; ids: Npc[] } | null; // 이번 나들이에 함께 싸운 동료, 나눌 은화와 받을 동료
  soup: number; call: Npc | null; // 병문안을 받은 다침(hurt), 국을 들고 오는 중인 사람
  news: News[]; // 기억하는 일(소문)
  farm: Farm; town: Town; ev: Events; // ev: 뜻밖의 일
  guests: Npc[]; band: Npc[] | null; greet: number; bag: { day: number; n: number[] };
  wish: Partial<Record<Npc, Wish>>; wished: Partial<Record<Npc, number>>; arcs: Arc[]; // arcs: 마을 사람끼리의 갈래(크게 싸움, 붙어 다님)
  came: Partial<Record<Npc, number>>; // 마을에 와서 사는 새 사람과 온 날
  nest: Partial<Record<Npc, Nest>>; // 새 사람의 집(nest.ts)
  leave: Partial<Record<Npc, Leave>>; gone: Partial<Record<Npc, Leave>>; // 떠날 낌새를 보이는 사람(낌새 첫날), 떠난 사람(떠난 날). depart.ts
  vis: Guest[]; // 마을에 와 있는 손님(guests.ts). 저장하지 않는다
  // 내 집 단계(1~3), 집 짓는 날(0이면 없음), 창고(물건 id, 산 벽지·바닥재는 wall:<id>·floor:<id>), 벽지, 바닥재, 집에서 개운하게 일어난 날
  home: { tier: number; build: number; bag: Record<string, number>; wall: string; floor: string; rested: number };
  mats: Partial<Record<Mat, number>>; haul: Partial<Record<Mat, number>>; // 가진 재료, 이번 나들이에 챙긴 재료(저장하지 않는다)
  plan: Plan; // 던전 작전
  tale: Tale[]; deeds: Deed[]; trod: Cave[]; // 이번 나들이의 그날 일 줄(돌아올 때 묶어 적는다), 괴물을 잡아야 끝나는 일, 들어가 본 층. 저장하지 않는다
  aims: Aims; // 나의 작은 바람(aim.ts)
  deep: Deep; // 열린 층과 층마다 주인을 이긴 날, 상자를 연 날
  // 저마다 바라는 일, 마지막으로 바람을 이룬 날 // 이번에 함께 싸우는 다른 일행, 마주친 일행, 마지막으로 마주친 날, 일행마다 오늘 잡은 괴물
  mates: Partial<Record<Npc, Mate>>; cheer: [day: number, n: number]; // cheer: 오늘 함께 이긴 횟수(사이가 오르는 것은 하루 세 번까지)
  shots: (Spot & { tx: number; tz: number; job: Job })[]; // 날아가는 것(화면이 비운다)
  ties: { a: Id; b: Id; d: number }[]; // 말을 섞어 바뀐 사이(화면이 비운다)
  drops: (Spot & { n: number })[]; pops: (Spot & { text: string; mine: boolean })[]; // pops: 떠오르는 숫자(화면이 비운다)
};
export const LOG_MAX = 60;
// 바람은 진짜 판(main.ts의 새 판, 저장을 연 판)에서만 켠다. 다른 일을 보는 시험에 바람의 은화와 걸음이 끼어들지 않게
export const AIMS_OFF = 1e9;
// open: 열린 가장 깊은 층(처음 2), beat: 층마다 주인을 이긴 날(dawn), loot: 층마다 상자를 연 날(dawn. 1층은 예전 w.loot도 본다)
export type Deep = { open: number; beat: Partial<Record<number, number>>; loot: Partial<Record<number, number>> };
export const BACK_IN = 3; // 주인은 이긴 날부터 사흘 뒤 아침에 다시 나온다
export type Tale = { text: string; tone: -1 | 0 | 1; ids: Id[]; k?: string } | { deed: Deed };
// 위험한 길(덧붙은 괴물 둘), 갇힌 모험가 구하기(셋). who: 모험가 이름, first: 먼저 뛰어든 용감한 동료
export type Deed = { k: 'fork' | 'trapped'; place: Cave; ids: number[]; who: string; first: Npc | null };

// 가구만 있고 사람은 없는 세계
export function bare(seed = 7): World {
  let id = 1;
  const furn = (Object.keys(PLACES) as PlaceId[]).flatMap((place) => PLACES[place].furn.map(([kind, x, z, r], i): Furn => ({ id: id++, place, kind, x, z, r, by: KINDS[kind].slots.map(() => null), ...(place === 'home' ? { item: FIRST[i] } : {}) })));
  return { seed, root: seed, t: 17.4 * 60, day: 1, people: [], furn, rel: {}, log: [], told: {}, met: {}, recent: [], beat: 0, hero: null, gold: 0, spent: 0, closet: [], farm: newFarm(), town: newTown(), ev: newEvents(1), orders: [], busy: false, idle: 0, note: '',
    hp: 0, lv: 1, xp: 0, up: {}, hurt: 0, foes: [], slain: [], dawn: 0, fight: null, calm: 0, trip: 0, drops: [], pops: [], shots: [], gear: { weapon: 0, armor: 0 }, potion: 0, worn: { weapon: 0, armor: 0 }, delve: false, lunch: 0, pack: null, party: [], gift: {}, asked: {}, mates: {}, cheer: [0, 0], plea: null, pled: false, ties: [], ask: null, errand: null, thief: null, seen: [], loot: -9, soup: 0, call: null, been: ['home', 'tavern', 'village', 'farm'], went: [], days: {}, cut: null, feud: null, feudDay: 0, news: [], guests: [], band: null, greet: 0, bag: { day: 0, n: [] }, wish: {}, wished: {}, arcs: [], came: {}, nest: {}, leave: {}, gone: {}, vis: [], home: { tier: 1, build: 0, bag: {}, wall: '', floor: '', rested: 0 }, mats: {}, haul: {}, plan: { ...BASE_PLAN }, tale: [], deeds: [], trod: [], deep: { open: 2, beat: {}, loot: {} }, aims: { cells: [null, null, null], day: AIMS_OFF, n: 0, next: 0, done: [] } };
}
export const person = (id: Id, place: PlaceId, [x, z]: Cell): Person => ({
  id, place, x: x + 0.5, z: z + 0.5, dir: 0, food: 60, sleep: 80, social: 50, steps: [], on: null, seat: null, anim: 'idle', hold: null, bowl: false,
  say: '', sayT: 0, later: null, talkT: 0, to: null, tone: 0, hidden: '', face: null, last: '', jobs: 0, treat: 0,
});
// 지금 마을에 사는 사람: 원래 여섯과 와서 사는 새 사람
export const living = (w: World): Npc[] => ALL.filter((id) => (!COMERS.includes(id) || w.came[id] !== undefined) && !w.gone[id]); // 떠난 사람은 빼고
// 들어가서 자는 집. 원래 여섯은 둘씩 집 셋, 새 사람은 이사한 새 집. 없으면 null(다락방)
export const houseOf = (w: World, id: Id): Dwelling | null => {
  if (FOLK.includes(id as Npc)) return HOUSES[FOLK.indexOf(id as Npc) >> 1];
  const n = id === 'me' ? undefined : w.nest[id];
  return n?.in ? NESTS[n.site] : null;
};
// 새 집에 사는 사람(이사한 사람)
export const ownerOf = (w: World, h: Dwelling): Npc | null => (Object.keys(w.nest) as Npc[]).find((id) => w.nest[id]!.in && !w.gone[id] && NESTS[w.nest[id]!.site] === h) ?? null; // 떠난 사람의 집은 빈집
// 그 집에 사는 사람(모험을 떠난 사람은 뺀다)
export const residents = (w: World, h: Dwelling): Person[] => w.people.filter((p) => p.id !== 'me' && houseOf(w, p.id) === h && p.hidden !== 'away');
// ── 가게 ──
export const shopAt = (w: World, s: ShopId): Built | undefined => w.town.built[SHOPS.indexOf(s)];
// 불에 그을린 빈터(town.ts의 burnt와 같다. 여기서는 event.ts를 부르지 않는다)
const charred = (w: World, i: number) => w.ev.marks.some((m) => m.k === 'burnt' && m.until > w.t && m.lot === i);
// 문을 열었고 그을리지 않은 그 가게의 안. 없으면 null
export const openShop = (w: World, k: Build): ShopId | null => { const i = w.town.built.findIndex((b, n) => b.k === k && b.open && !charred(w, n)); return i < 0 ? null : SHOPS[i]; };
// 닫힌 문: 사는 사람이 없는 새 집, 문을 열지 않았거나 그을린 가게
export const shut = (w: World, to: PlaceId): boolean => (isCave(to) && depthOf(to) > w.deep.open) || (isNest(to) && !ownerOf(w, to)) || (isShop(to) && !(shopAt(w, to)?.open && !charred(w, SHOPS.indexOf(to))));
// 집 없는 새 사람이 묵는 여관. 없으면 null(다락방)
export const lodge = (w: World, id: Id): ShopId | null => (id !== 'me' && COMERS.includes(id as Npc) && !houseOf(w, id) ? openShop(w, 'inn') : null);
// 밤에 들어가 침대에서 자는 곳
export const bedIn = (w: World, id: Id): PlaceId | null => houseOf(w, id) ?? lodge(w, id);
// 밤에 들어가는 마을의 문. 집도 여관도 없는 새 사람은 주점 다락방(주점 문으로 들어간다)
// ponytail: 다락방은 몇 명이든 들어간다
export const homeOf = (w: World, id: Npc): Cell => { const h = bedIn(w, id); return h ? PLACES[h].exits[0].arrive : PLACES.village.exits.find((e) => e.to === 'tavern')!.cell; };
// 집 안의 꾸밈과 취미 자리. 새 집은 사는 사람의 것
const nestLook = (w: World, h: Dwelling): NestLook => { const id = ownerOf(w, h); return (id && NEST_HOMES[id]) || PLAIN; };
export function homeIn(w: World, h: Dwelling): Home & { solid?: NestLook['solid']; out?: NestLook['out'] } {
  if (!isNest(h)) return HOMES[h];
  const id = ownerOf(w, h);
  const n = nestLook(w, h);
  return { ...n, name: placeName(w, h), spots: id ? { [id]: n.spot } : {} };
}
// 화면에 쓰는 장소 이름. 새 집은 「브람의 집」
export const placeName = (w: World, p: PlaceId): string => { const id = isNest(p) && ownerOf(w, p); const b = isShop(p) && shopAt(w, p); return id ? `${CAST[id].name}의 집` : b ? SHOP[b.k].name : p === 'village' && w.ev.name ? w.ev.name : PLACES[p].name; }; // 마을은 왕국의 장부에 오른 이름
// 첫날 저녁 무렵에 시작한다
export function createWorld(seed = 7, hero: Hero | null = null): World {
  const w = bare(seed);
  Object.assign(w, { hero, gold: hero?.silver ?? 0, closet: hero ? [hero.job] : [] });
  FOLK.forEach((id, i) => w.people.push({ ...person(id, 'village', DOORS[i >> 1]), food: 50 + rnd(w) * 30, social: 45 + rnd(w) * 30 }));
  if (hero) {
    w.people.push(person('me', 'village', GATE));
    w.hp = maxHp(w);
    spawn(w);
    log(w, `나는 은화 ${w.gold}닢을 들고 마을에 도착했다.`, ['me'], 1);
    log(w, '마을 서쪽에 작은 밭이 딸려 있다.', ['me']);
  }
  return w;
}
export const stat = (w: World, k: Stat) => w.hero!.stats[k] + (w.up[k] ?? 0);
export const maxHp = (w: World) => 20 + stat(w, 'vit') * 5 + w.lv * 4 + edgeOf(w, 'me', 'armor') * 8;
// ── 싸우는 몸: 나와 동료를 같은 말로 다룬다 ──
export const mate = (w: World, id: Npc): Mate => (w.mates[id] ??= { lv: 1, xp: 0, hp: 20 + CAST[id].stats.vit * 5 + 4, hurt: 0 });
export const lvOf = (w: World, id: Id) => (id === 'me' ? w.lv : mate(w, id).lv);
// 동료는 레벨이 오를 때마다 직업 스탯이 1씩 오른다
export const statOf = (w: World, id: Id, k: Stat) => (id === 'me' ? stat(w, k) : CAST[id].stats[k] + (k === JOBS[CAST[id].job].stat ? lvOf(w, id) - 1 : 0));
export const gearOf = (w: World, id: Id, k: 'weapon' | 'armor') => (id === 'me' ? w.gear[k] : mate(w, id)[k] ?? 0);
export const WEAR = 5; // 장비마다 칸 수. 다 닳으면 한 단계 아래처럼 쓰인다
export const wornOf = (w: World, id: Id, k: 'weapon' | 'armor') => (id === 'me' ? w.worn[k] : mate(w, id).worn?.[k] ?? 0);
// 싸움에서 실제로 쓰이는 단계
export const edgeOf = (w: World, id: Id, k: 'weapon' | 'armor') => { const g = gearOf(w, id, k); return g && wornOf(w, id, k) >= WEAR ? g - 1 : g; };
export const maxHpOf = (w: World, id: Id) => (id === 'me' ? maxHp(w) : 20 + statOf(w, id, 'vit') * 5 + lvOf(w, id) * 4 + edgeOf(w, id, 'armor') * 8);
export const hpOf = (w: World, id: Id) => (id === 'me' ? w.hp : mate(w, id).hp);
export function setHp(w: World, id: Id, v: number): void { const n = Math.max(0, Math.min(maxHpOf(w, id), v)); if (id === 'me') w.hp = n; else mate(w, id).hp = n; }
// 오늘 잡지 않은 괴물을 제자리에 둔다
export function spawn(w: World): void {
  const all: [FoeKind, Wild, number, number, number][] = DEN.map(([kind, place, x, z], id) => [kind, place, x, z, id]);
  for (const place of CAVES) {
    const fs = floorOf(w, place).foes;
    const beat = w.deep.beat[depthOf(place)];
    const resting = beat !== undefined && w.dawn < beat + BACK_IN; // 주인이 아직 돌아오지 않았다
    fs.forEach(([kind, x, z], i) => { if (!(resting && i === fs.length - 1)) all.push([kind, place, x, z, caveId(place, i)]); }); // 던전은 층과 자리로 번호를 매긴다
  }
  w.foes = all.flatMap(([kind, place, x, z, id]): Foe[] => (w.slain.includes(id) ? [] : [foeAt(kind, place, x, z, id)]));
}
export function foeAt(kind: FoeKind, place: Wild, a: number, b: number, id: number): Foe {
  const [x, z] = [a + 0.5, b + 0.5];
  return { id, kind, place, x, z, hp: FOES[kind].hp, dir: 0, home: { x, z }, to: { x, z }, cd: 1 + (id % 6) * 0.7, hitT: 0, mad: false };
}
export const dawn = (w: World) => Math.floor((w.t - 480) / 1440); // 아침 8시마다 하나씩 는다
export const me = (w: World) => w.people.find((p) => p.id === 'me');
export const sheet = (w: World, id: Id): Sheet => (id === 'me' ? w.hero! : CAST[id]);
export const has = (w: World, p: Pick<Person, 'id'>, t: Trait): boolean => !!sheet(w, p.id)?.traits.includes(t);

// ── 우연과 시계 ──
export function rnd(w: World): number {
  w.seed = (w.seed + 0x6d2b79f5) | 0;
  let t = Math.imul(w.seed ^ (w.seed >>> 15), 1 | w.seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const pick = <T>(w: World, a: readonly T[]): T => a[Math.floor(rnd(w) * a.length)];
export const hour = (w: World) => (w.t / 60) % 24;
export function clock(w: World): string {
  const h = Math.floor(hour(w));
  const m = Math.floor((w.t % 60) / 10) * 10;
  return `${!h ? '밤' : h < 6 ? '새벽' : h < 10 ? '아침' : h < 12 ? '오전' : h < 13 ? '낮' : h < 18 ? '오후' : h < 21 ? '저녁' : '밤'} ${h % 12 || 12}시${m ? ` ${m}분` : ''}`;
}

// ── 말과 일지 ──
// 조사: J('핀', '이', '가') → 핀이. '나'는 '내가'가 된다. 한글로 끝나지 않으면 둘 다 적는다
export function J(word: string, a: string, b: string): string {
  if (b === '가' && /(^| )나$/.test(word)) return `${word.slice(0, -1)}내가`;
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  return c >= 0 && c < 11172 ? word + (c % 28 ? a : b) : `${word}${a}(${b})`;
}
export const nameOf = (id: Id) => (id === 'me' ? '나' : CAST[id].name);
export const of = (id: Id) => (id === 'me' ? '내 ' : `${CAST[id].name}의 `); // 내 밥값, 핀의 밥값
// 둘이면 "핀과 세라", 셋이면 "핀, 세라, 로웬"
export function names(ps: Person[]): string {
  const a = ps.map((p) => nameOf(p.id));
  return a.length === 2 ? `${J(a[0], '과', '와')} ${a[1]}` : a.join(', ');
}
// 내가 못 본 일은 아는 사람의 일만 들은 말로 적는다
export function log(w: World, text: string, ids: Id[] = [], tone: -1 | 0 | 1 = 0): void {
  const m = me(w);
  if (m && !ids.includes('me') && !w.people.some((p) => ids.includes(p.id) && p.place === m.place)) {
    if (!ids.some((id) => pk('me', id) in w.rel)) return;
    text = text.replace(/다\.$/, '다고 한다.');
  }
  w.log.unshift({ day: w.day, at: clock(w), text, ids, tone });
  if (w.log.length > LOG_MAX) w.log.pop();
}
// to: 누구에게 하는 말인지. 없으면 혼잣말이다
export function say(p: Person, text: string, t = 3.2, to: Id | null = null, tone: Tone = 0): void {
  Object.assign(p, { say: text, sayT: t, later: null, to, tone });
}

// ── 사이 ──
const LEVELS: [number, string][] = [[60, '단짝'], [25, '친구'], [-12, '아는 사이'], [-45, '서먹한 사이'], [-Infinity, '앙숙']];
export const level = (v: number) => LEVELS.find(([n]) => v >= n)![1];
// v가 든 사이 이름 하나의 범위
export function band(v: number): [lo: number, hi: number] {
  const i = LEVELS.findIndex(([n]) => v >= n);
  return [Math.max(-100, LEVELS[i][0]), i ? LEVELS[i - 1][0] : 100];
}
export const pk = (a: Id, b: Id) => [a, b].sort().join('-');
export const rel = (w: World, a: Id, b: Id) => w.rel[pk(a, b)] ?? 0;
// 느긋한 사람이 끼면 덜 틀어진다
const SULKY = 10; // 동료와의 사이가 이 아래로 떨어지면 투덜거린다
// 동료와의 사이가 나빠지면 투덜거리고, 0 아래면 떠난다
function sour(w: World, id: Id | null, v: number, n: number): void {
  if (!id || id === 'me' || !w.party.includes(id) || n >= v) return;
  const q = w.people.find((p) => p.id === id)!;
  const line = (text: string) => { q.later = { t: 1.4, text, to: 'me', tone: -1 }; };
  if (n < 0) {
    w.party = w.party.filter((p) => p !== id);
    line(QUIT[id]);
    log(w, `${J(nameOf(id), '이', '가')} 정이 떨어져 파티를 떠났다.`, ['me', id], -1);
    note(w, 'quit', id, { b: 'me' });
  } else if (v >= SULKY && n < SULKY) line(SULK[id]);
}
// 그날 생긴 일을 적는다(열쇠: 'grew', 'friend:sera' 따위). 상황 대사(scene.ts)가 읽는다
export const fact = (w: World, k: string) => { w.days[k] = w.day; };
// 0~1. 시드, 사람, 일, 반 시간마다 바뀐다. rnd를 쓰면 우연의 차례가 통째로 밀려서 다른 일이 다 달라진다
export function jitter(w: World, p: { id: string }, k: string): number {
  let h = w.seed | 0;
  for (const c of `${p.id}${k}${Math.floor(w.t / 30)}`) h = Math.imul(h ^ c.charCodeAt(0), 0x5bd1e995) ^ (h >>> 15);
  return ((h >>> 0) % 1000) / 1000;
}
export function bond(w: World, a: Id, b: Id, d: number): void {
  if (d < 0 && (has(w, { id: a }, 'easy') || has(w, { id: b }, 'easy'))) d /= 2;
  const k = pk(a, b);
  const v = w.rel[k] ?? 0;
  const n = Math.max(-100, Math.min(100, v + d));
  const l = level(n);
  w.rel[k] = n;
  sour(w, a === 'me' ? b : b === 'me' ? a : null, v, n);
  if ((a === 'me' || b === 'me') && v < 25 && n >= 25) fact(w, `friend:${a === 'me' ? b : a}`); // 나와 친구가 된 날
  if (l === level(v) || w.day - (w.told[k + l] ?? -9) < 4) return; // 같은 말은 나흘에 한 번만
  w.told[k + l] = w.day;
  const up = n > v;
  const two = `${J(nameOf(a), '과', '와')} ${nameOf(b)}`;
  const eased = { '아는 사이': '서먹함', '서먹한 사이': '앙금' }[l];
  if (up ? l === '친구' || l === '단짝' : l === '서먹한 사이' || l === '앙숙') note(w, up ? 'close' : 'cold', a, { b }); // 남들 입에 오른다
  log(w, up && eased ? `${two} 사이의 ${J(eased, '이', '가')} 좀 풀렸다.` : !up && (l === '친구' || l === '아는 사이') ? `${two} 사이가 예전만 못하다.` : `${J(two, '이', '가')} ${J(l, '이', '가')} 됐다.`, [a, b], up ? 1 : -1);
}

// ── 가구 자리 ──
const rot = (x: number, z: number, r: number) => (r === 0 ? [x, z] : r === 1 ? [z, -x] : r === 2 ? [-x, -z] : [-z, x]);
export const size = (f: Pick<Furn, 'kind' | 'r' | 'item'>): [number, number] => { const k = f.item ? ITEMS[f.item] : KINDS[f.kind]; return f.r % 2 ? [k.d, k.w] : [k.w, k.d]; };
export function center(f: Furn): [number, number] {
  const [w, d] = size(f);
  return [f.x + w / 2, f.z + d / 2];
}
// 자리의 실제 위치와 바라보는 쪽, 거기 가려면 서야 하는 칸
export function slot(f: Furn, i: number): { x: number; z: number; dir: number; cell: Cell } {
  const [x, z, dir, sx, sz] = KINDS[f.kind].slots[i];
  const [cx, cz] = center(f);
  const a = rot(x, z, f.r);
  const b = rot(sx, sz, f.r);
  return { x: cx + a[0], z: cz + a[1], dir: dir * 2 * Math.PI + (f.r * Math.PI) / 2, cell: [Math.floor(cx + b[0]), Math.floor(cz + b[1])] };
}
// 지금 쓰는 크기. 내 집은 단계만큼
// 내가 자는 곳: 돌집이면 2층 침실. 내 집의 두 층
export const bedroom = (w: World): PlaceId => (w.home.tier >= 3 ? 'upstairs' : 'home');
export const ours = (p: PlaceId) => p === 'home' || p === 'upstairs';
// 숲을 걷어 낸 땅이 열리는 때: 그 건물을 고른 다음 날 아침 6시
export const opensAt = (at: number) => (Math.floor(at / 1440) + 1) * 1440 + 6 * 60;
// 열린 마을 땅의 수(WIDE). 지은 건물마다 하나씩 차례대로 연다
export const opened = (w: World) => Math.min(WIDE.length, w.town.built.filter((b) => w.t >= opensAt(b.at)).length);
export const sizeOf = (w: World, p: PlaceId): [number, number] =>
  p === 'home' ? [TIERS[w.home.tier - 1].w, TIERS[w.home.tier - 1].h] : p === 'village' ? [...(opened(w) ? WIDE[opened(w) - 1].size : ROOM)] : [PLACES[p].w, PLACES[p].h];
// 막힌 칸에 서 있으면 가장 가까운 걸을 수 있는 칸으로 옮긴다(예전 저장, 아침에 바뀐 던전 층)
export function stand(w: World, p: Person): void {
  const g = grid(w, p.place);
  const [cx, cz] = [Math.max(0, Math.min(g.w - 1, Math.floor(p.x))), Math.max(0, Math.min(g.h - 1, Math.floor(p.z)))];
  if (!g.blocked[cz * g.w + cx]) return;
  const [x, z] = [p.x, p.z];
  let best = Infinity;
  g.blocked.forEach((b, i) => {
    const [a, c] = [(i % g.w) + 0.5, Math.floor(i / g.w) + 0.5];
    const e = Math.hypot(a - x, c - z);
    if (!b && e < best) { best = e; p.x = a; p.z = c; }
  });
}
export function grid(w: World, place: PlaceId): Grid {
  const P = PLACES[place];
  const blocked = new Uint8Array(P.w * P.h);
  const block = (x: number, z: number, a: number, b: number) => { for (let j = z; j < z + b; j++) blocked.fill(1, j * P.w + x, j * P.w + x + a); };
  if (isCave(place)) blocked.set(floorOf(w, place).blocked); // 그날 이은 방 조각
  const [sw, sh] = sizeOf(w, place);
  if (sw < P.w || sh < P.h) { block(sw, 0, P.w - sw, P.h); block(0, sh, sw, P.h - sh); }
  if (isNest(place)) for (const r of nestLook(w, place).solid) block(...r); // 사는 사람의 꾸밈
  const b = isShop(place) && shopAt(w, place);
  if (b) for (const r of SHOP_ROOMS[b.k].solid) block(...r); // 가게의 꾸밈
  if (place === 'village') {
    if (sw <= TRAIL[0]) blocked.fill(0, TRAIL[1] * P.w + TRAIL[0], TRAIL[1] * P.w + TRAIL[0] + TRAIL[2]); // 숲 사이 오솔길
    for (const r of WIDE.slice(0, opened(w))) block(...r.spot);
  }
  for (const s of P.solid) block(...s);
  if (place === 'home') for (const s of TIERS[w.home.tier - 1].solid ?? []) block(...s);
  for (const f of w.furn) if (f.place === place && !(f.item && flat(f.item))) block(f.x, f.z, ...size(f));
  return { w: P.w, h: P.h, blocked };
}
