# 던전 4: 깊어지는 층 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 던전 3~5층, 변종 여덟과 버릇 둘(독, 앙심), 주인을 이기면 열리는 층, 사흘 뒤 다시 나오는 주인, 새 재료 둘, 층마다 상자, 지도의 열린 층.

**Architecture:** 층은 `floor.ts`의 `CAVES`를 다섯으로 늘리고 층 표(`MOBS`, `BOSS`, `ODDS`)를 채운다. 열린 층과 주인을 이긴 날, 층마다 상자를 연 날은 새 `w.deep`(저장, 없으면 1·2층 열림)에 둔다. 닫힌 층은 `world.ts`의 `shut`이 막으므로 길찾기와 지도가 저절로 따른다.

**Tech Stack:** TypeScript, three.js(그림만), vitest.

**Spec:** `docs/superpowers/specs/2026-12-21-dungeon-design.md` 7절.

## Global Constraints

- `src/sim`, `src/data`는 three.js, DOM, `Math.random`, `Date`를 쓰지 않는다.
- 저장 판을 올리지 않는다. `deep`은 있어도 없어도 된다. 예전 저장은 1·2층이 열린 것으로 읽는다.
- 레벨 상한 5. 층 레벨: 1층 2, 2층 3, 3층 4, 4층 5, 5층 5.
- 글은 설계 10절. 「던전 3층으로 내려가는 길이 열렸다.」

## Review Focus

- 예전 저장(`deep` 없음, `loot`만 있음)이 열리고 1층 상자를 같은 날 다시 열지 않는다.
- 주인을 잡은 날에서 사흘이 지나기 전에는 아침이 바뀌어도 주인이 안 나온다. 나들이 중에 아침이 바뀌지 않는 것은 그대로.
- 닫힌 층으로는 지도, 시킨 일, 놔둔 나들이 어느 길로도 못 간다.
- 독은 쓰러진 사람을 더 깎지 않고 싸움이 끝나면 풀린다.
- 괴물 번호(slain)가 저장 검사 범위(0~99) 안이다.

---

### Task 1: 층과 변종과 재료 (data, floor)

- `places.ts`: `cave3`~`cave5`(32×14, 왼쪽 [0,6] 위층, 오른쪽 [31,6] 아래층), `Wild`, `wild`.
- `foes.ts`: `moss`(이끼 슬라임), `venom`(독 박쥐, 버릇 poison), `dark`(검은 해골, 버릇 grudge), `mossKing`(대왕 이끼 슬라임), `knight`(뼈 기사), `blaze`(불 박쥐), `fire`(불 슬라임), `red`(붉은 용). `quirk?: 'poison' | 'grudge'`.
- `mats.ts`: `moss`(이끼 덩이, 개), `ember`(불씨 비늘, 장).
- `floor.ts`: 층 표 7절대로, 상자는 모든 층(`chestOf(w, place)`), 일의 확률은 깊을수록 잦게.
- 그림: `monsters.ts`의 `LOOK`에 색과 크기, `cave.ts`는 그대로.
- 시험: 층마다 괴물 종류와 주인, 다섯 층이 모두 이어진다(floor.test가 CAVES를 돈다).

### Task 2: 열리는 층, 주인 다시 나오기, 상자, 깊이 들어가기, 버릇

- `w.deep = { open: 2, beat: {}, loot: {} }`: open 열린 가장 깊은 층, beat 층마다 주인을 이긴 날(dawn), loot 층마다 상자를 연 날(1층은 예전 `w.loot`도 본다).
- 주인을 이기면 beat를 적고, 처음이면 다음 층을 열고 일지 한 줄(좋은 일).
- `spawn`: 주인을 이긴 날부터 사흘 뒤 아침 전까지는 그 층 주인을 세우지 않는다.
- `shut`: 열리지 않은 층.
- 상자 은화: 1층 35~50, 5층 90~120, 사이는 고르게. 그날 일의 위험한 길 상자도 같다.
- `outside`: 층을 다 치우면 다음 층이 열렸고 층 레벨 이상이고 모두 넉넉하면 내려간다. 주인 방 앞 판정(`lair`)은 주인이 있는 층에 처음 들어설 때마다.
- 버릇: 독은 맞은 사람이 4초 동안 초당 1.5씩 잃는다(1 아래로 안 간다). 앙심은 물러난 뒤 쉬는 동안에도 한 번 더 덤빈다.
- 저장: `deep` 검사와 기본값.
- 시험: 위 하나씩.

### Task 3: 화면과 인계

- `orders.ts`: GO 글(「3층으로 내려가기」 따위, 위로 올라가기), 지도에서 2층부터 「걸어서만 갈 수 있어요.」, 닫힌 층은 「아직 길이 열리지 않았어요.」
- `tools/play-floor.mjs`에 3~5층. 390×844와 1280×800.
- HANDOFF.
