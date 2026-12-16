# 첫 모험 1/3 「살기」 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 내 캐릭터를 만들어 집과 마을과 주점에서 산다. 누르면 시킨 일을 하고, 놔두면 성격대로 움직인다.

**Architecture:** 화면을 모르는 규칙(`src/sim`)이 0.1초 틱으로 장소 셋과 사람 일곱을 움직인다. 나는 `people`의 한 명(`id: 'me'`)이다. 시킨 일(`w.orders`)이 있으면 그것을 하고, 없으면 남들과 같은 `decide`를 쓴다. 화면(`src/render`, `src/ui`)은 내가 있는 장소 하나만 그린다.

**Tech Stack:** TypeScript 6.0.3, Vite 8.3.3, three 0.186.1, vitest 4.1.12 (`../hasukjip`과 같다)

**Spec:** `docs/design.md` (14절의 차례 1번)

**이번에 안 만드는 것:** 초원, 던전, 전투, 레벨, 장비, 물약, 지도 화면(2/3편). 선물, 같이 밥 먹기, 따지기, 파티, 부상(3/3편). 두 편의 계획은 앞의 것을 사용자가 해 본 뒤에 쓴다.

**가져오는 곳:** `../hasukjip`의 커밋 `6201681`. 아래에서 "원본"은 이 커밋의 파일이다. 작업 폴더가 아니라 `git -C ../hasukjip show 6201681:<파일>`로 꺼낸다. `../hasukjip`은 읽기만 한다.

## Global Constraints

- `src/sim`과 `src/data`는 three.js와 DOM을 import하지 않는다. `Math.random`과 `Date`도 쓰지 않는다(우연은 `rnd(w)`만, `randomHero`는 받은 함수만).
- 같은 시드와 같은 지시면 같은 결과. 틱은 `DT = 0.1`초 고정.
- 실행에 필요한 패키지는 three 하나. 새로 더하지 않는다.
- 화면에 나오는 글은 모두 자연스러운 한국어. 설계 10절의 "글" 규칙을 지킨다. 말풍선은 공백 포함 14자 이하.
- 사용자가 적은 이름은 `textContent`로만 넣는다.
- 누르는 곳은 44px 이상. 휴대폰 세로 390×844와 1280×800에서 모두 된다. `prefers-reduced-motion`이면 멈춘 채로 시작한다.
- 주석은 한국어.
- 커밋 전에 `npx tsc && npm test`가 통과한다. 원격 저장소는 공개라서 push는 사용자에게 묻고 한다.

## Review Focus

1. **말 걸러 가는 동안 상대가 집에 들어가거나, 모험을 떠나거나, 다른 장소로 감** → 얼어붙지 않고 그만두며 이유를 알려 준다. (Task 6)
2. **은화 0닢으로 주점에서 배가 고픔** → 집에 돌아가 국을 먹는다. (Task 5)
3. **마을 한가운데나 자는 중에 저장하고 다시 켬** → 그 장소에서 이어지고, 가구 속에 끼지 않는다. (Task 7)
4. **이름에 빈칸, 그림 문자, `<b>` 같은 글자를 적음** → 그대로 글자로 보이거나, 왜 안 되는지 알려 준다. (Task 3, 9)
5. **마을 그림을 못 받음** → 있던 장소에 그대로 있고 다시 해 볼 수 있다. (Task 8)

## 파일 구조

```
src/data/places.ts     장소 표(크기, 막힌 곳, 출구, 가구 배치)
src/data/furniture.ts  가구 종류
src/data/hero.ts       직업·성격·스탯·목표 표, 점수 계산, 검사
src/data/folk.ts       마을 사람 여섯
src/data/lines.ts      대사
src/sim/path.ts        길찾기(원본 그대로)
src/sim/world.ts       타입, 세계 만들기, 우연, 시계, 조사, 사이, 자리
src/sim/act.ts         걷기, 자리 맡기, 장소 옮기기, 멈추기
src/sim/live.ts        할 일 고르기, 대화, 한 틱
src/sim/orders.ts      시킨 일 줄, 할 수 있는 일 목록
src/save.ts            저장 칸, 검증
src/render/models.ts   모델 묶음 읽기, 옷 색
src/render/room.ts     실내(내 집, 주점)
src/render/village.ts  마을
src/render/scene.ts    카메라, 사람, 말풍선, 누른 것 찾기
src/ui/create.ts       캐릭터 만들기
src/ui/play.ts         누르기, 메뉴, 시킨 일 줄, 내 정보, 일지
src/main.ts            시작, 저장 칸, 매 프레임
public/models.json     사람·동작·가구(원본 그대로, 3MB)
public/village.json    마을(새로 묶는다, 2MB 아래)
```

---

### Task 1: 뼈대

**Files:** Create(원본 그대로) `.gitattributes`, `.gitignore`, `package.json`, `package-lock.json`, `tsconfig.json`, `tools/{test.mjs,chars.py,pack.py}`, `public/models.json`, `src/sim/path.ts`, `src/sim/path.test.ts`. Create `index.html`, `src/main.ts`.

- [ ] **Step 1:** 원본에서 파일을 꺼내고, `package.json`과 `package-lock.json`의 이름을 `rpgsims`로 바꾼다. `index.html`은 원본의 색, 글꼴, 단추 모양만 남기고 제목은 `RPG 심즈(가제)`로 한다. `main.ts`는 비운다.
- [ ] **Step 2:** `npm ci && npx tsc && npm test && npm run build`. Expected: 길찾기 시험 통과, `dist/models.json`이 생긴다.
- [ ] **Step 3:** `docs/`까지 함께 Commit: `설계, 계획, 뼈대`

### Task 2: 세계와 장소

**Files:** Create `src/data/{furniture,places}.ts`, `src/sim/{world,act}.ts`, `src/sim/places.test.ts`, `src/sim/world.test.ts`.

