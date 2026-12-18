// 캐릭터 만들기의 표와 점수 계산
import { HAIRS, HAIR_COLORS, SKINS, type Hair } from './looks';
import { STYLES } from './decor';

export type Job = 'warrior' | 'monk' | 'ranger' | 'rogue' | 'wizard' | 'cleric';
export type Trait = 'timid' | 'brave' | 'greedy' | 'kind' | 'talky' | 'quiet' | 'hot' | 'easy';
export type Stat = 'str' | 'dex' | 'wis' | 'vit' | 'cha';
export type Need = 'food' | 'sleep' | 'social';
export type Goal = 'master' | 'rich' | 'trader';
export type Color = 0 | 1 | 2 | 3;
export type Hero = {
  name: string; job: Job; color: Color; traits: Trait[];
  needs: Record<Need, -1 | 0 | 1>; // -1 천천히 준다, 1 빨리 준다
  stats: Record<Stat, number>; silver: number; goal: Goal;
  hair: Hair; hairColor: number; skin: number; outfit: Job; // 겉모습(looks.ts). color는 옷 색. 색 −1은 원래 그림의 색(예전 저장)
  house: number; // 집 모양(decor.ts의 STYLES)
};

export const JOBS: Record<Job, { name: string; model: string; stat: Stat }> = {
  warrior: { name: '전사', model: 'Warrior', stat: 'str' },
  monk: { name: '수도사', model: 'Monk', stat: 'str' },
  ranger: { name: '궁수', model: 'Ranger', stat: 'dex' },
  rogue: { name: '도적', model: 'Rogue', stat: 'dex' },
  wizard: { name: '마법사', model: 'Wizard', stat: 'wis' },
  cleric: { name: '성직자', model: 'Cleric', stat: 'wis' },
};
// note: 놔뒀을 때의 모습. not: 함께 못 고르는 성격
export const TRAITS: Record<Trait, { name: string; note: string; not: Trait }> = {
  timid: { name: '겁이 많다', note: '저녁 8시면 집에 들어가고, 위험하면 도망쳐요.', not: 'brave' },
  brave: { name: '용감하다', note: '틈만 나면 훈련하고, 싸움에서 물러서지 않아요.', not: 'timid' },
  greedy: { name: '욕심이 많다', note: '일거리부터 찾고, 싸우다가도 은화를 주워요.', not: 'kind' },
  kind: { name: '인심이 좋다', note: '가끔 남의 밥값을 내줘요.', not: 'greedy' },
  talky: { name: '말이 많다', note: '먼저 다가가 말을 걸어요. 괴물한테도요.', not: 'quiet' },
  quiet: { name: '말이 없다', note: '혼자 있기를 좋아하고, 하나만 끝까지 노려요.', not: 'talky' },
  hot: { name: '욱한다', note: '말실수를 자주 하고, 싸울 때 먼저 달려들어요.', not: 'easy' },
  easy: { name: '느긋하다', note: '늦잠을 자고, 싸울 때도 서두르지 않아요.', not: 'hot' },
};
export const STATS: Record<Stat, string> = { str: '힘', dex: '민첩', wis: '지혜', vit: '체력', cha: '매력' };
export const NEEDS: Record<Need, string> = { food: '배부름', sleep: '기운', social: '어울림' };
export const GOALS: Record<Goal, { name: string; note: string }> = {
  master: { name: '던전마스터', note: '모든 던전의 주인이 되는 게 꿈이에요. 틈틈이 훈련해요.' },
  rich: { name: '부자', note: '큰돈을 모으는 게 꿈이에요. 일거리를 자주 찾아요.' },
  trader: { name: '거상', note: '온 세상을 누비는 상인이 꿈이에요. 시장과 사람을 좋아해요.' },
};

export const POINTS = 12;
export const STAT_MIN = 3;
export const STAT_MAX = 8;
export const SILVER_MIN = 20;
export const SILVER_MAX = 200;
export const SILVER_STEP = 20; // 1점에 은화 20닢
export const NAME_MAX = 6;

