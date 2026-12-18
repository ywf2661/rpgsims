// 내 집: 단계와 모양. 단계의 값(cost)은 표만 고치면 바뀐다. 규칙은 home.ts
import type { Mat } from './mats';
import type { Kind } from './furniture';

// stage: 열리는 마을 단계(town.ts의 STAGE 번호), hands: 와서 도와줄 친구 수
export type Cost = { gold: number; mats: Partial<Record<Mat, number>>; stage: number; hands: number };
// w·h: 방 크기(칸). 장소 home은 가장 큰 단계의 크기로 잡고 그 밖은 막는다. solid: 그 단계에만 있는 걸을 수 없는 칸(돌집의 다락 계단)
export const TIERS: { name: string; w: number; h: number; cost: Cost | null; solid?: [x: number, z: number, w: number, d: number][] }[] = [
  { name: '허름한 오두막', w: 8, h: 7, cost: null },
  { name: '나무집', w: 11, h: 9, cost: { gold: 1000, mats: { scrap: 15 }, stage: 1, hands: 2 } },
  { name: '돌집', w: 16, h: 11, cost: { gold: 3000, mats: { scrap: 30, scale: 8 }, stage: 2, hands: 3 }, solid: [[10, 0, 3, 1]] },
];
// floor: 널빤지 색상(hsl의 h), light: 밝기(%), roof: 바깥 지붕 색(기와 그림의 밝기에 이 색을 입힌다)
export const STYLES: { name: string; wall: number; floor: number; light: number; roof: number }[] = [
  { name: '볕 드는 집', wall: 0xe9d3b0, floor: 30, light: 41, roof: 0xb4472f },
  { name: '숲속 집', wall: 0xb7c49a, floor: 24, light: 30, roof: 0x5a8a3c },
  { name: '바닷가 집', wall: 0xbfd9e6, floor: 40, light: 62, roof: 0x3f6496 },
];

