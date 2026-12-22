// 날씨: 맑음, 비, 눈. 그날 하루 내내 같고, 저장하지 않는다
import { expect, test } from 'vitest';
import { DRAFT } from '../data/hero';
import { isHouse } from '../data/places';
import { seasonOf } from '../data/season';
import { tick } from './live';
import { scenes } from './scene';
import { skyOf } from './season';
import { alone, settled, until } from './testkit';
import { createWorld, type World } from './world';

const DAY = 1440;
const at = (seed: number, day: number, h = 10) => { const w = createWorld(seed, { ...DRAFT, name: '나린', traits: ['brave', 'kind'] }); Object.assign(w, { t: (day - 1) * DAY + h * 60, day }); return settled(alone(w)); };
// 그 시드에서 처음으로 그 날씨인 날(from일째부터)
const first = (w: World, sky: string, from = 3) => { for (let d = from; d < from + 60; d++) if (skyOf(w, d) === sky) return d; throw Error(sky); };

test('1·2일째는 늘 맑고, 겨울에만 눈이 오고 겨울에는 비가 안 온다', () => {
  const n = { spring: 0, summer: 0, fall: 0, winter: 0 };
  for (let s = 1; s <= 60; s++) {
    const w = at(s, 1);
    expect([skyOf(w, 1), skyOf(w, 2)]).toEqual(['clear', 'clear']);
    for (let d = 3; d <= 58; d++) {
      const k = skyOf(w, d);
      expect(k === 'snow', `${d}일째 ${k}`).toBe(seasonOf(d) === 'winter' && k !== 'clear');
      if (k !== 'clear') n[seasonOf(d)]++;
    }
  }
  // 계절마다 날은 60판 × 14일 가량(봄은 1·2일째를 빼서 12일). 비 확률 봄 25, 여름 40, 가을 15, 겨울 눈 40
  const share = { spring: n.spring / (60 * 12), summer: n.summer / (60 * 14), fall: n.fall / (60 * 14), winter: n.winter / (60 * 14) };
  expect(share.spring).toBeGreaterThan(0.18); expect(share.spring).toBeLessThan(0.32);
  expect(share.summer).toBeGreaterThan(0.32); expect(share.summer).toBeLessThan(0.48);
  expect(share.fall).toBeGreaterThan(0.09); expect(share.fall).toBeLessThan(0.21);
  expect(share.winter).toBeGreaterThan(0.32); expect(share.winter).toBeLessThan(0.48);
});
test('같은 판의 같은 날은 언제 봐도 같은 날씨다', () => {
  const a = at(7, 1);
  const b = at(7, 20);
  for (let d = 1; d <= 30; d++) expect(skyOf(a, d)).toBe(skyOf(b, d));
});
test('비 오는 날 아침, 자라는 뙈기가 반나절 당겨지고 지금보다 앞으로는 안 간다. 눈은 그대로다', () => {
  const grown = (sky: 'rain' | 'snow') => {
    const w = at(3, 1);
    const d = first(w, sky, sky === 'snow' ? 22 : 3);
    Object.assign(w, { t: (d - 1) * DAY - 0.01, day: d - 1 });
    w.farm.beds = [{ crop: 'pumpkin', ripe: (d - 1) * DAY + 3 * DAY, seed: 'pumpkin' }, { crop: 'carrot', ripe: (d - 1) * DAY + 300, seed: 'carrot' }, { crop: null, ripe: 0, seed: null }];
    tick(w);
    expect(w.day).toBe(d);
    return w.farm.beds.map((b) => (b!.crop ? (b!.ripe - (d - 1) * DAY) / 60 : null));
  };
  const [far, near, none] = grown('rain');
  expect([far, none]).toEqual([3 * 24 - 12, null]);
  expect(near).toBeGreaterThanOrEqual(0); // 다섯 시간 남은 것은 지금 바로 다 자란다
  expect(near).toBeLessThan(0.1);
  expect(grown('snow')).toEqual([3 * 24, 5, null]);
});
test('비나 눈이 오면 그 상황 대사가 맞는다', () => {
  for (const sky of ['rain', 'snow'] as const) {
    const w0 = at(5, 1);
    const w = at(5, first(w0, sky, sky === 'snow' ? 22 : 3));
    const [p, q] = w.people.filter((x) => x.id !== 'me');
    expect(scenes(w, p, q)).toContain(sky);
    expect(scenes(w, p, q)).not.toContain(sky === 'rain' ? 'snow' : 'rain');
  }
});
test('비 오는 날 13시에는 맑은 날보다 주점과 집 안에 있는 사람이 많다', () => {
  const inside = (sky: 'rain' | 'clear') => {
    let [n, runs] = [0, 0];
    for (let s = 1; runs < 6; s++) {
      const w = createWorld(s);
      if (skyOf(w, 4) !== sky) continue;
      until(w, 4, 13);
      n += w.people.filter((p) => p.id !== 'me' && !p.hidden && (p.place === 'tavern' || isHouse(p.place))).length;
      runs++;
    }
    return n / runs;
  };
  const [wet, dry] = [inside('rain'), inside('clear')];
  expect(wet).toBeGreaterThan(dry + 0.5); // 여섯 판 평균 1.67과 0.83(2026-12-22)
}, 300_000);
