// 상황 대사: 때, 곳, 마을과 사람에게 생긴 일에 따라서만 나오는 말
import { expect, test } from 'vitest';
import { ALL, FOLK, VOICE, type Npc } from '../data/folk';
import { DRAFT } from '../data/hero';
import { ASK, CUE, DEAL, ERRAND, GRUMBLE, HOPE, QUIT, RAISE, REACT, RUN, SOUP, SULK, TALK } from '../data/lines';
import { FRIEND_REPLY, SCENE, SCENES, TRAIT_SCENE } from '../data/scenes';
import { travel } from './act';
import { FADE } from './event';
import { NEED, add, growTown, raise } from './town';
import { alone, reply, run } from './testkit';
import { opener } from './live';
import { LINES } from './news';
import { bond, createWorld, me, pk, type World } from './world';

const MAX = 14;
const VOICES = ['ban', 'yo', 'old'] as const;
const all = () => SCENES.flatMap((s) => [...VOICES.flatMap((v) => SCENE[s][v]), ...Object.values(TRAIT_SCENE[s] ?? {}).flatMap((t) => Object.values(t))]);

test('상황마다 말투마다 두 줄 이상이고, 14자 이하이고, 모두 다르고, 묻거나 시키지 않는다', () => {
  for (const s of SCENES) for (const v of VOICES) expect(SCENE[s][v].length, `${s} ${v}`).toBeGreaterThanOrEqual(2);
  for (const t of Object.values(TRAIT_SCENE)) for (const by of Object.values(t)) expect(Object.keys(by).sort()).toEqual(['ban', 'old', 'yo']);
  const lines = all();
  expect(new Set(lines).size).toBe(lines.length);
  for (const s of lines) { expect(s.length, s).toBeLessThanOrEqual(MAX); expect(s, s).not.toMatch(/\?$|세요$|봐요$|게나$|같이 가요$|[^제]가 할게|말해$|보내$/); }
});
test('상황 대사는 다른 대사와 겹치지 않는다', () => {
  const old = new Set([...ALL.flatMap((id) => [...TALK[id].good, ...TALK[id].bad, ...Object.values(CUE[id]).flat(), ...Object.values(DEAL[id]), ...Object.values(REACT[id].talk).flat(), RUN[id], SOUP[id], SULK[id], QUIT[id], GRUMBLE[id], HOPE[id], RAISE[id]]), ...Object.values(ASK), ...Object.values(ERRAND)]);
  for (const s of all()) expect(old.has(s), s).toBe(false);
});

// h시에 a가 b에게 거는 말
function at(h: number, seed = 1): World {
  const w = createWorld(seed, { ...DRAFT, name: '나린', traits: ['brave', 'kind'] });
  Object.assign(w, { day: 3, t: 2 * 1440 + h * 60 });
  for (const p of w.people) Object.assign(p, { place: 'village', food: 90, sleep: 90 });
  for (const p of w.people) for (const k of ['spring', 'rain']) w.days[`said:${p.id}:${k}`] = 3; // 계절과 날씨 말은 하루 내내 맞으니 오늘은 한 것으로 친다(season.test.ts, weather.test.ts에서 본다)
  return w;
}
const who = (w: World, id: Npc | 'me') => w.people.find((p) => p.id === id)!;
const line = (w: World, a: Npc, b: Npc | 'me', bad = false) => opener(w, who(w, a), who(w, b), bad);
const of = (s: keyof typeof SCENE, id: Npc) => [...SCENE[s][VOICE[id]], ...Object.values(TRAIT_SCENE[s] ?? {}).map((t) => t[VOICE[id]])];

