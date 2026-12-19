"""Edit the existing Eala mesh and expression keys in Blender, retaining GLB indices and rig."""
import bpy, hashlib, json, struct, sys
from pathlib import Path
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

root = Path(sys.argv[sys.argv.index('--') + 1]).resolve()
features = json.loads(Path(__file__).with_name('eala-head-sculpt.json').read_text())['features']
mouth_y = features['61'][1]
upper_lip_y = features['13'][1]
head_y = json.loads((root / 'provenance.json').read_text())['bind']['head'][1] + .025
path = root / 'eala-head.glb'
blob = bytearray(path.read_bytes())
length = struct.unpack_from('<I', blob, 12)[0]
doc = json.loads(blob[20:20 + length])
binary_start = 28 + length

def read(index):
    a = doc['accessors'][index]
    v = doc['bufferViews'][a['bufferView']]
    width = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
    dtype = {5126: '<f4', 5123: '<u2', 5125: '<u4'}[a['componentType']]
    assert not v.get('byteStride')
    return np.frombuffer(blob, dtype=dtype, count=a['count'] * width,
                         offset=binary_start + v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, width)

def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)

def normals(points, faces):
    _, weld = np.unique(np.round(points, 6), axis=0, return_inverse=True)
    summed = np.zeros((weld.max() + 1, 3))
    tri = points[faces]
    area = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
    for corner in range(3):
        np.add.at(summed, weld[faces[:, corner]], area)
    n = summed[weld]
    n /= np.maximum(np.linalg.norm(n, axis=1)[:, None], 1e-9)
    return n

def expression_normals(base, active, faces, rest_normals):
    # Transfer the local deformation onto the reviewed normals; retessellation alone must not change shading.
    _, weld = np.unique(np.round(base, 6), axis=0, return_inverse=True)
    count = weld.max() + 1
    edges = np.unique(np.sort(np.concatenate([faces[:, [0, 1]], faces[:, [1, 2]], faces[:, [2, 0]]]), axis=1), axis=0)
    a, b = edges.T
    edge = base[b] - base[a]
    delta = (active[b] - base[b]) - (active[a] - base[a])
    weight = 1 / np.maximum(np.einsum('ij,ij->i', edge, edge), 1e-10)
    c = np.zeros((count, 3, 3)); d = np.zeros_like(c)
    gram = np.einsum('ni,nj,n->nij', edge, edge, weight)
    change = np.einsum('ni,nj,n->nij', delta, edge, weight)
    for ids in [weld[a], weld[b]]:
        np.add.at(c, ids, gram); np.add.at(d, ids, change)
    normal = np.zeros((count, 3)); np.add.at(normal, weld, rest_normals)
    normal /= np.maximum(np.linalg.norm(normal, axis=1)[:, None], 1e-8)
    c += np.einsum('ni,nj->nij', normal, normal) + np.eye(3)[None] * 1e-4
    jacobian = np.eye(3)[None] + d @ np.linalg.inv(c)
    inverse = np.linalg.pinv(jacobian)
    posed = np.einsum('nji,nj->ni', inverse[weld], rest_normals)
    posed /= np.maximum(np.linalg.norm(posed, axis=1)[:, None], 1e-8)
    assert np.all(np.isfinite(posed)) and np.min(np.linalg.norm(posed, axis=1)) > .99
    return posed

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
eyes = next(m for m in doc['meshes'] if m['name'] == 'eyes')['primitives'][0]
eye_points = read(eyes['attributes']['POSITION'])
centres = [(eye_points[eye_points[:, 0] * sign > 0].min(0) +
            eye_points[eye_points[:, 0] * sign > 0].max(0)) / 2 for sign in [-1, 1]]