**Interfaces (Produces):**
```ts
// data/furniture.ts — 원본의 KINDS에서 bed, long, small, pot, keg(자리 없음), dummy, bench를 쓰고 셋을 더한다
export type Kind = 'bed' | 'long' | 'small' | 'pot' | 'keg' | 'dummy' | 'bench' | 'counter' | 'stall' | 'board';
// data/places.ts
export type PlaceId = 'home' | 'tavern' | 'village';
export type Exit = { to: PlaceId; cell: Cell; arrive: Cell };   // cell에서 나가면 to의 arrive에 선다
export const PLACES: Record<PlaceId, { name: string; w: number; h: number; solid: [x: number, z: number, w: number, d: number][]; exits: Exit[]; furn: [kind: Kind, x: number, z: number, r: number][] }>;
export const DOORS: Cell[];   // 마을 사람 집의 문. folk[i]는 DOORS[i >> 1]
export const GATE: Cell;      // 모험을 떠나고 돌아오는 칸
// world.ts — 원본의 rnd·pick·hour·clock·nextAt·J·names·log·say·level·pk·rel·bond·size·center·slot을 옮긴다
export type Id = string;      // 'me' 또는 마을 사람의 id(Task 4)
export type Furn = { id: number; place: PlaceId; kind: Kind; x: number; z: number; r: number; by: (Id | null)[] };
export type Person = { id: Id; place: PlaceId; x: number; z: number; dir: number; food: number; sleep: number; social: number; steps: Step[]; on: { f: Furn; i: number } | null; seat: { x: number; z: number } | null; anim: Anim; hold: Hold | null; bowl: boolean; say: string; sayT: number; later: { t: number; text: string } | null; talkT: number; hidden: '' | 'home' | 'away' };
export function grid(w: World, place: PlaceId): Grid;           // solid와 그 장소의 가구가 막는다
export function bare(seed?: number): World;                     // 가구만 있고 사람은 없는 세계(시험과 createWorld가 쓴다)
export function person(id: Id, place: PlaceId, at: Cell): Person;
// act.ts — 원본의 at·find·near·release·go·beside·seat·getOff·stop을 같은 장소만 보게 고친다
export const find: (w: World, place: PlaceId, kind: Kind) => [Furn, number][];
export function travel(w: World, p: Person, to: PlaceId): boolean;  // 걷기 + { k: 'exit', to }. 내 집과 주점 사이는 마을을 거친다. 길이 없으면 false
export function step(w: World, p: Person, min: number): void;       // 지금 하는 일을 한 틱만큼. min: 흐른 게임 시간(분)
```

배치(겹침과 길은 확인해 둔 값이다):

| 장소 | 크기 | 막힌 곳 | 출구 | 가구 |
|---|---|---|---|---|
| `home` 내 집 | 8×7 | 없음 | `[3,0]` → 마을 `[4,16]` | `bed 0,0,0` `pot 5,0,0` `small 4,4,0` |
| `tavern` 주점 | 12×9 | 없음 | `[10,0]` → 마을 `[5,5]` | `counter 1,0,0` `keg 5,0,0` `long 1,3,0` `long 6,3,0` `small 10,4,0` `bench 1,8,2` `bench 6,8,2` |
| `village` 마을 | 28×20 | 주점 `[2,1,7,4]`, 집 셋 `[11,1,4,3]` `[17,1,4,3]` `[22,1,4,3]`, 내 집 `[2,12,5,4]` | `[5,5]` → 주점 `[10,0]`, `[4,16]` → 내 집 `[3,0]` | `board 9,7,0` `stall 15,7,0` `stall 20,7,0` `bench 13,12,0` `bench 13,15,2` `dummy 21,13,0` `dummy 24,13,0` |

`DOORS`는 `[12,4]` `[18,4]` `[23,4]`, `GATE`는 `[27,10]`. 새 가구의 자리: `counter`와 `stall`(3×1) `[∓0.8, 0.85, 0.5, ∓1, 1]`, `board`(2×1) `[±0.4, 0.85, 0.5, ±0.5, 1]`.

- [ ] **Step 1:** 시험을 쓴다. 원본 `world.test.ts`의 조사, 사이 경계, ±100, 이름 잇기 시험도 새 이름에 맞춰 옮긴다.
```ts
test('모든 자리에 걸어갈 수 있고 가구가 겹치지 않는다', () => {
  const w = bare();
  for (const id of ['home', 'tavern', 'village'] as const) {
    const P = PLACES[id]; const g = grid(w, id); const here = w.furn.filter((f) => f.place === id);
    const cells = here.reduce((n, f) => n + size(f)[0] * size(f)[1], 0) + P.solid.reduce((n, [, , a, b]) => n + a * b, 0);
    expect(g.blocked.reduce((a, b) => a + b, 0)).toBe(cells); // 겹치면 모자란다
    const must = [...here.flatMap((f) => f.by.map((_, i) => slot(f, i).cell)), ...P.exits.map((e) => e.cell), ...(id === 'village' ? [...DOORS, GATE] : [])];
    for (const c of must) expect(findPath(g, P.exits[0].cell, c), `${id} ${c}`).not.toBeNull();
    for (const e of P.exits) expect(PLACES[e.to].exits.some((x) => x.to === id && x.cell.join() === e.arrive.join())).toBe(true);
  }
});
test('내 집에서 주점까지 마을을 거쳐 간다', () => {
  const w = bare(); const p = person('me', 'home', [3, 5]); w.people.push(p);
  expect(travel(w, p, 'tavern')).toBe(true); const seen = new Set<string>();
  for (let i = 0; i < 600 && p.steps.length; i++) { step(w, p, 0.3); seen.add(p.place); }
  expect([...seen]).toEqual(['home', 'village', 'tavern']);
});
test('다른 장소에 있으면 칸이 같아도 가깝지 않다', () => {
  const w = bare(); const a = person('a', 'home', [4, 3]); const b = person('b', 'tavern', [4, 3]); w.people.push(a, b);
  expect(near(w, a, 3)).toEqual([]); expect(beside(w, a, b)).toBeNull();
});
test('나와 한글이 아닌 이름의 조사', () => {
  expect(J('나', '이', '가')).toBe('내가'); expect(J('핀과 나', '이', '가')).toBe('핀과 내가'); expect(J('나', '은', '는')).toBe('나는'); expect(J('Bob', '이', '가')).toBe('Bob이(가)');
});
```
- [ ] **Step 2:** `npm test`. Expected: FAIL(모듈 없음).
- [ ] **Step 3:** 만든다. 걷는 속도 등 여기 없는 값은 원본 그대로다. 버릇, 부상, 기분(`feel`, `mood`), 침대 주인, 가구 옮기기는 옮기지 않는다.
- [ ] **Step 4:** `npx tsc && npm test`. Expected: 모두 통과.
- [ ] **Step 5:** Commit: `규칙: 세계와 장소 셋`

