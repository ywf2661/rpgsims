// 나의 작은 바람: 갈래, 크기, 손으로만(놔둬도 스스로 하지 않는다), 칸 글·메뉴 글·일지 글, 성격 무게(설계 4절)
import type { Trait } from './hero';

export type Group = 'farm' | 'folk' | 'home' | 'town' | 'fight';
export type AimK = 'reap' | 'sow' | 'dig' | 'sell' | 'talk' | 'meal' | 'gift' | 'friend' | 'mend' | 'mate' | 'item' | 'robe' | 'soup' | 'give' | 'help' | 'feast' | 'browse' | 'work' | 'ev' | 'train' | 'hunt' | 'king' | 'boss';
export type Size = 0 | 1 | 2; // 작음, 보통, 큼
export const PAY = [8, 15, 30]; // 크기별 은화
export const ICON: Record<Group, string> = { farm: '🌱', folk: '💬', home: '🏠', town: '🏘', fight: '⚔️' };

// n: 상대 이름(사람 바람)이나 작물 이름(심기), j(받침 있을 때, 없을 때): 조사를 붙인 이름
type Text = (n: string, j: (a: string, b: string) => string) => string;
export type AimDef = { g: Group; size: Size; hand?: true; cell: Text; want: Text; done: Text; up?: Trait[]; down?: Trait[] };
const d = (g: Group, size: Size, cell: Text, want: Text, done: Text, up: Trait[] = [], down: Trait[] = [], hand?: true): AimDef => ({ g, size, cell, want, done, up, down, ...(hand ? { hand } : {}) });
const FIGHT_DOWN: Trait[] = ['timid'];

