// 바람: 마을 사람마다 원하는 것 하나를 품고 며칠에 걸쳐 스스로 좇는다. 이루면 소식이 된다
import { expect, test } from 'vitest';
import type { Npc } from '../data/folk';
import { DRAFT } from '../data/hero';
import { decode, encode } from '../save';
import { stop } from './act';
import { chat } from './live';
import { order } from './orders';
import { reply, run, until } from './testkit';
import { COST, mind, type Wish } from './wish';
import { createWorld, mate, me, pk, rel, type Id, type World } from './world';

const fresh = (seed = 1) => createWorld(seed, { ...DRAFT, name: '나린', traits: ['quiet', 'easy'], silver: 100 });
const at = (w: World, id: Id) => w.people.find((p) => p.id === id)!;
const give = (w: World, id: Npc, wish: Wish) => { w.wish[id] = wish; };
// 정해 둔 때까지 놔둔다(묻는 것에는 알아서 답한다)
const until2 = (w: World, cond: () => boolean, days = 3) => { const end = w.day + days; while (!cond() && w.day < end) { run(w, 0.1); reply(w); } };

test('아침이 되면 마을 사람마다 바람이 하나씩 생긴다. 욕심이 많으면 무기를, 용감하면 대왕슬라임을 바란다', () => {
  const ks: Record<string, string[]> = { fin: [], dorga: [] };
  for (let s = 1; s <= 40; s++) {
    const w = fresh(s);
    until(w, 2, 10);
    for (const id of ['dorga', 'miren', 'sera', 'fin', 'azel', 'rowen'] as Npc[]) expect(w.wish[id], `${s} ${id}`).toBeDefined();
    ks.fin.push(w.wish.fin!.k);
    ks.dorga.push(w.wish.dorga!.k);
  }
  expect(ks.fin.filter((k) => k === 'buy').length).toBeGreaterThanOrEqual(20);
  expect(ks.dorga.filter((k) => k === 'slay').length).toBeGreaterThanOrEqual(20);
});
test('밤새 집에 못 들어간 사람도 일어날 때가 되면 바람이 생긴다', () => {
  const w = fresh(1);
  until(w, 2, 6.9);
  const r = at(w, 'rowen');
  Object.assign(r, { hidden: '', place: 'village', x: 12.5, z: 10.5, steps: [{ k: 'stay', anim: 'talk', dur: 600 }] });
  delete w.wish.rowen;
  run(w, 20);
  expect(r.hidden).toBe('');
  expect(w.wish.rowen).toBeDefined();
});
test('누르면 속마음이 보인다', () => {
  const w = fresh();
  give(w, 'fin', { k: 'buy', n: 12, day: 1 });
  give(w, 'sera', { k: 'friend', to: 'rowen', n: 0, day: 1 });
  give(w, 'azel', { k: 'mend', to: 'me', n: 0, day: 1 });
  give(w, 'dorga', { k: 'slay', n: 0, day: 1 });
  expect([mind(w, 'fin'), mind(w, 'sera'), mind(w, 'azel'), mind(w, 'dorga')]).toEqual([
    `새 무기를 사려고 은화를 모은다(12/${COST}닢)`, '로웬과 친해지고 싶어 한다', '나와 화해하고 싶어 한다', '대왕슬라임을 혼자 잡고 싶어 한다']);
});
test('무기를 바라면 일거리를 해서 은화를 모으고, 다 모으면 시장에서 산다', () => {
  const w = fresh();
  until(w, 2, 7.5);
  w.hurt = 1e6; // 나는 마을에 있다
  give(w, 'fin', { k: 'buy', n: 0, day: 2 });
  until2(w, () => !w.wish.fin || w.wish.fin.k !== 'buy', 4);
  expect(mate(w, 'fin').weapon).toBe(1);
  expect(w.log.map((l) => l.text)).toContain('핀이 모은 은화로 새 무기를 샀다.');
  expect(w.news.some((n) => n.k === 'bought' && n.a === 'fin')).toBe(true);
});
test('무기를 바라는 사람에게 선물하면 은화가 빨리 모이고, 사고 나면 고마워한다', () => {
  const w = fresh();
  until(w, 2, 12);
  const m = me(w)!;
  const q = at(w, 'fin');
  stop(w, m);
  stop(w, q);
  Object.assign(m, { place: 'village', x: 12.5, z: 10.5 });
  Object.assign(q, { place: 'village', x: 15.5, z: 10.5, hidden: '', steps: [{ k: 'stay', anim: 'idle', dur: 60 }] });
  give(w, 'fin', { k: 'buy', n: COST - 5, day: 2 });
  order(w, { k: 'deal', to: 'fin', d: 'gift' });
  run(w, 12);
  expect(w.wish.fin?.n ?? COST).toBeGreaterThanOrEqual(COST);
  until2(w, () => mate(w, 'fin').weapon === 1, 1);
  expect(w.news.some((n) => n.k === 'help' && n.a === 'me' && n.b === 'fin')).toBe(true);
  Object.assign(q, { place: m.place, x: m.x + 1, z: m.z, steps: [] });
  chat(w, q, m, 1);
  expect(q.say).toBe('도와줘서 고마웠어');
});
test('산 사람은 모르는 사람에게 자랑하고, 욕심 많거나 욱하는 사람은 샘을 낸다', () => {
  const w = fresh();
  until(w, 2, 12);
  Object.assign(w, { news: [], rel: {} });
  w.news.push({ day: w.day, k: 'bought', a: 'fin', to: [], knows: ['fin'], said: [] });
  chat(w, at(w, 'fin'), at(w, 'dorga'), 1);
  expect([at(w, 'fin').say, at(w, 'dorga').later?.text]).toEqual(['나 새 무기 샀어', '쳇, 부럽네']);
  chat(w, at(w, 'fin'), at(w, 'rowen'), 1);
  expect([at(w, 'fin').say, at(w, 'rowen').later?.text]).toEqual(['나 새 무기 샀어', '와, 대단해요']);
});
test('대왕슬라임을 바라면 혼자 덤빈다. 이기면 소문이 나고, 지면 다쳐서 이튿날 저녁까지 쉰다', () => {
  let [won, lost] = [0, 0];
  for (let s = 1; s <= 30; s++) {
    const w = fresh(s);
    until(w, 2, 8);
    w.hurt = 1e6;
    give(w, 'dorga', { k: 'slay', n: 0, day: 2 });
    until2(w, () => (w.wish.dorga?.tried ?? 0) >= w.day || !w.wish.dorga, 1);
    if (w.news.some((n) => n.k === 'slew' && n.a === 'dorga')) { won++; expect(w.wish.dorga?.k).not.toBe('slay'); }
    if (w.news.some((n) => n.k === 'lost' && n.a === 'dorga')) {
      lost++;
      expect(mate(w, 'dorga').hurt, `${s}`).toBeGreaterThan(w.t);
      run(w, 5);
      expect(at(w, 'dorga').hidden).toBe('home');
    }
  }
  expect(won).toBeGreaterThan(0);
  expect(lost).toBeGreaterThan(won);
});
test('누구와 친해지길 바라면 그 사람을 찾아가 말을 걸고, 친구가 되면 이룬다', () => {
  const w = fresh();
  until(w, 2, 8);
  w.hurt = 1e6;
  w.rel[pk('sera', 'rowen')] = 5;
  w.rel[pk('me', 'sera')] ??= 0; // 아는 사람의 일이어야 들은 소식도 일지에 남는다
  give(w, 'sera', { k: 'friend', to: 'rowen', n: 0, day: 2 });
  until2(w, () => !w.wish.sera || w.wish.sera.k !== 'friend', 4);
  expect(rel(w, 'sera', 'rowen')).toBeGreaterThanOrEqual(25);
  expect(w.log.map((l) => l.text)).toContainEqual(expect.stringMatching(/^세라가 바라던 대로 로웬과 친해졌다(고 한다)?\.$/)); // 본 일과 들은 일
});
test('사이 나쁜 사람과 화해하길 바라면 먼저 다가가고, 사이가 0을 넘으면 화해한다', () => {
  const w = fresh();
  until(w, 2, 8);
  w.hurt = 1e6;
  w.rel[pk('fin', 'sera')] = -20;
  give(w, 'fin', { k: 'mend', to: 'sera', n: 0, day: 2 });
  until2(w, () => !w.wish.fin || w.wish.fin.k !== 'mend', 4);
  expect(rel(w, 'fin', 'sera')).toBeGreaterThanOrEqual(0);
  expect(w.news.some((n) => n.k === 'mend' && n.a === 'fin' && n.b === 'sera')).toBe(true);
});
test('바람은 저장된다', () => {
  const w = fresh();
  until(w, 2, 10);
  const back = decode(encode(w))!;
  expect([back.wish, back.wished]).toEqual([w.wish, w.wished]);
});
test('서로 같은 사람을 바랐으면 한 번에 이루고 일지에도 한 줄만 남는다', () => {
  const w = fresh();
  until(w, 2, 8);
  give(w, 'fin', { k: 'mend', to: 'rowen', n: 0, day: 2 });
  give(w, 'rowen', { k: 'mend', to: 'fin', n: 0, day: 2 });
  give(w, 'sera', { k: 'friend', to: 'miren', n: 0, day: 2 });
  give(w, 'miren', { k: 'friend', to: 'sera', n: 0, day: 2 });
  w.rel[pk('fin', 'rowen')] = 1;
  w.rel[pk('sera', 'miren')] = 30;
  for (const id of ['fin', 'rowen', 'sera', 'miren'] as Npc[]) w.rel[pk('me', id)] = 1; // 아는 사람의 일만 일지에 남는다
  run(w, 0.1);
  const lines = w.log.map((l) => l.text.replace('다고 한다.', '다.'));
  expect(lines.filter((s) => s.includes('화해했다'))).toEqual(['핀과 로웬이 화해했다.']);
  expect(lines.filter((s) => s.includes('바라던 대로'))).toEqual(['미렌과 세라가 바라던 대로 친해졌다.']);
  expect([w.wish.fin, w.wish.rowen, w.wish.sera, w.wish.miren]).toEqual([undefined, undefined, undefined, undefined]);
  expect(w.news.filter((n) => n.k === 'mend').length).toBe(1);
});