### Task 3: 캐릭터 표와 점수

**Files:** Create `src/data/hero.ts`, `src/data/hero.test.ts`.

**Interfaces (Produces):**
```ts
export type Job = 'warrior' | 'monk' | 'ranger' | 'rogue' | 'wizard' | 'cleric';
export type Trait = 'timid' | 'brave' | 'greedy' | 'kind' | 'talky' | 'quiet' | 'hot' | 'easy';
export type Stat = 'str' | 'dex' | 'wis' | 'vit' | 'cha';
export type Need = 'food' | 'sleep' | 'social';
export type Goal = 'master' | 'rich' | 'trader';
export type Hero = { name: string; job: Job; color: 0 | 1 | 2 | 3; traits: Trait[]; needs: Record<Need, -1 | 0 | 1>; stats: Record<Stat, number>; silver: number; goal: Goal }; // needs: -1 천천히, 1 빨리 준다
export const JOBS: Record<Job, { name: string; model: string; stat: Stat }>;
export const TRAITS: Record<Trait, { name: string; note: string; not: Trait }>;   // note: 놔뒀을 때 모습 한 줄
export const STATS: Record<Stat, string>; export const GOALS: Record<Goal, { name: string; note: string }>;
export const DRAFT: Hero;                          // 처음 보이는 값: 이름·성격 빔, 전사, 은화 20, 던전마스터
export function left(h: Hero): number;             // 남은 점수
export function problem(h: Hero): string | null;   // 시작할 수 없는 이유
export function isHero(v: unknown): v is Hero;     // 저장을 읽을 때. 모양과 problem을 다 본다
export function randomHero(r: () => number): Hero;
```
성격 이름과 짝: 겁이 많다–용감하다, 욕심이 많다–인심이 좋다, 말이 많다–말이 없다, 욱한다–느긋하다. 이유 글: `이름을 적어 주세요.` `이름은 여섯 자까지 쓸 수 있어요.` `성격을 두 가지 골라 주세요.` `함께 고를 수 없는 성격이에요.` `점수를 너무 많이 썼어요.` 이름은 앞뒤 빈칸을 빼고 글자(코드 포인트) 수로 센다.

- [ ] **Step 1:** 시험을 쓴다.
```ts
const ok: Hero = { ...DRAFT, name: '나린', traits: ['timid', 'greedy'] };
test('점수: 스탯, 은화, 욕구를 함께 나눠 쓴다', () => {
  expect(left(ok)).toBe(12);
  expect(left({ ...ok, stats: { ...ok.stats, dex: 8 }, silver: 80 })).toBe(4);
  expect(left({ ...ok, needs: { food: 1, sleep: -1, social: -1 } })).toBe(11);
});
test('시작할 수 없는 이유를 알려 준다', () => {
  expect(problem(ok)).toBeNull();
  expect(problem({ ...ok, name: '   ' })).toBe('이름을 적어 주세요.');
  expect(problem({ ...ok, name: '🐉🐉🐉🐉🐉🐉' })).toBeNull();
  expect(problem({ ...ok, name: '일곱글자이름임' })).toBe('이름은 여섯 자까지 쓸 수 있어요.');
  expect(problem({ ...ok, traits: ['timid'] })).toBe('성격을 두 가지 골라 주세요.');
  expect(problem({ ...ok, traits: ['timid', 'brave'] })).toBe('함께 고를 수 없는 성격이에요.');
  expect(problem({ ...ok, silver: 200, stats: { ...ok.stats, str: 8 } })).toBe('점수를 너무 많이 썼어요.');
});
test('손댄 값은 걸러 낸다', () => {
  expect(isHero(ok)).toBe(true);
  for (const bad of [null, { ...ok, stats: { ...ok.stats, str: 9 } }, { ...ok, silver: 30 }, { ...ok, silver: NaN }, { ...ok, job: 'toString' }, { ...ok, traits: ['timid', 'timid'] }]) expect(isHero(bad)).toBe(false);
});
test('주사위는 언제나 시작할 수 있는 캐릭터를 준다', () => {
  let s = 1; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 500; i++) { const h = randomHero(r); expect(problem(h)).toBeNull(); expect(left(h)).toBe(0); }
});
```
- [ ] **Step 2:** `npm test`. Expected: FAIL(`hero` 모듈 없음).
- [ ] **Step 3:** 만든다. 무작위 이름은 두세 글자 한글 이름 스무 개에서 고른다.
- [ ] **Step 4:** `npx tsc && npm test`. Expected: 모두 통과.
- [ ] **Step 5:** Commit: `캐릭터: 직업, 성격, 스탯, 목표와 점수`

### Task 4: 마을 사람 여섯이 산다

**Files:** Create `src/data/folk.ts`, `src/data/lines.ts`, `src/data/lines.test.ts`, `src/sim/live.ts`, `src/sim/live.test.ts`. Modify `src/sim/world.ts`.