report = []
lashes = []
for source in doc['meshes']:
    primitive = source['primitives'][0]
    attrs = primitive['attributes']
    original = read(attrs['POSITION']).copy()
    faces = read(primitive['indices']).reshape(-1, 3) if 'indices' in primitive else np.arange(len(original)).reshape(-1, 3)
    mesh = bpy.data.meshes.new(source['name'])
    mesh.from_pydata(original.tolist(), [], faces.tolist())
    mesh.update()
    mesh.use_auto_smooth = True
    obj = bpy.data.objects.new(source['name'], mesh)
    bpy.context.collection.objects.link(obj)
    for poly in mesh.polygons:
        poly.use_smooth = True
    if 'TEXCOORD_0' in attrs:
        uv = read(attrs['TEXCOORD_0'])
        layer = mesh.uv_layers.new(name='UVMap')
        for loop in mesh.loops:
            layer.data[loop.index].uv = (float(uv[loop.vertex_index, 0]), 1 - float(uv[loop.vertex_index, 1]))
    basis = obj.shape_key_add(name='Basis')
    names = source.get('extras', {}).get('targetNames', [])
    targets = primitive.get('targets', [])
    channels = [original + read(t['POSITION']).copy() for t in targets]
    if source['name'] == 'skin':
        head = np.any((read(attrs['JOINTS_0']) == 4) & (read(attrs['WEIGHTS_0']) > .99), axis=1)
        front = smooth(.10, .17, original[:, 2]) * head
        blink = read(targets[2]['POSITION']).copy()

        edited = original.copy()
        # A restrained authored smile preserves the likeness without an independent jaw-opening boost.
        channels[0] = channels[0] + blink * .08
        # Bind a fine lash rim to the moving upper-lid vertices, including the closed shape.
        lid_surfaces = [BVHTree.FromPolygons(points.tolist(), faces.tolist(), all_triangles=True) for points in [edited, *channels]]
        for eye in centres:
            ids = np.flatnonzero(head & (np.abs(original[:, 0] - eye[0]) < .018) &
                                 (original[:, 1] > eye[1] - .002) & (original[:, 1] < eye[1] + .018) &
                                 (original[:, 2] > .18) & (blink[:, 1] < -.002))
            edge = []
            for x in np.linspace(eye[0] - .016, eye[0] + .016, 15):
                near = ids[np.abs(original[ids, 0] - x) < .003]
                if len(near):
                    at = near[np.argmin(original[near, 1])]
                    if not edge or at != edge[-1]:
                        edge.append(int(at))
            assert len(edge) >= 6, 'Missing upper-lid contour'
            curve = [edited[edge], *[points[edge] for points in channels]]
            triangles = np.array([[i * 2, (i + 1) * 2, i * 2 + 1, i * 2 + 1, (i + 1) * 2, (i + 1) * 2 + 1] for i in range(len(edge) - 1)]).reshape(-1)
            strips = []
            for points, surface in zip(curve, lid_surfaces):
                ribbon = np.repeat(points, 2, axis=0)
                ribbon[1::2, 1] += .0013
                # The source rim has inner and outer layers; anchor to the visible surface.
                for point in ribbon:
                    hit, normal, _, _ = surface.ray_cast(Vector((float(point[0]), float(point[1]), .4)), Vector((0, 0, -1)))
                    assert hit is not None, 'Eyelid rim left the facial surface'
                    point[2] = hit.z + .0008
                strips.append(ribbon[triangles])
            lashes.append(strips)
        distance = np.linalg.norm(edited - original, axis=1)
        assert distance.max() < .026 and np.all(distance[~head] == 0)
        before = original[faces]; after = edited[faces]
        a = np.cross(before[:, 1] - before[:, 0], before[:, 2] - before[:, 0])
        b = np.cross(after[:, 1] - after[:, 0], after[:, 2] - after[:, 0])
        valid = np.linalg.norm(a, axis=1) > 1e-9
        assert np.all(np.einsum('ij,ij->i', a[valid], b[valid]) > 0), 'Sculpt inverted a source triangle'
        report.append({'part': source['name'], 'moved': int(np.sum(distance > 1e-6)), 'maximum': float(distance.max())})
    elif source['name'].startswith('visor'):
        if source['name'] == 'visorBand':
            points, polygons = [], []
            for name in ['skin', 'hair']:
                surface = bpy.data.objects[name].data
                start = len(points)
                points.extend([v.co[:] for v in surface.shape_keys.key_blocks['Basis'].data])
                polygons.extend([[start + i for i in p.vertices] for p in surface.polygons])
            visor_surface = BVHTree.FromPolygons(points, polygons, all_triangles=True)
        edited = original.copy()
        for i, point in enumerate(original):
            centre = Vector((0, float(point[1]), .07464))
            radial = Vector(point) - centre
            direction = radial.normalized()
            if direction.z <= .15:
                continue
            radius = np.hypot(radial.x / .110, radial.z / .135)
            inner = centre + radial / radius if source['name'] == 'visorBrim' else Vector(point)
            hit = visor_surface.ray_cast(centre + direction * .5, -direction)[0]
            assert hit is not None, 'Visor lost its head contact surface'
            edited[i] += np.array(hit + direction * .006 - inner) * smooth(.15, .5, direction.z)
            if source['name'] == 'visorBrim':
                reach = min(1, max(0, (radius - 1) / (.10 / .135)))
                edited[i] += np.array(direction) * (.025 * reach)
                # A curved bill and substantial band, rather than a flat floating strip.
                edited[i, 1] -= .012 * reach ** 2 + .012 * (abs(point[0]) / .135) ** 2 * reach
            elif direction.z > .5:
                assert abs((Vector(edited[i]) - hit).dot(direction) - .006) < .0001, 'The front band must hug the head'
            if source['name'] == 'visorBand':
                angle = np.arctan2(point[0], point[2] - .07464)
                bottom = head_y + .047 + .051 * (1 + np.cos(angle)) * .5
                edited[i, 1] += .018 * np.clip((point[1] - bottom) / .032, 0, 1) * smooth(.15, .65, direction.z)
        assert np.linalg.norm(edited - original, axis=1).max() < .06
        read(attrs['POSITION'])[:] = edited
        computed = normals(edited, faces)
        assert np.all(np.isfinite(computed)) and np.min(np.linalg.norm(computed, axis=1)) > .99
        read(attrs['NORMAL'])[:] = computed
        mesh.normals_split_custom_set_from_vertices(computed.tolist())
    else:
        edited = original
    basis.data.foreach_set('co', edited.astype('f').reshape(-1))
    for name, points in zip(names, channels):
        key = obj.shape_key_add(name=name)
        key.data.foreach_set('co', points.astype('f').reshape(-1))
    if source['name'] == 'skin':
        original_normal = read(attrs['NORMAL']).copy()
        changed = head & (original[:, 2] > .04) & (original[:, 1] > 2.10)
        n = original_normal.copy()
        computed = normals(edited, faces)
        computed[np.einsum('ij,ij->i', computed, original_normal) < 0] *= -1
        # The neutral surface uses the protected checkpoint normals, including the lip patch.
        n = original_normal.copy()
        assert np.all(np.isfinite(n)) and np.min(np.linalg.norm(n, axis=1)) > .99
        read(attrs['POSITION'])[:] = edited
        read(attrs['NORMAL'])[:] = n
        for target, points in zip(targets, channels):
            nn = expression_normals(edited, points, faces, n)
            read(target['POSITION'])[:] = points - edited
            read(target['NORMAL'])[:] = nn - n
        mesh.normals_split_custom_set_from_vertices(n.tolist())
    material = bpy.data.materials.new(source['name'])
    material.use_nodes = True
    shader = material.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Roughness'].default_value = .58
    texture = root / ('eala-skin.webp' if source['name'] in ['skin', 'eyes'] else 'hair.webp')
    if source['name'] in ['skin', 'eyes', 'hair']:
        node = material.node_tree.nodes.new('ShaderNodeTexImage')
        node.image = bpy.data.images.load(str(texture), check_existing=True)
        material.node_tree.links.new(node.outputs['Color'], shader.inputs['Base Color'])
    mesh.materials.append(material)
    obj['game_asset'] = 'Same vertex indices, rig weights and five expression channels as Rally House.'

