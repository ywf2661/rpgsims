// 마을 사람. 원래 여섯(FOLK)은 이 차례로 집과 모험을 떠나는 날이 정해진다. 새 사람(COMERS)은 마을이 커지면 하나씩 온다
import type { Color, Job, Stat, Trait } from './hero';
import type { Hair } from './looks';
import type { PlaceId } from './places';
import type { Cell } from '../sim/path';
import type { Anim } from '../sim/world';

export type Npc = 'dorga' | 'miren' | 'sera' | 'fin' | 'azel' | 'rowen' | 'bram' | 'rina' | 'osk' | 'teo' | 'nia' | 'god' | 'mora' | 'isol' | 'kail' | 'bern';
export const FOLK: Npc[] = ['dorga', 'miren', 'sera', 'fin', 'azel', 'rowen'];
export const COMERS: Npc[] = ['bram', 'rina', 'osk', 'teo', 'nia', 'god', 'mora', 'isol', 'kail', 'bern'];
export const ALL: Npc[] = [...FOLK, ...COMERS];
// 대사를 손으로 다 쓴 사람(원래 여섯과 브람)과, 자기 말 몇 줄만 쓰고 나머지는 말투 묶음(lines.ts의 PACK)에서 가져오는 새 사람
export const HAND: Npc[] = [...FOLK, 'bram'];
export const OWN: Npc[] = COMERS.filter((id) => !HAND.includes(id));
// 말투: 반말, 해요, 어르신
export type Voice = 'ban' | 'yo' | 'old';
export const VOICE: Record<Npc, Voice> = { dorga: 'ban', fin: 'ban', miren: 'yo', sera: 'yo', rowen: 'yo', azel: 'old', bram: 'ban', rina: 'yo', osk: 'old', teo: 'yo', nia: 'yo', god: 'old', mora: 'ban', isol: 'yo', kail: 'ban', bern: 'ban' };
export type Sheet = { name: string; job: Job; color: Color; traits: Trait[]; stats: Record<Stat, number> };
// 새 사람만: 정해 둔 겉모습, 소품 꾸러미(tools/kits.py), 종족, 싸우지 않고 마을 일을 하나(worker), 맡는 가게, 알림에 붙는 한 줄(title), 자기소개(intro)
export type Look = { outfit: Job; color: Color | null; hair: Hair; hairColor: number | null; skin: number };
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
  // 엘프 음유시인. 말이 많고 인심이 좋다. 저녁마다 주점에서 노래한다
  rina: { name: '리나', job: 'ranger', color: 0, traits: ['talky', 'kind'], likes: 'kind', hates: 'greedy', stats: { str: 3, dex: 6, wis: 4, vit: 4, cha: 8 },
    look: { outfit: 'ranger', color: 3, hair: 'warrior', hairColor: 2, skin: 0 }, kit: 'rina', race: 'elf', worker: true, title: '노래하는 음유시인', intro: '리나예요. 노래를 불러요' },
  // 바닷가에서 온 늙은 하플링 요리사. 느긋하고 인심이 좋다. 주점 부엌에서, 빵집이 있으면 빵집에서 일한다
  osk: { name: '오스크', job: 'monk', color: 0, traits: ['easy', 'kind'], likes: 'easy', hates: 'hot', stats: { str: 4, dex: 5, wis: 5, vit: 5, cha: 5 },
    look: { outfit: 'monk', color: 0, hair: 'monk', hairColor: 4, skin: 1 }, kit: 'osk', race: 'halfling', worker: true, shop: 'bakery', title: '바닷가에서 온 요리사', intro: '오스크라네. 요리를 하지' },
  // 기사가 되고 싶은 젊은이. 용감하고 말이 많다. 훈련하고 모험을 떠난다
  teo: { name: '테오', job: 'warrior', color: 0, traits: ['brave', 'talky'], likes: 'brave', hates: 'timid', stats: { str: 6, dex: 5, wis: 3, vit: 6, cha: 5 },
    look: { outfit: 'warrior', color: 2, hair: 'warrior', hairColor: 1, skin: 0 }, kit: 'teo', title: '기사를 꿈꾸는 젊은이', intro: '테오예요. 꿈은 기사예요' },
  // 약초를 캐는 엘프. 겁이 많고 말이 없다. 밭 가장자리에서 약초를 캔다
  nia: { name: '니아', job: 'cleric', color: 0, traits: ['timid', 'quiet'], likes: 'quiet', hates: 'hot', stats: { str: 2, dex: 5, wis: 7, vit: 4, cha: 4 },
    look: { outfit: 'cleric', color: null, hair: 'ranger', hairColor: null, skin: 0 }, kit: 'nia', race: 'elf', worker: true, title: '약초를 캐는 엘프', intro: '니아예요… 약초를 캐요' },
  // 은퇴한 드워프 용병. 욱하고 욕심이 많다. 마을 어귀를 지키고 모험도 떠난다
  god: { name: '고드', job: 'warrior', color: 0, traits: ['hot', 'greedy'], likes: 'greedy', hates: 'timid', stats: { str: 8, dex: 3, wis: 4, vit: 7, cha: 3 },
    look: { outfit: 'warrior', color: 1, hair: 'monk', hairColor: 4, skin: 2 }, kit: 'god', race: 'dwarf', title: '은퇴한 용병', intro: '고드일세. 용병이었지' },
  // 떠돌이 장사꾼. 욕심이 많고 말이 많다. 시장 노점 뒤에 선다
  mora: { name: '모라', job: 'rogue', color: 0, traits: ['greedy', 'talky'], likes: 'talky', hates: 'kind', stats: { str: 3, dex: 6, wis: 4, vit: 4, cha: 7 },
    look: { outfit: 'rogue', color: 0, hair: 'warrior', hairColor: 0, skin: 1 }, kit: 'mora', worker: true, title: '떠돌이 장사꾼', intro: '모라야. 싸게 줄게' },
  // 별을 보는 엘프 학자. 말이 없고 느긋하다. 밤에 광장에서 별을 본다
  isol: { name: '이솔', job: 'wizard', color: 0, traits: ['quiet', 'easy'], likes: 'quiet', hates: 'talky', stats: { str: 2, dex: 4, wis: 8, vit: 3, cha: 5 },
    look: { outfit: 'wizard', color: 3, hair: 'warrior', hairColor: 4, skin: 0 }, kit: 'isol', race: 'elf', worker: true, title: '별을 보는 학자', intro: '이솔이에요. 별을 봐요' },
  // 초원의 사냥꾼. 용감하고 느긋하다. 초원에서 사냥한다
  kail: { name: '카일', job: 'ranger', color: 0, traits: ['brave', 'easy'], likes: 'easy', hates: 'hot', stats: { str: 5, dex: 7, wis: 3, vit: 5, cha: 4 },
    look: { outfit: 'ranger', color: 0, hair: 'warrior', hairColor: 0, skin: 3 }, kit: 'kail', title: '초원의 사냥꾼', intro: '카일이야. 사냥을 하지' },
  // 길 위의 수행자. 인심이 좋고 용감하다. 아침마다 벤치 옆에서 마음을 닦는다
  bern: { name: '베른', job: 'monk', color: 0, traits: ['kind', 'brave'], likes: 'kind', hates: 'greedy', stats: { str: 5, dex: 4, wis: 6, vit: 6, cha: 4 },
    look: { outfit: 'monk', color: 2, hair: 'monk', hairColor: 1, skin: 2 }, kit: 'bern', worker: true, title: '길 위의 수행자', intro: '베른이야. 길에서 살지' },
};

