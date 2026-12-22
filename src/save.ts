// 진행 저장: 칸 셋. 저장은 깨지거나 손댔을 수 있어서 읽을 때 전부 확인한다
import { AIMS, type AimK } from './data/aims';
import { newAims, type Aim, type Aims } from './sim/aim';
import { ALL, COMERS, type Npc } from './data/folk';
import { CROPS, isOdd } from './data/crops';
import { FOES } from './data/foes';
import { MATS } from './data/mats';
import { BASE_PLAN, PLAN, type Plan } from './data/plan';
import { FLOORS, ITEMS, TIERS, WALLS, isItem } from './data/decor';
import { furnish, homeItems, raiseHome, settle, type Placed } from './sim/home';
import { JOBS, STATS, isHero, type Job } from './data/hero';
import { fixLook } from './data/looks';
import { PLACES, SITES, type PlaceId } from './data/places';
import { raiseNests } from './sim/nest';
import { LUNCHES, POTIONS, WEAR } from './sim/kit';
import { newFarm, type Farm } from './sim/farm';
import { NEED, SHOP, newTown, raise, widen, type Town } from './sim/town';
import { KINDS, NEWS_MAX, type News, type NewsK } from './sim/news';
import { WISHES, type Wish, type WishK } from './sim/wish';
import { ARCS, STEPS, type Arc, type ArcK, type Step } from './sim/arc';
import { EVK, THENK, newEvents, type Events, type EvK, type Then } from './sim/event';
import { LOG_MAX, WHYS, createWorld, dawn, living, stand, log, maxHp, person, pk, spawn, type Deep, type Id, type Log, type Nest, type Person, type Why, type World } from './sim/world';

const VERSION = 1;
// 바람이 생기기 전의 저장이나 맞지 않는 바람 칸은 비우고 다음 아침에 채운다. 표에 없는 바람과 떠난 사람이 상대인 바람은 버린다
function readAims(a: unknown, day: number, gone: Raw): Aims {
  if (!obj(a) || !Array.isArray(a.cells) || a.cells.length !== 3 || !int(a.day, 0, day) || !int(a.n, 0, 99) || !num(a.next, 0, 1e9) || !Array.isArray(a.done) || !a.done.every((k) => typeof k === 'string')) return newAims(day);
  const cell = (c: unknown): Aim | null => (obj(c) && typeof c.k === 'string' && Object.hasOwn(AIMS, c.k) && int(c.day, 0, day) && (c.to === undefined || (typeof c.to === 'string' && (Object.hasOwn(CROPS, c.to) || (ALL.includes(c.to as Npc) && !Object.hasOwn(gone, c.to)))))
    ? { k: c.k as AimK, ...(c.to ? { to: c.to as Aim['to'] } : {}), day: c.day } : null);
  return { cells: a.cells.map(cell), day: a.day, n: a.n, next: a.next, done: (a.done as string[]).slice(-20) };
}
const KEY = 'rpgsims';
export const SLOTS = 3;
const IDS: Id[] = [...ALL, 'me'];

// 걷던 길, 말풍선, 시킨 일, 가구 자리는 적지 않는다
export function encode(w: World): string {
  return JSON.stringify({
    v: VERSION, seed: w.seed, root: w.root, t: w.t, day: w.day, hero: w.hero, closet: w.closet, gold: w.gold, spent: w.spent, rel: w.rel, log: w.log, told: w.told, met: w.met,
    hp: w.hp, lv: w.lv, xp: w.xp, up: w.up, hurt: w.hurt, slain: w.slain, dawn: w.dawn, trip: w.trip, gear: w.gear, potion: w.potion, worn: w.worn, delve: w.delve, lunch: w.lunch, pack: w.pack, party: w.party, gift: w.gift, asked: w.asked, mates: w.mates, loot: w.loot, soup: w.soup, been: w.been, farm: w.farm, town: w.town, ev: w.ev, news: w.news, wish: w.wish, wished: w.wished, arcs: w.arcs, came: w.came, nest: w.nest, leave: w.leave, gone: w.gone, home: { ...w.home, items: homeItems(w) }, mats: w.mats, plan: w.plan, deep: w.deep, aims: w.aims,
    people: w.people.filter((p) => p.id === 'me' || !w.gone[p.id]).map(({ id, place, x, z, hidden, food, sleep, social, jobs, treat }) => ({ id, place, x, z, hidden, food, sleep, social, jobs, treat })),
  });
}