# Add the authored rims to the existing hair primitive.
hair = next(m for m in doc['meshes'] if m['name'] == 'hair')['primitives'][0]
hair_ids = read(hair['indices']).reshape(-1)
lash_positions = np.concatenate([strip[0] for strip in lashes])
lash_count = len(lash_positions)
lash_mesh = bpy.data.meshes.new('Upper lid rims')
lash_mesh.from_pydata(lash_positions.tolist(), [], np.arange(lash_count).reshape(-1, 3).tolist())
lash_object = bpy.data.objects.new('Upper lid rims', lash_mesh)
bpy.context.collection.objects.link(lash_object)
lash_object.shape_key_add(name='Basis')
for i, name in enumerate(['smile', 'mouthOpen', 'blink', 'browRaise', 'grip']):
    key = lash_object.shape_key_add(name=name)
    key.data.foreach_set('co', np.concatenate([strip[i + 1] for strip in lashes]).astype('f').reshape(-1))
lash_material = bpy.data.materials.new('Lash rim')
lash_material.diffuse_color = (.015, .012, .010, 1)
lash_mesh.materials.append(lash_material)
payload = bytearray(blob[binary_start:])
def append(values, kind, component=5126):
    values = np.asarray(values, dtype='<u2' if component == 5123 else '<f4')
    payload.extend(bytes((-len(payload)) % 4))
    offset = len(payload)
    payload.extend(values.tobytes())
    doc['bufferViews'].append({'buffer': 0, 'byteOffset': offset, 'byteLength': values.nbytes})
    a = {'bufferView': len(doc['bufferViews']) - 1, 'componentType': component, 'count': len(values), 'type': kind}
    if kind == 'VEC3':
        a.update(min=values.min(0).tolist(), max=values.max(0).tolist())
    doc['accessors'].append(a)
    return len(doc['accessors']) - 1

