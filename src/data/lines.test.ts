import { expect, test } from 'vitest';
import { until } from '../sim/testkit';
import { tick } from '../sim/live';
import { createWorld } from '../sim/world';
import { ALL } from './folk';
import { ASK, BRING, CUE, DEAL, FEEL, GRUMBLE, HOPE, MINE, MOODS, QUIT, RAISE, REACT, SULK, RUN, SOUP, TALK, THANK } from './lines';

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
test('반응 대사는 사람마다 14줄이고 모두 다르며 14자를 넘지 않고, 기존 대사와 겹치지 않는다', () => {
  const all = ALL.flatMap((id) => { const r = REACT[id]; return [...Object.values(r.talk).flat(), ...Object.values(r.gift), ...Object.values(r.meal), r.refuse, ...Object.values(r.argue)]; });
  expect(all.length).toBe(ALL.length * 14);
  expect(new Set(all).size).toBe(all.length);
  const old = new Set(ALL.flatMap((id) => [...TALK[id].good, ...TALK[id].bad, ...Object.values(CUE[id]).flat(), ...Object.values(DEAL[id])]));
  for (const s of all) { expect(s.length, s).toBeLessThanOrEqual(MAX); expect(old.has(s), s).toBe(false); }
});
test('기분과 낌새의 글', () => {
  expect(Object.keys(MOODS).sort()).toEqual(['feud', 'fine', 'hungry', 'low', 'sleepy', 'wish']);
  expect(MOODS.feud).toContain('{N}');
  expect(FEEL).toEqual({ good: '느낌이 좋아요.', bad: '느낌이 안 좋아요.' });
});
test('사람마다 쓰는 말은 모두 14자를 넘지 않는다', () => { for (const id of ALL) for (const t of [HOPE, RAISE, RUN, SOUP, SULK, QUIT, GRUMBLE]) expect(t[id].length, `${id} ${t[id]}`).toBeLessThanOrEqual(MAX); });
