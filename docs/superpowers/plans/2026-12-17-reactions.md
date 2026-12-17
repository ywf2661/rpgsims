# 반응: 네 박자와 갈리는 결과 — 구현 계획

> **에이전트에게:** 과제마다 superpowers:subagent-driven-development(추천)나 superpowers:executing-plans로 진행한다. 단계는 체크박스(`- [ ]`)로 표시한다.

**목표:** 내가 사람에게 하는 일이 시도 → 뜸 → 터짐 → 여운으로 보이고, 결과가 대성공, 보통, 어색함, 실패로 갈린다.

**구조:** 규칙은 새 `src/sim/react.ts`(기분, 낌새, 결과 뽑기, 네 박자)와 `deal.ts`(결과마다 은화와 사이)에 둔다. 화면은 `Person.face`를 읽어 이모지, `+`/`−`, 사이 막대를 그리기만 한다. 결과는 ③에서 정하고 바꾸므로 새로 저장할 것이 없다.

**기술:** TypeScript, three.js, vitest. 새 패키지 없음.

**설계:** [반응](../specs/2026-12-17-reactions-design.md). 가지 `reactions`.

## 지켜야 할 것

- 화면에 나오는 글에 어색한 한국어가 한 줄도 없어야 한다. 말풍선은 공백까지 14자다(설계 문서 10절).
- `src/sim`과 `src/data`는 three.js, DOM, `Math.random`, `Date`를 쓰지 않는다. 우연은 `rnd(w)`로만 쓴다.
- 규칙을 바꿀 때는 실패하는 시험을 먼저 쓴다. 커밋 전에 `npx tsc`와 `npm test`를 돌린다.
- 새 패키지를 더하지 않는다. 저장 모양을 바꾸지 않는다. 예전 저장이 열려야 한다.
- 시간은 모두 틱 초(`DT` 단위)로 적는다. 보통 속도(1.5배)의 실제 초 × 1.5다.
- 사용자가 배포하라고 할 때까지 `main`에 올리지 않는다.

## 검토할 때 볼 것

시험이 다루지 않는데 사용자가 가장 먼저 겪을 만한 것. 줄마다 붙일 시험은 맡은 과제에 넣었다.

1. **③ 전에 싸움이 붙는다.** 은화와 사이가 그대로다(3번 과제).
2. **③ 전에 상대가 집에 들어가거나 다른 장소로 간다.** 「멀리 가 버렸어요.」만 뜨고 아무것도 안 바뀐다(3번 과제).
3. **같은 사람에게 선물 둘을 줄 세운다.** 둘째는 「오늘은 이미 선물했어요.」로 빠진다. 선물한 날은 ③에서 적히므로 따로 본다(3번 과제).
4. **② 중에 저장하고 다시 연다.** 반쯤 된 상태가 남지 않고, `face`가 없는 사람으로 열린다(3번 과제).
5. **화면 맨 위의 사람, 빨리 속도, 멈춤.** 이모지가 위쪽 줄에 가리지 않고, 멈추면 이모지와 막대도 멈춘다(5번 과제, 눈으로 본다).

---

### 1번: 「국」을 「스프」로, 어색한 대사 하나

사용자가 2026-12-17에 고치라고 했다. 「국」은 너무 어색하고, 「오늘은 참았다, 진짜」는 무슨 뜻인지 모르겠다고 했다.

**파일**
- 고침: `src/data/lines.ts`(`SOUP`, `BRING`, `MINE.hot.good`), `src/sim/arc.ts:40,126`, `src/sim/live.ts:367`, `src/sim/news.ts:40,65,73`, `src/sim/orders.ts:96,149,224`, `src/ui/play.ts:259`
- 시험: `src/sim/arc.test.ts`, `news.test.ts`, `visit.test.ts`의 기대 문장, `src/data/lines.test.ts`
- 문서: `docs/design.md`, `docs/HANDOFF.md`, 반응 설계의 「국」

- [ ] **1단계: 실패하는 시험.** `lines.test.ts`에 더한다:

```ts
test('화면 글에 「국」이 없다', () => {
  const all = [...Object.values(SOUP), BRING, ...Object.values(MINE).flatMap((t) => [...t.good, ...t.bad])];
  for (const s of all) expect(s, s).not.toMatch(/(^|[^가-힣])국/);
  expect(MINE.hot.good).not.toContain('오늘은 참았다, 진짜');
});
```

