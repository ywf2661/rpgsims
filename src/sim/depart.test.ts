import { expect, test } from 'vitest';
import { ALL, CAST, FOLK, VOICE, type Npc } from '../data/folk';
import { GATE, NESTS } from '../data/places';
import { decode, encode } from '../save';
import { stop } from './act';
import { dealWhy } from './deal';
import { tick } from './live';
import { choices, order } from './orders';
import { keeper } from './town';
import { BYE, CALL, FAR, HINT, KEPT, LET, MISFIT, SEE_OFF } from '../data/depart';
import { ASK } from '../data/lines';
import { DRAFT, type Hero } from '../data/hero';
import { come } from './comer';
import { begin, bundle, decideStay, far, goneLine, hold, muse } from './depart';
import { scene } from './scene';
import { growNests, nestLabel, raiseNests } from './nest';
import { alone, reply, run, settled } from './testkit';
import { J, createWorld, hour, living, me, ownerOf, pk, placeName, shut, type World } from './world';

const hero: Hero = { ...DRAFT, name: '나린', traits: ['kind', 'talky'], silver: 40 };
const DAY = 1440;
// id가 첫날 와서 사흘째(셋째 날) 저녁 7시인 마을
const trial = (seed: number, id: Npc = 'bram', welcome = 0) => {
  const w = alone(createWorld(seed, hero));
  w.ev.next = 1e8;
  w.t = 600; come(w, id);
  w.told[`welcome:${id}`] = 1;
  w.rel[pk('me', id)] = welcome;
  w.t = 2 * DAY + 19 * 60; w.day = 3;
  return w;
};

// ── 머물러 보기 ──
test('온 지 사흘째 저녁에 눌러앉을지 정한다. 그 전에는 정하지 않는다', () => {
  const w = trial(1, 'bram', 8);
  w.t -= DAY; w.day = 2;
  decideStay(w);
  expect(w.told['stay:bram']).toBeUndefined();
  expect(w.leave.bram).toBeUndefined();
  w.t += DAY - 3 * 60; w.day = 3; // 사흘째 낮 4시
  decideStay(w);
  expect(w.told['stay:bram']).toBeUndefined();
  w.t += 3 * 60;
  decideStay(w);
  expect(w.told['stay:bram'] !== undefined || w.leave.bram?.why === 'misfit').toBe(true);
});
test('반갑게 맞은 새 사람은 거의 다 눌러앉고, 맞지 않으면 안 눌러앉는 판도 있다', () => {
  let [warm, cold] = [0, 0];
  for (let seed = 1; seed <= 20; seed++) {
    const a = trial(seed, 'rina', 8); decideStay(a); if (a.told['stay:rina'] !== undefined) warm++;
    const b = trial(seed, 'rina', -10); decideStay(b); if (b.told['stay:rina'] !== undefined) cold++;
  }
  expect(warm).toBeGreaterThanOrEqual(18);
  expect(cold).toBeLessThan(20);
});
test('눌러앉지 않으면 「안 맞는다」로 낌새가 시작된다', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const w = trial(seed, 'nia', -40);
    decideStay(w);
    if (w.told['stay:nia'] !== undefined) continue;
    expect(w.leave.nia).toEqual({ day: 3, why: 'misfit' });
    return;
  }
  throw Error('안 눌러앉은 판이 없다');
});
test('집은 눌러앉은 사람에게만 짓는다', () => {
  const w = trial(2, 'bram', 8);
  w.town.stage = 1; w.town.built.push({ k: 'smithy', at: 0, open: true } as World['town']['built'][number]);
  w.t = 3 * DAY + 9 * 60; w.day = 4;
  growNests(w);
  expect(w.nest.bram).toBeUndefined();
  w.told['stay:bram'] = 3;
  growNests(w);
  expect(w.nest.bram).toBeDefined();
});
test('예전 저장처럼 온 지 오래된 새 사람은 묻지 않고 눌러앉는다', () => {
  const w = trial(3, 'bram', -40);
  w.t += 5 * DAY; w.day += 5;
  decideStay(w);
  expect(w.told['stay:bram']).toBe(w.day);
  expect(w.leave.bram).toBeUndefined();
});
test('떠난 사람은 마을 사람이 아니다', () => {
  const w = trial(1);
  expect(living(w)).toEqual([...FOLK, 'bram']);
  w.gone.bram = { day: 4, why: 'call' };
  w.gone.sera = { day: 4, why: 'call' };
  expect(living(w)).toEqual(FOLK.filter((id) => id !== 'sera'));
});

