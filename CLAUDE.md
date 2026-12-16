# RPG 심즈 (가제)

이어서 작업하기 전에 [docs/HANDOFF.md](docs/HANDOFF.md)를 먼저 읽는다. 설계는 [docs/design.md](docs/design.md)다.

- 사용자와는 한국어로 이야기한다.
- **게임 화면에 나오는 글에 어색한 한국어가 한 줄도 있으면 안 된다.** 규칙은 설계 10절에 있다. 말풍선은 공백까지 14자.
- `src/sim`과 `src/data`는 three.js와 DOM을 부르지 않고 `Math.random`과 `Date`도 쓰지 않는다. 우연은 `rnd(w)`로만.
- 규칙을 바꿀 때는 실패하는 시험을 먼저 쓴다. 커밋 전에 `npx tsc`와 `npm test`를 돌린다.
- 새 패키지를 더하지 않는다. 가장 단순하게 되는 방법을 고른다.
- `main`에 올리면 바로 공개 주소에 배포된다.
