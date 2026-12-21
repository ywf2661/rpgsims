import { expect, test } from 'vitest';
import { until } from '../sim/testkit';
import { tick } from '../sim/live';
import { createWorld } from '../sim/world';
import { ALL, CAST, COMERS, FOLK, HAND, OWN, VOICE } from './folk';
import { TRAITS } from './hero';
import { NEST_HOMES } from './homes';
import { ASK, BRING, CUE, DEAL, FEEL, GRUMBLE, HOPE, MINE, MOODS, PACK, QUIT, RAISE, REACT, SULK, RUN, SOUP, TALK, THANK } from './lines';
import { J } from '../sim/world';

const MAX = 14;
test('대사 수와 길이', () => {
  for (const id of ALL) {
    const { good, bad } = TALK[id];
    expect([good.length, bad.length], id).toEqual([10, 5]);
    expect(new Set([...good, ...bad]).size, id).toBe(15);
    for (const s of [...good, ...bad, ...Object.values(CUE[id]).flat(), ...Object.values(DEAL[id]), RUN[id], SOUP[id], GRUMBLE[id], SULK[id], QUIT[id]]) expect(s.length, s).toBeLessThanOrEqual(MAX);
  }
});
test('내가 먼저 하는 말도 14자를 넘지 않는다', () => { for (const s of [...Object.values(ASK), THANK, BRING]) expect(s.length, s).toBeLessThanOrEqual(MAX); });
test('말을 걸면 대답하고, 같은 말이 금방 되풀이되지 않는다', () => {
  const w = createWorld(1);
  const lines = new Set(ALL.flatMap((id) => [...TALK[id].good, ...TALK[id].bad]));
  const prev = new Map<string, string>();
  const said: string[] = [];
  let replies = 0;
  until(w, 2, 8);
  while (w.day <= 4) {
    tick(w);
    for (const p of w.people) {
      if (p.say === prev.get(p.id)) continue;
      prev.set(p.id, p.say);
      if (lines.has(p.say)) said.push(p.say);
      if ([...CUE[p.id as 'fin'].yes, ...CUE[p.id as 'fin'].no].includes(p.say)) replies++;
    }
  }
  expect(said.length).toBeGreaterThan(20);
  expect(replies).toBeGreaterThan(said.length * 0.5);
  said.forEach((s, i) => expect(said.slice(Math.max(0, i - 4), i)).not.toContain(s));
});
test('먼저 하는 말은 묻거나 시키지 않고, 대답은 무엇에든 맞는 맞장구다', () => {
  const ask = /\?$|세요$|봐요$|게나$|같이 가요$|[^제]가 할게|말해$|보내$/;
  for (const s of [...ALL.flatMap((id) => TALK[id].good), ...Object.values(MINE).flatMap((t) => t.good)]) expect(s).not.toMatch(ask);
  for (const c of Object.values(CUE)) for (const s of c.yes) expect(s).not.toMatch(/그러게|그럼|역시|그건 그래|그렇지|그렇고말고|정말 그래/); // 남의 일에 맞다고 하면 이상하다
});
test('화면 글에 「국」이 없다', () => {
  const all = [...Object.values(SOUP), BRING, ...Object.values(MINE).flatMap((t) => [...t.good, ...t.bad])];
  for (const s of all) expect(s, s).not.toMatch(/(^|[^가-힣])국/);
  expect(MINE.hot.good).not.toContain('오늘은 참았다, 진짜');
});
const reacts = (r: (typeof REACT)['dorga']) => [...Object.values(r.talk).flat(), ...Object.values(r.gift), ...Object.values(r.meal), r.refuse, ...Object.values(r.argue)];
test('반응 대사는 사람마다 14줄이고 모두 다르며 14자를 넘지 않고, 기존 대사와 겹치지 않는다', () => {
  // 손으로 다 쓴 사람(원래 여섯과 브람)과 말투 묶음은 서로 다르다. 같은 말투의 새 사람끼리는 묶음을 같이 쓴다
  const all = [...HAND.flatMap((id) => reacts(REACT[id])), ...Object.values(PACK).flatMap((k) => reacts(k.react))];
  expect(all.length).toBe((HAND.length + 3) * 14);
  expect(new Set(all).size).toBe(all.length);
  for (const id of ALL) expect(reacts(REACT[id]).length).toBe(14);
  const old = new Set([...HAND.flatMap((id) => [...TALK[id].good, ...TALK[id].bad, ...Object.values(CUE[id]).flat(), ...Object.values(DEAL[id])]), ...Object.values(PACK).flatMap((k) => [...k.good, ...k.bad, ...Object.values(k.cue).flat(), ...Object.values(k.deal)])]);
  for (const s of all) { expect(s.length, s).toBeLessThanOrEqual(MAX); expect(old.has(s), s).toBe(false); }
});
test('기분과 낌새의 글', () => {
  expect(Object.keys(MOODS).sort()).toEqual(['feud', 'fine', 'hungry', 'low', 'miss', 'sleepy', 'wish']);
  expect(MOODS.feud).toContain('{N}');
  expect(FEEL).toEqual({ good: '느낌이 좋아요.', bad: '느낌이 안 좋아요.' });
});
test('사람마다 쓰는 말은 모두 14자를 넘지 않는다', () => { for (const id of ALL) for (const t of [HOPE, RAISE, RUN, SOUP, SULK, QUIT, GRUMBLE]) expect(t[id].length, `${id} ${t[id]}`).toBeLessThanOrEqual(MAX); });

