// 돌아오기(설계: 오고 가는 사람 8절)
import { expect, test } from 'vitest';
import { ALL, CAST, COMERS, FOLK, type Npc } from '../data/folk';
import { DRAFT, type Hero } from '../data/hero';
import { CALL, TALE } from '../data/depart';
import { decode, encode } from '../save';
import { arrive, come, newly, room } from './comer';
import { backLine, comeBack } from './depart';
import { tick } from './live';
import { opener } from './live';
import { alone, reply, settled } from './testkit';
import { J, createWorld, living, me, ownerOf, pk, type World } from './world';
import { NESTS } from '../data/places';

const hero: Hero = { ...DRAFT, name: '나린', traits: ['kind', 'talky'], silver: 40 };
const DAY = 1440;
const who = (w: World, id: string) => w.people.find((p) => p.id === id);
const at = (w: World, day: number, h = 10) => { w.day = day; w.t = (day - 1) * DAY + h * 60; };
const town = (seed = 1) => { const w = alone(createWorld(seed, hero)); w.ev.next = 1e8; return w; };
// 떠나는 사람이 어귀로 걸어가 사라질 때까지 돌린다
function away(w: World, id: Npc, day: number) {
  w.leave[id] = { day: day - 3, why: 'call' };
  at(w, day, 7);
  for (let i = 0; i < 20000 && (!w.gone[id] || who(w, id)); i++) { tick(w); reply(w); }
  expect(w.gone[id]).toBeDefined();
}

