// 말풍선이 누구에게 하는 말인지, 대화가 어땠는지 화면이 알 수 있다
import { expect, test } from 'vitest';
import { chat } from './live';
import { run } from './testkit';
import { bond, createWorld, say, type Person, type World } from './world';

function two(seed = 1): { w: World; a: Person; b: Person } {
  const w = createWorld(seed);
  const [a, b] = w.people;
  for (const [p, x] of [[a, 12.5], [b, 13.5]] as const) Object.assign(p, { place: 'village', x, z: 10.5, hidden: '', steps: [{ k: 'stay', anim: 'idle', dur: 60 }] });
  return { w, a, b };
}
test('말을 걸면 말풍선에 상대와 분위기가 붙고, 대답도 건 사람을 향한다', () => {
  const { w, a, b } = two();
  chat(w, a, b, 4);
  expect([a.to, a.tone]).toEqual([b.id, 1]);
  for (let i = 0; i < 30 && !b.say; i++) run(w, 0.1);
  expect([b.to, b.tone]).toEqual([a.id, 1]);
});
test('사이가 나쁜 둘의 말은 분위기가 나쁘다', () => {
  const { w, a, b } = two(2);
  bond(w, a.id, b.id, -40);
  chat(w, a, b, 4);
  expect(a.tone).toBe(-1);
});
test('혼잣말에는 상대가 없다', () => {
  const { a, b } = two();
  Object.assign(a, { to: b.id, tone: 1 });
  say(a, '좋은 아침!');
  expect([a.to, a.tone]).toEqual([null, 0]);
});
test('말을 섞어 사이가 바뀌면 대답이 나올 때 화면에 쪽지를 남긴다', () => {
  const { w, a, b } = two(3);
  w.ties = [];
  chat(w, a, b, 4);
  expect(w.ties).toHaveLength(0);
  for (let i = 0; i < 30 && !b.say; i++) run(w, 0.1);
  expect(w.ties).toHaveLength(1);
  expect(w.ties[0]).toMatchObject({ a: a.id, b: b.id });
});