// ── 물건 ── 이름, 값, 예쁨은 이 표만 고치면 바뀐다. 규칙은 sim/deco.ts
// glow: 둘레를 밝히는 빛(색, 높이). high: 천장에 매다는 것(바닥 칸을 안 막는다). hang: 벽에 거는 것(벽걸이 종류와 벽걸이 등불). look은 뒷벽(-z)에 붙인 자리다. look: 가운데 기준 소품 자리(models.json의 props). tint: 소품 색에 곱하는 색. bed: 잠 빠르기, cook: 솥 스프 배수
export type Sort = 'bed' | 'table' | 'seat' | 'kitchen' | 'light' | 'store' | 'wall' | 'rug' | 'deco';
export type Part = [prop: string, x: number, y: number, z: number, rot?: number, scale?: number | [number, number, number]];
export type Item = { name: string; sort: Sort; kind: Kind; w: number; d: number; tier: number; price: number; pretty: number; look?: Part[]; tint?: number; bed?: number; cook?: number; hang?: true; high?: true; glow?: [color: number, y: number]; gift?: true }; // gift: 사지 못하고 받기만 하는 것
const it = (name: string, sort: Sort, kind: Kind, w: number, d: number, tier: number, price: number, pretty: number, more: Partial<Item> = {}): Item => ({ name, sort, kind, w, d, tier, price, pretty, ...(sort === 'wall' ? { hang: true } : {}), ...more });
const flower = (c: number): Partial<Item> => ({ look: [['Vase_4', 0, 0, 0]], tint: c }); // 꽃 색은 그리는 쪽(props.ts)이 tint로 칠한다
export const ITEMS = {
  straw: it('짚 침대', 'bed', 'bed', 2, 3, 1, 0, 1, { bed: 1 }),
  woodbed: it('나무 침대', 'bed', 'bed', 2, 3, 2, 120, 3, { bed: 1.25, look: [['Bed_Twin2', 0, 0, 0, 0, [0.96, 1, 1.12]]] }),
  canopy: it('덮개 달린 큰 침대', 'bed', 'bed', 2, 3, 3, 250, 8, { bed: 1.5, look: [['Bed_Twin2', 0, 0, 0, 0, [1, 1.05, 1.12]]] }),
  smalltable: it('작은 식탁', 'table', 'small', 1, 2, 1, 0, 1),
  longtable: it('긴 식탁', 'table', 'long', 3, 3, 2, 90, 3),
  carved: it('조각한 식탁', 'table', 'long', 3, 3, 3, 200, 6, { tint: 0x8a6a55 }),
  stool: it('등받이 없는 의자', 'seat', 'deco', 1, 1, 1, 10, 1, { look: [['Stool', 0, 0, 0, 0, 1.05]] }),
  chair: it('의자', 'seat', 'deco', 1, 1, 1, 15, 1, { look: [['Chair_1', 0, 0, 0]] }),
  bench: it('걸상', 'seat', 'bench', 3, 1, 2, 30, 2),
  pot: it('솥', 'kitchen', 'pot', 2, 2, 1, 0, 1, { cook: 1 }),
  hearth: it('장작 화덕', 'kitchen', 'pot', 2, 2, 2, 150, 3, { cook: 1.3 }),
  kitchen: it('큰 부엌', 'kitchen', 'pot', 2, 2, 3, 250, 6, { cook: 1.6 }),
  candle: it('촛대', 'light', 'deco', 1, 1, 1, 10, 1, { look: [['Stool', 0, 0, 0, 0, 1.05], ['CandleStick_Triple', 0, 0.62, 0]] }),
  lantern: it('벽걸이 등불', 'light', 'deco', 1, 1, 2, 25, 2, { hang: true, look: [['Lantern_Wall', 0, 1.6, -0.45, 0, 0.8]] }),
  crate: it('나무 상자', 'store', 'deco', 1, 1, 1, 15, 1, { look: [['Crate_Wooden', 0, 0, 0, 0, 0.8]] }),
  chest: it('궤짝', 'store', 'deco', 2, 1, 1, 30, 2, { look: [['Chest_Wood', 0, 0, 0]] }),
  cabinet: it('찬장', 'store', 'deco', 2, 1, 2, 70, 3, { look: [['Cabinet', 0, 0, 0]] }),
  bookcase: it('책장', 'store', 'deco', 2, 1, 2, 80, 3, { look: [['Bookcase_2', 0, 0, 0]] }),
  weapons: it('무기 걸이', 'store', 'deco', 2, 1, 3, 180, 5, { look: [['WeaponStand', 0, 0, 0]] }),
  pegs: it('옷걸이', 'wall', 'deco', 1, 1, 1, 15, 1, { look: [['Peg_Rack', 0, 1.7, -0.45]] }),
  banner_red: it('빨간 깃발', 'wall', 'deco', 1, 1, 2, 30, 2, { look: [['Banner_1', 0, 2.2, -0.3, 0, 0.7]] }),
  banner_blue: it('파란 깃발', 'wall', 'deco', 1, 1, 2, 30, 2, { look: [['Banner_2', 0, 2.2, -0.3, 0, 0.7]] }),
  shield: it('둥근 방패', 'wall', 'deco', 1, 1, 2, 40, 2, { look: [['Shield_Wooden', 0, 1.6, -0.42, -Math.PI / 2, 0.6]] }),
  mat: it('짚 깔개', 'rug', 'deco', 2, 2, 1, 10, 1, { tint: 0xd8bf7a }),
  rug_red: it('빨간 무늬 양탄자', 'rug', 'deco', 3, 2, 2, 60, 3, { tint: 0xa8423a }),
  rug_blue: it('파란 무늬 양탄자', 'rug', 'deco', 3, 2, 2, 60, 3, { tint: 0x3d5f8f }),
  rug_green: it('초록 무늬 양탄자', 'rug', 'deco', 3, 2, 2, 60, 3, { tint: 0x5b7d43 }),
  bigrug: it('큰 동그란 양탄자', 'rug', 'deco', 4, 4, 3, 150, 6, { tint: 0x8c4a6b }),
  plant_red: it('빨간 꽃 화분', 'deco', 'deco', 1, 1, 1, 15, 1, flower(0xd8443a)),
  plant_yellow: it('노란 꽃 화분', 'deco', 'deco', 1, 1, 1, 15, 1, flower(0xf0c43a)),
  apples: it('사과 통', 'deco', 'deco', 1, 1, 2, 25, 2, { look: [['Barrel_Apples', 0, 0, 0, 0, 0.8]] }),
  vase: it('꽃병', 'deco', 'deco', 1, 1, 2, 30, 2, { look: [['Vase_4', 0, 0, 0, 0, 1.4]] }),
  // ── 판타지 소품(tools/decor.py의 D_) ──
  mushroom: it('버섯 등', 'light', 'deco', 1, 1, 2, 45, 3, { glow: [0x9dffb0, 0.6], look: [['D_Mushroom', 0, 0, 0]] }),
  chandelier: it('수정 샹들리에', 'light', 'deco', 1, 1, 3, 220, 7, { high: true, glow: [0xc8f4ff, 2.5], look: [['D_Chandelier', 0, 0, 0]] }),
  fireplace: it('벽난로', 'deco', 'deco', 2, 1, 3, 240, 7, { glow: [0xff8a3c, 0.5], look: [['D_Fireplace', 0, 0, 0]] }),
  starmap: it('별 지도', 'wall', 'deco', 1, 1, 3, 90, 4, { look: [['D_StarMap', 0, 0, 0]] }),
  // ── 받은 것 ──
  chalice: it('용사의 금잔', 'deco', 'deco', 1, 1, 1, 0, 5, { gift: true, look: [['Stool', 0, 0, 0, 0, 1.05], ['Chalice', 0, 0.62, 0, 0, 1.6]] }), // 용사 파티의 기념품(guests.ts)
} satisfies Record<string, Item>;
export type ItemId = keyof typeof ITEMS;
export const isItem = (k: unknown): k is ItemId => typeof k === 'string' && Object.hasOwn(ITEMS, k);
// 처음 물건 셋. places.ts의 home 가구 bed, pot, small 자리에 차례로 놓인다
export const FIRST: ItemId[] = ['straw', 'pot', 'smalltable'];
// 깔개와 벽에 거는 것은 바닥 칸을 막지 않는다
export const flat = (k: ItemId) => ITEMS[k].sort === 'rug' || !!(ITEMS[k] as Item).hang || !!(ITEMS[k] as Item).high;