기존 시험의 기대 문장도 바꾼다: `'세라가 다친 로웬에게 스프를 가져다줬다.'`, `'그때 스프 고마웠어'`, `'… 스프를 들고 찾아왔다.'`, `'도르가에게 스프를 가져다주었다.'`.

- [ ] **2단계:** `npx vitest run src/data/lines.test.ts src/sim/visit.test.ts`를 돌려 실패하는 것을 본다.
- [ ] **3단계: 글을 바꾼다.** 아래와 같이 바꾸고, 나머지 「국」은 「스프」로 바꾼다(조사는 「스프를」).

| 자리 | 바뀐 글 |
|---|---|
| `SOUP` | 도르가 `스프 가져왔다, 먹어라`, 미렌 `스프 좀 끓여 왔어요`, 아젤 `이 스프 먹고 기운 내게`, 로웬 `스프 드시고 얼른 나으세요`(세라와 핀은 그대로) |
| `BRING` | `스프 가져왔어` |
| `arc.ts`의 `SOUP` | `스프 끓여 왔어` / `스프 끓여 왔어요` / `스프를 좀 끓여 왔네` |
| `news.ts` | `${I(A)} 스프를 갖다줬대`, `내가 ${B}에게 스프를 가져다줬다는`, `그때 스프 고마웠어` |
| `orders.ts`, `play.ts` | `스프 가져다주기`, `스프 떠먹기`, 일지 `…에게 스프를 가져다주었다.` |
| `MINE.hot.good` | `오늘은 참았다, 진짜` 대신 `할 말은 해야 속이 풀려` |

- [ ] **4단계:** `npx tsc`, `npm test`가 모두 통과한다. `news.test.ts`의 14자 시험이 모든 이름 짝을 돌려 본다.
- [ ] **5단계: 커밋.** `글: 국을 스프로, 욱하는 성격의 대사 하나 바꾸기`

---

### 2번: 반응 대사

**파일**
- 고침: `src/data/lines.ts`
- 시험: `src/data/lines.test.ts`

**인터페이스**
- 만든다:
  - `REACT: Record<Npc, { talk: Record<'best' | 'flat' | 'bad', [string, string]>; gift: Record<'best' | 'flat' | 'bad', string>; meal: Record<'best' | 'flat', string>; refuse: string; argue: Record<'best' | 'flat', string> }>`
  - `MOODS: Record<'feud' | 'hungry' | 'sleepy' | 'low' | 'wish' | 'fine', string>`(`feud`는 `{N}` 자리에 이름이 든다)
  - `FEEL = { good: '느낌이 좋아요.', bad: '느낌이 안 좋아요.' }`

- [ ] **1단계: 실패하는 시험.** 「반응 대사는 84줄이고 모두 다르며 14자를 넘지 않고, 기존 대사와 겹치지 않는다」. `REACT`를 펼쳐 개수는 `toBe(84)`, `new Set` 크기도 84, 줄마다 `length <= 14`, `TALK`, `CUE`, `DEAL`에 없다.
- [ ] **2단계:** 시험을 돌려 `REACT` 없음으로 실패하는 것을 본다.
- [ ] **3단계: 설계 7절의 표를 그대로 옮긴다.** 말 걸기는 칸마다 `/`로 나뉜 두 줄이다. `MOODS`는 설계 6절의 글을 이모지와 함께 옮기고, `feud`는 `'😞 {N} 싸워서 시무룩해 보여요.'`로 둔다(`{N}`은 `J(name, '과', '와')`로 채운다).
- [ ] **4단계:** 시험이 통과한다.
- [ ] **5단계: 커밋.** `글: 반응 대사`

---

### 3번: 기분, 낌새, 네 박자, 결과

이 계획의 몸통이다. 규칙만 다루고 화면은 건드리지 않는다.

**파일**
- 새로: `src/sim/react.ts`, `src/sim/react.test.ts`
- 고침: `src/sim/world.ts`(`Anim`에 `'yes'`, `Person.face`, `band`, `person()` 기본값 `face: null`, `tick`이 `face.t`를 줄인다), `src/sim/live.ts`(`speak` 나누기, 내가 거는 말, `ties`는 대답할 때), `src/sim/deal.ts`(`settle`), `src/sim/orders.ts`(장비 사 주기와 스프에 `cheer`), `src/sim/live.ts`의 `bring`(`cheer`)
- 시험 고침: `src/sim/party.test.ts`(선물 +6, 밥 ≥6, 따지기 반반), `src/sim/talk.test.ts`(쪽지는 대답할 때)
- 문서: `docs/design.md` 7절의 「할 일」 표를 반응 설계 5절에 맞게 고친다

