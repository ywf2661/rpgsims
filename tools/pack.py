# 캐릭터 JSON + Fantasy Props MegaKit 가구 + 그림을 public/models.json 하나로 묶는다
# python -I pack.py <chars.json> <RPG Textures 폴더> <MegaKit 폴더> <출력 models.json>
# 사람만 바꿀 때는 MegaKit 폴더 대신 지금의 models.json을 주면 가구와 그 그림을 그대로 옮긴다
# 마을 건물(Medieval Village MegaKit)만 따로 묶을 때: python -I pack.py village <MegaKit 폴더> <출력 village.json>
import sys, json, base64, io, os, struct, array, glob, colorsys
from PIL import Image, ImageDraw
VILLAGE = sys.argv[1] == 'village'
if VILLAGE: KIT, OUT = sys.argv[2:]
else: CH, TX, KIT, OUT = sys.argv[1:]
b64 = lambda a: base64.b64encode(a.tobytes()).decode()
def img(p, n, q=82):
    im = Image.open(p).convert('RGB').resize((n, n), Image.LANCZOS); f = io.BytesIO(); im.save(f, 'JPEG', quality=q); return 'data:image/jpeg;base64,' + base64.b64encode(f.getvalue()).decode()
arr = lambda t, v: array.array(t, v)
if VILLAGE: out = {'tex': {}, 'props': {}}
else:
    d = json.load(open(CH)); out = {'bones': d['bones'], 'fps': d['fps'], 'clips': {}, 'chars': {}, 'tex': {}, 'props': {}, 'heads': d['heads'], 'grip': d['grip'], 'hairLum': {}}
    for k, (n, c) in d['clips'].items(): out['clips'][k] = [n, {b: [b64(arr('h', [round(x * 8000) for t in T for x in t])), b64(arr('h', [round(x * 32000) for q in Q for x in q]))] for b, (T, Q) in c.items()}]
    for n, parts in d['chars'].items():
        out['chars'][n] = {}
        for tag in 'BHWS':
            P, N, U, J, W, I = [], [], [], [], [], []
            for p in parts:
                if p[1] != tag: continue
                base = len(P) // 3; P += [round(x * 8000) for x in p[2]]; N += [round(x * 127) for x in p[3]]; U += [round(x * 4096) for x in p[4]]; J += p[5]; W += [round(x * 255) for x in p[6]]; I += [i + base for i in p[7]]
            if I: out['chars'][n][tag] = [b64(arr('h', P)), b64(arr('b', N)), b64(arr('h', U)), b64(arr('B', J)), b64(arr('B', W)), b64(arr('H', I))]
        out['tex'][n] = img(f'{TX}/{n}_Texture.png', 512)
        # 머리 덮기 표시: 민머리에 칠해진 머리카락을 피부색으로 덮을 자리(흰색)
        M = 256; mask = Image.new('L', (M, M), 0); g = ImageDraw.Draw(mask)
        for t in d['headuv'][n]: g.polygon([(u * M, (1 - v) * M) for u, v in t], fill=255)
        f = io.BytesIO(); mask.save(f, 'PNG', optimize=True); out['tex'][n + 'M'] = 'data:image/png;base64,' + base64.b64encode(f.getvalue()).decode()
        # 손 표시: 수도사의 장갑 색을 바꿀 자리(흰색)
        mask = Image.new('L', (M, M), 0); g = ImageDraw.Draw(mask)
        for t in d['handuv'][n]: g.polygon([(u * M, (1 - v) * M) for u, v in t], fill=255)
        f = io.BytesIO(); mask.save(f, 'PNG', optimize=True); out['tex'][n + 'G'] = 'data:image/png;base64,' + base64.b64encode(f.getvalue()).decode()
        # 머리 부품에서 살색이 아닌 화소의 평균 밝기(HSL의 L). 머리색을 칠할 때 밝기를 맞춘다
        hm = Image.new('L', (M, M), 0); g = ImageDraw.Draw(hm)
        for t in d['hairuv'][n]: g.polygon([(u * M, (1 - v) * M) for u, v in t], fill=255)
        tx = Image.open(f'{TX}/{n}_Texture.png').convert('RGB').resize((M, M)); L = []
        for (rr, gg, bb), on in zip(tx.getdata(), hm.getdata()):
            if not on: continue
            h, l, s_ = colorsys.rgb_to_hls(rr / 255, gg / 255, bb / 255)
            if not (0.02 < h < (0.093 if n == 'Monk' else 0.11) and 0.2 < s_ < 0.7 and l > (0.2 if n == 'Monk' else 0.38)): L.append(l)
        out['hairLum'][n] = round(sum(L) / len(L), 3)
        w = {'Warrior': 'Sword', 'Wizard': 'Staff', 'Ranger': 'Bow', 'Rogue': 'Dagger', 'Cleric': 'Staff'}.get(n)
        if w: out['tex'][n + 'W'] = img(f'{TX}/{n}_{w}_Texture.png', 128)
    if KIT.endswith('.json'):
        old = json.load(open(KIT)); out['props'] = old['props']
        for t in ('Cloth', 'Furniture', 'Metal', 'Props'): out['tex'][t] = old['tex'][t]
    else:
        for t in ('Cloth', 'Furniture', 'Metal', 'Props'): out['tex'][t] = img(f'{KIT}/Textures/T_Trim_{t}_BaseColor.png', 512)