**Interfaces (Produces):**
```ts
// folk.ts
export type Npc = 'dorga' | 'miren' | 'sera' | 'fin' | 'azel' | 'rowen';
export const FOLK: Npc[];      // 이 차례로 집과 쉬는 날이 정해진다
export type Sheet = { name: string; job: Job; color: 0 | 1 | 2 | 3; traits: Trait[]; stats: Record<Stat, number> };
export const CAST: Record<Npc, Sheet & { likes: Trait; hates: Trait }>;   // 성격과 취향은 설계 5절의 표
// world.ts: Id = Npc | 'me'
export function createWorld(seed?: number, hero?: Hero): World;   // 첫날 17시 24분. 이 과제에서는 hero를 안 쓴다
export function sheet(w: World, id: Id): Sheet;
export const has: (w: World, p: Person, t: Trait) => boolean;
// live.ts
export const DT = 0.1;
export function pace(w: World): number;
export function ticksFor(acc: number, dt: number, speed: number): [n: number, acc: number];   // 원본 그대로
export function tick(w: World): void;
export const away: (w: World, id: Npc) => boolean;                 // 오늘 모험을 떠나는 날: (FOLK.indexOf(id) + w.day) % 3 === 0
export function chat(w: World, p: Person, q: Person): void;         // 말 한 번 섞기: 사이, 어울림, 말풍선
// lines.ts
export const TALK: Record<Npc, { good: string[]; bad: string[] }>;  // good 10, bad 5
export const CUE: Record<Npc, Record<'back' | 'noSeat' | 'morning', string[]>>;
```

규칙:
- 실제 1초 = 3분. 욕구와 사이는 게임 시간 1분마다 바뀐다: 배부름 −0.07, 어울림 −0.08, 기운 −0.083. 누워 있으면 배부름과 어울림은 5분의 1만 줄고 기운은 +0.25. 사이는 `1 − 0.0001`배.
- 하루: 7시에 집에서 나온다(느긋하면 8시 30분). 모험을 떠나는 날이면 9시에 `GATE`로 나가(`away`) 17시 30분에 돌아온다. 23시(겁이 많으면 20시)에 자기 집 문으로 들어간다(`home`). 집 안에서는 욕구가 모두 100으로 찬다.
- 할 일의 점수. 가장 높은 것을 하고, 길이나 자리가 없으면 다음 것을 한다.

| 일 | 점수 | 하는 곳 |
|---|---|---|
| 서성이기 | 14 + 우연 0~14 | 어디나 |
| 앉아서 어울리기 | (88 − 어울림) × 0.9 + 우연 0~14 | 벤치, 식탁 |
| 먹기 | 배부름 62 아래면 (100 − 배부름) × 1.25 | 주점 `counter`에서 받아 식탁에 앉는다. 먹으면 +68 |
| 주점 가기 | 17시부터 45 + 우연 0~20 | 마을에서 |
| 마을로 나가기 | 17시 전 50 | 주점에서 |
| 훈련(7초, 기운 −5) | 12 + 우연 0~12 | `dummy` |
| 시장 구경(8초, 어울림 +5) | 15 + 우연 0~15 | `stall` |
| 일거리(게임 시간 2시간, 8~18시, 하루 두 번) | 10 | `board` |
| 말 걸러 가기(게임 시간 1시간마다) | 10 + 우연 0~10 | 같은 장소의 깨어 있는 사람 |

- 성격(모두에게 똑같이): 용감하다 훈련 +25. 욕심이 많다 일거리 +35. 말이 많다 말 걸기 +30. 말이 없다 자리 고를 때 옆 사람마다 −3. 욱한다 말실수 확률 0.12 → 0.24. 느긋하다 사이가 나빠지는 값 절반. 인심이 좋다 주점에서 남이 음식을 받을 때 하루 한 번 값을 내고 사이 +4.
- 말 한 번(`chat`): 앉은 이웃끼리는 +3, 서먹하면 −1. 상대의 취향에 따라 ±2(둘 다 따진다), 말실수 −5. 어울림 +15. 원본의 "같은 말이 금방 되풀이되지 않게" 규칙을 그대로 쓴다.

- [ ] **Step 1:** 시험을 쓴다. `run`과 `until`은 원본 `live.test.ts`의 도우미다.
```ts
test('낮에는 넷이 마을에 있고, 저녁에는 주점에 모이고, 밤에는 집에 있다', () => {
  const w = createWorld(1);
  for (let d = 2; d <= 5; d++) {
    until(w, d, 13); expect(w.people.filter((p) => p.hidden === 'away')).toHaveLength(2); expect(w.people.filter((p) => !p.hidden)).toHaveLength(4);
    until(w, d, 19.5); expect(w.people.filter((p) => p.place === 'tavern' && !p.hidden).length).toBeGreaterThanOrEqual(3);
    until(w, d + 1, 2); expect(w.people.every((p) => p.hidden === 'home')).toBe(true);
  }
});
test('엿새 동안 굶는 시간이 5%를 넘지 않고 아무도 멈추지 않는다', () => {
  for (const seed of [1, 2, 3]) { const { low, stuck } = watch(createWorld(seed), 6); expect(low).toBeLessThan(0.05); expect(stuck).toBeLessThan(30); }
});
test('28일이 지나면 친한 사이도 서먹한 사이도 있다', () => {
  let good = 0; let bad = 0;
  for (let s = 1; s <= 6; s++) { const w = createWorld(s); until(w, 28, 12); for (const v of Object.values(w.rel)) { if (v >= 25) good++; if (v < -12) bad++; } }
  expect(good).toBeGreaterThan(6); expect(bad).toBeGreaterThan(6);
});
test('같은 시드면 같은 하루', () => { const a = createWorld(5); const b = createWorld(5); run(a, 500); run(b, 500); expect(a.log).toEqual(b.log); expect(a.rel).toEqual(b.rel); });
```
`watch(w, days)`는 나와 있는 사람의 배부름이 10 아래인 비율(`low`)과, 일하는 때를 빼고 같은 걸음에 머문 가장 긴 실제 초(`stuck`)를 돌려준다. 대사 시험: 모든 줄이 14자 이하, 개수가 위와 같고, 한 사람 안에서 겹치지 않는다.
- [ ] **Step 2:** `npm test`. Expected: FAIL.
- [ ] **Step 3:** 만든다. 흔들리는 시험은 위 점수를 고쳐 맞추고 기준은 낮추지 않는다. 대사는 설계 5절의 말투로 쓰고 소리 내어 읽어 고친다.
- [ ] **Step 4:** `npx tsc && npm test`. Expected: 모두 통과.
- [ ] **Step 5:** Commit: `규칙: 마을 사람 여섯이 산다`

