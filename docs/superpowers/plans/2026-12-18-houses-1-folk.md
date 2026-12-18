# 들어가 보는 집 1: 원래 여섯의 집 안 — 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 원래 여섯이 사는 집 셋에 들어갈 수 있고, 여섯은 밤에 그 안의 침대에서 자고, 낮에 가끔 들어가 취미를 즐기고, 친한 이웃을 불러 식탁에 앉아 이야기한다.

**Architecture:** 집 셋을 내 집·주점과 같은 실내 장소(`house1~3`)로 더하고, 마을의 집 문 칸(`DOORS`)을 그 장소로 가는 문(exit)으로 만든다. 여섯은 잘 때 `goHide`로 사라지는 대신 `travel`로 집에 들어가 `sleep`을 쓴다. 새 사람(다락방), 모험, 쓰러지거나 실려 간 사람은 지금의 `hidden` 그대로 둔다. 실내 그림은 `room.ts`가 `homes.ts`의 꾸밈 표를 읽어 그린다.

**Tech Stack:** TypeScript, three.js(그림만), vitest. 새 패키지 없음.

**Spec:** [docs/superpowers/specs/2026-12-18-houses-design.md](../specs/2026-12-18-houses-design.md) 6·7·8절, 11절 1번.

## Global Constraints

- 화면에 나오는 글에 어색한 한국어가 한 줄도 없어야 한다(설계 10절). 말풍선은 공백까지 14자. 조사는 받침에 맞춘다(`J`).
- `src/sim`과 `src/data`는 three.js와 DOM을 부르지 않고 `Math.random`과 `Date`를 쓰지 않는다. 우연은 `rnd(w)`로만.
- 규칙을 바꿀 때는 실패하는 시험을 먼저 쓴다. 커밋 전에 `npx tsc`와 `npm test`.
- 새 패키지를 더하지 않는다. 저장 버전 숫자를 올리지 않는다. 예전 저장이 열려야 한다.
- 9~17시에 집 안에 있는 사람이 사는 사람의 4분의 1(`Math.ceil(living(w).length / 4)`)을 넘는 때가 드물어야 한다.
- 가지는 `claude/houses`. `main`에는 사용자가 하라고 할 때만 올린다.

## Review Focus

1. 내가 낮에 남의 집에 있다가 주인이 자러 들어온다 → 자는 사람을 누르고 말 걸기를 고르면 「자고 있어요.」가 나오고 말을 걸러 가지 않는다(Task 2).
2. 밤에 집 안에서 자는 사람이 있는 판을 저장하고 다시 연다 → 그 사람은 같은 집에서 다시 눕고 마을로 나오지 않는다(Task 2).
3. 예전 저장(밤에 `hidden: 'home'`인 원래 여섯)을 연다 → 아침에 지금처럼 문 앞에서 나온다(Task 2).
4. 놀러 간 손님이 잘 시간이 된다 → 남의 집에서 자지 않고 마을을 거쳐 자기 집에 가서 눕는다(Task 3).
5. 동료(파티)가 나를 따라다니는 중에 잘 시간이 된다 → 따라오지 않고 자기 집에 들어가 잔다(Task 2).

---

### Task 1: 집 셋 장소와 꾸밈 표

**Files:**
- Modify: `src/data/places.ts`
- Create: `src/data/homes.ts`
- Modify: `src/sim/world.ts` (`houseOf`, `residents`)
- Modify: `src/sim/orders.ts:62` (`GO`), `src/sim/orders.ts:195-201` (`atlas`)
- Test: `src/sim/places.test.ts`

**Interfaces:**
- Produces (`places.ts`): `export type HouseId = 'house1' | 'house2' | 'house3'`, `export const HOUSES: HouseId[]`, `PlaceId`에 `HouseId`를 더한다, `export const isHouse = (p: PlaceId | null): p is HouseId`, `export const indoor = (p: PlaceId | null): boolean` (내 집, 주점, 집 셋).
- Produces (`homes.ts`): `export type Deco = [prop: string, x: number, y: number, z: number, rot: number, scale?: number]`, `export type Spot = { cell: Cell; face: Cell; anim: Anim; mins: number }`, `export type Home = { name: string; wall: number; floor: number; windows: number[]; side: number[]; deco: Deco[]; spots: Partial<Record<Npc, Spot>> }`, `export const HOMES: Record<HouseId, Home>`.
- Produces (`world.ts`): `houseOf(id: Id): HouseId | null` (원래 여섯만: `HOUSES[FOLK.indexOf(id) >> 1]`, 그 밖은 `null`), `residents(w: World, h: HouseId): Person[]` (사는 사람 가운데 `houseOf`가 `h`이고 `hidden !== 'away'`인 사람).