want = 'Table_Large Chair_1 Stool Bench Bed_Twin1 Bed_Twin2 Cabinet Cauldron Barrel Barrel_Holder Barrel_Apples Workbench Dummy WeaponStand Chest_Wood CandleStick_Triple CandleStick Mug Table_Plate Banner_1 Banner_2 Shelf_Small_Bottles Book_Stack_1 Potion_1 Potion_2 Potion_4 Bottle_1 Pot_1 Crate_Wooden Vase_4 Lantern_Wall Peg_Rack Shield_Wooden Scroll_1 Chalice FarmCrate_Carrot Bookcase_2'.split()
if VILLAGE:
    want = 'Wall_Plaster_Straight Wall_Plaster_WoodGrid Wall_Plaster_Window_Wide_Flat Wall_UnevenBrick_Straight Wall_UnevenBrick_Window_Wide_Flat Corner_ExteriorWide_Wood DoorFrame_Flat_WoodDark Door_1_Flat WindowShutters_Wide_Flat_Open Window_Wide_Flat1 Roof_RoundTiles_4x4 Roof_RoundTiles_4x6 Roof_Front_Brick4 Prop_Chimney2 Prop_Crate Prop_Wagon Prop_WoodenFence_Extension1 Prop_WoodenFence_Single'.split()
    # 내 집 단계마다 다른 모양: 둥근 문과 창, 닫힌 덧문, 2층 돌출, 발코니, 다락 창, 널빤지 지붕, 계단(4m를 넘는 조각은 못 묶는다)
    want += 'Wall_Plaster_Door_Round Wall_UnevenBrick_Door_Round Door_1_Round Wall_Plaster_Window_Wide_Round Wall_UnevenBrick_Window_Wide_Round Window_Wide_Round1 WindowShutters_Wide_Flat_Closed Overhang_Plaster_Long Overhang_Plaster_Short Overhang_Plaster_Corner Balcony_Simple_Straight Balcony_Cross_Straight Roof_Dormer_RoundTile Roof_Wooden_2x1 Roof_Wooden_2x1_Middle Prop_Chimney Prop_Support Stairs_Exterior_Straight Corner_ExteriorWide_Brick Prop_ExteriorBorder_Straight1 Floor_WoodDark'.split()
    for t in ('Plaster', 'WoodTrim', 'RockTrim', 'UnevenBrick', 'Brick', 'RoundTiles'): out['tex'][t] = img(f'{KIT}/Textures/T_{t}_BaseColor.png', 512)
F = {p.replace('\\', '/').split('/')[-1][:-5]: p for p in glob.glob(glob.escape(KIT) + '/**/*.gltf', recursive=True)}
if not VILLAGE and KIT.endswith('.json'): want = []
CT = {5126: ('f', 4), 5123: ('H', 2), 5125: ('I', 4), 5121: ('B', 1)}; CN = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
for n in want:
    j = json.load(open(F[n])); buf = open(os.path.join(os.path.dirname(F[n]), j['buffers'][0]['uri']), 'rb').read()
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t, s = CT[a['componentType']]; c = CN[a['type']]; st = v.get('byteStride', c * s); o = v.get('byteOffset', 0) + a.get('byteOffset', 0); r = []
        for k in range(a['count']): r += struct.unpack_from('<%d%s' % (c, t), buf, o + k * st)
        return r, (255 if t == 'B' else 65535 if t == 'H' else 1)
    G = {}
    def walk(i, off):
        nd = j['nodes'][i]; t = nd.get('translation', [0, 0, 0]); off = [a + b for a, b in zip(off, t)]
        for p in j['meshes'][nd['mesh']]['primitives'] if 'mesh' in nd else []:
            m = j['materials'][p['material']]; bt = m['pbrMetallicRoughness'].get('baseColorTexture'); uri = j['images'][j['textures'][bt['index']]['source']]['uri'] if bt else ''; tex = uri.split('T_Trim_')[1].split('_')[0] if 'T_Trim_' in uri else uri.split('_')[1] if VILLAGE and uri else '' if VILLAGE else 'Props'
            if not tex: continue  # 창유리는 화면에서 따로 그린다
            P, N, U, C, I = G.setdefault(tex, ([], [], [], [], [])); A = p['attributes']; base = len(P) // 3; ps = acc(A['POSITION'])[0]
            P += [round((x + off[k % 3]) * 8000) for k, x in enumerate(ps)]; N += [round(x * 127) for x in acc(A['NORMAL'])[0]]; U += [max(-32767, min(32767, round(x * 2048))) for x in acc(A['TEXCOORD_0'])[0]]
            cnt = len(ps) // 3
            if 'Vertex' in m['name'] and 'COLOR_0' in A: c, q = acc(A['COLOR_0']); w = len(c) // cnt; C += [round((min(1, c[k * w + e] / q)) ** (1 / 2.2) * 255) for k in range(cnt) for e in range(3)]
            else: C += [255] * (cnt * 3)
            I += [x + base for x in acc(p['indices'])[0]]
        for c in nd.get('children', []): walk(c, off)
    for i in j['scenes'][0]['nodes']: walk(i, [0, 0, 0])
    out['props'][n] = {t: [b64(arr('h', g[0])), b64(arr('b', [max(-127, min(127, x)) for x in g[1]])), b64(arr('h', g[2])), b64(arr('B', g[3])) if min(g[3]) < 255 else 0, b64(arr('H', g[4]))] for t, g in G.items()}
open(OUT, 'w', encoding='utf8', newline='\n').write(json.dumps(out, separators=(',', ':')))
print(round(os.path.getsize(OUT) / 1e6, 2), 'MB', {k: round(len(json.dumps(v)) / 1024) for k, v in out.items() if not isinstance(v, int)})
