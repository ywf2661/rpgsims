# 새 사람의 소품(앞치마, 망치, 수염 따위)을 상자 몇 개로 만들어 전사 뼈대에 붙이고 public/models.json의 kits에 넣는다.
# blender -b --factory-startup -P tools/kits.py -- assets/characters/Blends/Warrior.blend public/models.json
# 갈래: B 몸에 붙는 것, W 싸울 때 손에 쥐는 도구, K 싸우지 않을 때 몸에 걸어 두는 도구
# 좌표는 블렌더의 쉬는 자세(앞이 -y, 위가 +z). 칠은 팔레트(PAL) 칸의 가운데를 찍는다. 면마다 점을 따로 둬서 각진 그림체를 맞춘다
import bpy, sys, json, base64, array, struct, zlib, math
from mathutils import Vector
BLEND, OUT = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.open_mainfile(filepath=BLEND, use_scripts=False)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
names = [b.name for b in arm.data.bones]
J = {n: i for i, n in enumerate(names)}
d = json.load(open(OUT, encoding='utf8'))
HEADS = d['heads']  # 옷마다 머리 상자(머리카락까지). 모자는 이것에 맞춰 얹는다

PAL = ['#5a3a22', '#38241a', '#4a4e55', '#4f3a28', '#2a1e16', '#8a6a44', '#7a8088', '#1e1e22',  # 화면이 사람을 1.75배 밝게 그려서 어둡게 둔다
       '#ffffff', '#aca69a', '#6a1e1a', '#2c4a26', '#46682a', '#8a7442', '#4e3c2c', '#7a6a58', '#7a5a22', '#26345e', '#5e5650', '#3a2c4a', '#c8c8c8']
C = {k: i for i, k in enumerate(['leather', 'dark', 'iron', 'wood', 'beard', 'tan', 'steel', 'black',  # 가죽, 짙은 가죽, 쇠, 나무, 수염, 밝은 가죽, 밝은 쇠, 검은 쇠
                                 'skin', 'cream', 'red', 'green', 'leaf', 'straw', 'fur', 'pale', 'brass', 'blue', 'grey', 'plum', 'hair'])}  # skin은 흰 칸(화면이 피부색을 곱한다), 흰 천, 빨강, 초록, 잎, 짚, 털, 옅은 털, 놋쇠, 파랑, 회색, 자주, hair는 옅은 회색 칸(화면이 머리색을 곱한다)
CELL = 32

def png(path_rows, w, h):  # 팔레트 그림(RGB)을 PNG 바이트로
    raw = b''.join(b'\x00' + bytes(r) for r in path_rows)
    chunk = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b'')

