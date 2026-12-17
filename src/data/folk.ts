// 마을 사람 여섯. 이 차례로 집과 모험을 떠나는 날이 정해진다
import type { Color, Job, Stat, Trait } from './hero';

export type Npc = 'dorga' | 'miren' | 'sera' | 'fin' | 'azel' | 'rowen';
export const FOLK: Npc[] = ['dorga', 'miren', 'sera', 'fin', 'azel', 'rowen'];
// 말투: 반말, 해요, 어르신
export type Voice = 'ban' | 'yo' | 'old';
export const VOICE: Record<Npc, Voice> = { dorga: 'ban', fin: 'ban', miren: 'yo', sera: 'yo', rowen: 'yo', azel: 'old' };
export type Sheet = { name: string; job: Job; color: Color; traits: Trait[]; stats: Record<Stat, number> };
export const CAST: Record<Npc, Sheet & { likes: Trait; hates: Trait }> = {
  dorga: { name: '도르가', job: 'warrior', color: 0, traits: ['brave', 'hot'], likes: 'brave', hates: 'timid', stats: { str: 7, dex: 4, wis: 3, vit: 6, cha: 4 } },
  miren: { name: '미렌', job: 'monk', color: 0, traits: ['quiet', 'easy'], likes: 'easy', hates: 'talky', stats: { str: 6, dex: 5, wis: 4, vit: 5, cha: 4 } },
  sera: { name: '세라', job: 'ranger', color: 0, traits: ['timid', 'kind'], likes: 'kind', hates: 'hot', stats: { str: 3, dex: 7, wis: 4, vit: 4, cha: 5 } },
  fin: { name: '핀', job: 'rogue', color: 0, traits: ['greedy', 'talky'], likes: 'greedy', hates: 'quiet', stats: { str: 3, dex: 7, wis: 3, vit: 4, cha: 6 } },
  azel: { name: '아젤', job: 'wizard', color: 0, traits: ['talky', 'timid'], likes: 'talky', hates: 'hot', stats: { str: 3, dex: 3, wis: 8, vit: 3, cha: 5 } },
  rowen: { name: '로웬', job: 'cleric', color: 0, traits: ['kind', 'brave'], likes: 'brave', hates: 'greedy', stats: { str: 4, dex: 3, wis: 7, vit: 5, cha: 5 } },
};