// 시드 1~n에서 a가 b에게 하는 첫마디가 그 상황의 말인 비율. 아니면 자기 말이어야 한다
function share(k: keyof typeof SCENE, a: Npc, n: number, set: (w: World) => void): number {
  let hit = 0;
  for (let s = 1; s <= n; s++) {
    const w = at(13, s);
    set(w);
    const t = line(w, a, 'me').text;
    if (of(k, a).includes(t)) hit++;
    else expect(TALK[a].good, t).toContain(t);
  }
  return hit / n;
}
test('흔한 상황(곳, 때, 몸)은 셋에 하나꼴로만 끼어든다. 자기 말이 먼저다', () => {
  for (const [k, a, set] of [
    ['morning', 'dorga', (w: World) => { w.t = 2 * 1440 + 8 * 60; }],
    ['field', 'azel', (w: World) => { who(w, 'azel').place = 'farm'; }],
    ['hungry', 'fin', (w: World) => { who(w, 'fin').food = 20; }],
  ] as const) {
    const r = share(k, a, 80, set);
    expect(r, k).toBeGreaterThan(0.2);
    expect(r, k).toBeLessThan(0.5);
  }
});
test('흔한 상황은 하루 한 번만 굴린다. 여러 번 말을 섞어도 셋에 하나꼴이다', () => {
  let n = 0;
  for (let s = 1; s <= 60; s++) {
    const w = at(13, s);
    who(w, 'azel').place = 'farm';
    if (Array.from({ length: 8 }, () => line(w, 'azel', 'me').text).some((t) => of('field', 'azel').includes(t))) n++;
  }
  expect(n / 60).toBeLessThan(0.5);
});
test('같은 사람이 같은 상황의 말은 하루에 한 번이다', () => {
  const w = at(13);
  w.ev.last.dry = w.t - 60;
  expect(of('dry', 'dorga')).toContain(line(w, 'dorga', 'fin').text);
  expect(of('dry', 'dorga')).not.toContain(line(w, 'dorga', 'fin').text);
  expect(of('dry', 'miren')).toContain(line(w, 'miren', 'fin').text); // 사람마다 따로 센다
  Object.assign(w, { day: 4, t: w.t + 1440 });
  w.ev.last.dry = w.t - 60;
  expect(of('dry', 'dorga')).toContain(line(w, 'dorga', 'fin').text); // 다음 날 다시
});
test('한낮의 마을에서 배부르고 개운하면 상황 말이 없다', () => {
  const w = at(13);
  for (const id of FOLK) expect(TALK[id].good).toContain(line(w, id, 'me').text);
});
test('사고가 난 날은 사고 말이 아침 말보다 먼저이고, 대답은 안타까워하는 말이다', () => {
  const w = at(9);
  w.ev.last.fire = 2 * 1440 + 8.5 * 60;
  const o = line(w, 'sera', 'fin');
  expect(of('fire', 'sera')).toContain(o.text);
  expect(o.reply).toBe(LINES.SAD.ban);
  expect(of('fire', 'sera')).not.toContain(line(w, 'sera', 'fin').text);
  w.ev.last.fire = 1 * 1440 + 10 * 60; // 어제 일은 아니다
  expect(of('fire', 'azel')).not.toContain(line(w, 'azel', 'fin').text);
});
test('욕심 많은 사람은 불이 난 날 돈 걱정도 한다', () => {
  const seen = new Set<string>();
  for (let s = 1; s <= 40; s++) { const w = at(13, s); w.ev.last.fire = w.t - 60; seen.add(line(w, 'fin', 'dorga').text); }
  expect(seen).toContain(TRAIT_SCENE.fire!.greedy!.ban);
  expect([...seen].every((s) => of('fire', 'fin').includes(s))).toBe(true);
});
test('사이가 나쁘면 상황 말을 하지 않는다', () => {
  const w = at(8);
  w.rel[pk('dorga', 'fin')] = -50;
  expect(TALK.dorga.bad).toContain(line(w, 'dorga', 'fin', true).text);
});
test('내가 다쳐 누워 있으면 이웃끼리 걱정하고, 나에게는 그 말을 하지 않는다', () => {
  const w = at(13);
  w.hurt = 1;
  expect(of('hurt', 'rowen')).not.toContain(line(w, 'rowen', 'me').text);
  const o = line(w, 'rowen', 'sera');
  expect(of('hurt', 'rowen')).toContain(o.text);
  expect(o.reply).toBe(LINES.SAD.yo);
});

// ── 그날 생긴 일 ──
test('나와 친구가 된 날, 그 사람은 나에게 친구 말을 하고 내 대답은 「나도 그래」다. 남에게는 안 한다', () => {
  const w = at(13);
  w.rel[pk('me', 'sera')] = 20;
  bond(w, 'me', 'sera', 8);
  expect(of('friend', 'sera')).not.toContain(line(w, 'sera', 'dorga').text);
  const o = line(w, 'sera', 'me');
  expect(of('friend', 'sera')).toContain(o.text);
  expect(o.reply).toBe(FRIEND_REPLY);
  const v = at(13);
  v.rel[pk('me', 'sera')] = 30;
  bond(v, 'me', 'sera', 5); // 이미 친구였다
  expect(of('friend', 'sera')).not.toContain(line(v, 'sera', 'me').text);
});
test('마을이 커진 날', () => {
  const w = at(13);
  add(w, NEED[0]);
  expect(of('grew', 'miren')).toContain(line(w, 'miren', 'me').text);
});
test('새 건물이 문을 연 날', () => {
  const w = at(13);
  Object.assign(w.town, { stage: 1, built: [{ k: 'bakery', at: w.t - 3 * 1440, open: false }] });
  raise(w);
  growTown(w);
  expect(w.town.built[0].open).toBe(true);
  expect(of('built', 'azel')).toContain(line(w, 'azel', 'me').text);
});
test('그을린 건물을 다 고친 날', () => {
  const w = at(13);
  Object.assign(w.town, { stage: 1, built: [{ k: 'bakery', at: 0, open: true }] });
  raise(w);
  FADE.burnt!(w, { k: 'burnt', until: w.t, lot: 0 });
  expect(of('fixed', 'dorga')).toContain(line(w, 'dorga', 'me').text);
});
test('던전에서 돌아온 날, 함께 싸운 동료는 던전 이야기를 한다', () => {
  const w = at(13);
  const m = me(w)!;
  Object.assign(w, { party: ['sera', 'fin'], went: ['sera'], delve: true });
  Object.assign(m, { place: 'meadow', x: 5.5, z: 10.5 });
  alone(w);
  w.foes = [];
  w.ev.next = 1e8;
  travel(w, m, 'village');
  for (let n = 0; n < 3000 && m.place !== 'village'; n++) { run(w, 0.1); reply(w); }
  expect(m.place).toBe('village');
  w.t = (w.day - 1) * 1440 + 13 * 60; // 한낮으로 돌려 다른 상황을 빼고 본다
  for (const p of w.people) Object.assign(p, { place: 'village', food: 90, sleep: 90 });
  expect(of('delve', 'sera')).toContain(line(w, 'sera', 'dorga').text);
  expect(of('delve', 'fin')).not.toContain(line(w, 'fin', 'dorga').text);
});
