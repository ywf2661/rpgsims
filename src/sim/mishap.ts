// 사고 넷: 일마다 언제 벌어지는지, 어디서, 무엇을 고르고, 어떻게 끝나는지. 흐름은 event.ts가 맡는다
import { CROPS, isOdd, type Crop } from '../data/crops';
import { DRY, EASY, FIRE, NOTE, SAY, SLIME, THEFT } from '../data/events';
import { GATE, LOTS } from '../data/places';
import { go, seat, travel, walkTo } from './act';
import { FADE, KINDS, THEN, finish, later, marked, odds } from './event';
import { SHOP, add, burnt, keeper } from './town';
import { note } from './news';
import { crops } from './farm';
import type { Npc } from '../data/folk';
import { J, bond, center, fact, has, hour, living, log, me, nameOf, pick, rel, rnd, stat, type Anim, type Person, type World } from './world';

type Want = [score: number, name: string, act: () => boolean];
const say = (w: World, lines: string[], tone: -1 | 0 | 1) => log(w, pick(w, lines), ['me'], tone);
const DAY = 1440;
// n일 뒤 h시
const after = (w: World, n: number, h: number) => (w.day - 1 + n) * DAY + h * 60;

// ── 주점에 술이 떨어졌다 ──
const FETCH = 20; // 이웃 마을에서 사 오는 값
const ROAD = 240; // 다녀오는 시간(분)
const BREW = 3 * DAY; // 술을 담근 뒤 불이 두 배로 잘 나는 동안
// 그날 저녁 주점의 모습. tasty: 맛있는 술, odd: 이상한 술, tea: 차를 마신다, sour: 투덜거린다
// mend: 그을린 건물을 다 고쳐서 모인다
function tavern(w: World, v: 'tasty' | 'odd' | 'tea' | 'sour' | 'mend'): void {
  const until = Math.floor(w.t / 1440) * 1440 + 22 * 60;
  w.ev.marks = w.ev.marks.filter((m) => m.k !== 'tavern');
  if (until > w.t) w.ev.marks.push({ k: 'tavern', until, v });
}
KINDS.dry = {
  mood: 'bad', say: SAY.dry,
  weight: () => 1,
  spot: (w) => {
    const k = w.furn.find((f) => f.kind === 'keg');
    if (!k) return null;
    const [x, z] = center(k);
    return { place: k.place, x, z: z + 1.2 };
  },
  title: () => [DRY.title, DRY.more],
  choices: DRY.choices,
  why: (w, c) => (c === 'fetch' && w.gold < FETCH ? DRY.gold : c === 'brew' && !w.farm.bag.wheat ? DRY.wheat : null),
  hint: (_, c) => (c === 'fetch' ? DRY.fetch : c === 'brew' ? DRY.brew : EASY.cha),
  pose: (c) => (c === 'tea' ? 'talk' : 'use'),
  // 사 오려면 마을 어귀까지 걸어가서 네 시간 뒤에 돌아온다
  go: (w, p, c) => {
    if (c !== 'fetch' || (p.place !== 'village' && !travel(w, p, 'village'))) return false;
    const back = () => { w.t += ROAD; finish(w); };
    p.steps.push({ k: 'do', run: () => { if (walkTo(w, p, GATE)) p.steps.push({ k: 'do', run: back }); else back(); } });
    return true;
  },
  act: (w, c) => {
    const e = SAY.dry.end;
    if (c === 'fetch') { w.gold -= Math.min(FETCH, w.gold); say(w, e.fetch, 1); tavern(w, 'tasty'); return; }
    if (c === 'brew') {
      w.farm.bag.wheat--;
      w.ev.marks.push({ k: 'brew', until: w.t + BREW }); // 사흘 동안 불이 잘 난다
      const tasty = rnd(w) < 0.5;
      say(w, tasty ? e.tasty : e.odd, tasty ? 1 : 0);
      tavern(w, tasty ? 'tasty' : 'odd');
      return;
    }
    const ok = rnd(w) < odds(stat(w, 'cha'));
    say(w, ok ? e.tea : e.sulk, ok ? 1 : -1);
    tavern(w, ok ? 'tea' : 'sour');
  },
  auto: (w) => { say(w, SAY.dry.end.auto, 0); tavern(w, 'sour'); },
};
// ── 슬라임이 밭을 먹는다 ──
const DUG = 2 * 1440; // 파헤친 뙈기를 못 쓰는 동안
const SUPPER = 8; // 친구에게 사는 저녁값
const FRIEND = 25; // 친구 이상
const growing = (w: World) => w.farm.beds.findIndex((b) => !!b?.crop && w.t < b.ripe);
const bait = (w: World, n = 1): Crop | undefined => crops.find((c) => w.farm.bag[c] >= n);
const friend = (w: World): Npc | undefined => living(w).filter((id) => rel(w, 'me', id) >= FRIEND).sort((a, b) => rel(w, 'me', b) - rel(w, 'me', a))[0];
const quick = (w: World) => (stat(w, 'dex') > stat(w, 'str') ? 'dex' : 'str');
// 그 뙈기의 작물을 잃고 이틀 동안 파헤쳐져 있다. 더 많이 왔으면 자라던 다른 뙈기 하나도
function dig(w: World, bed: number): void {
  const one = (i: number) => {
    const b = w.farm.beds[i];
    if (b) b.crop = null;
    w.ev.marks.push({ k: 'dug', until: w.t + DUG, bed: i });
  };
  one(bed);
  if (!w.ev.on?.more) return;
  const two = growing(w);
  if (two >= 0) one(two);
}
const swarm = (w: World) => !!w.ev.on?.more;
const baits = (w: World) => (swarm(w) ? 2 : 1); // 꾀어내는 데 드는 거둔 것
const AGAIN_IN = 4; // 꾀어낸 슬라임이 다시 오는 날
KINDS.slime = {
  mood: 'bad', say: SAY.slime,
  weight: (w) => (w.farm.beds.filter(Boolean).length >= 2 && growing(w) >= 0 ? 1 : 0),
  spot: (w) => {
    const bed = growing(w);
    const f = w.furn.filter((q) => q.kind === 'plot')[bed];
    if (!f) return null;
    const [x, z] = center(f);
    return { place: f.place, x, z, bed };
  },
  title: (w) => { const c = w.farm.beds[w.ev.on?.bed ?? 0]?.crop; return [swarm(w) ? SLIME.swarm : SLIME.title, SLIME.more(c ? (isOdd(c) ? '수상한 싹' : CROPS[c].name) : '')]; },
  starts: (w) => (swarm(w) ? SLIME.again : SAY.slime.start),
  choices: SLIME.choices,
  why: (w, c) => (c === 'lure' && !bait(w, baits(w)) ? (swarm(w) && bait(w) ? SLIME.two : SLIME.crop) : c === 'call' ? (!friend(w) ? SLIME.friend : w.gold < SUPPER ? SLIME.gold : null) : null),
  hint: (w, c) => (c === 'chase' ? EASY[quick(w)] : c === 'lure' ? SLIME.lure : SLIME.call(J(nameOf(friend(w) ?? 'fin'), '이', '가'))),
  pose: (c) => (c === 'chase' ? 'run' : c === 'lure' ? 'kneel' : 'talk'),
  act: (w, c) => {
    const e = SAY.slime.end;
    const bed = w.ev.on?.bed ?? 0;
    if (c === 'chase') {
      const ok = rnd(w) < odds(stat(w, quick(w))) - (swarm(w) ? 0.15 : 0);
      if (!ok) dig(w, bed);
      say(w, ok ? e.chase : e.lost, ok ? 1 : -1);
      return;
    }
    if (c === 'lure') {
      const n = baits(w);
      w.farm.bag[bait(w, n)!] -= n;
      say(w, e.lure, 1);
      if (!swarm(w)) later(w, { k: 'slime', at: after(w, AGAIN_IN, 10) }); // 나흘 뒤 더 많이 온다
      return;
    }
    const id = friend(w)!;
    w.gold -= SUPPER;
    bond(w, 'me', id, 6);
    log(w, pick(w, e.call).replace('{A}', nameOf(id)), ['me', id], 1);
  },
  auto: (w) => { dig(w, w.ev.on?.bed ?? 0); say(w, SAY.slime.end.auto, -1); },
};
// ── 불이 났다 ──
const HIRE = 30;
const SAVE = 15; // 사람부터 구하면 그 사람과 오르는 사이
const FRIENDS = 3.5; // 이만큼 곁에 있는 친구가 물 나르기를 거든다
// 문을 열었고 그을리지 않은 새 건물. 가장 나중에 지은 것부터
const lit = (w: World) => w.town.built.map((b, i) => ({ b, i })).filter(({ b, i }) => b.open && !burnt(w, i));
// 다 고치는 날 아침 8시까지 그을린다
const scorch = (w: World, lot: number, days: number) => w.ev.marks.push({ k: 'burnt', until: (w.day - 1 + days) * 1440 + 480, lot });
const builtAt = (w: World) => w.town.built[w.ev.on?.lot ?? 0];
KINDS.fire = {
  mood: 'bad', say: SAY.fire,
  weight: (w) => { const l = lit(w); return !l.length ? 0 : (l.some(({ b }) => b.k === 'bakery' || b.k === 'smithy') ? 2 : 1) * (marked(w, 'brew') ? 2 : 1); }, // 술을 담근 지 사흘 안이면 두 배
  spot: (w) => { const l = lit(w).at(-1); if (!l) return null; const [x, z] = LOTS[l.i]; return { place: 'village', x: x + 2, z: z + 3.6, lot: l.i }; },
  title: (w) => { const b = builtAt(w); return [FIRE.title(SHOP[b.k].name), FIRE.more(J(nameOf(keeper(w, b.k)), '이', '가'))]; },
  choices: FIRE.choices,
  why: (w, c) => (c === 'hire' && w.gold < HIRE ? FIRE.gold : null),
  hint: (w, c) => (c === 'water' ? FIRE.water : c === 'save' ? FIRE.save(J(nameOf(keeper(w, builtAt(w).k)), '과', '와')) : FIRE.hire),
  pose: (c) => (c === 'water' ? 'carry' : c === 'save' ? 'run' : 'talk'),
  act: (w, c) => {
    const on = w.ev.on!;
    const e = SAY.fire.end;
    const lot = on.lot ?? 0;
    if (c === 'hire') { w.gold -= HIRE; scorch(w, lot, 2); say(w, e.hire, 1); return; }
    if (c === 'save') {
      const id = keeper(w, builtAt(w).k);
      bond(w, 'me', id, SAVE);
      scorch(w, lot, 3);
      log(w, pick(w, e.save).replace('{A}', nameOf(id)), ['me', id], 1);
      return;
    }
    const pals = w.people.filter((p) => p.id !== 'me' && !p.hidden && p.place === on.place && Math.hypot(p.x - on.x, p.z - on.z) <= FRIENDS && rel(w, 'me', p.id) >= FRIEND).length;
    const ok = rnd(w) < odds(stat(w, 'vit')) + pals * 0.1;
    scorch(w, lot, ok ? 2 : 3);
    say(w, ok ? e.water : e.soaked, ok ? 1 : 0);
  },
  auto: (w) => { scorch(w, w.ev.on?.lot ?? 0, 4); say(w, SAY.fire.end.auto, -1); },
};
// 다 고친 날 아침: 일지에 적고, 저녁에 이웃들이 주점에 모인다
FADE.burnt = (w, m) => {
  const b = w.town.built[m.lot ?? 0];
  if (!b) return;
  fact(w, 'fixed');
  log(w, pick(w, SAY.fire.end.mend).replace('{B}', J(SHOP[b.k].name, '을', '를')), ['me'], 1);
  tavern(w, 'mend');
};
// ── 곳간이 털렸다 ──
const STOLEN = 8; // 털린 살림. 잡으면 돌아온다
const GUARD = 40; // 밤새 지키면 빠지는 기운
const fill = (s: string, id: Npc) => s.replace('{A을}', J(nameOf(id), '을', '를')).replace('{A}', nameOf(id));
KINDS.theft = {
  mood: 'bad', say: SAY.theft,
  weight: (w) => (w.town.stage < 1 ? 0 : w.town.built.some((b) => b.k === 'inn' && b.open) ? 2 : 1),
  spot: (w) => {
    const b = w.furn.find((f) => f.kind === 'barn');
    if (!b) return null;
    const [x, z] = center(b);
    return { place: b.place, x, z: z + 1.4 };
  },
  // 벌어질 때 살림이 줄고 범인이 정해진다. 반은 떠돌이, 반은 마을 사람(욕심 많으면 세 배)
  begin: (w) => {
    add(w, -STOLEN);
    const on = w.ev.on!;
    if (rnd(w) < 0.5) { on.who = 'drifter'; return; }
    const pool = living(w).flatMap((id) => Array<Npc>(has(w, { id }, 'greedy') ? 3 : 1).fill(id));
    on.who = pick(w, pool);
  },
  title: () => [THEFT.title, THEFT.more],
  choices: THEFT.choices,
  why: (w, c) => (c === 'guard' && me(w)!.sleep < GUARD ? THEFT.tired : null),
  hint: (_, c) => (c === 'track' ? EASY.wis : c === 'guard' ? THEFT.guard : THEFT.let),
  pose: (c) => (c === 'track' ? 'kneel' : c === 'guard' ? 'fold' : 'idle'),
  act: (w, c) => {
    const e = SAY.theft.end;
    if (c === 'let') {
      say(w, e.let, 0);
      const who = w.ev.on!.who;
      later(w, { k: 'note', at: after(w, 4, 8), ...(who && who !== 'drifter' ? { who } : {}) }); // 나흘 뒤 문 앞에 쪽지
      return;
    }
    const m = me(w)!;
    if (c === 'guard') m.sleep = Math.max(0, m.sleep - GUARD);
    if (c === 'track' && rnd(w) >= odds(stat(w, 'wis'))) { say(w, e.lost, -1); return; }
    const who = w.ev.on!.who ?? 'drifter';
    if (who === 'drifter') { add(w, STOLEN); say(w, e.drifter, 1); return; }
    log(w, fill(pick(w, e.caught), who), ['me', who], 0);
    Object.assign(w, { ask: 'thief', thief: who }); // 한 번 더 묻는다
  },
  auto: (w) => say(w, SAY.theft.end.auto, -1),
};
// 눈감아 준 도둑의 쪽지와 은화. 마을 사람이면 글씨로 알아보고 사이가 오른다
const THANKS = 12;
const KNOWN = 4;
THEN.note = (w, d) => {
  w.gold += THANKS;
  if (!d.who) { say(w, NOTE.drifter, 1); return; }
  log(w, fill(pick(w, NOTE.folk), d.who), ['me', d.who], 1);
  bond(w, 'me', d.who, KNOWN);
};
// 잡은 도둑이 마을 사람일 때: 모두에게 알리면 살림이 돌아오고 사이가 크게 떨어진다. 조용히 타이르면 사이가 오른다
export function expose(w: World, tell: boolean): void {
  const id = w.thief;
  Object.assign(w, { thief: null, ask: null });
  if (!id) return;
  const e = SAY.theft.end;
  log(w, fill(pick(w, tell ? e.tell : e.hush), id), ['me', id], tell ? 0 : 1); // 떠나면 그 일지는 이 다음에 온다
  if (!tell) { bond(w, 'me', id, 8); return; }
  add(w, STOLEN);
  note(w, 'thief', id, { to: [] });
  bond(w, 'me', id, -25);
}
// 술이 떨어진 날이나 그을린 건물을 다 고친 날 저녁(18~22시) 주점에 있는 마을 사람의 몸짓. 다 고친 날에는 주점으로 모인다
export function evening(w: World, p: Person): Want[] {
  if (p.id === 'me' || hour(w) < 18) return [];
  const m = w.ev.marks.find((q) => q.k === 'tavern' && q.until > w.t);
  if (!m || (p.place !== 'tavern' && m.v !== 'mend')) return [];
  if (p.place !== 'tavern') return [[80, 'feast', () => travel(w, p, 'tavern')]];
  if (m.v === 'tea') return [[85, 'cheer', () => { const s = seat(w, p, false); return !!s && go(w, p, ...s, { anim: 'sit', dur: 9 }); }]];
  const anim: Anim = m.v === 'tasty' || m.v === 'mend' ? 'talk' : m.v === 'odd' ? pick(w, ['kata', 'lay'] as const) : 'fold';
  return [[85, 'cheer', () => { p.steps.push({ k: 'stay', anim, dur: 6 }); return true; }]];
}
