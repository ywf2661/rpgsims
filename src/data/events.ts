// 뜻밖의 일의 글. cue: 낌새에 곁의 마을 사람이 하는 말(14자까지), start: 벌어질 때 일지, end: 결과마다 일지(두 벌 이상)
import type { Stat } from './hero';

export type Say = { cue: string[]; start: string[]; end: Record<string, string[]> };
// 쉬운 정도를 숫자 대신 글로
export const EASY: Record<Stat, string> = { str: '힘이 세면 쉬워요.', dex: '민첩하면 쉬워요.', wis: '지혜로우면 쉬워요.', vit: '체력이 좋으면 쉬워요.', cha: '매력이 있으면 쉬워요.' };

export const SAY = {
  dry: {
    cue: ['술통이 텅 빈 것 같아', '저녁에 마실 술 있나?', '술통 소리가 가볍네'],
    start: ['주점 술통이 바닥났다.', '주점에 술이 다 떨어졌다.'],
    end: {
      fetch: ['이웃 마을에서 술을 사 왔다.', '이웃 마을까지 다녀와 술통을 채웠다.'],
      tasty: ['밀로 담근 술이 뜻밖에 맛있다.', '직접 담근 술이 제법 맛있게 익었다.'],
      odd: ['밀로 담근 술 맛이 좀 이상하다.', '직접 담근 술에서 묘한 맛이 난다.'],
      tea: ['술 대신 차를 마시자고 하니 다들 좋아했다.', '오늘은 다 같이 술 대신 차를 마시기로 했다.'],
      sulk: ['차를 마시자고 했지만 다들 시큰둥하다.', '술 대신 차라니, 다들 투덜거린다.'],
      auto: ['이웃들이 술을 조금 구해 왔지만 모자라다.', '이웃들이 남은 술을 겨우 긁어모았다.'],
    },
  },
} satisfies Record<string, Say>;
export const DRY = {
  title: '주점에 술이 떨어졌어요.', more: '오늘 저녁에 마실 술이 없대요.',
  choices: { fetch: '이웃 마을에서 사 온다', brew: '밀로 직접 담근다', tea: '차를 마시자고 한다' },
  fetch: '은화 20닢이 들고 네 시간쯤 걸려요.', brew: '거둔 밀로 담가요. 맛은 그날 운이에요.',
  gold: '은화가 모자라요.', wheat: '거둔 밀이 없어요.',
};