**인터페이스**
- 가져다 쓴다: 2번의 `REACT`, `MOODS`, `FEEL`. 이미 있는 `approach`, `warmth`, `feudOf`, `rel`, `stat`, `has`, `rnd`, `bond`.
- 만든다(`react.ts`):
  - `type Tier = 'best' | 'good' | 'flat' | 'bad'`, `type Try = 'talk' | 'gift' | 'meal' | 'ask' | 'argue'`
  - `mood(w: World, id: Npc): { v: -1 | 0 | 1; why: keyof typeof MOODS | ''; text: string }`
  - `hint(w: World, id: Npc, k: Try): number`: 낌새. −30에서 60 사이로 자른다. `ask`는 `rel + 매력×5 + v×5`(자르지 않는다)
  - `feel(w: World, id: Npc, k: Try): string`: `FEEL.good`, `FEEL.bad`, `''`
  - `roll(w: World, id: Npc, k: Try): Tier`
  - `scene(w: World, m: Person, q: Person, k: Try, land: () => { t: Tier; d: number } | null): void`: ①②③을 흘린다. `land`는 ③에서 한 번 불리고, 은화, 사이, 대답을 정해서 돌려준다
  - `cheer(w: World, q: Person, d: number, e = '😊'): void`: 뜸 없이 ③④만 한다
  - 상수(틱 초): `TRY = 1.5`, `WAIT = { talk: 0.75, rest: 1.5 }`, `POP = 2.5`, `LINGER = 2.25`
- 만든다(`world.ts`): `type Face = { e: string; t: number; hop: boolean; plus: number; bar: [from: number, to: number] | null }`, `Person.face: Face | null`. `t`는 `POP + LINGER`에서 줄어든다. 화면은 `t > LINGER`일 때 이모지와 `+`를, 그 뒤에는 막대를 그린다. `plus`는 −3에서 3. `band(v: number): [lo: number, hi: number]`는 사이 이름 하나의 범위다(앙숙 −100~−45, 단짝 60~100).
- 만든다(`deal.ts`): `settle(w: World, m: Person, q: Person, d: 'meal' | 'gift' | 'ask' | 'argue', t: Tier): number`. 결과를 적용하고 바뀐 사이를 돌려준다.

**정한 값** (설계 5절과 6절에서 옮김)
- 기분: 싸우고 안 푼 사람 → 배부름 55 아래 → 기운 45 아래 → 컨디션 나쁜 날 → 오늘 바람을 이룸(`w.wished[id] === w.day`) → 욕구 셋이 모두 70 이상 → 보통. 처음 맞는 것 하나다.
- 컨디션 나쁜 날: `내 이름 + id + w.day`의 문자열 해시를 7로 나눈 나머지가 0이면 그날이다. 저장하지 않고 `rnd`도 쓰지 않는다.
- 낌새 = `5 + 매력×3 + 사이/5 + 기분×15 + 취향 ±10 + (나나 상대가 욱함 −10)`. 말 걸기는 상대가 말이 많으면 +10, 말이 없으면 −10. 선물은 욕심이 많으면 +15, `w.gift[id] === w.day - 1`이면 −15. 밥은 배고픔 때문에 기분이 나쁘면 −15 대신 +15. 따지기는 −25.
- 뽑기: `낌새 + rnd×100`이 20 아래면 `bad`, 45 아래면 `flat`, 100 아래면 `good`, 그 이상이면 `best`.
- 파티 제안: `s = rel + 매력×5 + v×5 + rnd×20`. 60 이상 `best`, 45 이상 `good`(이 둘은 들어온다), 35 이상 `flat`, 그 아래 `bad`. 실패해도 등을 돌려 걸어가지 않는다. 낌새는 우연을 빼고도 45 이상이면 `FEEL.good`, 20을 더해도 45 아래면 `FEEL.bad`다.
- 사이: 말 걸기 `best` 보통+5 / `good` `warmth(w, m)` / `flat` +2 / `bad` −4. 서먹하거나 앙숙이면 `best`를 `good`으로 치고, `good` `max(1, warmth−4)` / `flat` 0 / `bad` −4. 선물 12 / 6 / 2 / −2(안 받으면 은화가 안 들고, `w.gift[id] = w.day`는 적고, `chip`과 `note`는 안 한다). 밥 12 / 6 / 2 / 2(은화는 늘 들고, 둘 다 먹으러 간다). 따지기 25 / 15 / 0 / −8.
- `plus`: 0이면 0, 절댓값 5 아래면 ±1, 10 아래면 ±2, 그 이상이면 ±3.
- 이모지: 설계 4절의 표대로. 소문의 나쁜 소식이면 `best`를 `good`으로 치고 😮를 쓴다. 헤어지기는 😢, 화해시키기, 장비 사 주기, 스프는 😊다.
- 말 걸기에서 나에게만 말실수와 취향 ±2를 뺀다. 마을 사람끼리는 `chat` 그대로다. `bad`이고 사이가 5 아래면 `note(w, 'snap', …)`는 지금처럼 남긴다.
- 일지: 설계 7절의 「일지」 표. 이름은 `J`로 잇는다.

