import { expect, test } from 'vitest';
import { FOLK } from '../data/folk';
import { DRAFT, type Hero } from '../data/hero';
import { decode, encode } from '../save';
import { come } from './comer';
import { choose } from './den';
import { tick } from './live';
import { scenes } from './scene';
import { until, watch } from './testkit';
import { GATE } from '../data/places';
import { createWorld, homeOf, hour, living, me, pk, type World } from './world';

const hero: Hero = { ...DRAFT, name: '나린', traits: ['kind', 'talky'], silver: 40 };
const bram = (w: World) => w.people.find((p) => p.id === 'bram');

test('새 사람은 오기 전에는 마을에 없다', () => {
  const w = createWorld(3, hero);
  until(w, 3, 8.9);
  expect(bram(w)).toBeUndefined();
  expect(living(w)).toEqual(FOLK);
});

test('오면 마을 사람이 되고, 밤에는 주점 다락방에 들어갔다가 아침에 나온다', () => {
  const w = createWorld(3, hero);
  until(w, 2, 12);
  come(w, 'bram');
  expect(bram(w)).toMatchObject({ place: 'village', hidden: '' });
  expect(living(w)).toEqual([...FOLK, 'bram']);
  expect(w.came.bram).toBe(2);
  until(w, 3, 2);
  const b = bram(w)!;
  expect(b.hidden).toBe('home');
  expect([Math.floor(b.x), Math.floor(b.z)]).toEqual(homeOf('bram'));
  until(w, 3, 11);
  expect(bram(w)!.hidden).toBe('');
});

test('새 사람이 살아도 다들 멈추지 않고 굶지 않는다', () => {
  const w = createWorld(5, hero);
  until(w, 2, 10);
  come(w, 'bram');
  const { low, stuck } = watch(w, 8);
  expect(low).toBeLessThan(0.05);
  expect(stuck).toBeLessThan(60);
});

test('저장하고 열어도 새 사람이 그대로 있다', () => {
  const w = createWorld(3, hero);
  until(w, 2, 12);
  come(w, 'bram');
  until(w, 2, 15);
  const v = decode(encode(w))!;
  expect(v).not.toBeNull();
  expect(v.came).toEqual({ bram: 2 });
  expect(bram(v)).toMatchObject({ place: bram(w)!.place });
  expect(living(v)).toEqual([...FOLK, 'bram']);
});

test('새 사람이 없던 저장도 열리고, 오지 않은 사람이 저장에 있으면 열지 않는다', () => {
  const w = createWorld(3, hero);
  until(w, 2, 12);
  const old = JSON.parse(encode(w));
  delete old.came;
  expect(decode(JSON.stringify(old))).not.toBeNull();
  come(w, 'bram');
  const bad = JSON.parse(encode(w));
  delete bad.came;
  expect(decode(JSON.stringify(bad))).toBeNull();
  const gone = JSON.parse(encode(w));
  gone.people = gone.people.filter((p: { id: string }) => p.id !== 'bram');
  expect(decode(JSON.stringify(gone))).toBeNull();
});

// 새 사람이 나타날 때까지 돌린다. 묻는 것에는 답하지 않는다
const wait = (w: World) => { while (!bram(w) && w.day < 9) { tick(w); w.ask = null; } return bram(w)!; };

test('사흘째 낮에 마을 어귀로 걸어 들어와 자기소개를 하고, 일지와 알림에 남는다', () => {
  const w = createWorld(3, hero);
  const b = wait(w);
  expect(w.day).toBe(3);
  expect(hour(w)).toBeGreaterThanOrEqual(9);
  expect(hour(w)).toBeLessThan(18);
  expect(Math.hypot(b.x - GATE[0] - 0.5, b.z - GATE[1] - 0.5)).toBeLessThan(1);
  expect(w.log[0].text).toBe('떠돌던 대장장이 브람이 마을에 왔다.');
  expect(w.note).toBe('떠돌던 대장장이 브람이 마을에 왔어요!');
  let said = false;
  for (let i = 0; i < 600 && !said; i++) { tick(w); if (w.ask) w.ask = null; said = b.say === '브람이다. 쇠를 다룬다'; }
  expect(said).toBe(true);
  expect(b.x).toBeLessThan(GATE[0] - 3); // 광장 쪽으로 걸어왔다
});

test('그날 사고가 났으면 오지 않고 다음 날 온다', () => {
  const w = createWorld(3, hero);
  until(w, 3, 1);
  w.ev.last.fire = w.t;
  wait(w);
  expect(w.day).toBe(4);
});

test('가까이 가면 어떻게 맞을지 묻고, 고른 대로 사이가 오른다. 한 번만 묻는다', () => {
  for (const [c, d] of [['warm', 8], ['tour', 12], ['nod', 2]] as const) {
    const w = createWorld(3, hero);
    const b = wait(w);
    const m = me(w)!;
    Object.assign(m, { place: b.place, x: b.x + 1, z: b.z, steps: [] });
    for (let i = 0; i < 300 && (w.ask as string) !== 'welcome'; i++) { tick(w); if (w.ask && (w.ask as string) !== 'welcome') w.ask = null; }
    expect(w.ask as string).toBe('welcome');
    const [r, t] = [w.rel[pk('me', 'bram')] ?? 0, w.t];
    choose(w, c);
    expect((w.rel[pk('me', 'bram')] ?? 0) - r).toBeCloseTo(d, 0);
    if (c === 'tour') expect(w.t - t).toBe(30);
    for (let i = 0; i < 300; i++) { tick(w); expect(w.ask as string).not.toBe('welcome'); w.ask = null; }
  }
});

test('새 사람이 온 날 이웃은 그 이야기를 하고, 온 사람은 하지 않는다', () => {
  const w = createWorld(3, hero);
  const b = wait(w);
  const dorga = w.people.find((p) => p.id === 'dorga')!;
  expect(scenes(w, dorga, me(w)!)).toContain('came');
  expect(scenes(w, b, dorga)).not.toContain('came');
});
