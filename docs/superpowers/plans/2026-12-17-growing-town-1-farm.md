# 커지는 마을 1: 밭 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. 서브에이전트는 사용자가 시킬 때만 쓴다.

**Goal:** 마을 서쪽에 내 밭이 생기고, 심고 거둬서 시장에 팔 수 있고, 놔두면 알아서 돌본다.

**Architecture:** 밭 세 뙈기는 새 가구 종류 `plot`이다. 그래서 누르기, 자리 맡기, 걸어가기를 지금 코드 그대로 쓴다. 뙈기에 무엇이 자라는지는 `w.farm`에 두고 규칙은 `src/sim/farm.ts`에 모은다. 그림은 `src/render/field.ts`가 `w.farm`을 읽어 그린다.

**Tech Stack:** TypeScript, Vite, three.js, vitest. 새 패키지는 없다.

**Spec:** `docs/superpowers/specs/2026-12-17-growing-town-design.md` 5절과 11절 1번. 곳간에 보태기와 인심 좋은 성격의 차이는 마을 살림(11절 2번)에서 만든다.

## Global Constraints

- `src/sim`과 `src/data`는 three.js, DOM, `Math.random`, `Date`를 쓰지 않는다. 우연은 `rnd(w)`만 쓴다.
- 저장 버전은 1 그대로다. 예전 저장이 열려야 한다.
- 화면 글에 어색한 한국어가 한 줄도 없어야 한다(설계 10절). 말풍선은 14자까지다.
- 물 주기는 없고, 안 거둬도 썩지 않는다.
- 첫 씨앗은 스스로 사지 않는다. 스스로 쓰는 은화는 하루 8닢까지라는 규칙을 지킨다.
- `main`에 올리면 바로 공개된다. 가지 `growing-town`에서만 일하고 push하지 않는다.

## Review Focus

1. 예전 저장을 열었을 때 → 밭 한 뙈기가 비어 있는 채로 열린다. (Task 1)
2. 밭에서 배가 고프거나 밤이 되었을 때 → 굶거나 멈추지 않고 돌아간다. 따라온 동료도 같다. (Task 3)
3. 심거나 거두다가 다른 일을 시켰을 때 → 은화도 작물도 그대로다. (Task 2)
4. 씨앗을 살 은화가 모자랄 때, 줄을 세운 사이에 은화를 써 버렸을 때 → 까닭을 알려 주고 0 아래로 안 내려간다. (Task 2)
5. 새 길과 밭이 생긴 뒤 → 모든 문과 자리에 걸어갈 수 있다. (Task 1)

## 파일

| 파일 | 하는 일 |
|---|---|
| 새 `src/data/crops.ts` | 작물 표 |
| 새 `src/sim/farm.ts`, `farm.test.ts` | 뙈기의 상태, 일구기·심기·거두기·팔기, 놔두면 하는 일 |
| 새 `src/render/field.ts` | 밭 그리기 |
| `src/data/places.ts`, `furniture.ts` | 장소 `farm`, 가구 `plot` |
| `src/sim/world.ts`, `src/save.ts` | `w.farm`과 저장 |
| `src/sim/orders.ts`, `live.ts` | 시키기와 스스로 하기 |
| `src/render/scene.ts`, `village.ts`, `props.ts`, `src/ui/play.ts` | 장소 잇기, 마을 서쪽 길, 거둔 것 보여 주기 |

---

### Task 1: 장소, 상태, 저장

**Files:** Create `src/data/crops.ts`, `src/sim/farm.ts`, `src/sim/farm.test.ts`. Modify `src/data/places.ts`, `src/data/furniture.ts`, `src/sim/world.ts`, `src/save.ts`, `src/render/props.ts`, `src/sim/places.test.ts`, `src/sim/map.test.ts`, `tools/test.mjs`

**Interfaces — Produces:**

```ts
// data/crops.ts
export type Crop = 'carrot' | 'wheat' | 'pumpkin';
export const CROPS: Record<Crop, { name: string; seed: number; days: number; price: number }>; // 당근 10/2/20, 밀 15/4/45, 호박 30/6/72
// sim/farm.ts
export type Bed = { crop: Crop | null; ripe: number; seed: Crop | null }; // ripe: 다 자라는 때(t), seed: 씨를 남긴 작물
export type Farm = { beds: (Bed | null)[]; bag: Record<Crop, number> };   // null: 아직 안 일군 뙈기, bag: 거둔 뙈기 수
export const newFarm: () => Farm; // 첫 뙈기만 일군 빈 밭
```

