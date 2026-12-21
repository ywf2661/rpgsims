// 던전 작전: 한 번 정하면 바꿀 때까지 던전의 고비와 돌아와서 나누기를 이대로 넘긴다
export type Mood = 'careful' | 'normal' | 'rush';
export type Plan = { mood: Mood; spot: 'front' | 'back'; back: 'half' | 'low' | 'never'; potion: 'save' | 'use'; aim: 'weak' | 'strong'; share: 'even' | 'some' | 'keep' };
export const PLAN: { [K in keyof Plan]: { name: string; opts: Record<Plan[K], string> } } = {
  mood: { name: '싸우는 태도', opts: { careful: '조심', normal: '보통', rush: '몰아치기' } },
  spot: { name: '동료 자리', opts: { front: '앞에서 막기', back: '뒤에서 돕기' } },
  back: { name: '물러날 때', opts: { half: '반쯤 다치면', low: '많이 다치면', never: '버틸 때까지' } },
  potion: { name: '물약', opts: { save: '아끼기', use: '바로 쓰기' } },
  aim: { name: '노릴 상대', opts: { weak: '약한 놈부터', strong: '센 놈부터' } },
  share: { name: '은화 나누기', opts: { even: '똑같이', some: '조금씩', keep: '내가 다' } },
};
export const PLAN_KEYS = Object.keys(PLAN) as (keyof Plan)[];
// 지금 움직임과 가장 가깝게: 4분의 1 아래에서 마시고 물러나고, 은화는 똑같이
export const BASE_PLAN: Plan = { mood: 'normal', spot: 'back', back: 'low', potion: 'save', aim: 'weak', share: 'even' };