export const AIMS: Record<AimK, AimDef> = {
  reap: d('farm', 0, () => '밭 거두기', () => '밭에서 다 자란 것을 거두고 싶다.', () => '바라던 대로 밭에서 거두었다.', ['quiet']),
  sow: d('farm', 1, (n) => `${n} 심기`, (_, j) => `밭에 ${j('을', '를')} 심어 보고 싶다.`, (_, j) => `바라던 대로 밭에 ${j('을', '를')} 심었다.`),
  dig: d('farm', 2, () => '밭 늘리기', () => '밭을 한 뙈기 더 일구고 싶다.', () => '바라던 대로 밭을 한 뙈기 더 일궜다.', ['greedy']),
  sell: d('farm', 0, () => '거둔 것 팔기', () => '거둔 것을 내다 팔고 싶다.', () => '바라던 대로 거둔 것을 팔았다.', ['greedy'], ['kind']),
  talk: d('folk', 0, (_, j) => `${j('과', '와')} 이야기`, (_, j) => `${j('과', '와')} 이야기를 나누고 싶다.`, (_, j) => `바라던 대로 ${j('과', '와')} 이야기를 나눴다.`, ['talky'], ['quiet']),
  meal: d('folk', 1, (_, j) => `${j('과', '와')} 밥 먹기`, (_, j) => `${j('과', '와')} 밥을 같이 먹고 싶다.`, (_, j) => `바라던 대로 ${j('과', '와')} 밥을 먹었다.`, ['talky']),
  gift: d('folk', 1, (n) => `${n}에게 선물`, (n) => `${n}에게 선물을 하고 싶다.`, (n) => `바라던 대로 ${n}에게 선물을 했다.`, ['kind'], ['greedy']),
  friend: d('folk', 2, (_, j) => `${j('과', '와')} 친구 되기`, (_, j) => `${j('과', '와')} 친구가 되고 싶다.`, (_, j) => `바라던 대로 ${j('과', '와')} 친구가 되었다.`, ['talky']),
  mend: d('folk', 2, (_, j) => `${j('과', '와')} 화해`, (_, j) => `${j('과', '와')} 다시 잘 지내고 싶다.`, (_, j) => `바라던 대로 ${j('과', '와')} 사이가 풀렸다.`, ['hot']),
  mate: d('folk', 2, () => '동료 구하기', () => '함께 다닐 동료를 구하고 싶다.', () => '바라던 대로 동료가 생겼다.'),
  item: d('home', 1, () => '새 물건 들이기', () => '집에 새 물건을 하나 들이고 싶다.', () => '바라던 대로 집에 새 물건을 들였다.', ['quiet', 'easy'], [], true),
  robe: d('home', 1, () => '새 옷 입기', () => '새 옷을 사 입고 싶다.', () => '바라던 대로 새 옷을 사 입었다.', [], [], true),
  soup: d('home', 0, () => '집밥 먹기', () => '집에서 스프를 끓여 먹고 싶다.', () => '바라던 대로 집에서 스프를 먹었다.', ['timid', 'quiet', 'easy'], ['brave', 'talky']),
  give: d('town', 0, () => '곳간에 보태기', () => '마을 곳간에 무언가 보태고 싶다.', () => '바라던 대로 곳간에 보탰다.', ['timid', 'kind']),
  help: d('town', 1, () => '짓는 일 거들기', () => '짓는 일을 한 시간 거들고 싶다.', () => '바라던 대로 짓는 일을 거들었다.', ['kind']),
  feast: d('town', 1, () => '한턱내기', () => '주점에서 한턱내고 싶다.', () => '바라던 대로 주점에서 한턱냈다.', ['kind', 'talky'], ['greedy', 'quiet'], true), // 손님이 둘 넘게 있어야 해서 내가 고른다
  browse: d('town', 0, () => '시장 구경', () => '시장을 한 바퀴 구경하고 싶다.', () => '바라던 대로 시장을 구경했다.', ['timid', 'easy'], ['hot']),
  work: d('town', 0, () => '일거리 하기', () => '게시판 일거리를 하나 하고 싶다.', () => '바라던 대로 일거리를 마쳤다.', ['greedy'], ['easy']),
  ev: d('town', 1, () => '마을 일 돕기', () => '마을에 생긴 일을 돕고 싶다.', () => '바라던 대로 마을 일을 도왔다.', ['brave']),
  train: d('fight', 0, () => '훈련하기', () => '훈련장에서 땀을 흘리고 싶다.', () => '바라던 대로 훈련장에서 땀을 흘렸다.', ['brave'], [...FIGHT_DOWN, 'easy']),
  hunt: d('fight', 0, () => '초원 사냥', () => '초원에서 괴물을 잡고 싶다.', () => '바라던 대로 초원에서 괴물을 잡았다.', ['brave', 'hot'], FIGHT_DOWN),
  king: d('fight', 2, () => '대왕슬라임', () => '대왕슬라임을 잡고 싶다.', () => '바라던 대로 대왕슬라임을 잡았다.', ['brave'], FIGHT_DOWN),
  boss: d('fight', 2, () => '2층 주인 잡기', () => '던전 2층의 주인을 잡고 싶다.', () => '바라던 대로 던전 2층의 주인을 잡았다.', [], FIGHT_DOWN, true), // 던전에 들어가는 것은 내가 정한다
};
// 인생 목표가 미는 바람
export const GOAL_AIMS: Record<'master' | 'rich' | 'trader', AimK[]> = {
  master: ['train', 'hunt', 'king', 'boss', 'mate'],
  rich: ['reap', 'sow', 'dig', 'sell', 'work'],
  trader: ['talk', 'meal', 'gift', 'friend', 'mend', 'browse', 'feast'],
};
// 「하러 가기」로 그곳에 와 있으면 내가 고를 일
export const HERE: Partial<Record<AimK, string>> = {
  item: '꾸미기에서 물건을 골라요.', robe: '시장 노점에서 옷을 골라요.', feast: '주점 계산대에서 한턱내요.',
  hunt: '초원의 괴물을 눌러 싸워요.', king: '대왕슬라임을 찾아 싸워요.', boss: '2층으로 내려가 주인과 싸워요.',
};
export const LEFT = ['오늘까지', '내일까지', '모레까지'];
export const WON = (n: number) => `바람을 이뤘어요! 은화 ${n}닢`;
export const EMPTY = '내일 아침에 새 바람이 생겨요';