// ── 까닭과 낌새 ──
// 아무도 안 떠난 마을. 사고는 없다
const town = (seed = 1) => { const w = alone(createWorld(seed, hero)); w.ev.next = 1e8; return w; };
const morning = (w: World, day: number) => { w.day = day; w.t = (day - 1) * DAY + 8 * 60; };
test('서운하다: 나와 앙숙으로 이레 넘게 지내고 마을에 친구가 없으면 떠날 생각을 한다', () => {
  const w = town();
  morning(w, 9);
  for (const id of FOLK) for (const q of FOLK) if (id < q) w.rel[pk(id, q)] = 0;
  w.rel[pk('me', 'fin')] = -60;
  w.told['sore:fin'] = 1;
  muse(w);
  expect(w.leave.fin).toEqual({ day: 9, why: 'sulk' });
  const v = town();
  morning(v, 9);
  v.rel[pk('me', 'fin')] = -60; v.told['sore:fin'] = 1; v.rel[pk('fin', 'dorga')] = 30; // 친구가 있다
  muse(v);
  expect(v.leave.fin).toBeUndefined();
  const u = town();
  morning(u, 9);
  u.rel[pk('me', 'fin')] = -60; u.told['sore:fin'] = 4; // 아직 닷새
  muse(u);
  expect(u.leave.fin).toBeUndefined();
});
test('앙숙이 된 첫날을 적고, 풀리면 지운다', () => {
  const w = town();
  morning(w, 5);
  w.rel[pk('me', 'fin')] = -60;
  muse(w);
  expect(w.told['sore:fin']).toBe(5);
  morning(w, 6);
  w.rel[pk('me', 'fin')] = -10;
  muse(w);
  expect(w.told['sore:fin']).toBeUndefined();
});
test('마을이 힘들다: 그을린 건물이 사흘 넘게 있으면 눌러앉은 새 사람이 가끔 떠날 생각을 한다', () => {
  let n = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const w = town(seed);
    w.t = 600; come(w, 'mora'); w.told['stay:mora'] = 1;
    w.ev.marks.push({ k: 'burnt', until: 30 * DAY, lot: 0 });
    for (let d = 2; d <= 6 && !w.leave.mora; d++) { morning(w, d); muse(w); }
    if (w.leave.mora?.why === 'hard') n++;
    expect(w.leave.mora === undefined || w.day >= 5).toBe(true); // 사흘 넘게 지나야
  }
  expect(n).toBeGreaterThan(5);
});
test('원래 여섯의 사정은 스무 날에 한 번도 안 될 만큼 드물고, 나와 친구면 사정으로 안 떠난다', () => {
  const days: number[] = [];
  const w = town(7);
  w.rel[pk('me', 'dorga')] = 40;
  for (let d = 1; d <= 300; d++) {
    morning(w, d);
    w.rel[pk('me', 'dorga')] = 40;
    muse(w);
    const id = FOLK.find((k) => w.leave[k]);
    if (!id) continue;
    expect(id).not.toBe('dorga');
    expect(w.leave[id]!.why).toBe('call');
    days.push(d);
    delete w.leave[id];
  }
  expect(days[0]).toBeGreaterThanOrEqual(10);
  for (let i = 1; i < days.length; i++) expect(days[i] - days[i - 1]).toBeGreaterThanOrEqual(20);
  expect(days.length).toBeGreaterThan(3);
  expect(days.length).toBeLessThan(15);
});
test('한 번에 한 사람만 낌새를 보이고, 원래 여섯은 하나가 떠나 있으면 다른 하나가 떠나지 않는다', () => {
  const w = town();
  morning(w, 9);
  w.rel[pk('me', 'fin')] = -60; w.told['sore:fin'] = 1;
  w.leave.sera = { day: 8, why: 'call' };
  muse(w);
  expect(w.leave.fin).toBeUndefined();
  delete w.leave.sera;
  w.gone.sera = { day: 8, why: 'call' };
  delete w.days.muse;
  muse(w);
  expect(w.leave.fin).toBeUndefined();
});
test('동료는 서운하다 말고는 떠날 생각을 하지 않는다', () => {
  const w = town(7);
  w.party = ['azel', 'sera'];
  for (let d = 1; d <= 300; d++) { morning(w, d); muse(w); for (const id of FOLK) { if (w.leave[id]) expect(w.party).not.toContain(id); delete w.leave[id]; } }
});
test('낌새: 첫날 일지에 한 번 남고, 혼잣말에 까닭의 말이 먼저 나오고, 누르면 보이고, 둘째 날부터 짐을 멘다', () => {
  const w = town();
  morning(w, 12);
  begin(w, 'dorga', 'call');
  expect(w.log.filter((l) => l.text.startsWith('도르가가 요즘 마을을 떠날 생각을 하는 것 같다')).length).toBe(1);
  const dorga = w.people.find((p) => p.id === 'dorga')!;
  const sera = w.people.find((p) => p.id === 'sera')!;
  expect(scene(w, dorga, sera)?.text).toBe(CALL.dorga.hint);
  expect(scene(w, dorga, sera)?.text).not.toBe(CALL.dorga.hint); // 하루에 한 번
  expect(far(w, 'dorga')).toBe(FAR);
  expect(far(w, 'sera')).toBe('');
  expect(bundle(w, 'dorga')).toBe(false);
  morning(w, 13);
  expect(bundle(w, 'dorga')).toBe(true);
  const v = town();
  morning(v, 12);
  begin(v, 'fin', 'sulk');
  expect(scene(v, v.people.find((p) => p.id === 'fin')!, sera)?.text).toBe(HINT.sulk.ban);
});
test('새로 와서 사흘 동안은 짐 보따리를 멘다', () => {
  const w = town();
  w.t = 600; come(w, 'osk');
  expect([1, 2, 3, 4].map((d) => bundle({ ...w, day: d }, 'osk'))).toEqual([true, true, true, false]);
});
test('떠나는 말은 모두 14자 안이고, 일지 글은 열여섯 이름 모두 조사가 맞는다', () => {
  for (const s of [...Object.values(CALL).map((c) => c.hint), ...Object.values(HINT).flatMap((v) => Object.values(v)), ...[MISFIT, BYE, SEE_OFF, KEPT, LET].flatMap((v) => Object.values(v)), ASK.hold]) expect(s.length, s).toBeLessThanOrEqual(14);
  for (const id of ALL) {
    const n = CAST[id].name;
    expect(goneLine(id, 'call')).toBe(`${J(n, '이', '가')} ${CALL[id].why} 마을을 떠났다.`);
    expect(goneLine(id, 'call')).toMatch(/^[가-힣]+(이|가) /);
  }
  expect(goneLine('osk', 'call')).toBe('오스크가 바다를 보러 마을을 떠났다.');
  expect(goneLine('kail', 'sulk')).toBe('카일이 서운한 마음에 마을을 떠났다.');
});

