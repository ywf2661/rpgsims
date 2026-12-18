// 가구 종류
export type Kind = 'bed' | 'long' | 'small' | 'pot' | 'keg' | 'dummy' | 'bench' | 'counter' | 'stall' | 'board' | 'plot' | 'barn' | 'house' | 'cottage' | 'deco' | 'oven' | 'anvil' | 'rack' | 'desk';

const pair = [[-0.8, 0.85, 0.5, -1, 1], [0.8, 0.85, 0.5, 1, 1]];
// w·d: 차지하는 칸. slots: 자리마다 가운데 기준 [x, z, 바라보는 쪽(바퀴), 서는 칸 x, 서는 칸 z]
// seat: 앉아서 어울리는 가구, table: 밥 먹는 가구
export const KINDS: Record<Kind, { name: string; w: number; d: number; slots: number[][]; seat?: true; table?: true }> = {
  bed: { name: '침대', w: 2, d: 3, slots: [[0, 0, 0, 0.5, 2]] },
  long: { name: '긴 식탁', w: 3, d: 3, slots: [-1, 0, 1].flatMap((x) => [[x * 0.9, 1, 0.5, x, 2], [x * 0.9, -1, 0, x, -2]]), seat: true, table: true },
  small: { name: '작은 식탁', w: 1, d: 2, slots: [[0, 0.48, 0.5, 0, 1.5]], seat: true, table: true },
  pot: { name: '솥', w: 2, d: 2, slots: [[0.45, 1.05, 0.5, 0.5, 1.5], [-0.45, 1.05, 0.5, -0.5, 1.5]] },
  keg: { name: '술통', w: 2, d: 1, slots: [] },
  dummy: { name: '허수아비', w: 1, d: 1, slots: [[0, 0.9, 0.5, 0, 1]] },
  bench: { name: '벤치', w: 3, d: 1, slots: [[-0.8, 0, 0, -1, 1], [0.8, 0, 0, 1, 1]], seat: true },
  counter: { name: '주방', w: 3, d: 1, slots: pair },
  stall: { name: '시장', w: 3, d: 1, slots: pair },
  plot: { name: '밭', w: 3, d: 4, slots: [[0, 2.35, 0.5, 0, 2.5]] },
  barn: { name: '곳간', w: 2, d: 2, slots: [[0.45, 1.3, 0.5, 0.5, 1.5], [-0.45, 1.3, 0.5, -0.5, 1.5]] },
  house: { name: '새 건물', w: 4, d: 3, slots: [[-1.2, 1.85, 0.5, -1.5, 2], [1.2, 1.85, 0.5, 1.5, 2]] }, // 마을이 커지면 빈터에 선다(town.ts)
  cottage: { name: '새 집', w: 4, d: 3, slots: [[-1.2, 1.85, 0.5, -1.5, 2], [1.2, 1.85, 0.5, 1.5, 2]] }, // 새 사람의 집. 집터에 선다(nest.ts)
  deco: { name: '꾸밈', w: 1, d: 1, slots: [] }, // 자리 없이 칸만 막는 내 집 물건. 크기는 decor.ts의 ITEMS
  // 가게 안(shops.ts). 일꾼의 자리는 0번
  oven: { name: '화덕', w: 2, d: 2, slots: [[0, 1.05, 0.5, 0, 1.5]] }, // 앞에 서서 굽는다
  anvil: { name: '모루', w: 2, d: 1, slots: [[0, -0.85, 0, 0, -1]] }, // 뒤에 서서 앞을 보고 두드린다
  rack: { name: '무기 걸이', w: 3, d: 1, slots: pair }, // 대장간에서 사고 고치는 곳
  desk: { name: '계산대', w: 2, d: 1, slots: [[0, 0.85, 0.5, 0, 1]] }, // 여관 일꾼이 앞에 서서 맞는다
  board: { name: '게시판', w: 2, d: 1, slots: [[0.4, 0.85, 0.5, 0.5, 1], [-0.4, 0.85, 0.5, -0.5, 1]] },
};
