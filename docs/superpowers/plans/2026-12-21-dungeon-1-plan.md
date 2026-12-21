# 던전 1: 작전과 멈추지 않기 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 작전 여섯을 두고, 놔둔 나들이가 던전 안에서도 돌아와서 나눌 때도 멈추지 않게 한다. 지도는 그대로다.

**Architecture:** 작전은 `w.plan`(저장, 예전 저장은 기본값). 묻던 자리(상자, 주인 방, 동료 위험, 다른 파티, 다툼, 은화 나누기)는 `w.ask`/`w.plea`를 세우지 않고 작전으로 고른 답을 기존 함수(`open`, `answer` 몸통, `greet`, `share`)에 넘긴다. 싸움(`fight.ts`)이 작전을 읽는다. 화면은 `src/ui/plan.ts`의 고르는 칸 여섯을 「내 정보」와 준비 창이 같이 쓴다.

**Tech Stack:** TypeScript, vitest, DOM(ui만)

**Spec:** `docs/superpowers/specs/2026-12-21-dungeon-design.md` 4절, 10절의 1번, 11절

## Global Constraints

- `src/sim`, `src/data`는 three.js와 DOM을 부르지 않고 `Math.random`, `Date`를 쓰지 않는다. 우연은 `rnd(w)`만.
- 저장 판(`VERSION`)을 올리지 않는다. 예전 저장이 열려야 한다.
- 화면 글은 설계 10절(자연스러운 한국어, 말풍선 14자).
- 새 패키지 없음. 커밋 전에 `npx tsc`와 `npm test`.

## Review Focus

- 물약이 없는데 「바로 쓰기」: 물약 대신 다음 규칙(막아서기/버티기)으로 넘어가야 한다 → Task 3 시험.
- 동료가 없는 싸움(혼자 초원): 물러날 때 기준은 나만 본다 → Task 3 시험.
- 예전 저장에 `ask: 'share'`가 남아 있다면: 그대로 열리고 고를 수 있다(`choose`의 갈래를 지우지 않는다) → Task 1 시험.
- 화면을 보며 내가 직접 괴물을 고른 싸움(`orders`)에서도 작전이 적용된다(설계 4절 마지막 줄) → Task 3 시험.
- 「버틸 때까지」여도 나들이 사이에는 0.3 아래면 돌아온다(쓰러질 때까지 계속 사냥하지 않는다) → Task 4 시험.

---

### Task 1: 작전 자료와 저장

**Files:**
- Create: `src/data/plan.ts`
- Modify: `src/sim/world.ts`(`World.plan`, `bare`), `src/save.ts`
- Test: `src/sim/plan.test.ts`(새로), `src/save.test.ts`

**Interfaces:**
- Produces:
  ```ts
  // src/data/plan.ts
  export type Mood = 'careful' | 'normal' | 'rush';
  export type Plan = { mood: Mood; spot: 'front' | 'back'; back: 'half' | 'low' | 'never'; potion: 'save' | 'use'; aim: 'weak' | 'strong'; share: 'even' | 'some' | 'keep' };
  export const PLAN: { [K in keyof Plan]: { name: string; opts: Record<Plan[K], string> } };
  export const PLAN_KEYS: (keyof Plan)[]; // 화면의 차례: mood, spot, back, potion, aim, share
  export const BASE_PLAN: Plan; // { mood:'normal', spot:'back', back:'low', potion:'save', aim:'weak', share:'even' }
  // World
  plan: Plan;
  ```
- 글(시작값): 싸우는 태도(조심/보통/몰아치기), 동료 자리(앞에서 막기/뒤에서 돕기), 물러날 때(반쯤 다치면/많이 다치면/버틸 때까지), 물약(아끼기/바로 쓰기), 노릴 상대(약한 놈부터/센 놈부터), 은화 나누기(똑같이/조금씩/내가 다).

- [ ] **Step 1: 실패하는 시험** — `plan.test.ts`: `createWorld(...).plan`이 `BASE_PLAN`과 같다. `save.test.ts`: `plan`을 바꾼 세계를 `encode`→`decode`하면 그대로, `plan`이 없는 예전 저장은 `BASE_PLAN`, 값이 틀린 `plan`(`mood:'x'`)은 `null`. `ask:'share'`와 `cut`이 있는 저장도 열린다(지금처럼).
- [ ] **Step 2: 돌려서 실패 확인** — `npx vitest run src/sim/plan.test.ts src/save.test.ts`
- [ ] **Step 3: 구현** — `plan.ts`, `World.plan`, `bare`에 `{ ...BASE_PLAN }`, `encode`에 `plan`, `decode`에서 `plan`이 없으면 기본, 있으면 열쇠마다 `PLAN[k].opts`에 있는 값인지 본다(없는 열쇠는 기본으로 채운다).
- [ ] **Step 4: 통과 확인**
- [ ] **Step 5: 커밋**