- 장소 `farm`(이름 「내 밭」, 16×12)은 `PLACES`에서 `village` 다음에 둔다. 마을 `[0, 10]`과 밭 `[15, 6]`을 잇는다.
- 가구 `plot`은 3×4칸이고 자리는 앞쪽 하나다. `[2, 3]`, `[6, 3]`, `[10, 3]`에 놓는다. 설계의 2×3칸은 화면에서 너무 작아 키운다.
- `been`은 처음부터 `farm`을 품고, 예전 저장을 읽을 때도 더한다.

- [ ] **Step 1:** `tools/test.mjs`에서 vitest에 `--testTimeout=60000`을 넘긴다. 느린 컴퓨터에서 5초를 넘겨 배포가 막히는 일을 모든 시험에서 없앤다.
- [ ] **Step 2: 실패하는 시험.** `places.test.ts`의 장소 목록에 `farm`을, `map.test.ts`의 처음 아는 곳에 `farm: null`을 더한다. `farm.test.ts`:

```ts
test('처음에는 한 뙈기가 비어 있고, 저장해도 그대로다', () => {
  const w = fresh();
  expect(w.farm.beds).toEqual([{ crop: null, ripe: 0, seed: null }, null, null]);
  w.farm.beds[0] = { crop: 'wheat', ripe: w.t + 4 * 1440, seed: 'wheat' }; w.farm.bag.carrot = 2;
  expect(decode(encode(w))!.farm).toEqual(w.farm);
});
test('밭이 없던 때의 저장도 열린다', () => { /* farm을 지우고 been에서 farm을 뺀 저장 → newFarm(), been에 farm */ });
test.each([뙈기 넷, 첫 뙈기 null, 모르는 작물, 너무 먼 ripe, 음수 bag])('이상한 밭은 읽지 않는다', (farm) => expect(읽은 것).toBeNull());
```

- [ ] **Step 3:** `npm test` → 새 시험이 실패한다.
- [ ] **Step 4:** 만든다. `ripe`는 0 이상 `t + 6일` 이하, `bag`은 작물 셋이 모두 있고 0~999인 정수여야 한다.
- [ ] **Step 5:** `npx tsc && npm test` 통과. 커밋 `밭: 장소와 상태, 저장`

### Task 2: 시키면 하는 밭일

**Files:** Modify `src/sim/farm.ts`, `src/sim/orders.ts`, `src/sim/farm.test.ts`

**Interfaces — Produces:**

```ts
export type Chore = 'dig' | 'reap' | 'again' | Crop; // 일구기, 거두기만, 거두고 다시 심기, 그 작물 심기
export const bedOf: (w: World, f: Furn) => Bed | null;
export function choreWhy(w: World, f: Furn, d: Chore): string | null;
export function chore(w: World, p: Person, f: Furn, d: Chore): boolean; // 걸어가서 한다
export const worth: (w: World) => number; // 거둔 것을 다 팔면 받는 은화
export function sell(w: World, p: Person, f?: Furn): boolean;
// orders.ts
| { k: 'farm'; f: number; d: Chore } | { k: 'sell'; f: number }
```

- 일구기는 둘째 40닢, 셋째 80닢에 60분. 심기와 거두기는 30분, 거두고 다시 심기는 45분이다.
- 은화는 일을 **마칠 때** 낸다. 씨를 남긴 작물은 공짜다.
- 누르면 뜨는 것: 안 일군 뙈기는 「밭 일구기 · 40닢」. 빈 뙈기는 작물 셋(「당근 심기 · 10닢」, 씨가 있으면 「당근 심기 · 남긴 씨로」). 자라는 뙈기는 「당근 거두기」를 흐리게 두고 까닭에 「사흘 뒤면 다 자라요.」 다 자란 뙈기는 「거두고 다시 심기」, 「거두기만 하기」.
- 시장에는 거둔 것이 있을 때만 「거둔 것 모두 팔기 · 65닢」이 뜬다.

- [ ] **Step 1: 실패하는 시험.**