type Raw = Record<string, unknown>;
const HOME = ['tier', 'build', 'items', 'bag', 'wall', 'floor', 'rested'];
// 창고에 둘 수 있는 것: 표에 있는 물건, 산 벽지와 바닥재
const stocked = (k: string) => isItem(k) || (k.startsWith('wall:') && Object.hasOwn(WALLS, k.slice(5))) || (k.startsWith('floor:') && Object.hasOwn(FLOORS, k.slice(6)));
const obj = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && v >= lo && v <= hi;
const int = (v: unknown, lo: number, hi: number): v is number => num(v, lo, hi) && Number.isInteger(v);
const text = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max;
const all = (o: unknown, ok: (k: string, v: unknown) => boolean): boolean => obj(o) && Object.entries(o).every(([k, v]) => ok(k, v));
const isId = (v: unknown): v is Id => IDS.includes(v as Id);
const ERRANDS = ['due', 'off', 'kept'];
const ONK = ['k', 'step', 't', 'place', 'x', 'z', 'bed', 'lot', 'who', 'pick', 'far', 'seed', 'more'];
const EVKEYS = ['next', 'last', 'bad', 'on', 'marks', 'feast', 'hero', 'name', 'pal', 'star', 'pump', 'then'];
const STARS = ['stone', 'pit', 'azel', 'lamp', 'boom'];
const MARKK = ['k', 'until', 'bed', 'lot', 'v'];
const opt = (v: unknown, ok: (v: unknown) => boolean) => v === undefined || ok(v);
function isEvents(e: unknown, t: number, day: number): e is Events {
  if (!obj(e) || !['next', 'last', 'bad', 'on', 'marks', 'feast'].every((k) => Object.hasOwn(e, k)) || !Object.keys(e).every((k) => EVKEYS.includes(k)) || !num(e.next, 0, 1e9) || typeof e.bad !== 'boolean' || !int(e.feast, 0, day)) return false;
  // 손님이 생기기 전의 저장에는 없는 값
  if (!opt(e.hero, (v) => obj(v) && Object.keys(v).length === 2 && int(v.n, 0, 3) && int(v.fed, 0, 3)) || !opt(e.name, (v) => text(v, 12)) || !opt(e.pal, (v) => obj(v) && ALL.includes(v.id as Npc) && num(v.until, 0, t + 1e5) && (v.cut === 0.5 || v.cut === 0.25) && opt(v.over, (o) => o === true) && Object.keys(v).every((k) => ['id', 'until', 'cut', 'over'].includes(k)))) return false;
  // 별과 호박, 이어지는 일이 생기기 전의 저장에는 없는 값
  if (!opt(e.star, (v) => obj(v) && Object.keys(v).length === 2 && STARS.includes(v.c as string) && num(v.t, 0, t)) || !opt(e.pump, (v) => int(v, 1, day))) return false;
  if (!opt(e.then, (v) => Array.isArray(v) && v.length <= 10 && v.every((d) => obj(d) && Object.keys(d).every((k) => ['k', 'at', 'who'].includes(k)) && THENK.includes(d.k as Then['k']) && num(d.at, 0, t + 1e4) && opt(d.who, (x) => ALL.includes(x as Npc))))) return false;
  if (!all(e.last, (k, v) => EVK.includes(k as EvK) && num(v, 0, t))) return false;
  if (!Array.isArray(e.marks) || e.marks.length > 20 || !e.marks.every((m) => obj(m) && Object.keys(m).every((k) => MARKK.includes(k)) && ['dug', 'burnt', 'tavern', 'brew'].includes(m.k as string) && num(m.until, 0, t + 1e4) && opt(m.bed, (v) => int(v, 0, 2)) && opt(m.lot, (v) => int(v, 0, 1)) && opt(m.v, (v) => text(v, 20)))) return false;
  const o = e.on;
  if (o === null) return true;
  if (!obj(o) || !Object.keys(o).every((k) => ONK.includes(k)) || !EVK.includes(o.k as EvK) || !['hint', 'on', 'act'].includes(o.step as string) || !num(o.t, 0, t) || !Object.hasOwn(PLACES, String(o.place))) return false;
  const P = PLACES[o.place as PlaceId];
  return num(o.x, 0, P.w) && num(o.z, 0, P.h) && opt(o.bed, (v) => int(v, 0, 2)) && opt(o.lot, (v) => int(v, 0, 1)) && opt(o.who, (v) => v === 'drifter' || ALL.includes(v as Npc)) && opt(o.pick, (v) => text(v, 20)) && opt(o.far, (v) => v === true) && opt(o.seed, isOdd) && opt(o.more, (v) => v === true);
}
const isWorn = (v: unknown): boolean => obj(v) && Object.keys(v).length === 2 && int(v.weapon, 0, WEAR) && int(v.armor, 0, WEAR);