- [ ] **Step 1: 실패하는 시험을 쓴다** (`places.test.ts`)
  - 첫 시험의 장소 목록에 `...HOUSES`를 더하고, `must`에 집이면 `Object.values(HOMES[id].spots).map((s) => s.cell)`도 넣는다(취미 자리에 걸어갈 수 있다).
  - 새 시험 「집마다 침대 둘, 솥 하나, 둘 넘게 앉는 식탁이 있고 마을 문으로 이어진다」: 집마다 `w.furn`에서 `bed` 2개, `pot` 1개, `table`인 가구의 자리 합이 2 이상. `PLACES.village.exits`에 `{ to: h, cell: DOORS[i] }`가 있다.
  - 새 시험 「마을에서 도르가의 집에 들어간다」: `person('me', 'village', [12, 6])`가 `travel(w, p, 'house1')` → 걸음을 끝까지 돌리면 `p.place === 'house1'`.
  - 새 시험 「집 이름」: `HOMES.house1.name === '도르가와 미렌의 집'`, `house2 === '세라와 핀의 집'`, `house3 === '아젤과 로웬의 집'`, `PLACES[h].name === HOMES[h].name`.
- [ ] **Step 2: 돌려서 실패를 본다** — `npx vitest run src/sim/places.test.ts` → `HOUSES`가 없어서 실패.
- [ ] **Step 3: 장소와 표를 만든다**
  - 집은 10×8칸. 문은 뒤쪽 벽 `cell: [5, 0]`, `arrive: DOORS[i]`. 마을 `exits`에 `{ to: HOUSES[i], cell: DOORS[i], arrive: [5, 0] }` 셋을 **끝에** 더한다(`exits[0]`의 뜻을 바꾸지 않게).
  - 가구: `bed` 둘, `pot` 하나, `long` 하나(배치는 만드는 사람). 꾸밈 소품이 차지하는 바닥 칸은 그 장소의 `solid`에 넣어 길을 막는다(`room.ts`는 `solid`를 그리지 않는다).
  - 꾸밈과 취미 자리는 설계 7절 표대로. 소품 이름은 `public/models.json`의 `props`에 있는 것만 쓴다(`WeaponStand`, `Shield_Wooden`, `Vase_4`, `Barrel_Apples`, `Lantern_Wall`, `Chest_Wood`, `Chalice`, `Shelf_Small_Bottles`, `Bookcase_2`, `Book_Stack_1`, `Cauldron`, `Potion_1`, `CandleStick_Triple`, `Banner_1`, `Scroll_1`). 방석처럼 없는 것은 `Deco`의 prop에 `'mat'`을 쓰고 `room.ts`가 납작한 상자로 그린다(Task 4).
  - 취미 자리: 도르가 무기 걸이 앞 `use`, 미렌 방석 위 `sit`, 세라 화분 앞 `use`, 핀 상자 앞 `kneel`, 아젤 책장 앞 `fold`, 로웬 촛대 앞 `kneel`. `mins`는 모두 40.
  - 집 이름은 `J`로 만들지 말고 표에 그대로 적는다(셋뿐이고 사람이 바뀌는 것은 4번 차례다).
  - `GO`에 집마다 `'들어가기'`. `atlas`는 `isHouse`인 곳을 뺀다(지도 탭에 집이 나오지 않는다).
- [ ] **Step 4: 시험을 돌린다** — `npx vitest run src/sim/places.test.ts` → 통과. `npx tsc` → 오류 없음(`Record<PlaceId, …>`가 빠진 표를 알려 주면 채운다).
- [ ] **Step 5: 커밋** — `git commit -m "집: 원래 여섯의 집 셋 장소와 꾸밈 표"`

### Task 2: 집에 들어가 자고 먹고 나오기

**Files:**
- Modify: `src/sim/live.ts` (`decide`, `wants`, `pace`, `visit`, 새 `bedtime`)
- Modify: `src/sim/orders.ts` (`why`의 `go`와 `talk`)
- Modify: `src/sim/react.ts:94` 근처(말 걸러 갔는데 자고 있으면)
- Test: `src/sim/live.test.ts`, 새 `src/sim/house.test.ts`

**Interfaces:**
- Consumes: `houseOf`, `residents`, `isHouse`, `indoor` (Task 1).
- Produces (`live.ts`): `bedtime(w: World, p: Person): boolean` — 집이 있으면 `p.place !== houseOf(p.id)`일 때 `travel(w, p, houseOf(p.id))`, 집 안이면 `sleep(w, p)`. 집이 없는 사람(새 사람)은 지금처럼 `goHide(w, p, 'home')`.
- Produces (`orders.ts`): 글 `ASLEEP = '자고 있어요.'`, `SHUT = '다들 자고 있어요.'`.