**네 박자의 흐름** (`scene`)
- `approach`는 지금처럼 다가가 마주 서게 한다. `scene`은 `approach`의 `meet`에서 불리고 `m.steps`를 `[stay talk (TRY + WAIT), do ③, stay (POP, best면 'yes' 아니면 'idle')]`로 바꾼다. `q`가 서서 기다리는 중이면(`approach`가 `stop`한 경우) `q.steps`를 `[stay idle 같은 길이, face: m]`으로 바꾼다.
- ① 내 말은 부른 쪽이 `say`로 띄운다. `TRY`가 지나면 `q.say = '…'`, `q.later = null`.
- ③ `q.hidden`이거나 다른 장소면 `w.note = '멀리 가 버렸어요.'`를 띄우고 끝낸다. 아니면 `land()`. `null`이면 끝낸다. 결과가 있으면 `q.face`, 상대 몸짓(서 있을 때만. `best`는 `hop`, `good`은 `'yes'`, `flat`은 `'fold'`, `bad`는 등을 돌려 두세 칸 걷는다), 내가 `bad`면 `m.face = { e: '😓', … bar: null }`.
- `stop(w, m)`이 ③ 전에 불리면 `do`가 사라져 아무 일도 없다. 따로 처리하지 않는다.
- 내가 거는 말: `orders.ts`의 `talk`와 `live.ts`의 `visit`에서 `p.id === 'me'`면 `chat` 대신 `react.ts`의 `greet(w, m, q)`를 부른다. 마을 사람끼리와 앉아서 나누는 `talk()`는 그대로다.
- `speak`는 `opener(w, p, q, bad): { text: string; tone: Tone; reply: string; heard?: () => void; news: boolean }`로 나눈다. 말만 고르고 아무것도 정하지 않는다. `chat`은 지금처럼 바로 쓰고, `greet`는 ①에서 `text`를, ③에서 결과에 맞는 대답을 쓴다(`best`나 `good`이면 `reply`, `flat`이나 `bad`면 `REACT[id].talk`).
- `ties`는 대답이 나올 때 남긴다. `Later`에 `tie?: number`를 더하고, `tick`이 대답을 꺼낼 때 `w.ties`에 넣는다.

- [ ] **1단계: 실패하는 시험.** `react.test.ts`. 상대는 `sera`, 내 성격은 `['brave', 'greedy']`로 해서 취향과 욱함이 끼지 않게 한다. 기분이 보통인 날을 찾을 때는 `w.day`를 하나씩 올린다.