# Upper crowns follow the head and fit behind the actual neutral lip surface.
oral_mesh = bpy.data.objects['skin'].data
closed = BVHTree.FromPolygons([v.co[:] for v in oral_mesh.shape_keys.key_blocks['Basis'].data], [p.vertices[:] for p in oral_mesh.polygons], all_triangles=True)
opening = [a.co + (b.co - a.co) * .6 for a, b in zip(oral_mesh.shape_keys.key_blocks['Basis'].data, oral_mesh.shape_keys.key_blocks['mouthOpen'].data)]
smiling = BVHTree.FromPolygons(opening, [p.vertices[:] for p in oral_mesh.polygons], all_triangles=True)
def opening_top(x):
    rows = []
    for y in np.linspace(upper_lip_y - .04, upper_lip_y + .006, 160):
        origin = Vector((x, float(y), .4))
        rest = closed.ray_cast(origin, Vector((0, 0, -1)))[0]
        active = smiling.ray_cast(origin, Vector((0, 0, -1)))[0]
        if rest is not None and active is not None and rest.z - active.z > .008:
            rows.append(float(y))
    return max(rows) if rows else None
central_top = opening_top(0)
assert central_top is not None, 'Smile does not open the mouth cavity'
central_top=max(central_top,upper_lip_y+.004)
crowns = []
for x, width, height in [(-.0285, .005, .007), (-.022, .007, .008),
                         (-.0145, .0075, .009), (-.005, .010, .0095),
                         (.005, .010, .0095), (.0145, .0075, .009),
                         (.022, .007, .008), (.0285, .005, .007)]:
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, central_top - .001 - height / 2, features['13'][2] - .006 - 15 * x * x))
    crown = bpy.context.object
    crown.scale = (width * .96, height, .005)
    crown.rotation_euler.y = float(np.arctan(30 * x))
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bevel = crown.modifiers.new('Rounded enamel', 'BEVEL')
    bevel.width = .0007
    bevel.segments = 2
    bpy.ops.object.modifier_apply(modifier=bevel.name)
    for polygon in crown.data.polygons:
        polygon.use_smooth = True
    crown.data.calc_loop_triangles()
    clearance = 0
    for triangle in crown.data.loop_triangles:
        a, b, c = [crown.matrix_world @ crown.data.vertices[i].co for i in triangle.vertices]
        for u in np.linspace(0, 1, 6):
            for w in np.linspace(0, 1 - u, 6):
                point = a * (1 - u - w) + b * u + c * w
                lip = closed.ray_cast(Vector((point.x, point.y, .4)), Vector((0, 0, -1)))[0]
                assert lip is not None, 'The tooth arch left the closed mouth surface'
                clearance = max(clearance, point.z - lip.z + .002)
    crown.location.z -= clearance
    crowns.append(crown)
bpy.ops.object.select_all(action='DESELECT')
for crown in crowns:
    crown.select_set(True)