- [ ] **Step 1: 실패하는 시험을 쓴다**
  - `live.test.ts` 첫 시험의 마지막 줄을 바꾼다: 새벽 2시에 원래 여섯은 모두 `p.place === houseOf(p.id)`이고 `asleep(p)`, 그 밖의 사람(나 말고)은 `p.hidden === 'home'`, 나는 `asleep`.
  - `house.test.ts`:
    - 「아침에 일어나 집에서 밥을 먹거나 마을로 나온다」: 시드 1, `until(w, 2, 6)` 뒤 `until(w, 2, 10)`까지 돌리며, 모험을 안 떠난 원래 여섯이 모두 한 번은 `village`에 선다. 그사이 `pot`을 쓴 사람이 있거나 모두 `food >= HUNGRY`로 나왔다.
    - 「동료도 밤에는 자기 집에서 잔다」: 도르가를 파티에 넣고(`w.party = ['dorga']`) 새벽 2시까지 → 도르가는 `house1`에서 `asleep`.
    - 「밤에 다들 자는 집에는 못 들어간다」: 새벽 1시, 나를 마을 `DOORS[0]` 앞에 두고 `order(w, { k: 'go', to: 'house1' })` → `'다들 자고 있어요.'`. 낮 11시에는 `null`.
    - 「자는 사람에게는 말을 걸지 않는다」: 나를 `house1` 안에 두고 도르가를 그 집 침대에 눕힌 뒤(`bedtime`을 부르고 몇 틱 돌림) `order(w, { k: 'talk', to: 'dorga' })` → `'자고 있어요.'`.
    - 「자는 판을 저장하고 열어도 그 집에서 다시 눕는다」: 새벽 2시 `load(save(w))` → 몇 초 돌린 뒤 원래 여섯은 같은 집에서 `asleep`.
    - 「예전 저장의 숨은 사람은 아침에 문 앞에서 나온다」: 새벽 2시에 원래 여섯을 `stop` 하고 `{ place: 'village', hidden: 'home' }`로 바꾼 뒤 8시까지 → 모두 `hidden === ''`.
- [ ] **Step 2: 돌려서 실패를 본다** — `npx vitest run src/sim/live.test.ts src/sim/house.test.ts` → 원래 여섯이 숨어 있어서 실패.
- [ ] **Step 3: 고친다**
  - `decide`: 잘 때 사람마다 `bedtime`. 깨어난 뒤 나가는 규칙은 `p.place === 'home'`을 `indoor(p.place) && p.place !== 'tavern'`으로 넓힌다(배고프지 않고 잘 시간이 아니면 마을로 나간다). 주점 규칙은 그대로.
  - 일어나서 하는 일: 지금 `tick`의 「밤새 집에 못 들어간 사람도 아침 일을 한다」 줄이 깨어 있는 사람의 `hope`·`excuse`를 이미 한다. `sleep`으로 자던 원래 여섯은 침대 걸음이 끝날 때 동료면 체력을 다 채운다(`comeOut`이 하던 「자고 나면 다 낫는다」).
  - `pace`: 내가 없을 때 조건을 `p.hidden === 'home' || asleep(p)`로.
  - `visit`: 말 걸 사람에서 `asleep(q)`를 뺀다.
  - `orders.ts`의 `why`: `go`의 목적지가 집이고 `residents`가 하나 이상이며 모두 `asleep`이면 `SHUT`. `talk`의 상대가 `asleep`이면 `ASLEEP`. `react.ts`에서 말 걸러 간 상대가 그새 잠들었으면 `FAR`과 같은 자리에서 `ASLEEP`을 쓴다.
  - 다친 동료, 쓰러져 실려 온 사람, 새 사람의 다락방은 그대로 `hidden: 'home'`이다(`fight.ts`, `wish.ts`, `comer`). 고치지 않는다.
- [ ] **Step 4: 시험을 돌린다** — `npx vitest run src/sim` → 모두 통과. `live.test.ts`의 「엿새 동안 굶는 시간 5%, 멈춤 30초」도 그대로 통과해야 한다. 깨지는 시험이 `hidden === 'home'`을 원래 여섯에게 기대던 것이면, 그 시험이 보려던 것을 지키도록 기대만 바꾼다(밤에 숨은 대신 집 안에서 자는 것).
- [ ] **Step 5: 커밋** — `git commit -m "집: 원래 여섯이 밤에 집에 들어가 침대에서 잔다"`

