// 장소 표. 새 장소는 여기에 더한다
import type { Cell } from '../sim/path';
import type { Kind } from './furniture';
import { HOMES } from './homes';

export type HouseId = 'house1' | 'house2' | 'house3'; // 원래 여섯의 집. 둘씩 산다
export const HOUSES: HouseId[] = ['house1', 'house2', 'house3'];
export type NestId = 'nest1' | 'nest2' | 'nest3' | 'nest4' | 'nest5'; // 새 사람의 집. 집터(SITES)마다 하나
export const NESTS: NestId[] = ['nest1', 'nest2', 'nest3', 'nest4', 'nest5'];
export type Dwelling = HouseId | NestId; // 마을 사람이 들어가 사는 집
export type ShopId = 'shop1' | 'shop2'; // 가게 안. 빈터(LOTS)마다 하나이고, 무엇이 있는지는 지은 가게(shops.ts)가 정한다
export const SHOPS: ShopId[] = ['shop1', 'shop2'];
export type PlaceId = 'home' | 'upstairs' | 'tavern' | 'village' | 'farm' | 'meadow' | 'cave1' | 'cave2' | 'cave3' | 'cave4' | 'cave5' | Dwelling | ShopId;
export type Exit = { to: PlaceId; cell: Cell; arrive: Cell; tier?: number }; // cell에서 나가면 to의 arrive에 선다. 바깥에서는 첫 길이 들어온 길이다. tier: 내 집이 이 단계가 되어야 열린다
type Place = {
  name: string; w: number; h: number;
  solid: [x: number, z: number, w: number, d: number][]; // 건물
  exits: Exit[];
  furn: [kind: Kind, x: number, z: number, r: number][]; // r: 90도씩 돌린 횟수
};
export const DOORS: Cell[] = [[12, 4], [18, 4], [23, 4]]; // 마을 사람 집의 문. 한 집에 둘씩 산다
// 집 안: 침대 둘, 솥, 긴 식탁은 같은 자리. solid는 꾸밈 소품(homes.ts)이 차지하는 칸
const house = (h: HouseId, solid: Place['solid']): Place => ({
  name: HOMES[h].name, w: 10, h: 8, solid,
  exits: [{ to: 'village', cell: [5, 0], arrive: DOORS[HOUSES.indexOf(h)] }],
  furn: [['bed', 0, 0, 0], ['bed', 2, 0, 0], ['pot', 8, 0, 0], ['long', 4, 4, 0]],
});
// ── 넓어지는 마을 ──
// 마을 땅은 처음부터 40×31칸이고, 아직 안 연 곳은 숲이다. 지은 건물마다 차례대로 하나씩 연다(town.ts의 opened)
export const ROOM: Cell = [28, 23]; // 처음에 열린 땅
export const TRAIL: [x: number, z: number, w: number] = [28, 10, 12]; // 숲 사이로 초원까지 난 오솔길
// side: 일지에 쓰는 쪽, size: 열고 난 뒤의 땅, sites: 집터(4×3칸, 문은 앞쪽 가운데), bench: 쉼터 벤치,
// spot: 쉼터의 우물이나 꽃밭(길을 막는다), chop: 걷어 내는 날 나무를 베는 자리와 바라보는 곳
export type Wide = { side: string; size: Cell; sites: Cell[]; bench: Cell; spot: [x: number, z: number, w: number, d: number]; look: 'well' | 'flowers'; chop: [stand: Cell, face: Cell][] };
export const WIDE: Wide[] = [
  { side: '동쪽', size: [40, 23], sites: [[29, 1], [34, 1], [34, 15]], bench: [29, 18], spot: [30, 14, 2, 2], look: 'well',
    chop: [6, 8, 13, 15, 18, 20].map((z): [Cell, Cell] => [[27, z], [29, z]]) },
  { side: '앞쪽', size: [40, 31], sites: [[8, 24], [27, 24]], bench: [17, 28], spot: [16, 25, 5, 2], look: 'flowers',
    chop: [6, 11, 16, 21, 26, 31].map((x): [Cell, Cell] => [[x, 22], [x, 24]]) },
];
export const SITES: Cell[] = WIDE.flatMap((r) => r.sites); // 집터 다섯. 차례가 곧 새 집(NESTS)이다
export const siteDoor = (i: number): Cell => [SITES[i][0] + 2, SITES[i][1] + 3]; // 집 앞 가운데
// 새 사람의 집 안. 혼자 산다. 꾸밈은 사는 사람의 것(homes.ts의 NEST_HOMES)
export const LOTS: Cell[] = [[17, 18], [23, 18]]; // 새 건물이 들어설 빈터. 4×3칸이다
export const lotDoor = (i: number): Cell => [LOTS[i][0] + 2, LOTS[i][1] + 3]; // 가게 앞 가운데
// 가게 안. 가구는 가게를 고를 때 들인다(town.ts의 raise)
const shop = (i: number): Place => ({ name: '가게', w: 10, h: 8, solid: [], exits: [{ to: 'village', cell: [5, 0], arrive: lotDoor(i) }], furn: [] });
const nest = (i: number): Place => ({
  name: '새 집', w: 10, h: 8, solid: [],
  exits: [{ to: 'village', cell: [5, 0], arrive: siteDoor(i) }],
  furn: [['bed', 0, 0, 0], ['pot', 8, 0, 0], ['long', 4, 4, 0]],
});

