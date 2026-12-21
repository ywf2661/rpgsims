// 떠나는 사람의 말. 한 줄은 공백까지 14자. 일지 글은 「도르가가 {why} 마을을 떠났다.」에 들어간다
import type { Npc, Voice } from './folk';

// 머물러 본 뒤 눌러앉지 않기로 했을 때
export const MISFIT: Record<Voice, string> = { ban: '나랑은 안 맞나 봐', yo: '저랑은 안 맞나 봐요', old: '나와는 안 맞는구먼' };
// 사정이 생겼다: 사람마다 정해 둔 까닭. hint: 낌새가 있는 동안의 혼잣말, why: 일지에 드는 말
export const CALL: Record<Npc, { hint: string; why: string }> = {
  dorga: { hint: '더 센 놈이랑 붙고 싶다', why: '더 센 상대를 찾아' },
  miren: { hint: '산속 절이 자꾸 생각나요', why: '산속 절로 수행하러' },
  sera: { hint: '고향 숲이 그리워요', why: '고향 숲에 다녀오러' },
  fin: { hint: '큰 도시에 가 보고 싶어', why: '큰 도시에서 한몫 벌러' },
  azel: { hint: '옛 스승님을 뵙고 싶네', why: '옛 스승을 찾아' },
  rowen: { hint: '먼 마을에 환자가 있대요', why: '먼 마을의 환자를 돌보러' },
  bram: { hint: '산 밑 고향에 가 봐야겠군', why: '산 밑 고향에 다녀오러' },
  rina: { hint: '새 노래를 찾고 싶어요', why: '새 노래를 찾아' },
  osk: { hint: '바다가 자꾸 부르는구먼', why: '바다를 보러' },
  teo: { hint: '기사단 시험이 열린대요', why: '기사단 시험을 보러' },
  nia: { hint: '먼 숲 약초가 궁금해요', why: '먼 숲으로 약초를 찾아' },
  god: { hint: '옛 전우가 날 찾는다네', why: '옛 전우를 만나러' },
  mora: { hint: '큰 장이 선다던데', why: '큰 장에 물건을 팔러' },
  isol: { hint: '남쪽 별을 보고 싶어요', why: '남쪽 하늘의 별을 보러' },
  kail: { hint: '큰 사슴이 나타났대', why: '큰 사슴을 쫓아' },
  bern: { hint: '길이 또 나를 부르네', why: '수행을 이어 가려고' },
};
// 다른 까닭의 혼잣말(말투마다)과 일지에 드는 말
export const HINT: Record<'sulk' | 'hard' | 'misfit', Record<Voice, string>> = {
  sulk: { ban: '요즘 여기가 답답해', yo: '요즘 마음 둘 데가 없어요', old: '여기 정이 안 붙는구먼' },
  hard: { ban: '살기가 영 팍팍하네', yo: '요즘 살기가 힘드네요', old: '살림이 너무 어렵구먼' },
  misfit: { ban: '여긴 나랑 안 맞아', yo: '여기는 낯설기만 해요', old: '여긴 영 낯설구먼' },
};
export const WHY: Record<'sulk' | 'hard' | 'misfit', string> = { sulk: '서운한 마음에', hard: '살기가 힘들어', misfit: '이곳이 맞지 않아' };
// 누르면 보이는 한 줄
export const FAR = '요즘 어딘가 먼 곳을 보는 것 같아요.';
// 떠나는 사람의 인사, 배웅하는 이웃의 말, 붙잡혔을 때와 못 붙잡았을 때 떠나려던 사람의 대답
export const BYE: Record<Voice, string> = { ban: '다들 잘 있어', yo: '그동안 정말 고마웠어요', old: '다들 잘 지내게' };
export const SEE_OFF: Record<Voice, string> = { ban: '잘 가, 또 와', yo: '꼭 다시 와요', old: '몸 성히 가게' };
export const KEPT: Record<Voice, string> = { ban: '그래, 조금 더 있어 볼게', yo: '그럼 더 있어 볼게요', old: '허허, 더 있어 보겠네' };
export const LET: Record<Voice, string> = { ban: '미안, 마음은 정했어', yo: '고맙지만 가야 해요', old: '마음만 받겠네' };
// 붙잡을 때 내가 하는 말
export const HOLD = '조금만 더 있어 줘';
// 돌아와서 나와 처음 말을 나눌 때의 그동안 이야기. 사정은 사람마다, 다른 까닭은 말투마다
export const TALE: Record<Npc, string> & Record<'sulk' | 'hard' | 'misfit', Record<Voice, string>> = {
  dorga: '센 놈은 별로 없더라', miren: '절에서 마음을 닦았어요', sera: '고향 숲은 그대로였어요', fin: '도시는 돈 쓸 데만 많아',
  azel: '스승님은 정정하시더군', rowen: '환자는 다 나았어요', bram: '고향 쇠는 여전하더라',
  rina: '새 노래를 몇 곡 얻었어요', osk: '바다는 생각보다 짜더구먼', teo: '시험은 아깝게 떨어졌어요', nia: '귀한 약초를 찾았어요',
  god: '전우와 술 한잔했다네', mora: '장사가 꽤 쏠쏠했어', isol: '남쪽 별은 정말 밝았어요', kail: '사슴은 놓쳤지만 재밌었어', bern: '길에서 많이 배웠어',
  sulk: { ban: '그땐 내가 좀 그랬지', yo: '그땐 제가 속이 좁았어요', old: '그땐 내가 옹졸했네' },
  hard: { ban: '여기만 한 데가 없더라', yo: '역시 여기가 좋아요', old: '역시 여기가 편하구먼' },
  misfit: { ban: '다시 와 보니 괜찮네', yo: '다시 와 보니 정겨워요', old: '다시 와 보니 정이 가네' },
};
// 돌아온 사람과 처음 말을 나눌 때 내 말
export const WB = { ask: '어서 와, 잘 다녀왔어?', glad: '다시 봐서 반가워' };
