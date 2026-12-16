# Animated Monster Pack(Quaternius, CC0)의 Blend를 GLB로 바꾼다. 뼈와 동작이 그대로 들어간다
# blender -b --factory-startup -Y -P monsters.py -- <Blend 폴더> <출력 폴더>
import bpy, sys
SRC, OUT = sys.argv[sys.argv.index('--') + 1:]
for n in ('Slime', 'Bat', 'Skeleton', 'Dragon'):
    bpy.ops.wm.open_mainfile(filepath=f'{SRC}/{n}.blend', use_scripts=False)
    # 동작을 몸통 뼈대의 NLA 트랙으로 하나씩 올려야 빠짐없이 나간다(박쥐와 용은 눈 뼈대가 따로 있다)
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE' and not o.name.startswith('Eye'))
    arm.animation_data_create()
    for t in list(arm.animation_data.nla_tracks): arm.animation_data.nla_tracks.remove(t)
    arm.animation_data.action = None
    for a in bpy.data.actions:
        t = arm.animation_data.nla_tracks.new(); t.name = a.name.split('_', 1)[1]
        st = t.strips.new(a.name, 0, a)
        if a.slots: st.action_slot = a.slots[0]
    # 눈은 머리뼈에 붙인다. 눈 뼈대를 따로 두면 몸이 움직일 때 눈만 남는다
    for o in [o for o in bpy.data.objects if o.name == 'Eyes']:
        head = next(b.name for b in arm.data.bones if b.name.startswith('Head'))
        m = o.matrix_world.copy(); o.parent = None; o.matrix_world = m; o.modifiers.clear(); o.vertex_groups.clear()
        o.vertex_groups.new(name=head).add(range(len(o.data.vertices)), 1, 'REPLACE')
        o.parent = arm; o.matrix_world = m; o.modifiers.new('Armature', 'ARMATURE').object = arm
    for o in [o for o in bpy.data.objects if o.name.startswith('EyeArmature')]: bpy.data.objects.remove(o)
    # 옛 재질은 색이 노드에 없어서 옮겨 적는다
    for m in bpy.data.materials:
        c = list(m.diffuse_color); m.use_nodes = True; m.use_backface_culling = False
        t = m.node_tree; t.nodes.clear(); b = t.nodes.new('ShaderNodeBsdfPrincipled'); b.inputs['Base Color'].default_value = c; b.inputs['Roughness'].default_value = 1
        t.links.new(b.outputs[0], t.nodes.new('ShaderNodeOutputMaterial').inputs[0])
        print('MAT', n, m.name, [round(x, 2) for x in c])
    bpy.ops.object.select_all(action='DESELECT')
    for o in bpy.data.objects:
        if o.type in ('MESH', 'ARMATURE') and o.name in bpy.context.view_layer.objects: o.hide_set(False); o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=f'{OUT}/{n.lower()}.glb', export_format='GLB', use_selection=True, export_animations=True, export_animation_mode='NLA_TRACKS')