### Task 5: 나를 넣고 성격대로 살기

**Files:** Create `src/sim/me.test.ts`. Modify `src/data/lines.ts`, `src/sim/{world,live}.ts`.

**Interfaces (Produces):**
```ts
// World에 hero: Hero | null, gold: number, spent: number(오늘 스스로 쓴 은화), jobs: number(오늘 한 일거리)
export const me: (w: World) => Person | undefined;
// lines.ts
export const MINE: Record<Trait, { good: string[]; bad: string[] }>;   // 성격마다 good 4, bad 2. 담백한 반말
```

규칙:
- `hero`가 있으면 첫날 17시 24분에 마을 `GATE`에서 들어온다. 은화는 `hero.silver`.
- 남들과 다른 점: 내 침대에서 잔다(7시에 일어나 23시에 눕는다. 느긋하면 8시 30분, 겁이 많으면 20시에 집에 간다). 내가 자는 동안은 1초 = 36분. 모험을 떠나지 않는다.
- 욕구가 줄어드는 빠르기는 `hero.needs`에 따라 0.7 / 1 / 1.4배.
- 목표: `master` 훈련 +20, `rich` 일거리 +20, `trader` 시장 구경과 말 걸기 +20.
- 은화: 일거리 +12, 주점 밥 −4(집의 국은 공짜, +50). 스스로 쓰는 은화는 하루 8닢까지(인심이 좋아 내는 남의 밥값 포함). 모자라거나 다 썼으면 집에 가서 먹는다.

- [ ] **Step 1:** 시험을 쓴다. `live(traits, seed)`는 엿새를 살고 내가 쓴 가구의 횟수를 세는 도우미다.
```ts
test('아무것도 안 시켜도 열흘을 산다', () => {
  for (const seed of [1, 2, 3]) { const w = createWorld(seed, hero); const { low, stuck } = watch(w, 10, 'me'); expect(low).toBeLessThan(0.05); expect(stuck).toBeLessThan(30); expect(w.gold).toBeGreaterThanOrEqual(0); }
});
test('성격이 다르면 다르게 산다', () => {
  const sum = (t: Trait[], k: Kind) => [1, 2, 3, 4].reduce((n, s) => n + live(t, s)[k], 0);
  expect(sum(['brave', 'hot'], 'dummy')).toBeGreaterThan(sum(['timid', 'easy'], 'dummy') * 1.5);
  expect(sum(['greedy', 'hot'], 'board')).toBeGreaterThan(sum(['kind', 'easy'], 'board') * 1.5);
});
test('은화가 없으면 주점에서 굶지 않고 집에 가서 먹는다', () => {
  const w = createWorld(1, hero); const m = me(w)!; until(w, 2, 12); w.jobs = 2; w.gold = 0;
  stop(w, m); Object.assign(m, { place: 'tavern', x: 10.5, z: 2.5, food: 20 });
  for (let i = 0; i < 1200 && m.food < 60; i++) tick(w);
  expect(m.food).toBeGreaterThan(60); expect([m.place, w.gold]).toEqual(['home', 0]);
});
test('밤에는 내 침대에서 자고 시간이 빨라진다', () => { const w = createWorld(1, hero); until(w, 3, 2); expect([me(w)!.place, me(w)!.anim, pace(w)]).toEqual(['home', 'lay', 36]); });
```
- [ ] **Step 2:** `npm test`. Expected: FAIL.
- [ ] **Step 3:** 만든다.
- [ ] **Step 4:** `npx tsc && npm test`. Expected: 모두 통과.
- [ ] **Step 5:** Commit: `규칙: 내 캐릭터가 성격대로 산다`

### Task 6: 시킨 일

**Files:** Create `src/sim/orders.ts`, `src/sim/orders.test.ts`. Modify `src/sim/world.ts`, `src/sim/live.ts`.

**Interfaces (Produces):**
```ts
export type UseAct = 'sit' | 'eat' | 'sleep' | 'train' | 'work' | 'browse';
export type Order = { k: 'walk'; place: PlaceId; x: number; z: number } | { k: 'go'; to: PlaceId } | { k: 'use'; f: number; act: UseAct } | { k: 'talk'; to: Npc };
export type Target = { p: Person } | { f: Furn } | { exit: PlaceId };
export function choices(w: World, t: Target): { text: string; order: Order; why: string | null }[]; // why: 지금 못 하는 이유
export function order(w: World, o: Order): string | null;  // 줄에 넣는다. 못 넣으면 이유
export function cancel(w: World, i: number): void;
export function nameOfOrder(w: World, o: Order): string;   // '핀에게 말 걸기', '걸어가기'
export function next(w: World, p: Person): boolean;        // live.ts가 나에게 decide 대신 부른다. 할 일이 없으면 false
// World에 orders: Order[], busy: boolean(orders[0]을 하는 중), idle: number(시킨 일이 끝난 뒤 실제 초), note: string(알림. 화면이 보여 주고 비운다)
```