bpy.context.view_layer.objects.active = crowns[0]
bpy.ops.object.join()
teeth = bpy.context.object
teeth.name = 'teeth'
teeth.data.calc_loop_triangles()
ids = np.array([t.vertices[:] for t in teeth.data.loop_triangles]).reshape(-1)
tp = np.array([teeth.matrix_world @ v.co for v in teeth.data.vertices], dtype='f')[ids]
tn = np.array([teeth.matrix_world.to_3x3() @ v.normal for v in teeth.data.vertices], dtype='f')[ids]
tn /= np.linalg.norm(tn, axis=1)[:, None]
assert .05 < np.ptp(tp[:, 0]) < .075 and np.ptp(tp[:, 1]) < .012
oral_mesh = bpy.data.objects['skin'].data
closed = BVHTree.FromPolygons([v.co[:] for v in oral_mesh.shape_keys.key_blocks['Basis'].data], [p.vertices[:] for p in oral_mesh.polygons], all_triangles=True)
for point in tp:
    lip = closed.ray_cast(Vector((float(point[0]), float(point[1]), .4)), Vector((0, 0, -1)))[0]
    assert lip is not None and lip.z > point[2] + .0005, f'Dental arch crossed closed lips at {point.tolist()}, surface {lip}'
enamel = bpy.data.materials.new('teeth')
enamel.diffuse_color = (.93, .90, .84, 1)
teeth.data.materials.append(enamel)
doc['materials'].append({'name': 'teeth', 'pbrMetallicRoughness': {'baseColorFactor': [.93, .90, .84, 1], 'metallicFactor': 0, 'roughnessFactor': .4}})
doc['meshes'].append({'name': 'teeth', 'primitives': [{'attributes': {
    'POSITION': append(tp, 'VEC3'), 'NORMAL': append(tn, 'VEC3'),
    'JOINTS_0': append(np.tile([4, 0, 0, 0], (len(tp), 1)), 'VEC4', 5123),
    'WEIGHTS_0': append(np.tile([1, 0, 0, 0], (len(tp), 1)), 'VEC4')},
    'material': len(doc['materials']) - 1}]})
bone_count = len(doc['skins'][0]['joints'])
doc['nodes'] = doc['nodes'][:bone_count] + [{'mesh': i, 'skin': 0} for i in range(len(doc['meshes']))]
doc['scenes'][0]['nodes'] = [0, *range(bone_count, len(doc['nodes']))]
for name, extra, kind, component in [
    ('POSITION', lash_positions, 'VEC3', 5126),
    ('NORMAL', np.tile([0, 0, 1], (lash_count, 1)), 'VEC3', 5126),
    ('TEXCOORD_0', np.tile([.54248046875, .04150390625], (lash_count, 1)), 'VEC2', 5126),
    ('JOINTS_0', np.tile([4, 0, 0, 0], (lash_count, 1)), 'VEC4', 5123),
    ('WEIGHTS_0', np.tile([1, 0, 0, 0], (lash_count, 1)), 'VEC4', 5126)]:
    hair['attributes'][name] = append(np.concatenate([read(hair['attributes'][name])[hair_ids], extra]), kind, component)
for i, target in enumerate(hair['targets']):
    delta = np.concatenate([strip[i + 1] - strip[0] for strip in lashes])
    assert np.linalg.norm(delta, axis=1).max() < .025
    for name, extra in [('POSITION', delta), ('NORMAL', np.zeros_like(delta))]:
        target[name] = append(np.concatenate([read(target[name])[hair_ids], extra]), 'VEC3')
del hair['indices']
doc['buffers'][0]['byteLength'] = len(payload)
header = json.dumps(doc, separators=(',', ':')).encode()
header += b' ' * (-len(header) % 4)
payload.extend(bytes(-len(payload) % 4))
path.write_bytes(struct.pack('<III', 0x46546c67, 2, 28 + len(header) + len(payload)) + struct.pack('<II', len(header), 0x4e4f534a) + header + struct.pack('<II', len(payload), 0x004e4942) + payload)
report.append({'upperLidRimVertices': lash_count})
bpy.context.scene.world.color = (.4, .4, .4)
skin = bpy.data.objects['skin']
bpy.context.view_layer.objects.active = skin
skin.select_set(True)
for area in bpy.context.screen.areas:
    if area.type == 'VIEW_3D':
        area.spaces.active.region_3d.view_location = (0, 2.23, .10)
        area.spaces.active.region_3d.view_distance = .75
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(root.parent.parent.parent / 'tools/athlete-textures/eala-head.blend'))
print('EALA_SCULPT ' + json.dumps(report))
