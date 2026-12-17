import { expect, test } from 'vitest';
import { until } from '../sim/testkit';
import { tick } from '../sim/live';
import { createWorld } from '../sim/world';
import { FOLK } from './folk';
import { ASK, BRING, CUE, DEAL, GRUMBLE, MINE, QUIT, SULK, RUN, SOUP, TALK, THANK } from './lines';

const MAX = 14;
test('대사 수와 길이', () => {
  for (const id of FOLK) {
    const { good, bad } = TALK[id];
    expect([good.length, bad.length], id).toEqual([10, 5]);
    expect(new Set([...good, ...bad]).size, id).toBe(15);
    for (const s of [...good, ...bad, ...Object.values(CUE[id]).flat(), ...Object.values(DEAL[id]), RUN[id], SOUP[id], GRUMBLE[id], SULK[id], QUIT[id]]) expect(s.length, s).toBeLessThanOrEqual(MAX);
  }
});
test('내가 먼저 하는 말도 14자를 넘지 않는다', () => { for (const s of [...Object.values(ASK), THANK, BRING]) expect(s.length, s).toBeLessThanOrEqual(MAX); });
test('말을 걸면 대답하고, 같은 말이 금방 되풀이되지 않는다', () => {
  const w = createWorld(1);
  const lines = new Set(FOLK.flatMap((id) => [...TALK[id].good, ...TALK[id].bad]));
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
  for (const s of [...FOLK.flatMap((id) => TALK[id].good), ...Object.values(MINE).flatMap((t) => t.good)]) expect(s).not.toMatch(ask);
  for (const c of Object.values(CUE)) for (const s of c.yes) expect(s).not.toMatch(/그러게|그럼|역시|그건 그래|그렇지|그렇고말고|정말 그래/); // 남의 일에 맞다고 하면 이상하다
});
test('화면 글에 「국」이 없다', () => {
  const all = [...Object.values(SOUP), BRING, ...Object.values(MINE).flatMap((t) => [...t.good, ...t.bad])];
  for (const s of all) expect(s, s).not.toMatch(/(^|[^가-힣])국/);
  expect(MINE.hot.good).not.toContain('오늘은 참았다, 진짜');
});
