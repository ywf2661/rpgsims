// 기억과 소문: 말과 사건이 이 판에서 실제로 있었던 일에서 나온다
import { expect, test } from 'vitest';
import { FOES } from '../data/foes';
import { FOLK } from '../data/folk';
import { DRAFT } from '../data/hero';
import { decode, encode } from '../save';
import { chat, tick } from './live';
import { KINDS, LINES, note, rumors, tell, type Voice } from './news';
import { reply, until } from './testkit';
import { createWorld, nameOf, pk, rel, type Id, type World } from './world';

// 놔두고 days일까지 살면서 마을 사람들이 한 말
function heard(seed: number, days = 5): Set<string> {
  const w: World = createWorld(seed, { ...DRAFT, name: '나린', traits: ['talky', 'kind'] });
  const said = new Set<string>();
  until(w, 2, 8);
  while (w.day <= days) { tick(w); reply(w); for (const p of w.people) if (p.id !== 'me' && p.say) said.add(p.say); }
  return said;
}
test('두 판을 놔두면 마을 사람들이 하는 말이 서로 다르다', () => {
  const fresh = ([[1, 2], [3, 4], [5, 6], [7, 8]] as const).map(([x, y]) => { const [a, b] = [heard(x), heard(y)]; return [...b].filter((s) => !a.has(s)).length / b.size; }); // 한 쌍만 보면 들쭉날쭉하다
  expect(fresh.reduce((a, b) => a + b) / fresh.length).toBeGreaterThan(0.3);
}, 60_000);

// 둘째 날 낮, 모두 마을에 있다. 아직 아무 일도 기억하지 않는다
function quiet(): World {
  const w = createWorld(1, { ...DRAFT, name: '나린', traits: ['brave', 'kind'] });
  Object.assign(w, { t: 1440 + 600, day: 2, rel: {}, news: [] });
  for (const p of w.people) Object.assign(p, { place: 'village', hidden: '', steps: [] });
  return w;
}
const at = (w: World, id: Id) => w.people.find((p) => p.id === id)!;
// 아는 사람을 정해 두고 적는다
function told(w: World, knows: Id[], ...a: Parameters<typeof note>[]) { const old = w.news.length; for (const x of a) note(...x); for (const n of w.news.slice(old)) n.knows = [...knows]; }

