// 사고 넷: 일마다 언제 벌어지는지, 어디서, 무엇을 고르고, 어떻게 끝나는지. 흐름은 event.ts가 맡는다
import { CROPS, type Crop } from '../data/crops';
import { DRY, EASY, SAY, SLIME } from '../data/events';
import { GATE } from '../data/places';
import { go, seat, travel, walkTo } from './act';
import { KINDS, finish, odds } from './event';
import { crops } from './farm';
import { FOLK, type Npc } from '../data/folk';
import { J, bond, center, hour, log, nameOf, pick, rel, rnd, stat, type Anim, type Person, type World } from './world';

type Want = [score: number, name: string, act: () => boolean];
const say = (w: World, lines: string[], tone: -1 | 0 | 1) => log(w, pick(w, lines), ['me'], tone);

// ── 주점에 술이 떨어졌다 ──
const FETCH = 20; // 이웃 마을에서 사 오는 값
const ROAD = 240; // 다녀오는 시간(분)
// 그날 저녁 주점의 모습. tasty: 맛있는 술, odd: 이상한 술, tea: 차를 마신다, sour: 투덜거린다
function tavern(w: World, v: 'tasty' | 'odd' | 'tea' | 'sour'): void {
  const until = Math.floor(w.t / 1440) * 1440 + 22 * 60;
  w.ev.marks = w.ev.marks.filter((m) => m.k !== 'tavern');
  if (until > w.t && hour(w) >= 9) w.ev.marks.push({ k: 'tavern', until, v });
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
const bait = (w: World): Crop | undefined => crops.find((c) => w.farm.bag[c] > 0);
const friend = (w: World): Npc | undefined => FOLK.filter((id) => rel(w, 'me', id) >= FRIEND).sort((a, b) => rel(w, 'me', b) - rel(w, 'me', a))[0];
const quick = (w: World) => (stat(w, 'dex') > stat(w, 'str') ? 'dex' : 'str');
// 그 뙈기의 작물을 잃고 이틀 동안 파헤쳐져 있다
function dig(w: World, bed: number): void {
  const b = w.farm.beds[bed];
  if (b) b.crop = null;
  w.ev.marks.push({ k: 'dug', until: w.t + DUG, bed });
}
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
  title: (w) => { const c = w.farm.beds[w.ev.on?.bed ?? 0]?.crop; return [SLIME.title, SLIME.more(c ? CROPS[c].name : '')]; },
  choices: SLIME.choices,
  why: (w, c) => (c === 'lure' && !bait(w) ? SLIME.crop : c === 'call' ? (!friend(w) ? SLIME.friend : w.gold < SUPPER ? SLIME.gold : null) : null),
  hint: (w, c) => (c === 'chase' ? EASY[quick(w)] : c === 'lure' ? SLIME.lure : SLIME.call(J(nameOf(friend(w) ?? 'fin'), '이', '가'))),
  pose: (c) => (c === 'chase' ? 'run' : c === 'lure' ? 'kneel' : 'talk'),
  act: (w, c) => {
    const e = SAY.slime.end;
    const bed = w.ev.on?.bed ?? 0;
    if (c === 'chase') {
      const ok = rnd(w) < odds(stat(w, quick(w)));
      if (!ok) dig(w, bed);
      say(w, ok ? e.chase : e.lost, ok ? 1 : -1);
      return;
    }
    if (c === 'lure') { w.farm.bag[bait(w)!]--; say(w, e.lure, 1); return; }
    const id = friend(w)!;
    w.gold -= SUPPER;
    bond(w, 'me', id, 6);
    log(w, pick(w, e.call).replace('{A}', nameOf(id)), ['me', id], 1);
  },
  auto: (w) => { dig(w, w.ev.on?.bed ?? 0); say(w, SAY.slime.end.auto, -1); },
};
// 술이 떨어진 날 저녁(18~22시) 주점에 있는 마을 사람의 몸짓
export function evening(w: World, p: Person): Want[] {
  if (p.id === 'me' || p.place !== 'tavern' || hour(w) < 18) return [];
  const m = w.ev.marks.find((q) => q.k === 'tavern' && q.until > w.t);
  if (!m) return [];
  if (m.v === 'tea') return [[85, 'cheer', () => { const s = seat(w, p, false); return !!s && go(w, p, ...s, { anim: 'sit', dur: 9 }); }]];
  const anim: Anim = m.v === 'tasty' ? 'talk' : m.v === 'odd' ? pick(w, ['kata', 'lay'] as const) : 'fold';
  return [[85, 'cheer', () => { p.steps.push({ k: 'stay', anim, dur: 6 }); return true; }]];
}
