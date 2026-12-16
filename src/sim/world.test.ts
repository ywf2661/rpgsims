import { expect, test } from 'vitest';
import { DRAFT } from '../data/hero';
import { J, bare, bond, clock, createWorld, level, log, me, names, person, pk, rel, type Id } from './world';

test('조사는 받침에 맞춘다', () => {
  expect(J('핀', '이', '가')).toBe('핀이');
  expect(J('세라', '이', '가')).toBe('세라가');
  expect(J('핀, 세라', '을', '를')).toBe('핀, 세라를');
});
test('나와 한글이 아닌 이름의 조사', () => {
  expect(J('나', '이', '가')).toBe('내가');
  expect(J('핀과 나', '이', '가')).toBe('핀과 내가');
  expect(J('나', '은', '는')).toBe('나는');
  expect(J('하나', '이', '가')).toBe('하나가');
  expect(J('Bob', '이', '가')).toBe('Bob이(가)');
});
test('이름을 자연스럽게 잇는다', () => {
  const at = (id: Id) => person(id, 'village', [1, 8]);
  expect(names([at('fin')])).toBe('핀');
  expect(names([at('fin'), at('sera')])).toBe('핀과 세라');
  expect(names([at('sera'), at('me')])).toBe('세라와 나');
  expect(names([at('fin'), at('sera'), at('rowen')])).toBe('핀, 세라, 로웬');
});
test('사이 다섯 단계의 경계', () => {
  expect([-46, -45, -13, -12, 24, 25, 59, 60].map(level)).toEqual(['앙숙', '서먹한 사이', '서먹한 사이', '아는 사이', '아는 사이', '친구', '친구', '단짝']);
});
test('사이는 ±100을 넘지 않고, 단계가 바뀌면 일지에 남는다', () => {
  const w = bare();
  bond(w, 'fin', 'sera', 30);
  expect(w.log[0].text).toBe('핀과 세라가 친구가 됐다.');
  bond(w, 'me', 'fin', -20);
  expect(w.log[0].text).toBe('나와 핀이 서먹한 사이가 됐다.');
  bond(w, 'fin', 'sera', 500);
  expect(rel(w, 'sera', 'fin')).toBe(100);
});
test('사이가 좋아질 때와 나빠질 때, 같은 이름의 사이라도 다르게 적는다', () => {
  const said = (from: number, d: number) => { const w = createWorld(1); w.rel[pk('fin', 'sera')] = from; bond(w, 'fin', 'sera', d); return w.log[0]?.text; };
  expect(said(20, 10)).toBe('핀과 세라가 친구가 됐다.');
  expect(said(62, -10)).toBe('핀과 세라 사이가 예전만 못하다.');
  expect(said(30, -10)).toBe('핀과 세라 사이가 예전만 못하다.');
  expect(said(-10, -10)).toBe('핀과 세라가 서먹한 사이가 됐다.');
  expect(said(-50, 10)).toBe('핀과 세라 사이의 앙금이 좀 풀렸다.');
  expect(said(-15, 10)).toBe('핀과 세라 사이의 서먹함이 좀 풀렸다.');
});
test('시각은 사람이 말하는 대로 적는다', () => {
  const w = bare();
  const at = (h: number, m = 0) => { w.t = h * 60 + m; return clock(w); };
  expect([at(0, 10), at(3), at(7), at(11), at(12), at(15), at(17, 20), at(19), at(22)]).toEqual(['밤 12시 10분', '새벽 3시', '아침 7시', '오전 11시', '낮 12시', '오후 3시', '오후 5시 20분', '저녁 7시', '밤 10시']);
});
test('못 본 일은 아는 사람 일만, 들은 말로 적는다', () => {
  const w = createWorld(1, { ...DRAFT, name: '나린', traits: ['easy', 'kind'] });
  const n = w.log.length;
  for (const p of w.people) p.place = p.id === 'me' ? 'home' : 'tavern';
  log(w, '세라가 핀의 밥값을 냈다.', ['sera', 'fin'], 1);
  expect(w.log).toHaveLength(n); // 둘 다 아직 모르는 사람
  w.rel[pk('me', 'fin')] = 3;
  log(w, '세라가 핀의 밥값을 냈다.', ['sera', 'fin'], 1);
  expect(w.log[0].text).toBe('세라가 핀의 밥값을 냈다고 한다.');
  me(w)!.place = 'tavern';
  log(w, '핀이 모험에서 돌아왔다.', ['fin']);
  expect(w.log[0].text).toBe('핀이 모험에서 돌아왔다.');
});