// 가게를 맡지 않은 새 사람의 일 자리: place의 at 중 한 칸에 서서 face 쪽을 보고 anim을 한다. hours: [시작, 끝) 시각
export type Post = { place: PlaceId; at: [stand: Cell, face: Cell][]; anim: Anim; hours: [number, number][] };
export const POST: Partial<Record<Npc, Post>> = {
  rina: { place: 'tavern', at: [[[10, 7], [6, 6]], [[11, 7], [7, 6]]], anim: 'talk', hours: [[18, 21]] }, // 저녁마다 주점 구석에서 노래한다
  osk: { place: 'tavern', at: [[[4, 1], [4, 0]]], anim: 'use', hours: [[10, 13], [16, 19]] }, // 주방과 술통 사이에서 음식을 만든다. 빵집이 있으면 빵집 일꾼이다
  nia: { place: 'farm', at: [[[1, 10], [0, 11]], [[14, 10], [15, 11]], [[1, 1], [0, 0]], [[14, 1], [15, 0]]], anim: 'kneel', hours: [[9, 15]] }, // 밭 가장자리에서 약초를 캔다
  god: { place: 'village', at: [[[34, 10], [39, 10]], [[35, 10], [39, 10]]], anim: 'fold', hours: [[9, 12], [14, 16]] }, // 마을 어귀 오솔길을 지킨다
  mora: { place: 'village', at: [[[16, 6], [16, 7]], [[21, 6], [21, 7]]], anim: 'talk', hours: [[9, 17]] }, // 시장 노점 뒤에 선다
  isol: { place: 'village', at: [[[10, 10], [10, 4]], [[11, 11], [11, 4]]], anim: 'idle', hours: [[20, 23]] }, // 밤에 광장에서 별을 본다
  bern: { place: 'village', at: [[[16, 13], [15, 13]], [[16, 14], [15, 14]]], anim: 'kneel', hours: [[6, 9]] }, // 아침에 벤치 옆에서 마음을 닦는다
};
