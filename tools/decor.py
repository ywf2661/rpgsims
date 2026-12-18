# 집 꾸미기의 판타지 소품을 각진 도형으로 만들어 public/models.json의 props에 넣는다(이름은 D_로 시작한다)
# blender -b --factory-startup -P tools/decor.py -- public/models.json
# 좌표는 three.js 그대로: x 오른쪽, y 위, z 앞(방 쪽). 가운데 바닥이 원점이고 벽걸이는 뒷벽(z -0.5)에 붙인다
# 칠은 팔레트 칸. 빛나는 것(불, 수정, 별)은 decoGlow 덩어리에 넣어 그늘 없이 밝게 그린다(models.ts)
import sys, os, json, base64, array, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shapes import png, box, bar, ring
OUT = sys.argv[sys.argv.index('--') + 1]

PAL = ['#8a5a36', '#5e3a22', '#3e2616', '#9a948a', '#7a756e', '#5c5852', '#3a3a40', '#b08a3a',  # 나무, 짙은 나무, 아주 짙은 나무, 돌, 짙은 돌, 더 짙은 돌, 쇠, 놋쇠
       '#efe6d2', '#c23a2e', '#4a8a3a', '#2e5e2a', '#26345e', '#d8c49a',  # 크림, 버섯 빨강, 잎, 짙은 잎, 밤하늘, 양피지
       '#ffb347', '#ff7a2a', '#9ff0ff', '#d6fbff', '#ffe27a', '#b8ffb0']  # 빛: 불빛, 불꽃, 수정, 옅은 수정, 별, 버섯빛
C = {k: i for i, k in enumerate(['wood', 'dark', 'char', 'stone', 'stone2', 'stone3', 'iron', 'brass', 'cream', 'cap', 'leaf', 'moss', 'night', 'paper',
                                 'ember', 'flame', 'crystal', 'ice', 'star', 'glow'])}
LIT = {'ember', 'flame', 'crystal', 'ice', 'star', 'glow'}
CELL = 16
UP = (0, 1, 0)

def part(tris):  # 칠한 색에 따라 그늘이 드는 덩어리와 빛나는 덩어리로 나눈다
    out = {'deco': [], 'decoGlow': []}
    lit = {C[k] for k in LIT}
    for t in tris: out['decoGlow' if t[2] in lit else 'deco'].append(t)
    return {k: v for k, v in out.items() if v}
B = lambda x0, x1, y0, y1, z0, z1, c: box(x0, x1, y0, y1, z0, z1, C[c], None)
R = lambda c, r0, r1, h, col, n=8, ax=UP, sq=1.0, rot=0.0: ring(c, ax, r0, r1, h, C[col], None, n, sq, rot)
L = lambda a, b, w, d, col: bar(a, b, w, d, C[col], None)

def cap(x, y, z, r, h, col):  # 둥근 버섯 갓(층층이 좁아지는 각진 원기둥)
    return (R((x, y, z), r * 0.9, r, h * 0.25, col, 10) + R((x, y + h * 0.25, z), r, r * 0.8, h * 0.35, col, 10)
            + R((x, y + h * 0.6, z), r * 0.8, r * 0.4, h * 0.3, col, 10) + R((x, y + h * 0.9, z), r * 0.4, 0, h * 0.1, col, 10))

def mushroom():  # 버섯 등: 큰 버섯 하나와 작은 버섯 둘, 갓 밑이 빛난다
    t = []
    for x, z, k in ((0, 0, 1.0), (0.24, 0.16, 0.5), (-0.2, 0.2, 0.42)):
        t += R((x, 0, z), 0.08 * k, 0.065 * k, 0.55 * k, 'cream', 7)
        t += R((x, 0.53 * k, z), 0.3 * k, 0.3 * k, 0.02, 'glow', 10)  # 갓 밑의 빛
        t += cap(x, 0.55 * k, z, 0.33 * k, 0.3 * k, 'cap')
        for a in range(5 if k == 1 else 3):  # 흰 점
            q = a * 2 * math.pi / (5 if k == 1 else 3) + 0.4
            px, pz = x + math.cos(q) * 0.25 * k, z + math.sin(q) * 0.25 * k
            t += B(px - 0.035 * k, px + 0.035 * k, 0.72 * k, 0.76 * k, pz - 0.035 * k, pz + 0.035 * k, 'cream')
    t += R((0, 0, 0), 0.34, 0.3, 0.05, 'moss', 9)  # 이끼 받침
    return t