| 시험 | 확인하는 것 |
|---|---|
| 기분: 까닭마다 글이 나온다 | `food = 50`이면 `'😣 배가 고파 보여요.'`. 싸움(`w.arcs`에 `feud`)은 배고픔보다 앞선다. 욕구 셋이 70 이상이면 `v = 1` |
| 기분: 낮에 나쁨과 좋음이 저마다 20~35% | 시드 여덟, 14일, 8~22시, 50틱마다 센다 |
| 낌새: 매력 5, 사이 0, 보통이면 말 걸기 20 | 선물을 어제도 줬으면 5, 따지기에 사이 −30이면 −11. 아무리 높아도 60 |
| 뽑기: 설계 5절의 표와 5%p 안에서 맞는다 | 매력 3, 5, 8에 기분이 보통이거나 나쁠 때, 저마다 4000번 |
| 선물: ③ 전에는 아무것도 안 바뀐다 | 시키고 `run(w, 2)` 뒤에 은화와 사이가 그대로이고 `q.say === '…'`. `run(w, 6)` 뒤에는 바뀌고 `q.face`가 있다 |
| 선물: ③ 전에 취소하면 그대로다 | `cancel(w, 0)` |
| 선물: ③ 전에 싸움이 붙으면 그대로다 | 초원에서 시키고 괴물을 곁에 둔다(검토할 때 볼 것 1) |
| ③ 전에 상대가 집에 들어간다 | `q.hidden = 'home'`. 은화와 사이가 그대로이고 `w.note === '멀리 가 버렸어요.'`(검토할 때 볼 것 2) |
| 선물 둘을 줄 세운다 | 둘째는 빠지고 `w.note === '오늘은 이미 선물했어요.'`(검토할 때 볼 것 3) |
| ② 중에 저장하고 연다 | `decode(encode(w))`의 사람들은 `face === null`이고, 선물한 날이 없다(검토할 때 볼 것 4) |
| `settle` 선물 `bad` | 은화 그대로, 사이 −2, `w.gift.sera === w.day`, 일지 `'세라가 선물을 받지 않았다.'` |
| `settle` 결과마다 일지의 조사 | 여섯 이름, 선물, 밥, 따지기의 모든 결과에서 `(이)`, `(가)`가 없고, 핀은 `'핀은 선물을 받고도 시큰둥했다.'` |
| 앉은 사람에게 선물 | 주점 의자에 앉힌 `q`(`q.on`)가 일어서지 않고 끝나며 `q.face`가 생긴다 |
| 스프를 든 사람에게 말 걸기 | `q.bowl = true`인 사람이 걸어가는 중에도 결과가 나고 `bowl`은 그대로 |
| 말 걸기는 ③에서 사이가 바뀐다 | `run(w, 1)` 뒤에 그대로, `run(w, 5)` 뒤에 바뀐다 |
| 마을 사람끼리는 쪽지가 대답과 함께 | `talk.test.ts`를 고친다. `chat` 직후에는 `w.ties`가 비어 있고 `b.say`가 뜬 뒤에 하나 |

- [ ] **2단계:** `npx vitest run src/sim/react.test.ts src/sim/talk.test.ts`를 돌려 실패하는 것을 본다.
- [ ] **3단계: `world.ts`.** `Face`, `face`, `band`, `'yes'`, `Later.tie`. `tick`이 `face.t`를 `DT`만큼 줄이고 0이 되면 `null`로 둔다.
- [ ] **4단계: `react.ts`.** `mood`, `hint`, `feel`, `roll`, `scene`, `cheer`, `greet`.
- [ ] **5단계: `live.ts`와 `deal.ts`.** `opener`, `settle`, `dealt`를 `scene`으로 잇는다(헤어지기와 화해시키기는 `cheer`). `orders.ts`의 `gift`, `bring`과 `live.ts`의 `bring`에 `cheer`를 붙인다.
- [ ] **6단계: 고칠 시험.** `party.test.ts`: 선물은 사이가 `[12, 6, 2, -2]` 가운데 하나이고 −2일 때만 은화가 그대로다. 밥은 사이 ≥2. 따지기는 `[-5, -15, -30, -38]` 가운데 하나이고, 마흔 번에 화해(−5나 −15)가 10~30번이다.
- [ ] **7단계:** `npx tsc`, `npm test`가 모두 통과한다. 특히 `month.test.ts`(사흘 안에 친구 셋, 동료 하나)와 `den.test.ts`. `month.test.ts`가 깨지면 기준을 낮추지 말고 이 계획의 숫자부터 의심한다.
- [ ] **8단계:** `docs/design.md` 7절의 표를 고친다.
- [ ] **9단계: 커밋.** `반응: 기분과 낌새, 네 박자, 갈리는 결과`

---

### 4번: 메뉴의 기분과 낌새

**파일**
- 고침: `src/sim/orders.ts`(`choices`), `src/ui/play.ts`(`open`, `press`)
- 시험: `src/sim/orders.test.ts`