def prism(c, col, wf):
    """c: 점 여덟(아래 넷 앞왼·앞오·뒤오·뒤왼, 위 넷 같은 차례). wf(점) → {뼈: 무게}"""
    F = [(0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]
    tris = []
    mid = sum((Vector(p) for p in c), Vector()) / 8
    for f in F:
        a, b, cc, d = (Vector(c[i]) for i in f)
        n = (b - a).cross(d - a).normalized()
        if n.dot((a + b + cc + d) / 4 - mid) < 0: n, b, d = -n, d, b  # 바깥을 보게
        for t in ((a, b, cc), (a, cc, d)): tris.append((t, n, col, wf))
    return tris

def box(x0, x1, y0, y1, z0, z1, col, wf, top=None):
    """축에 맞춘 상자. top=(x0, x1, y0, y1)이면 윗면만 그 크기(사다리꼴)"""
    tx0, tx1, ty0, ty1 = top or (x0, x1, y0, y1)
    return prism([(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (tx0, ty0, z1), (tx1, ty0, z1), (tx1, ty1, z1), (tx0, ty1, z1)], col, wf)

def bar(a, b, w, d, col, wf, side=(0, 1, 0)):
    """a에서 b로 가는 막대. w: 옆 폭, d: side 쪽 두께"""
    a, b = Vector(a), Vector(b); ax = (b - a).normalized(); u = Vector(side).cross(ax).normalized() * w / 2; v = ax.cross(u).normalized() * d / 2
    c = [a - u - v, a + u - v, a + u + v, a - u + v, b - u - v, b + u - v, b + u + v, b - u + v]
    return prism([tuple(p) for p in c], col, wf)

def ring(c, ax, r0, r1, h, col, wf, n=8, sq=1.0, rot=0.0):
    """각진 원기둥(뿔). c: 밑면 가운데, ax: 축, r0·r1: 밑과 위 반지름(0이면 뾰족), h: 높이, n: 모서리 수, sq: 둘째 방향 반지름 배율"""
    c, ax = Vector(c), Vector(ax).normalized()
    e1 = Vector((1, 0, 0)) if abs(ax.x) < 0.9 else Vector((0, 0, 1))
    e1 = (e1 - ax * e1.dot(ax)).normalized(); e2 = ax.cross(e1)
    at = lambda r, k, z: c + ax * z + (e1 * math.cos(2 * math.pi * k / n + rot) + e2 * math.sin(2 * math.pi * k / n + rot) * sq) * r
    lo, hi, mid = [at(r0, k, 0) for k in range(n)], [at(r1, k, h) for k in range(n)], c + ax * h / 2
    tris = []
    def tri(a, b, cc):
        nn = (b - a).cross(cc - a)
        if nn.length < 1e-9: return
        nn.normalize()
        if nn.dot((a + b + cc) / 3 - mid) < 0: nn, b, cc = -nn, cc, b
        tris.append(((a, b, cc), nn, col, wf))
    for k in range(n):
        a, b, a2, b2 = lo[k], lo[(k + 1) % n], hi[k], hi[(k + 1) % n]
        if r0 > 0: tri(a, b, b2 if r1 > 0 else a2)
        if r1 > 0: tri(a, b2, a2)
        if r0 > 0: tri(c, a, b)
        if r1 > 0: tri(c + ax * h, a2, b2)
    return tris

def dome(cy, r, z, h, col, sq=1.4, n=10):  # 머리를 덮는 둥근 모자: 곧은 옆, 둥근 어깨, 납작한 꼭대기. 앞머리의 뻗친 끝이 뚫고 나오지 않게 뒤로 조금 민다
    c = (0, cy + 0.08, z)
    return (ring(c, (0, 0, 1), r, r - 0.02, h * 0.5, col, hd, n, sq) + ring((0, cy + 0.08, z + h * 0.5), (0, 0, 1), r - 0.02, r - 0.10, h * 0.3, col, hd, n, sq)
            + ring((0, cy + 0.08, z + h * 0.8), (0, 0, 1), r - 0.10, r * 0.45, h * 0.2, col, hd, n, sq))

def head(model):  # 머리 상자: 가운데 x, y, 반폭, 앞(y), 위(z)
    (x0, y0, z0), (x1, y1, z1) = HEADS[model]
    return 0, (y0 + y1) / 2, x1, y0, z1

one = lambda b: (lambda p: {b: 1})
def skirt_w(p):  # 위는 엉덩이, 아래로 갈수록 두 허벅지에 반씩(걸으면 가운데, 앉으면 함께 들린다)
    t = max(0, min(1, (1.30 - p.z) / 0.55))
    return {'Hips': 1 - t, 'UpperLeg.L': t / 2, 'UpperLeg.R': t / 2}

# ── 수염: 원래 머리 부품의 턱수염은 빼고(trim) 사람마다 다른 모양을 단다. 흰 칸이라 화면이 머리색을 곱한다 ──
# 수도승 머리 부품의 좌표로 그리고 옷의 머리 상자에 맞춰 옮긴다(skinGeo가 머리 부품을 옮기는 것과 같다)
def fit(model):
    (a0, a1), (b0, b1) = HEADS['Monk'], HEADS[model]
    return lambda p: tuple((p[i] - a0[i]) * (b1[i] - b0[i]) / (a1[i] - a0[i]) + b0[i] for i in range(3))

def jaw(P, top, bot, th, n=8, cy=-0.02, rx=0.33, ry=0.31):  # 턱을 두르는 수염. top·bot: 앞일수록 1인 s에 따른 위아래 높이
    T = []
    for k in range(n):
        ts = [math.radians(200 + 140 * (k + e) / n) for e in (0, 1)]
        ring_ = lambda t, r: (math.cos(t) * (rx + r), cy + math.sin(t) * (ry + r))
        q = []
        for z in (bot, top):
            for (t, r) in ((ts[0], 0), (ts[1], 0), (ts[1], th), (ts[0], th)):
                x, y = ring_(t, r); q.append(P((x, y, z(-math.sin(t)))))
        T += prism(q, C['hair'], hd)
    return T

def spike(P, a, aw, ad, b, bw, bd):  # a에서 b로 가늘어지는 수염 가닥(가로 aw·bw, 앞뒤 ad·bd)
    pts = [(c[0] + sx * w / 2, c[1] + sy * dd / 2, c[2]) for c, w, dd in ((a, aw, ad), (b, bw, bd)) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    return prism([P(q) for q in pts], C['hair'], hd)

def bram_beard():  # 드워프 대장장이: 넓고 두툼한 수염에 땋은 가닥 둘
    P = fit('Cleric')
    F = jaw(P, lambda s: 2.62 - 0.36 * s, lambda s: 2.30 - 0.40 * s, 0.09)
    F += spike(P, (0, -0.24, 2.22), 0.52, 0.26, (0, -0.26, 1.86), 0.36, 0.18)  # 앞자락
    F += spike(P, (0, -0.39, 2.30), 0.46, 0.08, (0, -0.37, 2.20), 0.52, 0.10)  # 콧수염
    for x in (-0.11, 0.11): F += spike(P, (x, -0.36, 1.90), 0.12, 0.10, (x * 0.9, -0.34, 1.40), 0.07, 0.07)  # 땋은 가닥
    return F
def bram_rings():  # 땋은 가닥의 쇠고리(머리색이 아니라 쇠 색)
    P = fit('Cleric')
    return sum((ring(P((x * 0.95, -0.35, z)), (0, 0, 1), 0.085, 0.085, 0.07, C['steel'], hd, n=6) for x in (-0.11, 0.11) for z in (1.72, 1.52)), [])

def god_beard():  # 늙은 용병: 두 갈래로 길게 늘어진 수염과 처진 콧수염
    P = fit('Warrior')
    F = jaw(P, lambda s: 2.58 - 0.32 * s, lambda s: 2.28 - 0.18 * s, 0.06)
    for x in (-1, 1):
        F += spike(P, (x * 0.10, -0.26, 2.14), 0.22, 0.20, (x * 0.20, -0.30, 1.50), 0.04, 0.04)  # 두 갈래
        F += spike(P, (x * 0.08, -0.38, 2.30), 0.18, 0.08, (x * 0.27, -0.34, 2.06), 0.05, 0.05)  # 처진 콧수염
    return F

def osk_beard():  # 늙은 요리사: 짧게 다듬은 둥근 턱수염과 크게 말린 콧수염
    P = fit('Monk')
    F = jaw(P, lambda s: 2.42 - 0.20 * s, lambda s: 2.26 - 0.16 * s, 0.05)
    F += spike(P, (0, -0.30, 2.12), 0.30, 0.16, (0, -0.31, 2.02), 0.14, 0.10)  # 둥근 턱
    for x in (-1, 1):
        F += spike(P, (x * 0.05, -0.40, 2.31), 0.14, 0.12, (x * 0.24, -0.38, 2.24), 0.10, 0.10)  # 콧수염
        F += spike(P, (x * 0.24, -0.38, 2.24), 0.10, 0.10, (x * 0.34, -0.34, 2.32), 0.04, 0.05)  # 말려 올라간 끝
    return F

def bern_beard():  # 길 위의 수행자: 덥수룩하게 짧은 수염
    P = fit('Monk')
    F = jaw(P, lambda s: 2.50 - 0.26 * s, lambda s: 2.34 - 0.16 * s, 0.03, n=10)
    for k, x in enumerate((-0.24, -0.12, 0.0, 0.12, 0.24)):  # 삐죽한 아랫단
        F += spike(P, (x, -0.33 + abs(x) * 0.5, 2.20 + abs(x) * 0.3), 0.10, 0.05, (x * 1.1, -0.33 + abs(x) * 0.5, 2.10 + abs(x) * 0.3 - 0.03 * (k % 2)), 0.02, 0.02)
    F += spike(P, (0, -0.38, 2.29), 0.34, 0.05, (0, -0.37, 2.24), 0.38, 0.05)  # 짧은 콧수염
    return F

# ── 브람: 떠돌던 대장장이. 가죽 앞치마, 망치, 수염 ──
def bram():
    B = []
    B += box(-0.19, 0.19, -0.335, -0.30, 1.38, 1.98, C['leather'], one('Torso'), top=(-0.16, 0.16, -0.335, -0.30))  # 가슴받이
    B += box(-0.07, 0.07, -0.345, -0.333, 1.55, 1.72, C['dark'], one('Torso'))  # 가슴 주머니
    for x in (-0.15, 0.15): B += bar((x, -0.33, 1.96), (x * 1.1, -0.12, 2.12), 0.045, 0.03, C['dark'], one('Torso'))  # 목끈
    B += box(-0.30, 0.30, -0.30, -0.22, 1.30, 1.40, C['dark'], one('Hips'))  # 허리끈
    B += box(-0.33, 0.33, -0.30, -0.25, 0.55, 1.31, C['leather'], skirt_w, top=(-0.29, 0.29, -0.30, -0.25))  # 치마
    B += box(-0.24, -0.04, -0.315, -0.298, 0.95, 1.18, C['dark'], skirt_w)  # 치마 주머니 둘
    B += box(0.04, 0.24, -0.315, -0.298, 0.95, 1.18, C['dark'], skirt_w)
    gx, gy, gz = (arm.matrix_world @ arm.data.bones['Weapon.R'].head_local)
    W = []
    W += box(gx - 0.035, gx + 0.035, gy - 0.95, gy + 0.18, gz - 0.035, gz + 0.035, C['wood'], one('Weapon.R'))  # 자루
    W += box(gx - 0.10, gx + 0.10, gy - 1.08, gy - 0.82, gz - 0.24, gz + 0.16, C['iron'], one('Weapon.R'))  # 머리
    W += box(gx - 0.105, gx + 0.105, gy - 1.085, gy - 0.815, gz - 0.27, gz - 0.24, C['steel'], one('Weapon.R'))  # 치는 면
    K = []  # 싸우지 않을 때: 등에 비스듬히 멘 망치(왼쪽 허리에서 오른쪽 어깨 위로)
    lo, hi = Vector((0.30, 0.42, 1.20)), Vector((-0.30, 0.42, 2.25))
    K += bar(lo, hi, 0.07, 0.07, C['wood'], one('Torso'))
    ax = (hi - lo).normalized(); across = Vector((0, 1, 0)).cross(ax).normalized()
    K += bar(hi - ax * 0.13 - across * 0.24, hi - ax * 0.13 + across * 0.16, 0.26, 0.20, C['iron'], one('Torso'), side=tuple(ax))
    K += bar(hi - ax * 0.13 - across * 0.27, hi - ax * 0.13 - across * 0.24, 0.27, 0.21, C['steel'], one('Torso'), side=tuple(ax))
    K += bar((0.36, 0.0, 1.35), (-0.36, 0.30, 2.05), 0.06, 0.03, C['dark'], one('Torso'))  # 멜빵(가슴을 가로지른다)
    return {'B': B + bram_rings(), 'W': W, 'K': K, 'F': bram_beard()}

GX, GY, GZ = (arm.matrix_world @ arm.data.bones['Weapon.R'].head_local)  # 쥔 손. 쉬는 자세에서 쥔 도구는 앞(-y)으로 뻗는다
hand = one('Weapon.R')
hd = one('Head')

def elf():  # 엘프의 뾰족한 귀(머리뼈). 흰 칸이라 화면이 피부색을 곱한다
    T = []
    for sx in (-1, 1):
        T += prism([(sx * 0.27, -0.02, 2.36), (sx * 0.27, 0.10, 2.36), (sx * 0.27, 0.10, 2.50), (sx * 0.27, -0.02, 2.50),
                    (sx * 0.50, 0.16, 2.66), (sx * 0.50, 0.19, 2.66), (sx * 0.50, 0.19, 2.69), (sx * 0.50, 0.16, 2.69)], C['skin'], hd)
    return {'B': T}

def strap(a, b, wf=one('Torso')): return bar(a, b, 0.06, 0.03, C['dark'], wf)

# ── 리나: 노래하며 떠도는 엘프 음유시인. 깃털 모자, 등에 류트 ──
def rina():
    _, cy, hw, fy, top = head('Ranger')
    B = []
    B += ring((0, cy + 0.06, top - 0.20), (0, 0, 1), 0.58, 0.56, 0.04, C['blue'], hd, n=10, sq=1.15)  # 챙
    B += dome(cy, hw + 0.10, top - 0.17, 0.34, C['blue'])  # 둥근 머리 덮개
    B += ring((0, cy + 0.08, top - 0.17), (0, 0, 1), hw + 0.115, hw + 0.105, 0.07, C['red'], hd, n=10, sq=1.4)  # 띠
    B += bar((0.33, cy + 0.05, top - 0.10), (0.48, cy + 0.50, top + 0.36), 0.14, 0.025, C['cream'], hd, side=(1, 0, 0))  # 깃털
    B += bar((0.34, cy + 0.07, top - 0.08), (0.46, cy + 0.44, top + 0.28), 0.03, 0.04, C['red'], hd, side=(1, 0, 0))  # 깃대
    lo, hi = Vector((0.16, 0.46, 1.34)), Vector((-0.30, 0.46, 2.30))  # 류트: 오른쪽 허리에서 왼쪽 어깨 위로
    ax = (hi - lo).normalized()
    B += ring(lo + Vector((0, -0.05, 0)), (0, 1, 0), 0.24, 0.22, 0.13, C['wood'], one('Torso'), n=8, sq=1.25, rot=math.atan2(ax.x, ax.z))  # 몸통
    B += ring(lo + Vector((0, 0.081, 0)), (0, 1, 0), 0.07, 0.07, 0.01, C['black'], one('Torso'), n=6)  # 울림 구멍(뒤에서 보인다)
    B += bar(lo + ax * 0.22, hi, 0.07, 0.05, C['dark'], one('Torso'))  # 목
    B += bar(hi - ax * 0.02, hi + ax * 0.16 + Vector((0, 0.06, 0)), 0.09, 0.05, C['wood'], one('Torso'))  # 줄감개
    B += strap((-0.36, 0.0, 1.35), (0.36, 0.30, 2.05))  # 멜빵
    return {'B': B}

# ── 오스크: 바닷가에서 온 늙은 하플링 요리사. 요리 모자, 국자 ──
def osk():
    _, cy, hw, fy, top = head('Monk')
    B = []
    B += ring((0, cy + 0.04, top - 0.18), (0, 0, 1), hw + 0.07, hw + 0.07, 0.16, C['cream'], hd, n=10, sq=1.25)  # 띠
    B += ring((0, cy + 0.04, top - 0.03), (0, 0, 1), hw + 0.05, hw + 0.20, 0.30, C['cream'], hd, n=10, sq=1.15)  # 부푼 윗부분
    B += ring((0, cy + 0.04, top + 0.27), (0, 0, 1), hw + 0.20, hw + 0.04, 0.12, C['cream'], hd, n=10, sq=1.15)
    K = []  # 손에 쥔 국자
    K += box(GX - 0.03, GX + 0.03, GY - 0.78, GY + 0.12, GZ - 0.025, GZ + 0.025, C['wood'], hand)
    K += ring((GX, GY - 0.92, GZ - 0.14), (0, 0, 1), 0.09, 0.17, 0.14, C['steel'], hand, n=8)
    return {'B': B, 'K': K, 'F': osk_beard()}

# ── 테오: 기사가 되고 싶은 젊은이. 낡은 투구, 등에 나무 방패 ──
def teo():
    _, cy, hw, fy, top = head('Warrior')
    B = []
    B += dome(cy, hw + 0.12, top - 0.34, 0.50, C['iron'])  # 투구
    B += ring((0, cy + 0.08, top - 0.36), (0, 0, 1), hw + 0.14, hw + 0.14, 0.06, C['dark'], hd, n=10, sq=1.4)  # 녹슨 테
    B += box(-0.04, 0.04, cy + 0.08 - (hw + 0.14) * 1.38, cy + 0.08 - (hw + 0.14) * 1.38 + 0.06, top - 0.62, top - 0.30, C['iron'], hd)  # 코 가리개
    sh = one('Torso')
    B += ring((0, 0.40, 1.62), (0, 1, 0), 0.40, 0.40, 0.07, C['wood'], sh, n=8, rot=math.pi / 8)  # 방패
    B += ring((0, 0.38, 1.62), (0, 1, 0), 0.43, 0.43, 0.05, C['dark'], sh, n=8, rot=math.pi / 8)  # 테두리
    B += box(-0.42, 0.42, 0.465, 0.49, 1.56, 1.68, C['dark'], sh)  # 가로 띠
    B += ring((0, 0.47, 1.62), (0, 1, 0), 0.10, 0.06, 0.07, C['iron'], sh, n=6)  # 가운데 쇠
    B += strap((-0.36, 0.0, 1.35), (0.36, 0.30, 2.05))
    return {'B': B}

# ── 니아: 약초를 캐는 엘프 소녀. 초록 두건(원래 머리), 허리에 약초 바구니 ──
def nia():
    hp = one('Hips')
    B = []
    bx, by = 0.50, -0.08
    B += ring((bx, by, 0.84), (0, 0, 1), 0.17, 0.24, 0.30, C['straw'], hp, n=8)  # 바구니
    B += ring((bx, by, 1.10), (0, 0, 1), 0.25, 0.25, 0.05, C['wood'], hp, n=8)  # 테
    for dx, dy, h in ((-0.09, -0.07, 0.22), (0.09, 0.03, 0.26), (0.0, 0.10, 0.18), (-0.04, -0.02, 0.30)):  # 삐져나온 풀
        B += ring((bx + dx, by + dy, 1.12), (dx * 0.8, dy * 0.8, 1), 0.08, 0.0, h, C['leaf'], hp, n=4)
    B += ring((bx + 0.10, by - 0.10, 1.12), (0.3, -0.2, 1), 0.07, 0.0, 0.18, C['red'], hp, n=4)  # 꽃
    B += bar((bx, by - 0.24, 1.14), (bx, by + 0.24, 1.14), 0.04, 0.04, C['wood'], hp)  # 손잡이
    B += strap((0.40, -0.26, 1.15), (0.34, -0.29, 1.40), hp)
    B += strap((0.34, -0.31, 1.38), (-0.30, -0.30, 2.0))  # 어깨끈
    return {'B': B}

# ── 고드: 은퇴한 드워프 용병. 외눈 안대, 도끼 ──
def god():
    _, cy, hw, fy, top = head('Warrior')
    B = []
    B += box(-0.20, -0.05, fy - 0.02, fy + 0.04, top - 0.52, top - 0.38, C['black'], hd)  # 안대(오른눈)
    B += bar((-0.13, fy, top - 0.38), (0.29, cy, top - 0.24), 0.03, 0.03, C['black'], hd)  # 끈
    B += bar((-0.13, fy, top - 0.38), (-0.29, cy, top - 0.40), 0.03, 0.03, C['black'], hd)
    A = []  # 도끼: 자루와 한쪽 날
    A += box(GX - 0.035, GX + 0.035, GY - 0.92, GY + 0.16, GZ - 0.035, GZ + 0.035, C['wood'], hand)
    A += box(GX - 0.045, GX + 0.045, GY - 0.90, GY - 0.66, GZ - 0.06, GZ + 0.08, C['iron'], hand)  # 날 뿌리
    A += prism([(GX - 0.03, GY - 0.92, GZ + 0.06), (GX + 0.03, GY - 0.92, GZ + 0.06), (GX + 0.03, GY - 0.64, GZ + 0.06), (GX - 0.03, GY - 0.64, GZ + 0.06),
                (GX - 0.012, GY - 1.04, GZ + 0.34), (GX + 0.012, GY - 1.04, GZ + 0.34), (GX + 0.012, GY - 0.54, GZ + 0.34), (GX - 0.012, GY - 0.54, GZ + 0.34)], C['steel'], hand)  # 날
    K = []  # 싸우지 않을 때: 허리 뒤에 비스듬히 꽂은 도끼
    lo, hi = Vector((0.34, 0.40, 1.00)), Vector((-0.10, 0.44, 1.95))
    ax = (hi - lo).normalized(); out = Vector((0, 1, 0)).cross(ax).normalized()
    K += bar(lo, hi, 0.07, 0.07, C['wood'], one('Torso'))
    K += bar(hi - ax * 0.20, hi - ax * 0.02, 0.10, 0.14, C['iron'], one('Torso'))
    K += prism([tuple(p) for p in (hi - ax * 0.24 + out * 0.04 - Vector((0, 0.03, 0)), hi - ax * 0.24 + out * 0.04 + Vector((0, 0.03, 0)), hi + out * 0.04 + Vector((0, 0.03, 0)), hi + out * 0.04 - Vector((0, 0.03, 0)),
                                         hi - ax * 0.36 + out * 0.32 - Vector((0, 0.012, 0)), hi - ax * 0.36 + out * 0.32 + Vector((0, 0.012, 0)), hi + ax * 0.10 + out * 0.32 + Vector((0, 0.012, 0)), hi + ax * 0.10 + out * 0.32 - Vector((0, 0.012, 0)))], C['steel'], one('Torso'))
    K += strap((-0.36, 0.0, 1.35), (0.36, 0.30, 2.05))
    return {'B': B, 'W': A, 'K': K, 'F': god_beard()}

# ── 모라: 떠돌이 장사꾼. 넓은 모자, 큰 등짐 ──
def mora():
    _, cy, hw, fy, top = head('Rogue')
    B = []
    B += ring((0, cy, top - 0.22), (0, 0, 1), 0.66, 0.62, 0.04, C['fur'], hd, n=10, sq=1.1)  # 넓은 챙
    B += dome(cy, hw + 0.10, top - 0.19, 0.36, C['fur'])
    B += ring((0, cy + 0.08, top - 0.19), (0, 0, 1), hw + 0.115, hw + 0.10, 0.08, C['dark'], hd, n=10, sq=1.4)
    sh = one('Torso')
    B += box(-0.32, 0.32, 0.36, 0.80, 1.22, 2.10, C['leather'], sh, top=(-0.30, 0.30, 0.36, 0.76))  # 등짐
    B += box(-0.30, 0.30, 0.42, 0.82, 1.80, 2.12, C['dark'], sh)  # 덮개
    B += box(-0.22, 0.22, 0.80, 0.86, 1.36, 1.68, C['dark'], sh)  # 바깥 주머니
    B += ring((-0.40, 0.58, 2.24), (1, 0, 0), 0.15, 0.15, 0.80, C['plum'], sh, n=8)  # 말아 얹은 담요
    B += ring((0.42, 0.62, 1.30), (0, 0, 1), 0.13, 0.15, 0.20, C['black'], sh, n=8)  # 매단 냄비
    for x in (-0.20, 0.20): B += bar((x, -0.30, 1.40), (x, -0.20, 2.10), 0.07, 0.03, C['dark'], sh)  # 어깨끈
    return {'B': B}

# ── 이솔: 별을 보는 엘프 학자. 망원경, 허리에 두루마리 ──
def isol():
    hp = one('Hips')
    B = []
    B += ring((-0.50, -0.16, 1.10), (0.4, 0, 1), 0.09, 0.09, 0.46, C['cream'], hp, n=6)  # 허리에 꽂은 두루마리
    B += ring((-0.45, -0.16, 1.24), (0.4, 0, 1), 0.095, 0.095, 0.06, C['red'], hp, n=6)  # 끈
    K = []  # 손에 쥔 망원경
    K += ring((GX, GY + 0.10, GZ), (0, -1, 0), 0.05, 0.05, 0.30, C['brass'], hand, n=6)
    K += ring((GX, GY - 0.18, GZ), (0, -1, 0), 0.065, 0.065, 0.28, C['blue'], hand, n=6)
    K += ring((GX, GY - 0.44, GZ), (0, -1, 0), 0.08, 0.08, 0.24, C['brass'], hand, n=6)
    K += ring((GX, GY - 0.66, GZ), (0, -1, 0), 0.095, 0.095, 0.06, C['brass'], hand, n=6)
    return {'B': B, 'K': K}

# ── 카일: 사냥꾼. 털모자, 등에 사냥한 토끼 ──
def kail():
    _, cy, hw, fy, top = head('Ranger')
    B = []
    B += ring((0, cy + 0.08, top - 0.30), (0, 0, 1), hw + 0.15, hw + 0.15, 0.15, C['pale'], hd, n=10, sq=1.4)  # 접은 털 테
    B += dome(cy, hw + 0.12, top - 0.16, 0.38, C['fur'])  # 털모자
    for sx in (-1, 1): B += box(sx * (hw + 0.10) - 0.04, sx * (hw + 0.10) + 0.04, cy - 0.10, cy + 0.22, top - 0.66, top - 0.26, C['pale'], hd, top=(sx * (hw + 0.13) - 0.04, sx * (hw + 0.13) + 0.04, cy - 0.12, cy + 0.26))  # 귀덮개
    B += bar((0.12, cy + 0.44, top - 0.10), (0.22, cy + 0.56, top - 0.62), 0.11, 0.11, C['fur'], hd)  # 늘어진 꼬리
    B += bar((0.22, cy + 0.56, top - 0.60), (0.24, cy + 0.57, top - 0.72), 0.10, 0.10, C['pale'], hd)
    sh = one('Torso')
    rx, ry = 0.06, 0.47
    B += ring((rx, ry, 1.10), (0, 0, 1), 0.13, 0.16, 0.46, C['grey'], sh, n=6, sq=0.8)  # 토끼 몸(뒷다리로 거꾸로 매달림)
    B += ring((rx, ry, 0.94), (0, 0, 1), 0.07, 0.12, 0.16, C['grey'], sh, n=6, sq=0.8)  # 머리
    for x in (-0.05, 0.05): B += bar((rx + x, ry, 0.97), (rx + x * 2.4, ry, 0.66), 0.07, 0.03, C['grey'], sh)  # 귀
    for x in (-0.06, 0.06): B += bar((rx + x, ry, 1.52), (rx + x * 0.4, ry - 0.02, 1.74), 0.06, 0.06, C['grey'], sh)  # 뒷다리
    B += ring((rx, ry + 0.10, 1.48), (0, 1, 0), 0.06, 0.04, 0.06, C['cream'], sh, n=6)  # 꼬리
    B += bar((rx, ry - 0.02, 1.72), (-0.30, 0.30, 2.05), 0.05, 0.03, C['dark'], sh)  # 묶은 끈
    B += strap((0.36, 0.0, 1.35), (-0.36, 0.30, 2.05))
    return {'B': B}

# ── 베른: 길 위에서 수행하는 사람. 삿갓, 지팡이 ──
def bern():
    _, cy, hw, fy, top = head('Monk')
    B = []
    B += ring((0, cy, top - 0.24), (0, 0, 1), 0.66, 0.0, 0.40, C['straw'], hd, n=10)  # 삿갓
    B += ring((0, cy, top - 0.25), (0, 0, 1), 0.67, 0.66, 0.025, C['wood'], hd, n=10)  # 테
    K = []  # 손에 쥔 지팡이
    g, ax = Vector((GX, GY, GZ)), Vector((0.85, -0.5, 0)).normalized()  # 서 있을 때 거의 곧게 서도록 팔 쪽으로 눕힌다
    K += bar(g - ax * 0.9, g + ax * 1.0, 0.07, 0.07, C['wood'], hand)
    K += ring(g + ax * 1.0, ax, 0.05, 0.03, 0.10, C['dark'], hand, n=6)
    return {'B': B, 'K': K, 'F': bern_beard()}

KITS = {'bram': bram(), 'elf': elf(), 'rina': rina(), 'osk': osk(), 'teo': teo(), 'nia': nia(), 'god': god(), 'mora': mora(), 'isol': isol(), 'kail': kail(), 'bern': bern()}

b64 = lambda a: base64.b64encode(a.tobytes()).decode()
def pack(tris):
    P, N, U, Jn, Wt, I = [], [], [], [], [], []
    for pts, n, col, wf in tris:
        for p in pts:
            w = sorted(((J[b], x) for b, x in wf(p).items() if x > 0.01), key=lambda q: -q[1])[:4]
            s = sum(x for _, x in w); w += [(0, 0)] * (4 - len(w))
            I.append(len(P) // 3); P += [round(v * 8000) for v in p]; N += [round(v * 127) for v in n]; U += [round((col + 0.5) / len(PAL) * 4096), 2048]
            Jn += [b for b, _ in w]; Wt += [round(x / s * 255) if s else 0 for _, x in w]
    return [b64(array.array('h', P)), b64(array.array('b', N)), b64(array.array('h', U)), b64(array.array('B', Jn)), b64(array.array('B', Wt)), b64(array.array('H', I))]

d['kits'] = {k: {t: pack(v) for t, v in parts.items()} for k, parts in KITS.items()}

def trim(model, tag, drop, count):  # 새 사람에게서 뺄 덩어리(drop이 참인 것)를 뺀 삼각형 번호. 덩어리: 이어진 점들
    raw = lambda k, t: array.array(t, base64.b64decode(d['chars'][model][tag][k]))
    P, Jn, Wt, I = raw(0, 'h'), raw(3, 'B'), raw(4, 'B'), raw(5, 'H')
    n = len(P) // 3; up = list(range(n)); seen = {}
    def root(x):
        while up[x] != x: up[x] = up[up[x]]; x = up[x]
        return x
    for v in range(n):  # 면마다 점을 따로 둔 그림이라 같은 자리의 점을 잇는다
        k = tuple(P[v * 3:v * 3 + 3])
        if k in seen: up[root(v)] = root(seen[k])
        else: seen[k] = v
    for t in range(0, len(I), 3): up[root(I[t + 1])] = root(I[t]); up[root(I[t + 2])] = root(I[t])
    lump = {}  # 뿌리 → [점 수, 머리뼈에만 붙었나, 가장 낮은 z, 가장 높은 z]
    for v in range(n):
        z = P[v * 3 + 2] / 8000; c = lump.setdefault(root(v), [0, True, z, z])
        c[0] += 1; c[1] = c[1] and Jn[v * 4] == J['Head'] and Wt[v * 4] > 250; c[2] = min(c[2], z); c[3] = max(c[3], z)
    gone = {r for r, c in lump.items() if drop(*c)}
    assert len(gone) == count, (model, tag, len(gone))
    return b64(array.array('H', [x for t in range(0, len(I), 3) if root(I[t]) not in gone for x in I[t:t + 3]]))
beads = lambda size, head, lo, hi: size < 300 and head and hi < 2.2  # 목에 건 염주 알 열
beard = lambda size, head, lo, hi: size >= 60 and lo < 2.45 and hi < 2.75  # 턱과 구레나룻(눈썹, 코, 머리카락은 남긴다)
d['trim'] = {'MonkB': trim('Monk', 'B', beads, 10), 'MonkH': trim('Monk', 'H', beard, 28), 'WizardH': trim('Wizard', 'H', beard, 18)}  # 새 사람의 수도승 옷, 새 사람의 수염(꾸러미의 F로 바꾼다)
rgb = [tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) for h in PAL]
rows = [[c for x in range(len(PAL) * CELL) for c in rgb[x // CELL]] for _ in range(CELL // 2)]
d['tex']['kit'] = 'data:image/png;base64,' + base64.b64encode(png(rows, len(PAL) * CELL, CELL // 2)).decode()
open(OUT, 'w', encoding='utf8', newline='\n').write(json.dumps(d, separators=(',', ':')))
print('## kits', {k: {t: len(v) for t, v in p.items()} for k, p in KITS.items()})
