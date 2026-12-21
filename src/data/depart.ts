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