def chandelier():  # 수정 샹들리에: 천장에서 사슬로 내려온 쇠 고리에 수정이 매달린다
    t, y = [], 2.8
    n = 8
    pts = [(math.cos(k * 2 * math.pi / n) * 0.75, y, math.sin(k * 2 * math.pi / n) * 0.75) for k in range(n)]
    for k in range(n): t += L(pts[k], pts[(k + 1) % n], 0.06, 0.06, 'iron')  # 고리
    hub = (0, 3.5, 0)
    for p in pts[::2]: t += L(p, hub, 0.025, 0.025, 'iron')  # 고리를 거는 사슬
    t += L(hub, (0, 4.05, 0), 0.04, 0.04, 'iron')  # 묶는 수가 4.09m까지라 천장(4.2m) 바로 밑까지 + R((0, 3.42, 0), 0.08, 0.05, 0.16, 'brass', 6)
    for k, (x, _, z) in enumerate(pts):  # 고리마다 수정 하나, 번갈아 길고 짧게
        h = 0.26 if k % 2 else 0.18
        t += R((x, y - 0.03 - h, z), 0, 0.08, h * 0.7, 'crystal', 6) + R((x, y - 0.03 - h * 0.3, z), 0.08, 0, h * 0.3, 'ice', 6)
        if k % 2 == 0: t += R((x, y + 0.03, z), 0.035, 0.035, 0.14, 'cream', 6) + R((x, y + 0.17, z), 0.03, 0, 0.08, 'flame', 4)  # 초
    t += R((0, y - 0.55, 0), 0, 0.12, 0.4, 'crystal', 6) + R((0, y - 0.15, 0), 0.12, 0, 0.2, 'ice', 6)  # 가운데 큰 수정
    t += L((0, y - 0.15, 0), hub, 0.03, 0.03, 'iron')
    return t

def fireplace():  # 벽난로(2×1, 뒷벽에 붙는다): 돌 기둥, 놋쇠 테두리 아궁이, 나무 선반, 장작과 불
    t = []
    for i, y in enumerate((0, 0.28, 0.56, 0.84)):  # 양쪽 기둥은 돌을 엇갈려 쌓는다
        for s in (-1, 1):
            x0, x1 = (-0.92, -0.5) if s < 0 else (0.5, 0.92)
            t += B(x0, x1, y, y + 0.27, -0.48, 0.12, 'stone' if (i + (s > 0)) % 2 else 'stone2')
    t += B(-0.96, 0.96, 1.12, 1.4, -0.48, 0.16, 'stone2')  # 아궁이 위 돌
    t += B(-0.5, 0.5, 0, 1.12, -0.5, -0.38, 'stone3')  # 아궁이 안쪽
    t += B(-1.05, 1.05, 1.4, 1.5, -0.48, 0.28, 'wood')  # 선반
    t += B(-0.72, 0.72, 1.5, 2.7, -0.5, -0.12, 'stone')  # 굴뚝 벽
    for y in (1.8, 2.2): t += B(-0.73, 0.73, y, y + 0.04, -0.5, -0.11, 'stone2')
    t += B(-1.0, 1.0, 0, 0.06, -0.48, 0.45, 'stone3')  # 앞 바닥돌
    t += L((-0.5, 1.12, 0.13), (0.5, 1.12, 0.13), 0.05, 0.05, 'brass')
    for x, r in ((-0.15, 0.3), (0.15, -0.3)): t += L((x - 0.22, 0.1, -0.2 + r * 0.2), (x + 0.22, 0.1, -0.2 - r * 0.2), 0.09, 0.09, 'dark')  # 장작
    t += B(-0.32, 0.32, 0.06, 0.1, -0.36, -0.02, 'ember')
    for x, h in ((-0.16, 0.38), (0.02, 0.5), (0.18, 0.34)): t += R((x, 0.12, -0.2), 0.09, 0, h, 'flame', 5) + R((x, 0.12, -0.18), 0.05, 0, h * 0.6, 'ember', 5)
    for x in (-0.8, 0.75): t += R((x, 1.5, 0.05), 0.04, 0.04, 0.16, 'cream', 6) + R((x, 1.66, 0.05), 0.025, 0, 0.06, 'flame', 4)  # 선반 위 초
    t += R((0.1, 1.5, 0.02), 0.08, 0.06, 0.2, 'brass', 7)  # 선반 위 항아리
    return t