### Task 3: 집에서 쉬기와 놀러 가기

**Files:**
- Modify: `src/sim/live.ts` (`wants`에 둘, 새 `unwind`, `invite`)
- Modify: `src/data/lines.ts` (`INVITE`)
- Modify: `src/data/scenes.ts`, `src/sim/scene.ts` (상황 `guest`)
- Test: `src/sim/house.test.ts`, `src/sim/scene.test.ts`(저절로 본다)

**Interfaces:**
- Consumes: `HOMES[h].spots`, `houseOf`, `residents`, `isHouse` (Task 1), `bedtime` (Task 2).
- Produces (`live.ts`): `unwind(w: World, p: Person): boolean`, `invite(w: World, p: Person): boolean`.
- Produces (`lines.ts`): `INVITE: Record<Voice, string[]>` = `{ ban: ['우리 집에 가서 쉬자', '집에서 차 한잔하자'], yo: ['저희 집에 가서 쉬어요', '집에서 차 한잔해요'], old: ['우리 집에 들렀다 가게', '집에서 차나 한잔하세'] }`.
- Produces (`scenes.ts`): 상황 `'guest'`를 `SCENES`의 `'came'` 바로 뒤(`'field'` 앞, 드문 상황)에 넣는다. 글: `{ ban: ['집이 아늑하네', '여기 오면 마음이 편해'], yo: ['집이 참 아늑해요', '불러 줘서 고마워요'], old: ['집이 아늑하구먼', '불러 줘서 고맙네'] }`. 맞는 때: `isHouse(p.place) && houseOf(p.id) !== p.place`.

- [ ] **Step 1: 실패하는 시험을 쓴다** (`house.test.ts`)
  - 「낮에 가끔 집에 들어가 취미 자리에서 쉰다」: 시드 1~3, 6일을 `watch`로 돌리며 원래 여섯 가운데 누군가가 자기 집의 `spots[id].cell` 칸에서 `spots[id].anim`을 하는 틱이 있다.
  - 「낮에 집 안에 사람이 몰리지 않는다」: 같은 판에서 9~17시 틱 가운데 집 셋 안의 사람 수가 `Math.ceil(living(w).length / 4)`를 넘는 틱이 10% 아래다.
  - 「친한 이웃을 불러 식탁에서 이야기한다」: 시드 1, `settled(w)`, `w.ev.next = 1e8`, 도르가와 세라의 사이를 서로 40으로 두고 둘을 16시에 광장에 세운 뒤 도르가에게 `invite` → 1시간 안에 둘 다 `house1`에서 `seat`이 있고, 둘의 사이가 2 오른다. 같은 날 다시 `invite`하면 `false`.
  - 「손님은 잘 시간에 자기 집에 가서 잔다」: 위 판을 이어 새벽 2시까지 → 세라는 `house2`에서 `asleep`.
- [ ] **Step 2: 돌려서 실패를 본다** — `npx vitest run src/sim/house.test.ts` → `invite`가 없어서 실패.
- [ ] **Step 3: 만든다**
  - `unwind`: 9~17시, 집이 있고, 지금 집 셋 안의 사람(나 빼고) 수가 `Math.ceil(living(w).length / 4)` 아래일 때만. 집으로 `travel`한 뒤 `spots[id].cell`로 걸어가 `{ k: 'stay', anim, dur: mins, mins: true, face }`. `wants` 점수는 `8 + rnd(w) * 12 + 조용함 10 + 느긋함 8`, 이름 `'home'`(바로 전에 한 일이면 덜 하게).
  - `invite`: 16시부터 `bedAt - 1` 전까지, 집이 있는 `p`가 하루 한 번(`w.days['invite:' + p.id]`). 손님 `q`는 `near(w, p, 12)` 가운데 나와 동료·다른 일행이 아니고, `busy`가 아니고, 잠들지 않았고, 서로의 사이가 25(친구) 이상인 사람. 고르면 `p`가 `INVITE[VOICE[p.id]]`에서 한 줄 말하고, `q`를 `stop`한 뒤 둘 다 `p`의 집으로 `travel`하고, 닿으면(`do` 걸음) 식탁 자리(`seat(w, x, true)`)에 `{ anim: 'sit', dur: 40, mins: true }`로 앉는다. 앉으면 지금의 `talk`가 둘을 이야기시킨다. 사이 +2는 `q`가 앉을 때 한 번. `wants` 점수는 `12 + rnd(w) * 12 + 말 많음 10 + 인심 8`, 이름 `'invite'`.
  - 앉기가 끝나면 Task 2의 「집 안에서 할 일이 없으면 나간다」가 손님을 내보낸다. 집주인도 잘 시간이 아니면 나간다.
  - `scene.ts`의 `scenes`에 `guest`의 조건을 더한다.