test('원래 여섯은 늘 스무 날에서 마흔 날 뒤에 돌아올 날이 있고, 새 사람은 셋에 하나쯤 열흘에서 서른 날 뒤다', () => {
  let some = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const w = settled(town(seed));
    away(w, 'sera', 12);
    const b = w.gone.sera!.back!;
    expect(b - 12).toBeGreaterThanOrEqual(20);
    expect(b - 12).toBeLessThanOrEqual(40);
    away(w, 'bram', 14);
    const c = w.gone.bram!.back;
    if (c === undefined) continue;
    some++;
    expect(c - 14).toBeGreaterThanOrEqual(10);
    expect(c - 14).toBeLessThanOrEqual(30);
  }
  expect(some).toBeGreaterThan(4);
  expect(some).toBeLessThan(18);
});
test('새 사람이 떠나면 자리가 나서 다음 새 사람이 올 수 있다', () => {
  const w = settled(town(2));
  expect(room(w)).toBe(1);
  w.gone.bram = { day: 5, why: 'call' };
  w.people = w.people.filter((p) => p.id !== 'bram');
  at(w, 30, 11);
  arrive(w);
  expect(Object.keys(w.came).length).toBe(2);
});
test('돌아올 날이 되면 낮에 마을 어귀에서 걸어 들어오고, 알림과 일지가 남는다', () => {
  const w = settled(town(3));
  away(w, 'sera', 12);
  w.gone.sera!.back = 40;
  at(w, 39, 11);
  comeBack(w);
  expect(w.gone.sera).toBeDefined();
  at(w, 40, 7);
  comeBack(w);
  expect(w.gone.sera).toBeDefined(); // 아침 9시 전
  at(w, 40, 10);
  comeBack(w);
  expect(w.gone.sera).toBeUndefined();
  const p = who(w, 'sera')!;
  expect(p.place).toBe('village');
  expect(p.x).toBeGreaterThan(37);
  expect(living(w)).toContain('sera');
  expect(w.log[0].text).toBe('고향 숲에 다녀오러 떠났던 세라가 돌아왔다.');
  expect(newly(w, 'sera')).toBe('오늘 마을에 돌아왔어요.');
  at(w, 41); expect(newly(w, 'sera')).toBe('돌아온 지 이틀째예요.');
  at(w, 42); expect(newly(w, 'sera')).toBe('돌아온 지 사흘째예요.');
  at(w, 43); expect(newly(w, 'sera')).toBe('');
});
test('돌아올 새 사람은 자리가 날 때까지 기다리고, 원래 여섯은 자리를 따지지 않는다', () => {
  const w = settled(town(3));
  w.gone.bram = { day: 5, why: 'call', back: 20 };
  w.people = w.people.filter((p) => p.id !== 'bram');
  come(w, 'rina'); w.told['stay:rina'] = 1;
  at(w, 21);
  comeBack(w);
  expect(w.gone.bram).toBeDefined();
  w.town.stage = 1; // 자리가 셋
  comeBack(w);
  expect(w.gone.bram).toBeUndefined();
  expect(w.told['stay:bram']).toBe(21);
});
test('서운해서 떠난 사람은 나와의 사이가 보통으로 돌아오고, 다른 사이는 그대로다', () => {
  const w = settled(town(3));
  w.rel[pk('me', 'fin')] = -70;
  w.rel[pk('fin', 'dorga')] = 33;
  w.gone.fin = { day: 5, why: 'sulk', back: 30 };
  w.people = w.people.filter((p) => p.id !== 'fin');
  at(w, 30);
  comeBack(w);
  expect(w.rel[pk('me', 'fin')]).toBe(0);
  expect(w.rel[pk('fin', 'dorga')]).toBe(33);
  expect(w.log[0].text).toBe('서운한 마음에 떠났던 핀이 돌아왔다.');
});
test('떠났던 새 사람의 집이 아직 비어 있으면 그 집에 다시 든다', () => {
  const w = settled(town(3));
  w.nest.bram = { site: 0, at: 0, in: true };
  w.gone.bram = { day: 5, why: 'hard', back: 20 };
  w.people = w.people.filter((p) => p.id !== 'bram');
  expect(ownerOf(w, NESTS[0])).toBeNull();
  at(w, 20);
  comeBack(w);
  expect(ownerOf(w, NESTS[0])).toBe('bram');
});
test('돌아와서 나와 처음 말을 나눌 때 한 번, 그동안의 이야기를 한다', () => {
  const w = settled(town(3));
  w.gone.osk = { day: 5, why: 'call', back: 20 };
  w.came.osk = 2; w.told['stay:osk'] = 2; w.town.stage = 1;
  at(w, 20);
  comeBack(w);
  const m = me(w)!;
  const o = who(w, 'osk')!;
  const a = opener(w, m, o, false);
  expect(a.text).toBe('어서 와, 잘 다녀왔어?');
  expect(a.reply).toBe(TALE.osk);
  a.heard?.();
  expect(opener(w, m, o, false).reply).not.toBe(TALE.osk);
  const v = settled(town(3));
  v.gone.fin = { day: 5, why: 'sulk', back: 20 };
  v.people = v.people.filter((p) => p.id !== 'fin');
  at(v, 20);
  comeBack(v);
  const b = opener(v, who(v, 'fin')!, me(v)!, false); // 그 사람이 먼저 말을 걸면
  expect(b.text).toBe(TALE.sulk.ban);
  expect(b.reply).toBe('다시 봐서 반가워');
});
test('돌아오는 일지와 이야기는 열여섯 이름 모두 조사와 길이가 맞는다', () => {
  for (const id of ALL) {
    const n = CAST[id].name;
    expect(backLine(id, 'call')).toBe(`${CALL[id].why} 떠났던 ${J(n, '이', '가')} 돌아왔다.`);
    expect(TALE[id].length, TALE[id]).toBeLessThanOrEqual(14);
  }
  for (const k of ['sulk', 'hard', 'misfit'] as const) for (const s of Object.values(TALE[k])) expect(s.length, s).toBeLessThanOrEqual(14);
  expect(backLine('osk', 'call')).toBe('바다를 보러 떠났던 오스크가 돌아왔다.');
});
test('떠나 있는 판과 돌아올 날을 저장해도 이어지고, 돌아올 날이 없는 예전 값도 열린다', () => {
  const w = settled(town(3));
  away(w, 'sera', 12);
  const a = decode(encode(w))!;
  expect(a.gone.sera).toEqual(w.gone.sera);
  const raw = JSON.parse(encode(w));
  delete raw.gone.sera.back;
  expect(decode(JSON.stringify(raw))?.gone.sera?.back).toBeUndefined();
  raw.gone.sera.back = 'x';
  expect(decode(JSON.stringify(raw))).toBeNull();
  expect(FOLK.length + COMERS.length).toBe(16);
});
