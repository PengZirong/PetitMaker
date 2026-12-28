"""Rebuild the two-stone HQ study from a local CC0 Poly Haven glTF.
Run in a fresh Blender 4.3.2 background process, from the repository root.
See the source and command in src/view/map3d/assets/library/README.md.
"""
import bpy, bmesh, math, os, sys, json, tempfile
from pathlib import Path
from mathutils import Vector
source = Path(sys.argv[sys.argv.index('--') + 1]).resolve()
assert bpy.app.background and source.name == 'rock_moss_set_01_1k.gltf'
source_data = json.loads(source.read_text())
source_data['materials'] = [{'name': 'mat'}]
for field in ('images', 'textures', 'samplers'):
    source_data.pop(field, None)
bpy.ops.wm.read_factory_settings(use_empty=True)
with tempfile.TemporaryDirectory() as tmp:
    model = Path(tmp) / 'rock_moss_set_01.gltf'
    model.write_text(json.dumps(source_data))
    name = 'rock_moss_set_01.bin'
    (Path(tmp) / name).write_bytes((source.parent / name).read_bytes())
    bpy.ops.import_scene.gltf(filepath=str(model))
objs = sorted(bpy.context.scene.objects, key=lambda a: a.name)
bpy.ops.object.select_all(action='DESELECT')
stones = []
for index, dims, loc, n in [(2, (0.73, 0.756, 0.65), (0.143, -0.029, 0), 209), (1, (0.48, 0.54, 0.385), (-0.261, 0.078, 0.001), 137)]:
    o = objs[index]
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    o.location = (0, 0, 0)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=0.0001)
    bm.to_mesh(o.data)
    bm.free()
    # Close holes before simplification, including the buried underside.
    o.data.remesh_voxel_size = max(o.dimensions) * 0.047
    bpy.ops.object.voxel_remesh()
    mod = o.modifiers.new('Round edges', 'SMOOTH')
    mod.factor = 0.77
    mod.iterations = 5
    bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.quads_convert_to_tris()
    bpy.ops.object.mode_set(mode='OBJECT')
    mod = o.modifiers.new('reduce', 'DECIMATE')
    mod.ratio = n / len(o.data.polygons)
    bpy.ops.object.modifier_apply(modifier=mod.name)
    m = o.data
    m.materials.clear()
    for layer in list(m.uv_layers):
        m.uv_layers.remove(layer)
    low = Vector((min((v.co[i] for v in m.vertices)) for i in range(3)))
    size = Vector((max((v.co[i] for v in m.vertices)) - low[i] for i in range(3)))
    attr = m.color_attributes.new('Color', 'BYTE_COLOR', 'POINT')

    def mix(a, b, t):
        return Vector(a).lerp(Vector(b), max(0.0, min(1.0, t)))
    for v in m.vertices:
        x, y, h = [(v.co[i] - low[i]) / size[i] for i in range(3)]
        # Compress the cap and flatten the contact patch.
        crown = min(1.0, max(0.03, 1.0 - 1.93 * ((x - 0.5) ** 2 + (y - 0.5) ** 2)))
        h = max(0.0, h - 0.105)
        h = 0.75 * h + 0.25 * crown if h > 0.47 else h * (0.75 + 0.25 * crown / 0.47)
        v.co = Vector(((x - 0.5) * dims[0], (y - 0.5) * dims[1], h * dims[2])) + Vector(loc)
        wet = mix((0.133, 0.086, 0.063), (0.735, 0.527, 0.403), min(1, h * 1.61))
        moss = mix((0.146, 0.228, 0.051), (0.442, 0.61, 0.101), h * h)
        color = mix(wet, moss, (h - 0.462 + 0.083 * math.sin(9 * x + 2 * y) + 0.066 * math.cos(11 * y) + 0.043 * math.sin(21 * y + 27 * x)) * 11)
        attr.data[v.index].color = (*color, 1.0)
    for poly in m.polygons:
        poly.use_smooth = True
    m.update()
    o.select_set(False)
    stones.append(o)
for o in stones:
    o.select_set(True)
bpy.ops.object.join()
mat = bpy.data.materials.new(name='Matte')
mat.roughness = 0.86
mat.use_nodes = True
node = mat.node_tree.nodes.new('ShaderNodeVertexColor')
node.layer_name = 'Color'
mat.node_tree.links.new(node.outputs['Color'], mat.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
o.data.materials.append(mat)
o.name = 'garden stones'
o.data.name = o.name
bpy.ops.export_scene.gltf(filepath=os.path.abspath('src/view/map3d/assets/library/decoration-stone-garden-mossy-rock.glb'), export_format='GLB', use_selection=True, export_normals=True, export_texcoords=False, export_animations=False, export_yup=True, export_vertex_color='ACTIVE')
print(len(o.data.polygons), len(o.data.vertices))
