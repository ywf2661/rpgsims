import { expect, test } from 'vitest';
import { J, bare, bond, level, names, person, rel, type Id } from './world';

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