// 틀린 것이 하나라도 있으면 null
export function decode(raw: string): World | null {
  let d: unknown;
  try { d = JSON.parse(raw); } catch { return null; }
  if (obj(d) && obj(d.hero)) fixLook(d.hero);
  if (!obj(d) || d.v !== VERSION || !isHero(d.hero) || !int(d.seed, -(2 ** 31), 2 ** 32) || !num(d.t, 0, 1e9) || d.day !== Math.floor(d.t / 1440) + 1) return null;
  if (!int(d.gold, 0, 1e9) || !int(d.spent, 0, 1e9)) return null;
  const [t, day] = [d.t, d.day as number];
  const pairs = new Set(IDS.flatMap((a) => IDS.filter((b) => a !== b).map((b) => pk(a, b))));
  if (!all(d.rel, (k, v) => pairs.has(k) && num(v, -100, 100)) || !all(d.met, (k, v) => pairs.has(k) && num(v, 0, t))) return null;
  if (!all(d.told, (k, v) => text(k, 40) && int(v, 1, day))) return null;
  if (!Array.isArray(d.log) || d.log.length > LOG_MAX || !d.log.every((l) => obj(l) && int(l.day, 1, day) && text(l.at, 20) && text(l.text, 200) && int(l.tone, -1, 1) && Array.isArray(l.ids) && l.ids.every(isId) && (l.won === undefined || (obj(l.won) && typeof l.won.cave === 'boolean' && Array.isArray(l.won.kinds) && l.won.kinds.every((k) => Object.hasOwn(FOES, k)))))) return null;
  if (!Array.isArray(d.people) || d.people.length > IDS.length) return null;

  // 싸우기가 생기기 전의 저장에는 없는 값들
  const { hp, lv = 1, xp = 0, up = {}, hurt = 0, slain = [], dawn: sun, trip = 0, gear = { weapon: 0, armor: 0 }, potion = 0 } = d;
  if (!int(lv, 1, 5) || !int(xp, 0, 1e6) || !num(hurt, 0, t + 2880) || !int(trip, 0, 1e9)) return null;
  if (!all(up, (k, v) => Object.hasOwn(STATS, k) && int(v, 0, lv - 1)) || Object.values(up as Record<string, number>).reduce((a, b) => a + b, 0) > lv - 1) return null;
  if (!Array.isArray(slain) || !slain.every((v) => int(v, 0, 99)) || (sun !== undefined && !int(sun, -1, day))) return null;

  if (!obj(gear) || Object.keys(gear).length !== 2 || !int(gear.weapon, 0, 2) || !int(gear.armor, 0, 2) || !int(potion, 0, 3)) return null;

  // 파티가 생기기 전의 저장에는 없는 값들
  const { party = [], gift = {}, asked = {}, mates = {} } = d;
  if (!all(mates, (k, v) => ALL.includes(k as Npc) && obj(v) && Object.keys(v).every((k) => ['lv', 'xp', 'hp', 'hurt', 'soup', 'weapon', 'armor', 'worn', 'errand'].includes(k)) && (v.worn === undefined || isWorn(v.worn)) && (v.errand === undefined || (obj(v.errand) && Object.keys(v.errand).length === 2 && int(v.errand.day, 1, day) && ERRANDS.includes(v.errand.k as string))) && int(v.lv, 1, 5) && int(v.xp, 0, 1e6) && num(v.hp, 0, 200) && num(v.hurt, 0, t + 2880) && (v.soup === undefined || num(v.soup, 0, t + 2880)) && [v.weapon, v.armor].every((g) => g === undefined || int(g, 0, 2)))) return null;
  if (!Array.isArray(party) || party.length > 2 || new Set(party).size !== party.length || !party.every((v) => ALL.includes(v as Npc))) return null;
  if (![gift, asked].every((o) => all(o, (k, v) => ALL.includes(k as Npc) && int(v, 1, day)))) return null;

  // 던전 준비가 생기기 전의 저장에는 없는 값
  const { worn = { weapon: 0, armor: 0 }, delve = false, lunch = 0, pack = null } = d;
  if (!isWorn(worn) || typeof delve !== 'boolean' || !int(lunch, 0, LUNCHES)) return null;
  if (pack !== null && !(obj(pack) && Object.keys(pack).length === 3 && int(pack.lunch, 0, LUNCHES) && int(pack.potion, 0, POTIONS) && typeof pack.fix === 'boolean')) return null;

  // 던전이 생기기 전의 저장에는 없는 값
  const { loot = -9 } = d;
  if (!int(loot, -9, day)) return null;
  // 병문안이 생기기 전의 저장에는 없는 값
  const { soup = 0 } = d;
  if (!num(soup, 0, t + 2880)) return null;
  // 지도가 생기기 전의 저장에는 없는 값
  const { been = ['home', 'tavern', 'village', 'farm'] } = d;
  if (!Array.isArray(been) || new Set(been).size !== been.length || !been.every((p) => Object.hasOwn(PLACES, String(p)))) return null;

  // 기억이 생기기 전의 저장에는 없는 값
  const { news = [] } = d;
  const ids = (v: unknown) => Array.isArray(v) && v.length <= IDS.length && v.every(isId);
  const keys = ['day', 'k', 'a', 'b', 'c', 'f', 'to', 'knows', 'said', 'loud'];
  if (!Array.isArray(news) || news.length > NEWS_MAX || !news.every((n) => obj(n) && Object.keys(n).every((k) => keys.includes(k)) && int(n.day, 1, day) && KINDS.includes(n.k as NewsK) && isId(n.a) && [n.b, n.c].every((x) => x === undefined || isId(x)) && (n.f === undefined || Object.hasOwn(FOES, String(n.f))) && ids(n.to) && ids(n.knows) && ids(n.said) && (n.loud === undefined || n.loud === true))) return null;

  // 바람이 생기기 전의 저장에는 없는 값
  const { wish = {}, wished = {} } = d;
  const folk = (v: unknown, ok: (x: Record<string, unknown>) => boolean) => obj(v) && Object.entries(v).every(([k, x]) => ALL.includes(k as Npc) && ok(x as Record<string, unknown>));
  const wkeys = ['k', 'to', 'n', 'day', 'tried', 'help'];
  if (!folk(wish, (h) => obj(h) && Object.keys(h).every((k) => wkeys.includes(k)) && WISHES.includes(h.k as WishK) && (h.to === undefined || isId(h.to)) && ((h.k === 'friend' || h.k === 'mend') === (h.to !== undefined)) && int(h.n, 0, 999) && int(h.day, 1, day) && (h.tried === undefined || int(h.tried, 1, day + 1)) && (h.help === undefined || h.help === true))) return null;
  if (!folk(wished, (x) => int(x, 1, day))) return null;
  // 갈래가 생기기 전의 저장에는 없는 값
  const { arcs = [] } = d;
  const akeys = ['k', 'a', 'b', 'step', 'day'];
  if (!Array.isArray(arcs) || arcs.length > 30 || !arcs.every((x) => obj(x) && Object.keys(x).every((k) => akeys.includes(k)) && ARCS.includes(x.k as ArcK) && ALL.includes(x.a as Npc) && ALL.includes(x.b as Npc) && x.a !== x.b && STEPS.includes(x.step as Step) && int(x.day, 1, day))) return null;

  // 새 사람이 생기기 전의 저장에는 없는 값
  const { came = {} } = d;
  if (!all(came, (k, v) => COMERS.includes(k as Npc) && int(v, 1, day))) return null;
  // 새 사람의 집이 생기기 전의 저장에는 없는 값
  const { nest = {} } = d;
  if (!all(nest, (k, v) => COMERS.includes(k as Npc) && obj(v) && Object.keys(v).length === 3 && int(v.site, 0, SITES.length - 1) && num(v.at, -1e5, t) && typeof v.in === 'boolean')) return null;
  if (new Set(Object.values(nest as Record<string, Nest>).map((n) => n.site)).size !== Object.keys(nest as Raw).length) return null;
  // 떠나기가 생기기 전의 저장에는 없는 값. 떠난 새 사람은 온 적이 있어야 한다
  const { leave = {}, gone = {} } = d;
  const left = (k: string, v: unknown, back = false) => ALL.includes(k as Npc) && (!COMERS.includes(k as Npc) || Object.hasOwn(came as Raw, k)) && obj(v) && Object.keys(v).length === (back && Object.hasOwn(v, 'back') ? 3 : 2) && int(v.day, 1, day) && WHYS.includes(v.why as Why) && (!Object.hasOwn(v, 'back') || int(v.back, 1, 1e6));
  if (!all(leave, left) || !all(gone, (k, v) => left(k, v, true)) || Object.keys(leave as Raw).some((k) => Object.hasOwn(gone as Raw, k))) return null;

  // 내 집 단계가 생기기 전의 저장에는 없는 값. 꾸미기가 생기기 전에는 tier와 build뿐이다
  const { home = { tier: 1, build: 0 } } = d;
  if (!obj(home) || !Object.keys(home).every((k) => HOME.includes(k)) || !int(home.tier, 1, TIERS.length) || !int(home.build, 0, day + 1)) return null;
  const { items, bag = {}, wall = '', floor = '', rested = 0 } = home;
  if (!obj(bag) || !Object.values(bag).every((v) => int(v, 0, 999)) || typeof wall !== 'string' || typeof floor !== 'string' || !int(rested, 0, day)) return null;
  if (items !== undefined && (!Array.isArray(items) || !items.every((i) => obj(i) && (i.place === 'home' || i.place === 'upstairs') && int(i.r, 0, 3) && int(i.x, 0, PLACES[i.place].w - 1) && int(i.z, 0, PLACES[i.place].h - 1)))) return null;

  // 재료가 생기기 전의 저장에는 없는 값. 표에서 빠진 재료는 버린다
  // 던전 작전이 생기기 전의 저장에는 없다. 빠진 열쇠는 기본값
  const { root = d.seed } = d; // 던전 층 모양이 생기기 전의 저장에는 없다
  if (!int(root, -(2 ** 31), 2 ** 32)) return null;
  const { deep = { open: 2, beat: {}, loot: {} } } = d; // 예전 저장은 1·2층이 열려 있다
  const days = (o: unknown) => obj(o) && Object.entries(o).every(([k, v]) => /^[1-5]$/.test(k) && int(v, -1, day));
  if (!obj(deep) || !int(deep.open, 2, 5) || !days(deep.beat) || !days(deep.loot)) return null;
  const { plan = {} } = d;
  if (!obj(plan) || !Object.entries(plan).every(([k, v]) => Object.hasOwn(PLAN, k) && typeof v === 'string' && Object.hasOwn(PLAN[k as keyof Plan].opts, v))) return null;
  const { mats = {} } = d;
  if (!obj(mats) || !Object.entries(mats).every(([k, v]) => !Object.hasOwn(MATS, k) || int(v, 0, 99999))) return null;

  // 밭이 생기기 전의 저장에는 없는 값
  const { farm = newFarm() } = d;
  const crop = (v: unknown) => v === null || Object.hasOwn(CROPS, String(v));
  const grows = (v: unknown) => crop(v) || isOdd(v); // 수상한 씨앗에서 난 것도 자란다
  const longest = Math.max(...Object.values(CROPS).map((c) => c.days)) * 1440;
  if (!obj(farm) || !Array.isArray(farm.beds) || farm.beds.length !== 3 || !farm.beds[0] || !farm.beds.every((b) => b === null || (obj(b) && Object.keys(b).length === 3 && grows(b.crop) && crop(b.seed) && num(b.ripe, 0, t + longest)))) return null;
  if (!opt(farm.odd, isOdd)) return null;
  if (!obj(farm.bag) || Object.keys(farm.bag).length !== Object.keys(CROPS).length || !Object.entries(farm.bag).every(([k, n]) => Object.hasOwn(CROPS, k) && int(n, 0, 999))) return null;

  // 마을 살림이 생기기 전의 저장에는 없는 값
  const { town = newTown() } = d;
  if (!obj(town) || Object.keys(town).length !== 6 || !int(town.good, 0, 1e6) || !int(town.stage, 0, NEED.length) || !int(town.due, 0, day + 1) || !int(town.called, 0, day)) return null;
  if (!Array.isArray(town.coin) || town.coin.length !== 2 || !int(town.coin[0], 1, day) || !int(town.coin[1], 0, 30)) return null;
  if (!Array.isArray(town.built) || town.built.length > town.stage || !town.built.every((b) => obj(b) && Object.keys(b).length === 3 && Object.hasOwn(SHOP, String(b.k)) && num(b.at, -1e5, t) && typeof b.open === 'boolean') || new Set(town.built.map((b) => b.k)).size !== town.built.length) return null;

  // 뜻밖의 일이 생기기 전의 저장에는 없는 값. 벌어지는 중이었으면 그 걸음의 처음부터, 수습하던 중이었으면 다시 묻는다
  const { ev = newEvents(day) } = d;
  if (!isEvents(ev, t, day)) return null;
  const on = ev.on && { ...ev.on, step: ev.on.step === 'act' ? 'on' as const : ev.on.step, t };
  if (on) { delete on.pick; delete on.far; }

  const w = createWorld(1, d.hero);
  // 옷장이 생기기 전의 저장에는 없다. 모르는 옷은 버리고, 내 직업 옷과 입은 옷은 늘 있다
  w.closet = [...new Set([d.hero.job, ...(Array.isArray(d.closet) ? d.closet : []).filter((j): j is Job => Object.hasOwn(JOBS, String(j))), d.hero.outfit])];
  Object.assign(w, { seed: d.seed, root, t, day, gold: d.gold, spent: d.spent, rel: d.rel, log: d.log as Log[], told: d.told, met: d.met, lv, xp, up, hurt, slain, trip, gear, potion, worn, delve, lunch, pack, party, gift, asked, mates, loot, soup, been: [...new Set([...been, 'farm'])], farm: farm as Farm, town: town as Town, ev: { ...ev, on }, news: news as News[], wish: wish as Partial<Record<Npc, Wish>>, wished: wished as Partial<Record<Npc, number>>, arcs: arcs as Arc[], came: came as Partial<Record<Npc, number>>, nest: nest as Partial<Record<Npc, Nest>>, leave: leave as World['leave'], gone: gone as World['gone'], home: { tier: home.tier, build: home.build, bag: Object.fromEntries(Object.entries(bag).filter(([k]) => stocked(k))) as Record<string, number>, wall: Object.hasOwn(WALLS, wall) ? wall : '', floor: Object.hasOwn(FLOORS, floor) ? floor : '', rested }, mats: Object.fromEntries(Object.entries(mats).filter(([k]) => Object.hasOwn(MATS, k))), plan: { ...BASE_PLAN, ...(plan as Partial<Plan>) }, deep: { open: deep.open as number, beat: { ...(deep.beat as Deep['beat']) }, loot: { ...(deep.loot as Deep['loot']) } }, aims: readAims(d.aims, day, gone as Raw) });
  w.dawn = sun ?? dawn(w);
  if (hp !== undefined && !num(hp, 0, maxHp(w))) return null;
  w.hp = hp ?? maxHp(w);
  spawn(w);
  raise(w);
  widen(w); // 숲을 걷어 낸 땅의 쉼터
  raiseNests(w); // 새 사람의 집
  const people: Person[] = [];
  for (const p of d.people) {
    if (!obj(p) || !isId(p.id) || people.some((q) => q.id === p.id) || !Object.hasOwn(PLACES, String(p.place)) || !['', 'home', 'away'].includes(p.hidden as string) || (p.id === 'me' && p.hidden)) return null;
    const place = p.place as PlaceId;
    if (!num(p.x, 0, PLACES[place].w) || !num(p.z, 0, PLACES[place].h) || ![p.food, p.sleep, p.social].every((v) => num(v, 0, 100)) || !int(p.jobs, 0, 9) || !int(p.treat, 0, day)) return null;
    const q: Person = { ...person(p.id, place, [0, 0]), x: p.x, z: p.z, hidden: p.hidden as Person['hidden'], food: p.food as number, sleep: p.sleep as number, social: p.social as number, jobs: p.jobs, treat: p.treat };
    stand(w, q);
    people.push(q);
  }
  if (people.length !== living(w).length + 1 || people.some((p) => p.id !== 'me' && !living(w).includes(p.id))) return null; // 사는 사람과 나, 빠짐없이
  w.people = people;
  if (items) { // 표에서 빠진 물건은 버린다. 침대나 부엌이 없으면 처음 셋으로 두고 나머지는 창고에
    let keep = (items as Placed[]).filter((i) => isItem(i.k));
    if (!keep.some((i) => ITEMS[i.k].sort === 'bed') || !keep.some((i) => ITEMS[i.k].sort === 'kitchen')) { for (const i of keep) w.home.bag[i.k] = (w.home.bag[i.k] ?? 0) + 1; keep = homeItems(w); }
    furnish(w, keep);
  }
  settle(w); // 돌집이면 침대는 2층에
  raiseHome(w); // 집 짓는 날이 지나간 저장
  if (d.farm === undefined) log(w, '마을 서쪽에 내 밭이 생겼다.', ['me'], 1); // 밭이 없던 때의 저장
  if (d.town === undefined) log(w, '게시판 옆에 함께 쓰는 곳간이 생겼다.', ['me'], 1);
  return w;
}
// 의자나 침대에 있던 사람은 가장 가까운 빈 칸에 세운다

