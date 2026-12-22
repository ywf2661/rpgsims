// 돌아오기(설계: 오고 가는 사람 8절)
import { expect, test } from 'vitest';
import { ALL, CAST, COMERS, FOLK, type Npc } from '../data/folk';
import { DRAFT, type Hero } from '../data/hero';
import { CALL, TALE } from '../data/depart';
import { decode, encode } from '../save';
import { arrive, come, newly, room } from './comer';
import { SCENE } from '../data/scenes';
import { backLine, comeBack } from './depart';
import { tell } from './news';
import { mood } from './react';
import { fillName, scene, scenes } from './scene';
import { tick } from './live';
import { opener } from './live';
import { alone, reply, settled, watch } from './testkit';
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
  expect(some).toBeLessThan(21); // 서른 판이라 흔들린다. 날씨를 넣고 18이었고, 300판에서는 120(40%)이었다(2026-12-22)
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

// ── 떠난 뒤와 돌아온 날의 말, 기분, 소식 ──
test('누가 떠난 지 사흘 안에는 사이가 나쁘지 않은 이웃이 그 이름을 넣어 허전해한다', () => {
  const w = settled(town(3));
  away(w, 'sera', 12);
  const [dorga, fin] = [who(w, 'dorga')!, who(w, 'fin')!];
  w.rel[pk('dorga', 'sera')] = 10;
  expect(scenes(w, dorga, fin)).toContain('left');
  w.rel[pk('dorga', 'sera')] = -30;
  expect(scenes(w, dorga, fin)).not.toContain('left');
  w.rel[pk('dorga', 'sera')] = 10;
  at(w, 15);
  expect(scenes(w, dorga, fin)).not.toContain('left');
  at(w, 14);
  const lines = SCENE.left.ban.map((s) => fillName(s, 'sera'));
  let said = '';
  for (let i = 0; i < 40 && !said; i++) { delete w.days['said:dorga:left']; const s = scene(w, dorga, fin); if (s && lines.includes(s.text)) said = s.text; }
  expect(lines).toContain(said);
  expect(said).toContain('세라');
});
test('누가 돌아온 날에는 이웃이 그 이름을 넣어 반가워하고, 돌아온 사람은 그 말을 하지 않는다', () => {
  const w = settled(town(3));
  w.gone.fin = { day: 5, why: 'call', back: 20 };
  w.people = w.people.filter((p) => p.id !== 'fin');
  at(w, 20);
  comeBack(w);
  expect(scenes(w, who(w, 'sera')!, who(w, 'dorga')!)).toContain('back');
  expect(scenes(w, who(w, 'fin')!, who(w, 'dorga')!)).not.toContain('back');
  at(w, 21);
  expect(scenes(w, who(w, 'sera')!, who(w, 'dorga')!)).not.toContain('back');
});
test('이름이 드는 상황 대사는 열여섯 이름 모두 조사가 맞고 14자 안이다', () => {
  for (const s of ['left', 'back'] as const) for (const v of ['ban', 'yo', 'old'] as const) {
    expect(SCENE[s][v].length).toBeGreaterThanOrEqual(2);
    for (const t of SCENE[s][v]) for (const id of ALL) {
      const line = fillName(t, id);
      expect(line.length, line).toBeLessThanOrEqual(14);
      expect(line).not.toMatch(/[{}]/);
      expect(line).toContain(CAST[id].name);
    }
  }
  expect(fillName('{A이} 돌아왔대!', 'fin')).toBe('핀이 돌아왔대!');
  expect(fillName('{A을} 다시 보니 좋다', 'osk')).toBe('오스크를 다시 보니 좋다');
});
test('떠난 사람과 친했던 이웃은 사흘 동안 쓸쓸해 보인다', () => {
  const w = settled(town(3));
  w.rel[pk('dorga', 'sera')] = 40;
  w.rel[pk('fin', 'sera')] = 0;
  away(w, 'sera', 12);
  for (const p of w.people) Object.assign(p, { food: 90, sleep: 90 });
  expect(mood(w, 'dorga').text).toBe('😢 세라가 떠나서 쓸쓸해 보여요.');
  expect(mood(w, 'fin').text).not.toContain('쓸쓸');
  at(w, 15);
  expect(mood(w, 'dorga').text).not.toContain('쓸쓸');
});
test('새 사람이 오고, 떠나고, 돌아오는 일이 소식으로 남고 14자 안의 소문이 된다', () => {
  const w = settled(town(3));
  w.town.stage = 1;
  at(w, 30, 11);
  arrive(w);
  const comer = (Object.keys(w.came) as Npc[]).find((k) => k !== 'bram')!;
  expect(w.news.some((n) => n.k === 'came' && n.a === comer)).toBe(true);
  away(w, 'sera', 33);
  expect(w.news.some((n) => n.k === 'gone' && n.a === 'sera')).toBe(true);
  w.gone.sera!.back = 34;
  at(w, 34);
  comeBack(w);
  expect(w.news.some((n) => n.k === 'back' && n.a === 'sera')).toBe(true);
  for (const k of ['came', 'gone', 'back'] as const) for (const id of ALL) for (const v of ['ban', 'yo', 'old'] as const) {
    const s = tell(k, { A: CAST[id].name, B: '', F: '', h: 0 }, v);
    expect(s, `${k} ${id} ${v}`).not.toBeNull();
  }
  expect(tell('gone', { A: '오스크', B: '', F: '', h: 0 }, 'old')).toBe('오스크가 마을을 떠났다네');
  expect(tell('came', { A: '핀', B: '', F: '', h: 0 }, 'yo')).toBe('핀이 마을에 새로 왔대요');
});