// ── 붙잡기 ──
const near = (w: World, id: Npc) => { const m = me(w)!; const q = who(w, id)!; Object.assign(m, { place: q.place, x: q.x + 1, z: q.z, steps: [] }); return [m, q] as const; };
const who = (w: World, id: string) => w.people.find((p) => p.id === id);
test('붙잡기는 낌새가 있을 때만, 하루 한 번 할 수 있다', () => {
  const w = town();
  morning(w, 12);
  const [m, q] = near(w, 'sera');
  expect(dealWhy(w, m, q, 'hold')).toBe('떠날 생각이 없어 보여요.');
  begin(w, 'sera', 'call');
  expect(dealWhy(w, m, q, 'hold')).toBeNull();
  hold(w, 'sera');
  if (w.leave.sera) expect(dealWhy(w, m, q, 'hold')).toBe('오늘은 이미 붙잡아 봤어요.');
});
test('사이가 좋으면 잘 붙잡히고, 붙잡히면 스무 날 동안 떠나지 않는다', () => {
  let [kept, lost] = [0, 0];
  for (let seed = 1; seed <= 20; seed++) {
    const a = town(seed); morning(a, 12); a.rel[pk('me', 'sera')] = 70; begin(a, 'sera', 'call'); hold(a, 'sera'); if (!a.leave.sera) kept++;
    const b = town(seed); morning(b, 12); b.rel[pk('me', 'sera')] = -30; begin(b, 'sera', 'call'); hold(b, 'sera'); if (!b.leave.sera) lost++;
  }
  expect(kept).toBeGreaterThan(15);
  expect(lost).toBeLessThan(5);
  const w = town();
  morning(w, 12);
  w.rel[pk('me', 'fin')] = 95;
  begin(w, 'fin', 'sulk');
  hold(w, 'fin');
  expect(w.leave.fin).toBeUndefined();
  expect(w.log[0].text).toBe('핀을 붙잡았다. 마을에 더 있기로 했다.');
  w.rel[pk('me', 'fin')] = -60; w.told['sore:fin'] = 1;
  for (const id of FOLK) for (const q of FOLK) if (id < q) w.rel[pk(id, q)] = 0;
  const others = () => { for (const k of FOLK) if (k !== 'fin') delete w.leave[k]; }; // 다른 사람의 사정은 치운다
  for (let d = 13; d < 32; d++) { morning(w, d); muse(w); others(); w.rel[pk('me', 'fin')] = -60; expect(w.leave.fin).toBeUndefined(); }
  morning(w, 32); muse(w);
  expect(w.leave.fin?.why).toBe('sulk');
});