```ts
test('당근을 심으면 10닢이 들고, 이틀 뒤 거두면 다시 심을 때는 공짜다')
test('자라는 동안에는 며칠 남았는지 알려 주고 거둘 수 없다') // '이틀 뒤면 다 자라요.' '내일이면 다 자라요.' '오늘 안에 다 자라요.'
test('오래 안 거둬도 썩지 않는다') // 20일 뒤에도 reap이 된다
test('둘째 뙈기는 40닢, 셋째는 80닢에 일군다')
test('거둔 것은 시장에서 한꺼번에 판다') // 당근 1, 밀 1 → 65닢, bag은 0
test('하다가 그만두면 은화도 작물도 그대로다') // stop 뒤 gold, beds, bag이 같다
test('은화가 모자라면 까닭을 알려 주고 0 아래로 내려가지 않는다') // '은화가 모자라요.'
```

- [ ] **Step 2:** 실패를 본다. **Step 3:** 만든다. **Step 4:** `npx tsc && npm test` 통과. 커밋 `밭: 일구고 심고 거두고 판다`

### Task 3: 놔두면 하는 밭일

**Files:** Modify `src/sim/farm.ts`, `src/sim/live.ts`, `src/sim/farm.test.ts`

**Interfaces — Produces:** `export function tend(w: World, p: Person): [number, string, () => boolean][]` (`live.ts`의 `wants`가 내 할 일에 더한다)

- 8~17시에 다 자란 뙈기가 있거나 씨를 남긴 빈 뙈기가 있으면 밭에 간다. 밭에서는 거두고 다시 심는다. 거둔 것이 있으면 마을에서 판다.
- 밭에서 할 일이 없으면 마을로 돌아간다. 밭에서 배가 고프면 주점으로, 은화가 없으면 집으로 간다.

- [ ] **Step 1: 실패하는 시험.**

```ts
test('한 번 심어 두면 놔둬도 거두고 팔고 다시 심는다') // 당근을 심고 10일: 은화가 늘고 beds[0].crop이 당근, 거둔 일지가 셋 이상
test('아무것도 안 심었으면 스스로 씨앗을 사지 않는다') // 10일 뒤에도 beds[0].seed === null
test('세 뙈기를 굴려도 하루 벌이가 40닢을 넘지 않는다') // 작물마다 (price / days) * 3 <= 40
test('밭에 있다가 배고프고 밤이 되어도 멈추지 않는다') // 시드 셋, 밭에서 시작해 10일: low < 0.05, stuck < 30
test('동료가 밭까지 따라왔다가 배고프면 돌아가 먹는다')
```

- [ ] **Step 2:** 실패를 본다. **Step 3:** 만든다. **Step 4:** `npx tsc && npm test` 통과. 커밋 `밭: 놔두면 스스로 돌본다`

### Task 4: 화면

**Files:** Create `src/render/field.ts`, `tools/play-farm.mjs`. Modify `src/render/scene.ts`, `src/render/village.ts`, `src/ui/play.ts`, `docs/HANDOFF.md`, `docs/design.md`

**Interfaces — Produces:** `export function buildField(m: Models, w: World): Stage` (뙈기 그룹마다 `userData.f`에 가구 번호)

- 자라는 정도(`1 − 남은 날 ÷ 자라는 날`)에 따라 싹에서 다 자란 모습까지 커진다. 다 자라면 멀리서도 알아볼 수 있게 색이 달라진다(당근 주황, 밀 노랑, 호박 주황 공).
- 안 일군 뙈기는 잡초 난 땅과 말뚝으로 보인다.
- 「내 정보」에 거둔 것이 있으면 「거둔 것: 당근 2, 밀 1」을 보여 준다.

- [ ] **Step 1:** 만든다.
- [ ] **Step 2:** `npx tsc && npm test && npm run build` 통과.
- [ ] **Step 3:** 390×844와 1280×800에서 화면을 찍어 본다: 마을 서쪽 길, 빈 밭, 심는 모습, 자라는 밭, 다 자란 밭, 뜨는 글. 콘솔 오류가 없다.
- [ ] **Step 4:** 화면에 나온 글을 모두 읽고 고친다. `HANDOFF.md`(상태, 밭 설명, 바람과 갈래가 이미 `main`에 있다는 것)와 `design.md` 2절의 차례를 고친다. 커밋 `밭: 화면과 문서`