### Task 2: 묻던 자리를 작전으로 (상자, 주인 방, 다른 파티, 다툼, 은화 나누기)

**Files:**
- Modify: `src/sim/den.ts`(`peek`, `choose`의 lair 몸통을 `lair(w)`로, `share` 내보내기, `feud`), `src/sim/act.ts:64`, `src/sim/band.ts`(`meet`), `src/sim/tale.ts`(`split`)
- Test: `src/sim/den.test.ts`, `src/sim/band.test.ts`, `src/sim/share.test.ts`, `src/sim/kit.test.ts:217`

**Interfaces:**
- Consumes: `w.plan`(Task 1)
- Produces:
  ```ts
  // den.ts
  export const trapOdds = (w: World) => Math.max(0.05, 0.62 - stat(w, 'dex') * 0.065);
  export function lair(w: World): void;      // 주인 방에 들어서면: 기준 아래 사람이 있으면 쉰다, 쉬어도 아래면 cave1로
  export function share(w: World, c: 'even' | 'some' | 'keep'): void; // 지금 몸통 그대로, w.cut을 읽는다
  // fight.ts (Task 3이 만든다, Task 2의 lair가 쓴다)
  export function low(w: World, id: Id, at: 'fight' | 'trip'): boolean;
  ```
- 규칙: 상자 — `careful` → 살펴서, `rush` → 바로, `normal` → `trapOdds(w) < 0.2`면 바로 아니면 살펴서. 두고 가기는 없다. 주인 방 — `crew(w)` 가운데 `low(w,id,'trip')`인 사람이 있으면 쉰다(지금의 rest 몸통), 쉬고도 있으면 `back`. 다른 파티 — careful→`greet`, normal→`join`, rush→`race`(`greet(w,c)`를 바로 부른다). 다툼 — `feud`는 `wild(m.place)`면 일어나지 않는다. 은화 — `split`이 `w.cut`을 세운 뒤 `share(w, w.plan.share)`.

- [ ] **Step 1: 실패하는 시험** — 지금 `w.ask`를 보던 시험을 바꾼다:
  - den: 상자 곁에 서면 `w.ask`는 `null`이고 `w.loot === w.dawn`. `mood:'careful'`이면 30분이 흐르고 함정이 없다, `rush`면 민첩 2에서 40 시드 중 함정이 몇 번 이상(지금 `traps` 시험을 `rush`로). 주인 방에 체력 2할로 들어서면 한 시간 쉬고(`w.t` +60) 일지 「주인의 방 앞에서 한 시간 쉬었다.」; `back:'never'`면 쉬지 않는다; 쉬어도 기준 아래면(체력 1, 최대 체력 큼) `cave1`로 걸어간다.
  - band: 다른 파티를 만나면 `w.ask`는 `null`, `normal`이면 `w.guests`가 그 둘, `careful`이면 인사만(사이 +1), `rush`면 사이 −4.
  - share: 돌아오면 `w.ask`는 `null`이고 `share` 작전대로 나눠져 있다(지금 세 시험을 작전으로).
  - den: 초원에서 사이 나쁜 동료 둘이 붙어 있어도 다투지 않고, 마을에서는 다툰다.
- [ ] **Step 2: 돌려서 실패 확인**
- [ ] **Step 3: 구현**
- [ ] **Step 4: 통과 확인** — 위 네 시험 파일과 `kit.test.ts`
- [ ] **Step 5: 커밋**

### Task 3: 싸움이 작전을 읽는다 (태도, 자리, 물러날 때, 물약, 노릴 상대, 동료 위험)

**Files:**
- Modify: `src/sim/fight.ts`
- Test: `src/sim/together.test.ts`, `src/sim/fight.test.ts`(있으면, 없으면 `plan.test.ts`)

**Interfaces:**
- Produces:
  ```ts
  export const LIMIT = { half: [0.5, 0.6], low: [0.25, 0.5], never: [0, 0.3] } as const; // [싸움 중 물러남, 나들이에서 돌아옴]
  export function limit(w: World, id: Id, at: 'fight' | 'trip'): number; // 용감하면 한 단계 낮게, 겁 많으면 한 단계 높게(half↔low↔never)
  export function low(w: World, id: Id, at: 'fight' | 'trip'): boolean; // hpOf < maxHpOf × limit
  export function plead(w: World, id: Npc): void; // 동료 위험: potion(use이고 물약 있으면) → cover(front) → hold. 지금 answer의 몸통
  ```