export const DRAFT: Hero = {
  name: '', job: 'warrior', color: 0, traits: [], needs: { food: 0, sleep: 0, social: 0 },
  stats: { str: STAT_MIN, dex: STAT_MIN, wis: STAT_MIN, vit: STAT_MIN, cha: STAT_MIN }, silver: SILVER_MIN, goal: 'master',
  hair: 'warrior', hairColor: 0, skin: 0, outfit: 'warrior', house: 0,
};

const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
export const keys = <K extends string>(o: Record<K, unknown>) => Object.keys(o) as K[];
// 남은 점수
export const left = (h: Hero) => POINTS - sum(Object.values(h.stats).map((v) => v - STAT_MIN)) - (h.silver - SILVER_MIN) / SILVER_STEP + sum(Object.values(h.needs));

export function problem(h: Hero): string | null {
  const n = [...h.name.trim()].length;
  if (!n) return '이름을 적어 주세요.';
  if (n > NAME_MAX) return '이름은 여섯 자까지 쓸 수 있어요.';
  const [a, b] = h.traits;
  if (h.traits.length !== 2 || a === b) return '성격을 두 가지 골라 주세요.';
  if (TRAITS[a].not === b) return '함께 고를 수 없는 성격이에요.';
  if (left(h) < 0) return '점수를 너무 많이 썼어요.';
  return null;
}

// 저장을 읽을 때: 손댔거나 깨진 값을 거른다
export function isHero(v: unknown): v is Hero {
  const h = v as Hero;
  const obj = (o: unknown) => typeof o === 'object' && o !== null;
  const int = (x: unknown, lo: number, hi: number) => Number.isInteger(x) && (x as number) >= lo && (x as number) <= hi;
  return obj(h) && typeof h.name === 'string' && Object.hasOwn(JOBS, h.job) && int(h.color, 0, 3) && Object.hasOwn(GOALS, h.goal)
    && Array.isArray(h.traits) && h.traits.every((t) => Object.hasOwn(TRAITS, t))
    && obj(h.needs) && Object.keys(h.needs).length === 3 && keys(NEEDS).every((k) => int(h.needs[k], -1, 1))
    && obj(h.stats) && Object.keys(h.stats).length === 5 && keys(STATS).every((k) => int(h.stats[k], STAT_MIN, STAT_MAX))
    && int(h.silver, SILVER_MIN, SILVER_MAX) && h.silver % SILVER_STEP === 0
    && Object.hasOwn(HAIRS, h.hair) && int(h.hairColor, -1, HAIR_COLORS.length - 1) && int(h.skin, -1, SKINS.length - 1) && Object.hasOwn(JOBS, h.outfit) && int(h.house, 0, STYLES.length - 1) && !problem(h);
}

const NAMES = ['나린', '가온', '다온', '라온', '마루', '바름', '새벽', '아라', '온새', '이든', '재하', '찬솔', '하람', '해솔', '유하', '도담', '로아', '미르', '보라', '시아'];
export function randomHero(r: () => number): Hero {
  const pick = <T>(a: readonly T[]) => a[Math.floor(r() * a.length)];
  const first = pick(keys(TRAITS));
  const job = pick(keys(JOBS));
  const h: Hero = {
    name: pick(NAMES), job, outfit: job, hair: pick(keys(HAIRS)), hairColor: Math.floor(r() * HAIR_COLORS.length), skin: Math.floor(r() * SKINS.length), color: Math.floor(r() * 4) as Color, goal: pick(keys(GOALS)),
    traits: [first, pick(keys(TRAITS).filter((t) => t !== first && t !== TRAITS[first].not))],
    needs: { food: pick([-1, 0, 1]), sleep: pick([-1, 0, 1]), social: pick([-1, 0, 1]) }, stats: { ...DRAFT.stats }, silver: SILVER_MIN, house: 0,
  };
  while (left(h) > 0) {
    const k = pick([...keys(STATS), 'silver' as const]);
    if (k === 'silver') { if (h.silver < SILVER_MAX) h.silver += SILVER_STEP; } else if (h.stats[k] < STAT_MAX) h.stats[k]++;
  }
  h.house = Math.floor(r() * STYLES.length);
  return h;
}