test('모르는 사람에게 요즘 일을 전하고, 들은 사람은 그 일을 안다', () => {
  const w = quiet();
  told(w, ['fin', 'sera'], [w, 'hunt', 'fin', { f: 'bat' }]);
  told(w, ['dorga', 'sera', 'fin'], [w, 'treat', 'fin', { b: 'sera' }]);
  chat(w, at(w, 'dorga'), at(w, 'miren'), 1);
  expect(at(w, 'dorga').say).toBe('핀이 세라 밥값을 냈대');
  expect(w.news.find((n) => n.k === 'treat')!.knows).toContain('miren');
  chat(w, at(w, 'miren'), at(w, 'rowen'), 1);
  expect(at(w, 'miren').say).toBe('핀이 세라 밥값을 냈대요'); // 들은 것을 또 전한다. 말투는 사람마다
});
test('큰일부터 전하고, 그 일을 겪은 사람에게는 전하지 않는다', () => {
  const w = quiet();
  told(w, ['azel', 'me', 'sera'], [w, 'treat', 'fin', { b: 'rowen' }], [w, 'hold', 'me', { b: 'sera' }]);
  chat(w, at(w, 'azel'), at(w, 'dorga'), 1);
  expect([at(w, 'azel').say, at(w, 'dorga').later?.text]).toEqual(['나린 탓에 세라가 다쳤다네', '저런']); // 궂은 소문에는 웃지 않는다
  chat(w, at(w, 'azel'), at(w, 'rowen'), 1);
  expect(at(w, 'azel').say).not.toMatch(/밥값/);
});
test('나에 대한 소문을 들으면 나를 보는 눈이 바뀌고, 셋이 들으면 일지에 소문이 돈다고 적는다', () => {
  const w = quiet();
  told(w, ['me', 'dorga'], [w, 'keep', 'me', { to: ['dorga'] }]);
  for (const id of ['miren', 'sera', 'fin', 'azel'] as const) chat(w, at(w, 'dorga'), at(w, id), 1);
  expect(Math.round(rel(w, 'sera', 'me'))).toBe(-2);
  expect(w.log.filter((l) => l.text === '마을에 내가 번 은화를 다 가졌다는 소문이 돈다.')).toHaveLength(1);
});
test('함께 겪은 일은 그 사람에게 꺼낸다. 고마운 일은 고맙다고, 서운한 일은 서운하다고 한다. 한 번만', () => {
  const w = quiet();
  told(w, ['me', 'dorga', 'sera'], [w, 'soup', 'me', { b: 'dorga' }], [w, 'hold', 'me', { b: 'sera' }]);
  chat(w, at(w, 'dorga'), at(w, 'me'), 1);
  expect([at(w, 'dorga').say, at(w, 'me').later?.text]).toEqual(['그때 스프 고마웠어', '뭘, 별거 아냐']);
  chat(w, at(w, 'sera'), at(w, 'me'), 1);
  expect([at(w, 'sera').say, at(w, 'me').later?.text]).toEqual(['버티라던 거 서운했어요', '미안해']);
  chat(w, at(w, 'dorga'), at(w, 'me'), 1);
  expect(at(w, 'dorga').say).not.toBe('그때 스프 고마웠어');
});
test('사이가 나쁘면 서운한 일만 꺼낸다', () => {
  const w = quiet();
  told(w, ['me', 'azel'], [w, 'gift', 'me', { b: 'azel' }], [w, 'keep', 'me', { to: ['azel'] }]);
  w.rel[pk('me', 'azel')] = -30;
  chat(w, at(w, 'azel'), at(w, 'me'), 1);
  expect(at(w, 'azel').say).toBe('은화 일은 좀 서운하네');
});
test('소문과 꺼내는 말은 모두 14자에 든다. 마을 사람끼리의 일은 늘 전할 말이 있다', () => {
  const names = [...FOLK.map(nameOf), '나린', '가온솔'];
  const folk = FOLK.map(nameOf);
  const theirs = ['snap', 'treat', 'hunt', 'fell', 'soup', 'quit', 'join', 'close', 'cold', 'bought', 'slew', 'lost', 'mend', 'help', 'brawl', 'sorry', 'shun', 'calm']; // 마을 사람이 하는 일
  for (const k of KINDS) for (const v of ['ban', 'yo', 'old'] as Voice[]) for (const A of names) for (const B of names) for (const F of Object.values(FOES).map((f) => f.name)) {
    if (A === B) continue;
    const s = tell(k, { A, B, F, h: A.length + B.length }, v);
    if (s) expect(s.length, s).toBeLessThanOrEqual(14);
    if (theirs.includes(k) && folk.includes(A) && folk.includes(B)) expect(s, `${k} ${v} ${A} ${B} ${F}`).not.toBeNull();
  }
  const { THANKS, GRUDGE, WELCOME, SORRY, speakAs } = LINES;
  for (const s of [...Object.values(THANKS), ...Object.values(GRUDGE)]) for (const v of ['ban', 'yo', 'old'] as Voice[]) expect(speakAs(s, v).length).toBeLessThanOrEqual(14);
  for (const s of [...Object.values(WELCOME), ...Object.values(SORRY), ...Object.values(LINES.SAD), ...Object.values(LINES.ENVY), ...Object.values(LINES.PRAISE), ...Object.values(LINES.BOAST).flatMap(Object.values)]) expect(s.length, s).toBeLessThanOrEqual(14);
});
test('기억은 저장된다', () => {
  const w = quiet();
  told(w, ['me', 'dorga'], [w, 'boss', 'me', { f: 'dragon' }], [w, 'side', 'me', { b: 'dorga', c: 'sera', to: ['sera'] }]);
  expect(decode(encode(w))!.news).toEqual(w.news);
});
test('내가 들은 요즘 소문을 볼 수 있다. 내가 겪은 일은 빼고', () => {
  const w = quiet();
  told(w, ['me', 'fin'], [w, 'treat', 'fin', { b: 'sera' }], [w, 'gift', 'me', { b: 'fin' }], [w, 'close', 'dorga', { b: 'miren' }]);
  told(w, ['fin'], [w, 'fell', 'azel']);
  expect(rumors(w)).toEqual(['도르가랑 미렌이 친해졌대', '핀이 세라 밥값을 냈대']);
});