규칙:
- 줄은 넷까지. 다섯째는 `'네 가지까지만 시킬 수 있어요.'`
- 스스로 하던 일은 새로 시키면 바로 멈춘다. 시킨 일을 하는 중이면 뒤에 선다.
- 시킨 일이 다 끝나고 8초가 지나야 스스로 움직인다.
- 시작할 때 다시 확인해서 못 하게 됐으면 건너뛰고 `note`에 이유를 남긴다.
- 말 걸기: 상대 옆까지 걸어가 4초 동안 서로 마주 본다. 상대는 하던 일을 잠시 멈췄다가 새로 고른다. 사이 `4 + ⌊매력/2⌋ ± 취향 2`, 말실수면 −5. 둘 다 어울림 +15. 같은 사람은 게임 시간 1시간 뒤에 다시. 도착했는데 상대가 움직였으면 세 번까지 다시 따라간다. 일거리를 하는 사람에게는 못 건다.
- 이유 글: `지금은 바빠 보여요.` `방금 이야기했어요.` `자리가 없어요.` `은화가 모자라요.` `오늘 일거리는 다 했어요.` `밤에는 일거리가 없어요.`(8~18시만) `멀리 가 버렸어요.`
- 자기는 아무 때나 된다. 밤에는 일어날 시각까지, 낮에는 기운이 100이 되면 일어난다.

- [ ] **Step 1:** 시험을 쓴다. `at(w, place, x, z)`는 나를 멈춰 세워 그 자리에 놓는 도우미다.
```ts
test('시키면 하던 일을 멈추고 바로 한다', () => {
  const { w, m } = noon(); at(w, 'village', 12, 10); expect(order(w, { k: 'walk', place: 'village', x: 20, z: 10 })).toBeNull();
  run(w, 8); expect([Math.floor(m.x), Math.floor(m.z)]).toEqual([20, 10]);
});
test('끝나면 8초 동안 기다렸다가 스스로 움직인다', () => {
  const { w, m } = noon(); at(w, 'village', 12, 10); order(w, { k: 'walk', place: 'village', x: 13, z: 10 });
  run(w, 5); expect(m.steps).toHaveLength(0); run(w, 8); expect(m.steps.length).toBeGreaterThan(0);
});
test('넷까지만 줄을 서고 취소할 수 있다', () => {
  const { w } = noon(); at(w, 'village', 12, 10); const o: Order = { k: 'walk', place: 'village', x: 20, z: 10 };
  for (let i = 0; i < 4; i++) expect(order(w, o)).toBeNull();
  expect(order(w, o)).toBe('네 가지까지만 시킬 수 있어요.'); run(w, 0.2); cancel(w, 0);
  expect(w.orders).toHaveLength(3); expect(w.busy).toBe(false);
});
test('말을 걸면 친해지고, 한 시간 안에는 다시 못 건다', () => {
  const { w, q } = noon(); const before = rel(w, 'me', q.id); order(w, { k: 'talk', to: q.id }); run(w, 12);
  expect(rel(w, 'me', q.id)).not.toBe(before);
  expect(choices(w, { p: q }).find((c) => c.order.k === 'talk')!.why).toBe('방금 이야기했어요.');
});
test.each([['모험을 떠남', { hidden: 'away' }], ['집에 들어감', { hidden: 'home' }], ['주점에 들어감', { place: 'tavern' }]] as const)('말 걸러 가는데 상대가 %s', (_, change) => {
  const { w, q } = noon(); order(w, { k: 'talk', to: q.id }); run(w, 0.5); stop(w, q); Object.assign(q, change);
  run(w, 10); expect(w.orders).toHaveLength(0); expect(w.note).toBe('멀리 가 버렸어요.');
});
test('일거리는 두 시간에 12닢, 하루 두 번', () => {
  const { w } = noon(9); const b = w.furn.find((f) => f.kind === 'board')!; const g = w.gold; const o: Order = { k: 'use', f: b.id, act: 'work' };
  order(w, o); order(w, o); while (w.orders.length) tick(w);
  expect(w.gold).toBe(g + 24); expect(order(w, o)).toBe('오늘 일거리는 다 했어요.');
});
test('같은 시드와 같은 지시면 같은 결과', () => {
  const play = () => { const { w, q } = noon(); order(w, { k: 'talk', to: q.id }); run(w, 200); return [w.log, w.rel, w.gold]; };
  expect(play()).toEqual(play());
});
```
`noon(h = 12)`: 둘째 날 `h`시까지 돌리고, 나와 모험을 안 떠난 사람 `q`를 마을 `[12,10]`과 `[15,10]`에 세워 `{ w, m, q }`를 돌려준다.
- [ ] **Step 2:** `npm test`. Expected: FAIL(`orders` 모듈 없음).
- [ ] **Step 3:** 만든다. 말 걸기는 Task 4의 말 걸러 가기와 같은 걸음을 쓴다.
- [ ] **Step 4:** `npx tsc && npm test`. Expected: 모두 통과.
- [ ] **Step 5:** Commit: `규칙: 시킨 일을 줄 세워 한다`

### Task 7: 저장

**Files:** Create `src/save.ts`, `src/save.test.ts`.

**Interfaces (Produces):** 원본의 `openSaves(box)`를 열쇠 `rpgsims`로 옮긴다(`saveFurniture`는 뺀다). `encode(w: World): string`, `decode(raw: string): World | null`, `list(): ({ day: number; gold: number; name: string } | null)[]`, `SLOTS = 3`, `VERSION = 1`.

규칙: 사람은 장소, 위치, 욕구, `hidden`을 적고 걸음과 시킨 일은 적지 않는다. 가구는 적지 않는다(표에서 다시 만든다). `hero`는 `isHero`로 본다. 막힌 칸에 있는 사람은 가장 가까운 빈 칸으로 옮긴다. 하나라도 틀리면 `null`.