// ── 놔두고 40일 ──
// 큰 마을에서 시작해 아무것도 안 시키고 40일을 산다. 사고도 일어난다
test.each([1, 2, 3, 4, 5, 6])('놔두고 40일을 살아도 오고 가는 일이 탈 없이 흐른다(시드 %i)', (seed) => {
  const w = createWorld(seed, hero);
  w.town.stage = 2;
  const hinted: Partial<Record<Npc, number>> = {}; // 낌새를 보인 첫날
  const left: Npc[] = [];
  let [twoOut, early, stray, most] = [0, 0, 0, 0];
  const { stuck } = watch(w, 40, undefined, () => {
    for (const id of Object.keys(w.leave) as Npc[]) hinted[id] ??= w.leave[id]!.day;
    for (const id of Object.keys(w.gone) as Npc[]) {
      if (left.includes(id)) continue;
      left.push(id);
      if (hinted[id] === undefined || w.gone[id]!.day - hinted[id]! < 3) early++;
      delete hinted[id];
    }
    for (const id of Object.keys(hinted) as Npc[]) if (!w.leave[id] && !w.gone[id]) delete hinted[id]; // 붙잡혔다
    if (FOLK.filter((id) => w.gone[id]).length > 1) twoOut++;
    const here = living(w);
    if (w.party.some((id) => !here.includes(id as Npc)) || w.guests.some((id) => !here.includes(id)) || w.arcs.some((a) => !here.includes(a.a) || !here.includes(a.b))
      || (Object.keys(w.wish) as Npc[]).some((id) => !here.includes(id) || (w.wish[id]!.to && w.wish[id]!.to !== 'me' && !here.includes(w.wish[id]!.to as Npc)))) stray++;
    most = Math.max(most, COMERS.filter((c) => here.includes(c)).length);
  });
  expect(stuck).toBeLessThan(60);
  expect(twoOut).toBe(0);
  expect(early).toBe(0);
  expect(stray).toBe(0);
  expect(most).toBeLessThanOrEqual(5);
  for (const id of FOLK) {
    const g = w.gone[id];
    if (!g) continue;
    expect(g.back).toBeDefined();
    expect(g.back!).toBeGreaterThan(40); // 40일 안의 날이었으면 돌아와 있다
  }
});