test('새 사람 열 명: 겉모습, 소개, 자기 말, 집 꾸밈이 있고 성격이 어긋나지 않는다', () => {
  expect(COMERS).toHaveLength(10);
  expect(ALL).toHaveLength(16);
  const names = new Set(ALL.map((id) => CAST[id].name));
  expect(names.size).toBe(16);
  for (const id of COMERS) {
    const c = CAST[id];
    expect(c.look && c.kit && c.title && c.intro, id).toBeTruthy();
    expect(c.intro!.length, c.intro).toBeLessThanOrEqual(MAX);
    expect(c.intro!.startsWith(c.name), c.intro).toBe(true);
    expect(TRAITS[c.traits[0]].not, id).not.toBe(c.traits[1]);
    expect(NEST_HOMES[id], id).toBeDefined();
    // 묶음 말이 아닌 자기 말이 다섯 줄 넘게 있다
    const own = TALK[id].good.filter((s) => !PACK[VOICE[id]].good.includes(s));
    expect(own.length, id).toBeGreaterThanOrEqual(5);
  }
  expect(OWN).toEqual(COMERS.filter((id) => id !== 'bram'));
});
test('말투 묶음: 줄 수와 길이, 손으로 쓴 사람의 말과 겹치지 않는다', () => {
  const hand = new Set(HAND.flatMap((id) => [...TALK[id].good, ...TALK[id].bad, ...Object.values(CUE[id]).flat(), ...Object.values(DEAL[id]), HOPE[id], RAISE[id], RUN[id], SOUP[id], SULK[id], QUIT[id], GRUMBLE[id], ...reacts(REACT[id])]));
  for (const k of Object.values(PACK)) {
    expect([k.good.length, k.bad.length]).toEqual([5, 5]);
    const all = [...k.good, ...k.bad, ...Object.values(k.cue).flat(), ...Object.values(k.deal), k.hope, k.raise, k.run, k.soup, k.sulk, k.quit, k.grumble, ...reacts(k.react)];
    expect(new Set(all).size).toBe(all.length);
    for (const s of all) { expect(s.length, s).toBeLessThanOrEqual(MAX); expect(hand.has(s), s).toBe(false); }
  }
  for (const id of OWN) expect(new Set([...TALK[id].good, ...TALK[id].bad]).size, id).toBe(15);
});
test('새 사람이 온 일지는 이름마다 맞는 조사로 나온다', () => {
  const by: Record<string, string> = { 브람: '이', 리나: '가', 오스크: '가', 테오: '가', 니아: '가', 고드: '가', 모라: '가', 이솔: '이', 카일: '이', 베른: '이' };
  for (const id of COMERS) expect(J(CAST[id].name, '이', '가')).toBe(CAST[id].name + by[CAST[id].name]);
  expect(FOLK).toHaveLength(6);
});