- [ ] **Step 1:** 시험을 쓴다. 깨진 저장, 꽉 찬 저장소, 막힌 저장소 시험은 원본에서 옮긴다.
```ts
test.each([['마을에서', 2, 13], ['자는 중에', 3, 2], ['저녁에', 2, 19]] as const)('%s 저장해도 그대로 이어진다', (_, d, h) => {
  const w = createWorld(4, hero); until(w, d, h); const b = decode(encode(w))!;
  expect(b).not.toBeNull(); expect([b.hero, b.gold, b.jobs, b.spent, b.rel, b.log]).toEqual([w.hero, w.gold, w.jobs, w.spent, w.rel, w.log]);
  for (const p of b.people) { const q = w.people.find((x) => x.id === p.id)!; expect([p.place, p.hidden]).toEqual([q.place, q.hidden]); if (!p.hidden) expect(walkable(grid(b, p.place), Math.floor(p.x), Math.floor(p.z))).toBe(true); }
  until(b, d + 2, 12); expect(me(b)!.food).toBeGreaterThan(0);
});
test('손댄 저장은 읽지 않는다', () => {
  const good = JSON.parse(encode(createWorld(4, hero)));
  for (const bad of [{ v: 2 }, { hero: { ...good.hero, silver: 9999 } }, { hero: null }, { gold: -1 }, { gold: 'x' }, { people: good.people.slice(1) }, { people: good.people.map((p: object) => ({ ...p, place: 'moon' })) }, { rel: { 'fin-ghost': 3 } }])
    expect(decode(JSON.stringify({ ...good, ...bad })), JSON.stringify(bad).slice(0, 60)).toBeNull();
});
```
- [ ] **Step 2:** `npm test`. Expected: FAIL.
- [ ] **Step 3:** 만든다.
- [ ] **Step 4:** `npx tsc && npm test`. Expected: 모두 통과.
- [ ] **Step 5:** Commit: `저장: 칸 셋, 검증, 깨진 저장 보관`

### Task 8: 집과 주점과 마을 그리기

**Files:** Create `src/render/{models,room,village,scene}.ts`, `public/village.json`. Modify `tools/pack.py`, `src/main.ts`.

**Interfaces (Produces):**
```ts
// models.ts (원본에 더한다)
Models.add(url: string): Promise<void>;                   // 소품 묶음을 더 받는다. 이미 받았으면 바로 끝나고, 실패하면 다음에 다시 받는다
Models.person(model: string, color?: 0 | 1 | 2 | 3): Body;
// room.ts, village.ts
export type Stage = { root: T.Group; update(w: World, dt: number): void };
export function buildRoom(m: Models, place: 'home' | 'tavern'): Stage;   // 원본 house.ts를 크기와 문 위치를 받게 고친다
export function buildVillage(m: Models): Stage;
// scene.ts (원본 scene.ts에서 가구 옮기기를 빼고)
export function createView(canvas: HTMLCanvasElement, says: HTMLElement, m: Models): {
  enter(place: PlaceId): Promise<void>;                    // 그림을 받고 장소를 바꾼다. 실패하면 던지고 화면은 원래 장소 그대로
  draw(w: World, dt: number, run: boolean, focus: Person | null): void;   // 지금 장소의 사람과 가구만
  hit(x: number, y: number): { p: Person | null; f: Furn | null; exit: PlaceId | null };
  floor(x: number, y: number): { x: number; z: number } | null;
  pose(h: Hero, turn: number, dt: number): void;           // 캐릭터 만들기에서 한 사람만 크게
  face(s: Pick<Sheet, 'job' | 'color'>): string;
};
export type View = ReturnType<typeof createView>;
```