// 브라우저가 저장을 막았거나 꽉 찼어도 게임은 돌아가야 해서, 던지지 않고 false나 null로 알린다
// 저장소를 꺼내는 것부터 막혀 있을 수 있어서 쓸 때마다 꺼낸다
export function openSaves(box: () => Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>) {
  const key = (i: number) => `${KEY}-${i}`;
  const read = (k: string) => { try { return box().getItem(k); } catch { return null; } };
  const write = (k: string, v: string) => { try { box().setItem(k, v); return true; } catch { return false; } };
  return {
    list: () => Array.from({ length: SLOTS }, (_, i) => { const raw = read(key(i)); const w = raw === null ? null : decode(raw); return w && { day: w.day, gold: w.gold, name: w.hero!.name }; }),
    load(i: number): { w: World | null; broken: boolean } {
      const raw = read(key(i));
      const w = raw === null ? null : decode(raw);
      const broken = raw !== null && !w;
      if (broken) write(`${key(i)}-broken`, raw); // 새 저장이 덮어쓰기 전에 원래 것을 남긴다
      return { w, broken };
    },
    save: (i: number, w: World) => write(key(i), encode(w)),
    clear(i: number): void { try { box().removeItem(key(i)); } catch { /* 막힌 저장소면 지울 것도 없다 */ } },
    last: () => { const n = Number(read(`${KEY}-last`)); return int(n, 0, SLOTS - 1) ? n : 0; },
    setLast: (i: number) => void write(`${KEY}-last`, String(i)),
  };
}
export type Saves = ReturnType<typeof openSaves>;