def starmap():  # 별 지도(벽걸이): 나무 틀에 밤하늘 천, 빛나는 별과 놋쇠 별자리 선
    t = B(-0.55, 0.55, 1.15, 2.25, -0.5, -0.45, 'dark')
    t += B(-0.49, 0.49, 1.21, 2.19, -0.45, -0.43, 'night')
    stars = [(-0.36, 2.05), (-0.14, 1.9), (0.08, 2.0), (0.32, 1.78), (0.16, 1.48), (-0.2, 1.4), (-0.38, 1.6)]
    for a, b in zip(stars, stars[1:]): t += L((a[0], a[1], -0.425), (b[0], b[1], -0.425), 0.012, 0.004, 'brass')
    for x, y in stars: t += B(x - 0.025, x + 0.025, y - 0.025, y + 0.025, -0.43, -0.415, 'star')
    t += R((0.34, 2.06, -0.43), 0.07, 0.07, 0.012, 'paper', 10, ax=(0, 0, 1))  # 달
    for x, y in ((-0.22, 1.72), (0.3, 1.32), (-0.02, 1.62), (0.4, 1.98)): t += B(x - 0.012, x + 0.012, y - 0.012, y + 0.012, -0.43, -0.42, 'star')  # 작은 별
    for y in (1.15, 2.2): t += R((0, y, -0.47), 0.03, 0.03, 0.04, 'brass', 6, ax=(0, 0, 1))
    return t

PROPS = {'D_Mushroom': mushroom(), 'D_Chandelier': chandelier(), 'D_Fireplace': fireplace(), 'D_StarMap': starmap()}

b64 = lambda a: base64.b64encode(a.tobytes()).decode()
def pack(tris):  # models.ts의 propGeo 꼴: 자리(×8000), 법선(×127), 팔레트 칸 uv(×2048), 색 없음, 번호
    P, N, U, I = [], [], [], []
    for pts, n, col, _ in tris:
        for p in pts:
            I.append(len(P) // 3); P += [round(v * 8000) for v in p]; N += [round(v * 127) for v in n]; U += [round((col + 0.5) / len(PAL) * 2048), 1024]
    return [b64(array.array('h', P)), b64(array.array('b', N)), b64(array.array('h', U)), 0, b64(array.array('H', I))]

d = json.load(open(OUT, encoding='utf8'))
for k in [k for k in d['props'] if k.startswith('D_')]: del d['props'][k]
for k, tris in PROPS.items(): d['props'][k] = {p: pack(v) for p, v in part(tris).items()}
rgb = [tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) for h in PAL]
rows = [[c for x in range(len(PAL) * CELL) for c in rgb[x // CELL]] for _ in range(CELL // 2)]
d['tex']['deco'] = d['tex']['decoGlow'] = 'data:image/png;base64,' + base64.b64encode(png(rows, len(PAL) * CELL, CELL // 2)).decode()
open(OUT, 'w', encoding='utf8', newline='\n').write(json.dumps(d, separators=(',', ':')))
print('## decor', {k: len(v) for k, v in PROPS.items()})