// ── 떠나는 순간 ──
// 낌새 넷째 날 아침까지 돌린다. 떠나는 사람이 사라질 때까지 돌리며 어디까지 걸었는지 본다
function farewellOf(w: World, id: Npc) {
  let [x, said, waved] = [0, '', 0];
  for (let i = 0; i < 20000 && who(w, id); i++) {
    tick(w); reply(w);
    const p = who(w, id);
    if (p && w.gone[id]) { x = Math.max(x, p.x); if (p.say) said = p.say; }
    for (const q of w.people) if (q.say === SEE_OFF[VOICE[q.id as Npc]] && q.anim === 'yes') waved++;
  }
  return { x, said, waved };
}
test('낌새 넷째 날 아침, 짐을 메고 마을 어귀로 걸어가 떠나고 이웃이 배웅한다', () => {
  const w = settled(town(2));
  morning(w, 9);
  begin(w, 'sera', 'call');
  w.t = (12 - 1) * DAY + 6 * 60; w.day = 12;
  const { x, said, waved } = farewellOf(w, 'sera');
  expect(w.gone.sera).toMatchObject({ day: 12, why: 'call' });
  expect(w.leave.sera).toBeUndefined();
  expect(hour(w)).toBeLessThan(13);
  expect(x).toBeGreaterThan(GATE[0] - 1.5);
  expect(said).toBe(BYE.yo);
  expect(waved).toBeGreaterThan(0);
  expect(w.log.some((l) => l.text === '세라가 고향 숲에 다녀오러 마을을 떠났다.')).toBe(true);
  expect(living(w)).not.toContain('sera');
});
test('내가 동료와 바깥에 나가 있으면 돌아올 때까지 떠나지 않고, 동료였으면 일행에서 빠진다', () => {
  const w = settled(town(2));
  morning(w, 9);
  w.party = ['dorga', 'fin'];
  begin(w, 'fin', 'sulk');
  w.t = (12 - 1) * DAY + 7 * 60; w.day = 12;
  const m = me(w)!;
  for (const id of ['me', 'dorga', 'fin']) Object.assign(who(w, id)!, { place: 'meadow', x: 5.5, z: 10.5, steps: [{ k: 'stay', anim: 'idle', dur: 9999 }], hidden: '' });
  for (let i = 0; i < 300; i++) { tick(w); w.ask = null; }
  expect(w.gone.fin).toBeUndefined();
  Object.assign(m, { place: 'village', x: 20.5, z: 10.5, steps: [{ k: 'stay', anim: 'idle', dur: 9999 }] });
  Object.assign(who(w, 'fin')!, { place: 'village', x: 21.5, z: 10.5, steps: [] });
  farewellOf(w, 'fin');
  expect(w.gone.fin?.why).toBe('sulk');
  expect(w.party).toEqual(['dorga']);
});
test('떠난 사람이 든 갈래와 바람, 바람의 상대, 동업이 지워진다', () => {
  const w = settled(town(2));
  morning(w, 12);
  w.arcs.push({ k: 'feud', a: 'sera', b: 'fin', step: 'fought', day: 11 }, { k: 'pal', a: 'dorga', b: 'azel', step: 'on', day: 11 });
  w.wish.sera = { k: 'buy', n: 3, day: 11 };
  w.wish.fin = { k: 'mend', to: 'sera', n: 0, day: 11 };
  w.ev.pal = { id: 'sera', until: w.t + 5 * DAY, cut: 0.5 };
  w.leave.sera = { day: 9, why: 'call' };
  farewellOf(w, 'sera');
  expect(w.ev.pal.over).toBe(true); // 동업도 끝난다
  expect(w.arcs.map((a) => a.a)).toEqual(['dorga']);
  expect(w.wish.sera).toBeUndefined();
  expect(w.wish.fin).toBeUndefined();
});
test('떠나며 걷다가 멈춰 서도 다시 어귀로 걸어가 떠난다', () => {
  const w = settled(town(2));
  morning(w, 12);
  w.leave.sera = { day: 9, why: 'call' };
  for (let i = 0; i < 20000 && !w.gone.sera; i++) { tick(w); reply(w); }
  const p = who(w, 'sera')!;
  run(w, 2);
  stop(w, p);
  farewellOf(w, 'sera');
  expect(who(w, 'sera')).toBeUndefined();
});