// 벽지와 바닥재. ''는 모양(STYLES)대로
export type Paint = { name: string; tier: number; price: number; pretty: number; color?: number; hue?: number; light?: number };
export const WALLS: Record<string, Paint> = {
  '': { name: '모양대로', tier: 1, price: 0, pretty: 0 },
  cream: { name: '크림색 벽', tier: 1, price: 40, pretty: 2, color: 0xf1e4c8 },
  sage: { name: '쑥색 벽', tier: 2, price: 60, pretty: 3, color: 0xa9bc94 },
  rose: { name: '분홍 벽', tier: 2, price: 60, pretty: 3, color: 0xe2b3ad },
  stone: { name: '흰 돌벽', tier: 3, price: 120, pretty: 5, color: 0xe8e6e0 },
};
export const FLOORS: Record<string, Paint> = {
  '': { name: '모양대로', tier: 1, price: 0, pretty: 0 },
  oak: { name: '밝은 참나무', tier: 1, price: 40, pretty: 2, hue: 34, light: 52 },
  walnut: { name: '짙은 호두나무', tier: 2, price: 80, pretty: 3, hue: 22, light: 26 },
  tile: { name: '붉은 타일', tier: 3, price: 120, pretty: 5, hue: 12, light: 40 },
};

// 아늑함: 놓인 물건의 예쁨 합(at 이상)에 따라. drain: 집에서 자고 일어난 날 배부름과 기운이 주는 배수
export const COZY = [
  { name: '썰렁한 집', at: 0, drain: 1 },
  { name: '아늑한 집', at: 20, drain: 0.9 },
  { name: '멋진 집', at: 50, drain: 0.85 },
  { name: '근사한 집', at: 90, drain: 0.8 },
];