**인터페이스**
- 가져다 쓴다: 3번의 `mood`, `feel`
- 만든다: `choices`의 항목에 `feel: string`(사람에게 하는 일 다섯만, 나머지는 `''`)

- [ ] **1단계: 실패하는 시험.** 「배고픈 사람을 누르면 밥 먹기에 낌새가 붙는다」. 주점에서 `sera.food = 50`이면 같이 밥 먹기의 `feel`이 `'느낌이 좋아요.'`이고, 말 걸기의 `feel`은 `''`이다. 이유(`why`)가 있으면 `feel`은 `''`다.
- [ ] **2단계:** 시험을 돌려 실패하는 것을 본다.
- [ ] **3단계: 만든다.** `play.ts`의 `open`은 제목 아래에 `mood(w, id).text`를 한 줄 넣고(비면 안 넣는다), 그 아래에 지금의 바람(`mind`)을 둔다. 단추 밑의 작은 글은 `why`가 먼저고, 없으면 `feel`을 쓴다.
- [ ] **4단계:** `npx tsc`, `npm test`가 통과한다.
- [ ] **5단계: 커밋.** `반응: 메뉴에 기분과 낌새`

---

### 5번: 화면

**파일**
- 고침: `src/render/scene.ts`(`drawPeople`, `drawTies`), `index.html`(스타일)
- 새로: `tools/play-react.mjs`
- 문서: `docs/HANDOFF.md`(「반응」 절, 「다음에 할 일」, 시험 수)

**인터페이스**
- 가져다 쓴다: 3번의 `Person.face`, `band`, `LINGER`

- [ ] **1단계: 그린다.**
  - 사람마다 `face` 요소 하나를 말풍선처럼 만든다. 말풍선을 쌓고 난 뒤 그 사람 말풍선 바로 위에 놓고, 말풍선이 없으면 머리 위에 놓는다. 위쪽 줄(`top = 60`)보다 올라가지 않는다.
  - `t > LINGER`: 이모지와 `plus`만큼의 `+`나 `−`(`.pop.tie`의 색을 쓴다).
  - `t <= LINGER`이고 `bar`가 있으면 「이름 · 사이」와 막대. 막대는 `band(from)` 범위로 `from`에서 시작해 `to`까지 CSS 전환으로 간다. 사이 이름이 바뀌면 끝까지 찬 뒤 새 이름으로 바꾼다.
  - `hop`이면 `POP`의 처음 0.8초 동안 몸이 두 번 뛴다(`o.y`에 더한다, 높이 0.25쯤). `matchMedia('(prefers-reduced-motion: reduce)')`면 뛰지 않는다.
  - 멈춤 속도면 `run`이 거짓이라 줄지 않는다. `face`가 규칙의 시간으로 줄기 때문이다.
  - `drawTies`는 그대로 둔다(마을 사람끼리 쓴다). 내 행동에서는 `face.plus`가 대신하니 `w.ties`에 안 넣는다.
- [ ] **2단계: `tools/play-react.mjs`.** `play-farm.mjs`처럼 만든다. 마을에서 세라에게 선물하기, 말 걸기, 주점에서 앉은 사람에게 밥 먹기를 하고, `w.seed`를 바꿔 가며 결과 넷이 다 나올 때까지 되풀이한다. ②, ③, ④마다 `.shots/`에 화면을 남긴다.
- [ ] **3단계: 화면 확인.** `npm run dev -- --port 5199`를 켜 두고 다음을 돌린다.
  `node --experimental-websocket tools/play.mjs 390 844 tools/play-react.mjs m-`
  `node --experimental-websocket tools/play.mjs 1280 800 tools/play-react.mjs d-`
  다음을 본다: 결과 넷, 서 있을 때와 앉아 있을 때, 화면 맨 위의 사람(검토할 때 볼 것 5), 빨리 속도와 멈춤. 메뉴, 대사, 일지에 새로 나온 글을 모두 소리 내어 읽는다.
- [ ] **4단계: 문서.** `HANDOFF.md`에 「반응」 절을 더한다. 어디에 무엇이 있는지(`react.ts`, `settle`, `face`), 화면으로 보는 명령, 다음 할 일(새 행동, 마을 사람끼리의 반응)을 적는다.
- [ ] **5단계:** `npx tsc`, `npm test`, `npm run build`가 모두 통과한다.
- [ ] **6단계: 커밋.** `반응: 이모지, 막대, 통통 뛰기`