- [ ] **Step 1:** [Medieval Village MegaKit](https://opengameart.org/content/medieval-village-megakit)의 무료판을 작업용 임시 폴더에 받아 푼다. 라이선스 파일이 CC0인지 눈으로 확인한다. CC0가 아니거나 못 받으면 멈추고 사용자에게 알린다. 받은 원본은 저장소에 넣지 않는다.
- [ ] **Step 2:** `tools/pack.py`의 소품 묶는 부분을 폴더와 이름 목록을 받는 함수로 꺼내고, 벽·지붕·문·울타리·수레 가운데 쓸 것만 `public/village.json`으로 묶는다. Expected: 2MB 아래.
- [ ] **Step 3:** 실내 둘과 마을을 그린다. 흙길과 풀 바닥은 실내 바닥처럼 캔버스 무늬로 만든다. 건물은 `solid` 칸에 맞추고 문은 앞쪽(+z)의 출구 칸을 향한다. 주점에는 간판, 시장에는 천막, 게시판에는 종이를 붙인다. 시간별 빛의 색은 실내와 마을이 같은 함수를 쓴다.
- [ ] **Step 4:** 카메라. 실내는 한눈에 담는다. 마을에서는 나를 따라가며 가로로 13칸을 보여 주고 가장자리에서 멈춘다.
- [ ] **Step 5:** 옷 색. 직업 그림의 색조를 0 / 120 / 200 / 280도 돌려 쓴다. 살색(색조 10~35도, 채도 0.25~0.6, 밝기 0.5 이상)은 돌리지 않는다. 여섯 직업 × 네 색을 한 화면에 세워 찍어 보고 얼굴색이 이상하면 범위를 고친다.
- [ ] **Step 6:** `main.ts`에서 시드 7로 저녁까지 돌려 세 장소를 차례로 그려 본다. `npm run build`, `npm run dev` 뒤 390×844와 1280×800에서 낮과 밤을 찍는다. Expected: 사람이 가구와 건물에 파묻히지 않고, 앉은 사람은 의자에, 누운 나는 침대에 있고, 콘솔 오류가 없다. 개발자 도구에서 `village.json`을 막으면 `enter`가 실패하고 원래 장소가 보이며, 풀고 다시 부르면 들어간다.
- [ ] **Step 7:** Commit: `화면: 집, 주점, 마을`

### Task 9: 캐릭터 만들기 화면

**Files:** Create `src/ui/create.ts`. Modify `index.html`, `src/main.ts`.

**Interfaces (Produces):** `export function createHero(root: HTMLElement, view: View): Promise<Hero | null>` (취소하면 null).

모양은 설계 4절의 그림대로다. 위에 돌려 볼 수 있는 모습, 이름과 주사위, 탭 다섯(직업, 성격, 욕구, 스탯, 목표), 남은 점수, `모험 시작`. 옷 색은 직업 탭, 은화는 스탯 탭에 둔다.

- [ ] **Step 1:** 화면을 만든다.
  - 탭은 단추(`role="tab"`)로 만들고 방향키로도 옮긴다. 성격 하나를 고르면 반대 성격은 흐려지고, 둘을 고른 뒤 셋째를 누르면 먼저 고른 것이 빠진다.
  - 점수가 없으면 `+`가 눌리지 않는다. 목표 탭에는 `나중에 바꿀 수 있어요.`
  - `모험 시작`은 늘 누를 수 있고, `problem`이 있으면 그 글을 단추 위에 보이고 해당 탭을 연다.
- [ ] **Step 2:** `main.ts`: 저장이 없는 칸을 고르면 이 화면을 열고, 끝나면 `createWorld(Date.now() | 0, hero)`로 시작해 바로 저장한다.
- [ ] **Step 3:** 브라우저에서 확인한다(390×844 터치, 1280×800). Expected:
  - 이름에 `<b>나</b>`를 넣으면 여섯 자 안내가 뜨고, `<b>`는 글자 그대로 보인다. 한글 입력 중에 글자가 깨지지 않는다.
  - 화면 키보드가 올라와도 이름 칸이 보인다.
  - 주사위를 열 번 눌러도 늘 바로 시작된다.
  - 모든 글이 자연스럽고, 잘리거나 겹치는 곳이 없다.
- [ ] **Step 4:** Commit: `화면: 캐릭터 만들기`

### Task 10: 사는 화면

**Files:** Create `src/ui/play.ts`. Modify `index.html`, `src/main.ts`.

**Interfaces:** Consumes `order`, `cancel`, `choices`, `nameOfOrder`, `View`, `openSaves`. Produces `export function createPlay(w: World, view: View, saves: Saves, slot: number): { update(dt: number): void; held(): boolean; end(): void }`. `held()`가 참이면 시간이 멈춘다.

- [ ] **Step 1:** 누르기. 사람 → 물건 → 출구 → 땅 차례로 본다. 땅이면 걷기를 바로 시키고 누른 자리에 동그라미가 잠깐 보인다. 나머지는 손가락 옆에 메뉴를 띄운다(화면 밖으로 안 나간다). 못 하는 일은 흐리게 두고 옆에 이유를 적는다. 바깥을 누르거나 Esc로 닫는다. 메뉴가 떠 있으면 시간이 멈춘다.
- [ ] **Step 2:** 위: 날짜와 시각, 은화, 멈춤 / 보통 / 빨리 / 메뉴. 25 아래로 내려간 욕구만 작게.
- [ ] **Step 3:** 아래: 시킨 일 줄(✕ 단추), 탭 둘(`일지`, `내 정보`). 내 정보에는 얼굴, 이름, 직업, 성격, 욕구 막대 셋, 스탯, 사이, 목표(바꿀 수 있다). 다른 사람을 누르면 메뉴 위에 이름과 사이가 보인다.
- [ ] **Step 4:** 장소. 내 `place`가 바뀌면 `view.enter`를 부르고 받는 동안 시간을 멈춘다. 실패하면 나를 원래 장소의 출구에 다시 세우고 `마을을 불러오지 못했어요. 다시 해 볼까요?`와 단추를 보인다.
- [ ] **Step 5:** 저장. 아침 8시, 장소가 바뀔 때, 화면이 가려질 때(`visibilitychange`). 안 되면 한 번만 알린다. `w.note`는 알림으로 보이고 비운다.
- [ ] **Step 6:** `npx tsc && npm test && npm run build`. Expected: 모두 통과.
- [ ] **Step 7:** 브라우저에서 새 캐릭터로 이틀을 산다(390×844 터치, 1280×800). Expected: 걷기, 문으로 드나들기, 말 걸기, 사 먹기, 일하기, 자기, 취소가 된다. 1분 놔두면 스스로 움직인다. 마을에서 새로고침하면 마을에서 이어진다. 빠르게 열 번 눌러도 꼬이지 않는다. 콘솔 오류가 없다.
- [ ] **Step 8:** Commit: `화면: 누르면 하고, 놔두면 산다`

### Task 11: 28일 검사와 넘겨주기

**Files:** Create `src/sim/month.test.ts`, `README.md`.

- [ ] **Step 1:** 시험을 쓴다. 시드 1~20, 성격은 네 짝(겁·욕심, 용감·욱, 인심·말 많음, 말 없음·느긋)을 돌려 가며 고르고 28일을 아무것도 안 시키고 돌린다.
```ts
expect(low).toBeLessThan(0.05);
expect(stuck).toBeLessThan(30);
expect(emptyNoons).toBe(0);            // 낮 13시에 마을에 나온 사람이 둘 미만인 날
expect(friends).toBeGreaterThanOrEqual(1);   // 나와의 사이가 25를 넘은 적이 있는 사람
```
그리고 매력이 3이든 8이든, 날마다 같은 사람에게 말을 세 번 걸면 여섯 명 가운데 적어도 셋과는 사흘 안에 사이가 25를 넘는다.
- [ ] **Step 2:** `npm test`. 실패하면 규칙의 수치를 고친다. 오래 걸리면 시드를 줄이지 말고 `vitest`의 시간 제한을 늘린다.
- [ ] **Step 3:** 화면에 나오는 글을 모두 뽑아 한 번에 소리 내어 읽고 고친다.
- [ ] **Step 4:** README: 게임 한 문단, `npm run dev`와 `npm test`, 모델 다시 묶는 법, 그림 출처(Quaternius, CC0).
- [ ] **Step 5:** Commit: `시험: 아무것도 안 시켜도 28일을 산다`
- [ ] **Step 6 (사용자):** 30분 해 본다. **기준: 반대 성격으로 다시 시작했을 때 다르게 느껴지고, 하루를 더 하고 싶다.** 아니면 2/3편으로 가지 않고 고친다.
- [ ] **Step 7:** 사용자에게 새 제목과, 공개 저장소에 올려도 되는지를 묻는다.
