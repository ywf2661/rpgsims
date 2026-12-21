# 던전 2: 방 조각과 날마다 다른 1·2층 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 던전 1·2층을 손으로 적은 방 조각 서넛으로 날마다 다르게 잇고, 1층에 주인(해골 대장)을 두고, 벽 너머로는 치지도 보지도 못하게 한다.

**Architecture:** 조각 표는 `src/data/rooms.ts`(글자 지도). `src/sim/floor.ts`의 `floorOf(w, place)`가 판의 고정 시드(`w.root`), 그날(`dawn`), 층 번호의 해시로 조각을 골라 32×14칸에 왼쪽에서 오른쪽으로 잇는다(사이는 두 칸 넘는 굴, 문은 6·7번째 줄). 길찾기(`grid`), 괴물 세우기(`spawn`), 상자(`chestOf`), 그리기(`cave.ts`)가 이것을 읽는다. 저장하지 않는다.

**Tech Stack:** TypeScript, vitest, three.js(그리기만)

**Spec:** `docs/superpowers/specs/2026-12-21-dungeon-design.md` 5절, 7절(1·2층), 10절의 2번

## Global Constraints

- `src/sim`과 `src/data`는 three.js와 DOM, `Math.random`, `Date`를 쓰지 않는다. 그날의 층은 `rnd`가 아니라 해시로 정한다.
- 저장 판(VERSION)을 올리지 않는다. 새 열쇠(`root`)는 없어도 열린다.
- 화면에 나오는 글은 설계 10절. 새 괴물 이름 「해골 대장」.
- 새 패키지를 더하지 않는다.

## Review Focus

1. 예전 저장(동굴 안에서 저장, `slain`에 예전 번호 12)을 열면 → 동굴 안 아무 칸에 서 있어도 걸을 수 있는 칸으로 옮겨지고 멈추지 않는다.
2. 아침 8시에 층이 바뀔 때 동굴 안에 있던 사람 → 벽 속에 갇히지 않는다(걸을 수 있는 가까운 칸으로).
3. 벽에 막힌 적을 노리는 사람과 괴물 → 길을 찾아 돌아간다(싸움이 끝나지 않는 일이 없다).
4. 조각 조합마다 모든 칸이 입구와 이어지고 상자·괴물 자리에 닿는다.
5. 마법사·사냥꾼이 벽 너머 괴물을 치지 않는다.

---

### Task 1: 조각 표와 이어 붙이기

**Files:** Create `src/data/rooms.ts`, `src/sim/floor.ts`, `src/sim/floor.test.ts`. Modify `src/sim/world.ts`(`root`), `src/save.ts`.

**Interfaces — Produces:**
- `rooms.ts`: `export type Piece = { name: string; role: 'entry' | 'mid' | 'boss'; map: string[] }`, `export const PIECES: Piece[]`, `export const FLOOR_W = 32, FLOOR_H = 14, DOOR_Z = 6`. 글자: `#` 바위, `p` 기둥, `.` 바닥, `f` 괴물 자리, `c` 상자, `B` 주인 자리, `o` 웅덩이(밟는 꾸밈), `x` 뼈 더미(밟는 꾸밈).
- `floor.ts`: `export type Floor = { key: string; pieces: string[]; blocked: Uint8Array; rocks: Cell[]; pillars: Cell[]; decor: [kind: 'pool' | 'bones', x: number, z: number][]; foes: [kind: FoeKind, x: number, z: number][]; chest: { cell: Cell; stand: Cell } | null }`, `export function floorOf(w: World, place: Cave): Floor`, `export const floorKey(w, place): string`, `export type Cave = 'cave1' | 'cave2'`.
- `w.root: number`(판의 고정 시드, `createWorld`의 seed. 저장한다. 없으면 읽을 때의 seed).

- [ ] 시험: 조각마다 줄 수 14, 너비가 같고, 문 줄(6·7)의 양 끝이 바닥(입구는 오른쪽만, 주인 방은 왼쪽만 따진다는 것이 아니라 셋 다 양 끝이 바닥). 시드 20 × 7일 × 두 층: 크기 32×14, 입구 칸에서 모든 바닥 칸에 닿는다, 괴물 6~9(주인 빼고), 주인 하나(1층 `captain`, 2층 `dragon`), 1층은 상자가 있고 서는 칸이 바닥, 같은 층 7일 안에 조각 조합이 겹치지 않는다, 한 칸 벽을 사이에 두고 붙은 바닥 두 칸이 걸어서 6칸 넘게 돌아가야 하는 일이 없다. 같은 날 다시 부르면 같은 층.
- [ ] 구현. 조합은 그 층에 맞는(너비 합 ≤ 32 − 2×(조각 수 − 1)) 모든 조합의 목록에서 `(해시 + dawn × 보폭) % N`(보폭은 N과 서로소)로 고른다. 굴의 남는 너비는 앞 굴부터 한 칸씩.
- [ ] 저장 시험: `root`가 저장되고, 없는 예전 저장은 seed로 읽는다.
- [ ] 커밋.

### Task 2: 층을 쓰는 규칙

**Files:** Modify `src/data/places.ts`(cave1·cave2 크기 32×14, 문 `[0,6]`·`[31,6]`, `CHEST` 없앰), `src/data/foes.ts`(`captain` 해골 대장, `DEN`은 초원만), `src/sim/world.ts`(`grid`가 층의 막힌 칸을, `spawn`이 층의 괴물을: id = 6 + (층−1)×12 + 차례), `src/sim/den.ts`·`src/sim/live.ts`(`chestOf`), 아침에 층이 바뀔 때와 저장을 열 때 벽 속 사람을 가까운 바닥으로(`unstick`). 기존 시험의 동굴 좌표·괴물 번호를 층에서 읽게 고친다.

- [ ] 시험: 1층에 해골 대장이 주인 자리에 있다. 아침 8시가 지나면 층이 바뀌고 벽 속에 있던 사람이 바닥으로 옮겨진다. 예전 저장(동굴 안 벽 칸 좌표)을 열면 바닥에 선다.
- [ ] 구현, 시험 통과, `npx vitest run src/sim`, 커밋.

### Task 3: 벽 너머로 치지도 보지도 않는다

**Files:** Modify `src/sim/fight.ts`(`clear(g, a, b)` 시야, 덤비기·치기·재주에 쓴다, 막히면 `chase`가 길을 찾아 한 칸씩), Test `src/sim/fight.test.ts`.

- [ ] 시험: 벽 너머 괴물을 마법사가 치지 않고 돌아가서 친다. 벽 너머 괴물은 덤비지 않는다. 괴물도 벽에 막히면 돌아온다(싸움이 끝난다).
- [ ] 구현, 통과, 커밋.

### Task 4: 그리기

**Files:** Modify `src/render/cave.ts`(층에서 바위·기둥·웅덩이·뼈·상자), `src/render/scene.ts`(동굴의 `key` = `floorKey`), `src/render/monsters.ts`(`captain`: 해골 그림을 크게, 녹슨 빛), Create `tools/play-floor.mjs`.

- [ ] `npx tsc`, 390×844와 1280×800에서 1층·2층, 다음 날 바뀐 1층을 본다.
- [ ] 전체 `npm test`, HANDOFF 절, 커밋.