export const PLACES: Record<PlaceId, Place> = {
  home: {
    name: '내 집', w: 16, h: 11, solid: [], // 가장 큰 집의 크기. 지금 단계 밖은 막는다(world.ts의 sizeOf)
    exits: [{ to: 'village', cell: [3, 0], arrive: [4, 16] }, { to: 'upstairs', cell: [9, 0], arrive: [1, 0], tier: 3 }], // 돌집이면 계단 밑에서 2층으로
    furn: [['bed', 0, 0, 0], ['pot', 5, 0, 0], ['small', 4, 4, 0]],
  },
  // 돌집의 2층 침실. 계단 구멍(1,0)으로 오르내린다. 침대는 돌집이 되면 1층에서 옮겨 온다(home.ts의 settle)
  upstairs: {
    name: '2층 침실', w: 9, h: 7, solid: [],
    exits: [{ to: 'home', cell: [1, 0], arrive: [9, 0] }],
    furn: [],
  },
  tavern: {
    name: '주점', w: 12, h: 9, solid: [],
    exits: [{ to: 'village', cell: [10, 0], arrive: [5, 5] }],
    furn: [['counter', 1, 0, 0], ['keg', 5, 0, 0], ['long', 1, 3, 0], ['long', 6, 3, 0], ['small', 10, 4, 0], ['bench', 1, 8, 2], ['bench', 6, 8, 2]],
  },
  village: {
    name: '마을', w: 40, h: 31, solid: [[2, 1, 7, 4], [11, 1, 4, 3], [17, 1, 4, 3], [22, 1, 4, 3], [2, 12, 5, 4]],
    exits: [{ to: 'tavern', cell: [5, 5], arrive: [10, 0] }, { to: 'home', cell: [4, 16], arrive: [3, 0] }, { to: 'meadow', cell: [39, 10], arrive: [0, 10] }, { to: 'farm', cell: [0, 10], arrive: [15, 6] }, ...HOUSES.map((to, i): Exit => ({ to, cell: DOORS[i], arrive: [5, 0] })), ...NESTS.map((to, i): Exit => ({ to, cell: siteDoor(i), arrive: [5, 0] })), ...SHOPS.map((to, i): Exit => ({ to, cell: lotDoor(i), arrive: [5, 0] }))], // 새 집과 가게 문은 이사하거나 문을 연 뒤에 열린다(world.ts의 shut)
    furn: [['barn', 7, 6, 0], ['board', 9, 7, 0], ['stall', 15, 7, 0], ['stall', 20, 7, 0], ['bench', 13, 12, 0], ['bench', 13, 15, 2], ['dummy', 21, 13, 0], ['dummy', 24, 13, 0]],
  },
  // 뙈기 셋. 무엇이 자라는지는 w.farm에 있다
  farm: {
    name: '내 밭', w: 16, h: 12, solid: [],
    exits: [{ to: 'village', cell: [15, 6], arrive: [0, 10] }],
    furn: [['plot', 2, 3, 0], ['plot', 6, 3, 0], ['plot', 10, 3, 0]],
  },
  meadow: {
    name: '초원', w: 28, h: 20, solid: [],
    exits: [{ to: 'village', cell: [0, 10], arrive: [39, 10] }, { to: 'cave1', cell: [27, 10], arrive: [0, 6] }],
    furn: [],
  },
  // 던전의 층. 막힌 칸은 그날 이은 방 조각이 정한다(sim/floor.ts). 들어오는 문은 왼쪽, 내려가는 계단은 오른쪽 끝
  cave1: {
    name: '던전 1층', w: 32, h: 14, solid: [],
    exits: [{ to: 'meadow', cell: [0, 6], arrive: [27, 10] }, { to: 'cave2', cell: [31, 6], arrive: [0, 6] }],
    furn: [],
  },
  cave2: {
    name: '던전 2층', w: 32, h: 14, solid: [],
    exits: [{ to: 'cave1', cell: [0, 6], arrive: [31, 6] }, { to: 'cave3', cell: [31, 6], arrive: [0, 6] }],
    furn: [],
  },
  // 3층부터는 위층 주인을 이겨야 열린다(world.ts의 shut)
  cave3: {
    name: '던전 3층', w: 32, h: 14, solid: [],
    exits: [{ to: 'cave2', cell: [0, 6], arrive: [31, 6] }, { to: 'cave4', cell: [31, 6], arrive: [0, 6] }],
    furn: [],
  },
  cave4: {
    name: '던전 4층', w: 32, h: 14, solid: [],
    exits: [{ to: 'cave3', cell: [0, 6], arrive: [31, 6] }, { to: 'cave5', cell: [31, 6], arrive: [0, 6] }],
    furn: [],
  },
  cave5: {
    name: '던전 5층', w: 32, h: 14, solid: [],
    exits: [{ to: 'cave4', cell: [0, 6], arrive: [31, 6] }],
    furn: [],
  },
  house1: house('house1', [[7, 0, 1, 1], [0, 7, 1, 1]]),
  house2: house('house2', [[0, 5, 1, 2], [9, 5, 1, 2]]),
  house3: house('house3', [[7, 0, 1, 1], [0, 4, 1, 1], [0, 6, 1, 1]]),
  nest1: nest(0), nest2: nest(1), nest3: nest(2), nest4: nest(3), nest5: nest(4),
  shop1: shop(0), shop2: shop(1),
};
export type Wild = 'meadow' | 'cave1' | 'cave2' | 'cave3' | 'cave4' | 'cave5';
const WILD: PlaceId[] = ['meadow', 'cave1', 'cave2', 'cave3', 'cave4', 'cave5'];
export const isNest = (p: PlaceId | null): p is NestId => NESTS.includes(p as NestId);
export const isHouse = (p: PlaceId | null): p is Dwelling => HOUSES.includes(p as HouseId) || isNest(p);
export const isShop = (p: PlaceId | null): p is ShopId => SHOPS.includes(p as ShopId);
export const indoor = (p: PlaceId | null) => p === 'home' || p === 'upstairs' || p === 'tavern' || isHouse(p) || isShop(p); // 인형의 집으로 그리는 실내
export const wild = (p: PlaceId | null): p is Wild => WILD.includes(p as PlaceId); // 괴물이 사는 바깥
export const GATE: Cell = [39, 10]; // 모험을 떠나고 돌아오는 길. 숲이 막혀 있어도 오솔길(TRAIL)로 닿는다

