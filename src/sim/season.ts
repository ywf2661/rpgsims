// 날씨: 그날 하루 내내 같다. 판의 시드와 날짜에서 계산하고 저장하지 않는다
import { SEASON, seasonOf, type Sky } from '../data/season';
import { hash } from './floor';
import type { World } from './world';

// 1·2일째는 늘 맑다(첫인상). 겨울에는 비 대신 눈
export const skyOf = (w: World, day = w.day): Sky => {
  const s = seasonOf(day);
  return day > 2 && hash(w.root, day, 'sky') % 100 < SEASON[s].wet ? (s === 'winter' ? 'snow' : 'rain') : 'clear';
};
// 비나 눈이 와서 지붕 밑을 찾는 날
export const wet = (w: World) => skyOf(w) !== 'clear';
