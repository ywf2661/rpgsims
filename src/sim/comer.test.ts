import { expect, test } from 'vitest';
import { FOLK } from '../data/folk';
import { DRAFT, type Hero } from '../data/hero';
import { decode, encode } from '../save';
import { come } from './comer';
import { until, watch } from './testkit';
import { createWorld, homeOf, living, type World } from './world';

const hero: Hero = { ...DRAFT, name: '나린', traits: ['kind', 'talky'], silver: 40 };
const bram = (w: World) => w.people.find((p) => p.id === 'bram');

test('새 사람은 오기 전에는 마을에 없다', () => {
  const w = createWorld(3, hero);
  until(w, 3, 12);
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