// ── 빈집과 가게 ──
test('떠난 새 사람의 집은 빈집이 되고, 다음에 눌러앉은 새 사람이 그 집에 든다', () => {
  const w = settled(town(2));
  w.town.built.push({ k: 'smithy', at: 0, open: true });
  w.nest.bram = { site: 0, at: 0, in: true };
  raiseNests(w);
  expect(ownerOf(w, NESTS[0])).toBe('bram');
  w.gone.bram = { day: 1, why: 'call' };
  w.people = w.people.filter((p) => p.id !== 'bram');
  expect(ownerOf(w, NESTS[0])).toBeNull();
  expect(shut(w, NESTS[0])).toBe(true);
  expect(nestLabel(w, w.furn.find((f) => f.kind === 'cottage')!)).toEqual(['빈집', '아무도 살지 않아요.']);
  w.t = 600; come(w, 'rina'); w.told['stay:rina'] = 1;
  morning(w, 5); w.t += 60;
  growNests(w);
  expect(w.nest.rina).toEqual({ site: 0, at: w.t, in: true });
  expect(w.nest.bram).toBeUndefined();
  expect(w.log[0].text).toBe('리나가 빈집에 이사했다.');
  expect(placeName(w, NESTS[0])).toBe('리나의 집');
});
test('가게를 맡던 사람이 떠나면 원래 사람이, 원래 사람도 없으면 다른 이웃이 맡는다', () => {
  const w = settled(town(2));
  expect(keeper(w, 'smithy')).toBe('bram');
  w.gone.bram = { day: 1, why: 'call' };
  expect(keeper(w, 'smithy')).toBe('dorga');
  w.gone.dorga = { day: 1, why: 'call' };
  expect(living(w)).toContain(keeper(w, 'smithy'));
  expect(['rowen', 'miren']).not.toContain(keeper(w, 'smithy')); // 빵집, 여관을 맡는 사람은 빼고
});

// ── 저장 ──
test('낌새가 있는 판, 떠난 뒤, 떠나며 걷는 중에 저장해도 이어지고, 예전 저장도 열린다', () => {
  const w = settled(town(2));
  morning(w, 12);
  w.leave.sera = { day: 11, why: 'call' };
  const a = decode(encode(w))!;
  expect(a.leave).toEqual({ sera: { day: 11, why: 'call' } });
  w.leave.sera = { day: 9, why: 'call' };
  for (let i = 0; i < 20000 && !w.gone.sera; i++) { tick(w); reply(w); }
  expect(who(w, 'sera')).toBeDefined(); // 아직 어귀로 걷는 중
  const b = decode(encode(w))!;
  expect(b).not.toBeNull();
  expect(b.gone.sera).toMatchObject({ day: 12, why: 'call' });
  expect(who(b, 'sera')).toBeUndefined();
  const old = JSON.parse(encode(settled(town(3))));
  delete old.leave; delete old.gone;
  expect(decode(JSON.stringify(old))).not.toBeNull();
  const bad = JSON.parse(encode(w));
  bad.gone.mora = { day: 3, why: 'call' }; // 온 적 없는 새 사람
  expect(decode(JSON.stringify(bad))).toBeNull();
});
test('떠나는 사람에게는 시킬 일이 없고, 그 사람에게 시켜 둔 일은 사라진 뒤에도 탈 없이 빠진다', () => {
  const w = settled(town(2));
  morning(w, 12);
  near(w, 'sera');
  begin(w, 'sera', 'call');
  expect(order(w, { k: 'deal', to: 'sera', d: 'hold' })).toBeNull(); // 붙잡으러 가는 길에
  w.leave.sera = { day: 9, why: 'call' };
  for (let i = 0; i < 20000 && who(w, 'sera'); i++) { tick(w); reply(w); if (w.gone.sera && who(w, 'sera')) expect(choices(w, { p: who(w, 'sera')! })).toEqual([]); }
  expect(w.gone.sera).toBeDefined();
  expect(() => { for (let i = 0; i < 50; i++) tick(w); }).not.toThrow();
  expect(w.orders.some((o) => 'to' in o && o.to === 'sera')).toBe(false);
  expect(order(w, { k: 'talk', to: 'sera' })).toBe('마을을 떠났어요.');
});
