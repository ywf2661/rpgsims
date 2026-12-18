// 마을 사람. 원래 여섯(FOLK)은 이 차례로 집과 모험을 떠나는 날이 정해진다. 새 사람(COMERS)은 마을이 커지면 하나씩 온다
import type { Color, Job, Stat, Trait } from './hero';
import type { Hair } from './looks';

export type Npc = 'dorga' | 'miren' | 'sera' | 'fin' | 'azel' | 'rowen' | 'bram';
export const FOLK: Npc[] = ['dorga', 'miren', 'sera', 'fin', 'azel', 'rowen'];
export const COMERS: Npc[] = ['bram'];
export const ALL: Npc[] = [...FOLK, ...COMERS];
// 말투: 반말, 해요, 어르신
export type Voice = 'ban' | 'yo' | 'old';
export const VOICE: Record<Npc, Voice> = { dorga: 'ban', fin: 'ban', miren: 'yo', sera: 'yo', rowen: 'yo', azel: 'old', bram: 'ban' };
export type Sheet = { name: string; job: Job; color: Color; traits: Trait[]; stats: Record<Stat, number> };
// 새 사람만: 정해 둔 겉모습, 소품 꾸러미(tools/kits.py), 종족, 싸우지 않고 마을 일을 하나(worker), 맡는 가게, 알림에 붙는 한 줄(title), 자기소개(intro)
export type Look = { outfit: Job; color: Color | null; hair: Hair; hairColor: number; skin: number };
export type Comer = { look: Look; kit: string; race?: 'dwarf' | 'elf' | 'halfling'; worker?: true; shop?: 'bakery' | 'smithy' | 'inn'; title: string; intro: string };
export const CAST: Record<Npc, Sheet & { likes: Trait; hates: Trait } & Partial<Comer>> = {
  dorga: { name: '도르가', job: 'warrior', color: 0, traits: ['brave', 'hot'], likes: 'brave', hates: 'timid', stats: { str: 7, dex: 4, wis: 3, vit: 6, cha: 4 } },
  miren: { name: '미렌', job: 'monk', color: 0, traits: ['quiet', 'easy'], likes: 'easy', hates: 'talky', stats: { str: 6, dex: 5, wis: 4, vit: 5, cha: 4 } },
  sera: { name: '세라', job: 'ranger', color: 0, traits: ['timid', 'kind'], likes: 'kind', hates: 'hot', stats: { str: 3, dex: 7, wis: 4, vit: 4, cha: 5 } },
  fin: { name: '핀', job: 'rogue', color: 0, traits: ['greedy', 'talky'], likes: 'greedy', hates: 'quiet', stats: { str: 3, dex: 7, wis: 3, vit: 4, cha: 6 } },
  azel: { name: '아젤', job: 'wizard', color: 0, traits: ['talky', 'timid'], likes: 'talky', hates: 'hot', stats: { str: 3, dex: 3, wis: 8, vit: 3, cha: 5 } },
  rowen: { name: '로웬', job: 'cleric', color: 0, traits: ['kind', 'brave'], likes: 'brave', hates: 'greedy', stats: { str: 4, dex: 3, wis: 7, vit: 5, cha: 5 } },
  // 드워프 대장장이. 무뚝뚝하고 욱한다. 손을 놀리는 느긋한 사람을 못마땅해한다. 싸우지 않고 대장간(없으면 마을 곳곳)에서 일한다
  bram: { name: '브람', job: 'warrior', color: 0, traits: ['quiet', 'hot'], likes: 'quiet', hates: 'easy', stats: { str: 8, dex: 4, wis: 3, vit: 7, cha: 3 },
    look: { outfit: 'cleric', color: null, hair: 'wizard', hairColor: 3, skin: 1 }, kit: 'bram', race: 'dwarf', worker: true, shop: 'smithy', title: '떠돌던 대장장이', intro: '브람이다. 쇠를 다룬다' },
};
