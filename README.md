# RPG 심즈 (가제)

내가 만든 1레벨 모험가로 판타지 마을에서 사는 게임입니다. 직업, 성격, 욕구, 스탯, 인생 목표를 정하고 시작합니다. 땅이나 물건, 사람을 누르면 시킨 대로 하고, 놔두면 성격대로 알아서 지냅니다. 지금은 집, 마을, 주점, 밭, 초원, 던전에서 지내고 동료와 파티를 꾸릴 수 있습니다. 이어서 개발하려면 [docs/HANDOFF.md](docs/HANDOFF.md)를 먼저 보세요.

## 실행

```
npm install
npm run dev     # 게임
npm test        # 시험 (28일을 스무 번 살아 보는 시험이 있어 1분쯤 걸린다)
npm run build   # dist/에 정적 사이트
```

저장은 브라우저(localStorage)에 남습니다.

## 폴더

- `src/data` 표: 직업, 성격, 마을 사람, 대사, 가구, 장소
- `src/sim` 규칙: 화면을 모르고, 같은 시드와 같은 지시면 같은 결과가 나온다
- `src/render` three.js로 그리기
- `src/ui` 캐릭터 만들기, 사는 화면, 저장 칸
- `docs` 설계와 계획

## 모델 다시 묶기

`public/models.json`(사람, 동작, 가구)과 `public/village.json`(마을 건물)은 아래 묶음에서 필요한 것만 추려 만든 파일입니다. Python과 Pillow가 있어야 하고, 사람은 Blender도 있어야 합니다.

```
blender -b --factory-startup -P tools/chars.py -- assets/characters/Blends assets/motions/UAL1.glb assets/motions/UAL2.glb chars.json
python -I tools/pack.py chars.json assets/characters/Textures <Fantasy Props MegaKit 폴더> public/models.json
python -I tools/pack.py village <Medieval Village MegaKit 폴더> public/village.json
blender -b --factory-startup -Y -P tools/monsters.py -- assets/monsters/Blend public/monsters
```

## 그림 출처

모두 [Quaternius](https://quaternius.com)의 CC0 자료입니다: RPG Characters, Universal Animation Library 1·2(앉기, 눕기, 먹기 같은 동작), Fantasy Props MegaKit, Medieval Village MegaKit, Animated Monster Pack.