- 숫자(시작값): `MOOD = { careful: { see: 3, every: 1.15, taken: 0.9 }, normal: { see: 4.5, every: 1, taken: 1 }, rush: { see: 5.5, every: 0.85, taken: 1.15 } }`. 물약: `save`는 4분의 1 아래, `use`는 2분의 1 아래에서 마신다(나와 동료 모두, 싸움 중 맞은 사람). 자리: 괴물이 칠 사람을 고를 때 `front`면 나와의 거리에 +2, `back`이면 −2를 더해 비교한다(용감한 사람 막아서기는 그대로). 노릴 상대: `weak`는 칠 수 있는 거리+2 안의 괴물 가운데 체력이 가장 적은 놈(없으면 가장 가까운 놈), `strong`은 `FOES[kind].hp`가 가장 큰 놈 가운데 가장 가까운 놈. 말이 없는 사람과 내가 고른 적(`S.pick`)이 먼저.
- 물러날 때: 맞은 뒤 서 있는 우리 편 누구라도 `low(w,id,'fight')`면 `retreat`. 지금의 `F.own && !brave && w.hp<¼` 규칙은 이것으로 갈음한다. 겁 많은 나의 2분의 1 도망, 겁 많은 동료의 빠짐은 그대로.
- 동료 위험: 지금 `w.plea`를 세우던 자리(처음 4분의 1 아래)에서 `plead(w,id)`를 부르고 `w.pled = true`. `w.plea`는 세우지 않는다. 화면의 물음 창 코드(`play.ts`의 `ask`)와 `answer`는 예전 저장을 위해 남긴다.

- [ ] **Step 1: 실패하는 시험**
  - together: 동료가 처음 4분의 1 아래로 떨어져도 `w.plea`가 `null`이다. `potion:'use'`이고 물약 2병이면 그 동료에게 한 병을 주고 일지 「…에게 물약을 건넸다.」, 물약 0병이면 `spot:'front'`일 때 `w.fight.cover`가 그 동료, 아니면 `w.fight.hold`.
  - `limit`: 기본(`low`)에서 보통 사람 `fight` 0.25, 용감한 사람 0, 겁 많은 사람 0.5. `never`에서 겁 많은 사람 0.25.
  - 같은 시드 혼자 초원 싸움 여럿에서 `mood:'rush'`가 `careful`보다 싸움이 짧다(게임 시간).
  - 내가 고른 싸움(`orders`에 fight)에서도 `back:'half'`면 체력 절반 아래에서 물러난다.
- [ ] **Step 2: 돌려서 실패 확인**
- [ ] **Step 3: 구현**
- [ ] **Step 4: 통과 확인**
- [ ] **Step 5: 커밋**

### Task 4: 놔둔 나들이의 돌아오기와 내려가기

**Files:**
- Modify: `src/sim/live.ts`(`outside`)
- Test: `src/sim/den.test.ts` 또는 `plan.test.ts`

- 규칙: 나들이에서 돌아오는 조건 `w.hp < maxHp(w)/2`를 「`crew` 가운데 누구라도 `low(w,id,'trip')`」로 바꾼다. 더 내려가는 조건 `w.hp >= maxHp(w)*0.6`을 「모두 `hpOf ≥ maxHpOf × (limit(trip)+0.1)`」로 바꾼다. 기본 작전에서 지금과 같다(0.5, 0.6).
- [ ] **Step 1: 실패하는 시험** — `back:'never'`, 체력 0.35면 초원에서 사냥을 이어 가고(돌아가지 않는다), 0.25면 돌아간다. `back:'half'`, 체력 0.55면 돌아간다.
- [ ] **Step 2~4: 실패 확인, 구현, 통과**
- [ ] **Step 5: 놔둔 채 28일 시험** — `plan.test.ts`에 시드 8개 × 28일: 바깥에 있는 동안 `w.ask`나 `w.plea`가 선 적이 없다(`w.ask === 'event'`, `'welcome'`, `'build'`, `'errand'`, `'thief'`는 마을 일이라 센다지 않는다. 바깥에서는 0번). 커밋.

### Task 5: 화면 — 「내 정보」와 준비 창의 작전

**Files:**
- Create: `src/ui/plan.ts`
- Modify: `src/ui/play.ts`(「인생 목표」 아래 「던전 작전」), `src/ui/prep.ts`(준비 창에 같은 칸), `src/styles.css`(필요하면)
- Create: `tools/play-plan.mjs`(내 정보의 작전, 준비 창, 바꾼 뒤 다시 연 모습)

**Interfaces:**
- Produces: `export function planBox(w: World, changed: () => void): HTMLElement` — `PLAN_KEYS`마다 `<label>`과 `<select aria-label=이름>`. 바꾸면 `w.plan[k]`를 고치고 `changed()`(play는 `save`).

- [ ] **Step 1:** `planBox`, 「내 정보」에 `el('h2', {}, '던전 작전'), planBox(w, save)`, 준비 창 맨 위 아래에 `planBox(w, () => {})`.
- [ ] **Step 2:** `npx tsc`, 개발 서버, `node --experimental-websocket tools/play.mjs 390 844 tools/play-plan.mjs p-`, 1280×800도. 글이 잘리지 않고 고르면 바뀌는지 본다.
- [ ] **Step 3:** 전체 `npm test`(뒤에서, 로그 파일로), HANDOFF에 「던전 작전」 절, 커밋.