- [ ] **Step 4: 시험을 돌린다** — `npx vitest run src/sim` → 모두 통과(새 상황의 14자·겹침 시험 포함). 「낮에는 넷이 마을에」와 「저녁에는 주점에 셋 넘게」(`live.test.ts`)가 깨지면 `invite`를 17시 이후로 밀지 말고 점수를 낮춘다.
- [ ] **Step 5: 커밋** — `git commit -m "집: 낮에 집에서 쉬기, 친한 이웃 불러 이야기하기"`

### Task 4: 집 안 그리기

**Files:**
- Modify: `src/render/room.ts` (`buildRoom`이 모든 실내를 받는다)
- Modify: `src/render/scene.ts:67` (필요하면 타입만)
- Modify: `src/ui/play.ts:224` (실내에서 문을 누르면 「문」)
- Create: `tools/play-houses.mjs`

**Interfaces:**
- Consumes: `HOMES`, `indoor`, `isHouse` (Task 1).

- [ ] **Step 1: 그린다**
  - `buildRoom(m, w, place: 'home' | 'tavern' | HouseId)`. 집이면 벽 색, 바닥 색조, 창 자리를 `HOMES[place]`에서 읽고, 지금 `else` 줄의 내 집 소품 대신 `deco`를 `m.prop`으로 놓는다. prop이 `'mat'`이면 0.9×0.06×0.9 상자(옷감 색)로 그린다.
  - `play.ts`: 문 글을 `indoor(my.place) ? '문' : PLACES[exit].name`으로. 마을에서 집을 누르면 집 이름과 「들어가기」가 뜬다(마을 `house()`는 `exits`에서 문을 찾으므로 Task 1로 이미 `userData.exit`이 붙는다).
- [ ] **Step 2: 화면 대본을 쓴다** — `tools/play-houses.mjs`: `play-lots.mjs`처럼 캐릭터를 만들고 시각을 바꿔 가며 찍는다. ① 낮 11시 마을에서 도르가의 집 문 누르기(메뉴) ② 집 셋마다 들어가서 한 장 ③ 새벽 1시 `house1` 안(둘이 자는 모습, 등불이 낮아짐) ④ 16시 손님이 앉아 이야기하는 `house1`(Task 3의 시험처럼 사이를 올리고 `invite`를 부른다). 첫 인자는 파일 앞 이름.
- [ ] **Step 3: 확인한다** — `npm run dev -- --port 5199`를 켜 두고 `node --experimental-websocket tools/play.mjs 390 844 tools/play-houses.mjs h-`와 `node --experimental-websocket tools/play.mjs 1280 800 tools/play-houses.mjs H-`. `.shots/`의 그림을 보고 집마다 누구 집인지 알아볼 수 있는지, 소품이 벽이나 가구에 박히지 않았는지, 사람이 소품 위를 걷지 않는지 본다. 나온 글을 모두 소리 내어 읽는다.
- [ ] **Step 4: 커밋** — `git commit -m "집: 집 셋의 실내 그리기"`

### Task 5: 문서와 마무리

**Files:**
- Modify: `docs/HANDOFF.md`, `docs/superpowers/specs/2026-12-18-houses-design.md`, `docs/superpowers/specs/2026-12-17-growing-town-design.md:99`

- [ ] **Step 1: 문서를 고친다**
  - 설계 상태를 「사용자 승인(2026-12-18). 1번 만듦」으로. 9절의 예전 저장 줄을 이번에 한 대로 고친다: 「예전 저장, 다친 동료, 쓰러져 실려 온 사람의 `hidden: 'home'`은 지금처럼 아침(다친 동료는 나은 뒤)에 문 앞에서 나온다.」
  - 커지는 마을 설계 99줄의 「건물 안으로는 들어갈 수 없다」 뒤에 「(들어가 보는 집 설계에서 바꾼다)」를 붙인다.
  - `HANDOFF.md`: 상태 표에 한 줄, 「다음에 할 일」의 차례를 들어가 보는 집 2~4번 → 오고 가는 사람 2차로, 새 절 「### 집 안」(장소 이름, `houseOf`, `bedtime`, `unwind`, `invite`, 그대로 둔 `hidden: 'home'`, 화면 대본).
- [ ] **Step 2: 전체 확인** — `npx tsc` 오류 없음, `npm test` 모두 통과(시험 수를 적는다).
- [ ] **Step 3: 커밋** — `git commit -m "문서: 집 안(1번)"`
