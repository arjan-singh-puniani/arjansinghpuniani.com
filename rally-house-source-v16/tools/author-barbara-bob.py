"""Author Barbara's chin-length strand cards on the existing athlete head/atlas."""
import hashlib, json, math, struct
from pathlib import Path

root = Path(__file__).resolve().parents[1] / 'assets/characters/taylor'
source = (root / 'taylor.glb').read_bytes()
length = struct.unpack_from('<I', source, 12)[0]
original = json.loads(source[20:20 + length])
binary = source[28 + length:]
meta = json.loads((root / 'provenance.json').read_text())
assert hashlib.sha256(source).hexdigest() == meta['sha256']
inverse = original['accessors'][original['skins'][0]['inverseBindMatrices']]
view = original['bufferViews'][inverse['bufferView']]
bind = binary[view.get('byteOffset', 0):view.get('byteOffset', 0) + view['byteLength']]
doc = {'asset': {'version': '2.0', 'generator': 'Rally House / Barbara bob'},
       'nodes': original['nodes'][:19], 'accessors': [], 'bufferViews': [],
       'images': [{'uri': 'hair.webp'}], 'textures': [{'source': 0}],
       'materials': [{'name': 'hair', 'alphaMode': 'MASK', 'alphaCutoff': .35,
                      'doubleSided': True, 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}}}]}
data = bytearray()

def accessor(values, kind, width, component=5126):
    data.extend(bytes(-len(data) % 4))
    offset = len(data)
    flat = [x for row in values for x in row]
    data.extend(struct.pack('<' + ('f' if component == 5126 else 'H') * len(flat), *flat))
    doc['bufferViews'].append({'buffer': 0, 'byteOffset': offset, 'byteLength': len(data) - offset})
    doc['accessors'].append({'bufferView': len(doc['bufferViews']) - 1, 'componentType': component,
                             'count': len(values), 'type': kind})
    if kind == 'VEC3':
        bounds = [op(row[i] for row in values) for op in [min, max] for i in range(3)]
        bounds = struct.unpack('<6f', struct.pack('<6f', *bounds))
        doc['accessors'][-1].update(min=bounds[:3], max=bounds[3:])
    assert all(math.isfinite(x) for x in flat) and all(len(row) == width for row in values)
    return len(doc['accessors']) - 1

ibm = accessor([struct.unpack_from('<16f', bind, i * 64) for i in range(19)], 'MAT4', 16)
doc['skins'] = [{'joints': list(range(19)), 'inverseBindMatrices': ibm}]
positions, coords, indices = [], [], []
# Two offset layers retain a quiet parting, individual locks and a feathered hem.
# shortcut: head-bound salon cut; add secondary motion only if gameplay exposes its absence.
for layer in range(2):
    for guide in range(32):
        theta = .55 + (math.tau - 1.10) * (guide + .38 * layer) / 31
        phase = guide * 2.39996 + layer
        hem = 2.075 + .012 * math.sin(phase) + .009 * math.cos(theta)
        start = len(positions)
        for row in range(19):
            t = row / 18
            phi = min(1, t / .62) * 1.49
            radius = math.sin(phi) * (1 + layer * .035 + .025 * math.sin(phase + t * 5))
            fall = max(0, (t - .62) / .38)
            y = 2.245 + .186 * math.cos(phi) - fall * (2.26 - hem)
            # The last third turns gently under rather than ending as a cylindrical helmet.
            curl = 1 - .075 * fall * fall
            # Front locks sweep outside the eye/cheek instead of cutting through the face.
            sweep = .055 * math.exp(-(min(theta, math.tau - theta) / .95) ** 2)
            x = .153 * radius * math.sin(theta) * curl + math.copysign(sweep * min(1, t / .55), math.sin(theta))
            z = .034 + .153 * radius * math.cos(theta) * curl
            width = (.026 + .012 * math.sin(math.pi * t)) * (.45 + .55 * min(1, t / .18))
            width *= 1 - .25 * fall
            for edge in [-1, 1]:
                positions.append([x + edge * width * math.cos(theta), y + .002 * layer,
                                  z - edge * width * math.sin(theta)])
                coords.append([.071 + .006 * math.sin(phase) + edge * .067, .025 + .59 * t])
        for row in range(18):
            a = start + row * 2
            indices.extend([[a, a + 2, a + 1], [a + 1, a + 2, a + 3]])
assert len(positions) < 10000 and min(p[1] for p in positions) > 2.04
normals = [[0, 0, 0] for _ in positions]
for tri in indices:
    a, b, c = [positions[i] for i in tri]
    u, v = [[p[k] - a[k] for k in range(3)] for p in [b, c]]
    n = [u[1]*v[2]-u[2]*v[1], u[2]*v[0]-u[0]*v[2], u[0]*v[1]-u[1]*v[0]]
    assert math.hypot(*n) > 1e-10, 'A ribbon folded into a degenerate triangle'
    for i in tri:
        normals[i] = [normals[i][k] + n[k] for k in range(3)]
normals = [[x / math.hypot(*n) for x in n] for n in normals]
attrs = {'POSITION': accessor(positions, 'VEC3', 3), 'NORMAL': accessor(normals, 'VEC3', 3),
         'TEXCOORD_0': accessor(coords, 'VEC2', 2),
         'JOINTS_0': accessor([[4, 0, 0, 0]] * len(positions), 'VEC4', 4, 5123),
         'WEIGHTS_0': accessor([[1, 0, 0, 0]] * len(positions), 'VEC4', 4)}
triangles = accessor([[i] for tri in indices for i in tri], 'SCALAR', 1, 5123)
doc['meshes'] = [{'name': 'barbara-bob', 'primitives': [{'attributes': attrs, 'indices': triangles, 'material': 0}]}]
doc['nodes'].append({'mesh': 0, 'skin': 0})
doc.update(scenes=[{'nodes': list(range(20))}], scene=0, buffers=[{'byteLength': len(data)}])
data.extend(bytes(-len(data) % 4))
encoded = json.dumps(doc, separators=(',', ':')).encode()
encoded += b' ' * (-len(encoded) % 4)
glb = struct.pack('<III', 0x46546c67, 2, 28 + len(encoded) + len(data))
glb += struct.pack('<II', len(encoded), 0x4e4f534a) + encoded
glb += struct.pack('<II', len(data), 0x004e4942) + data
(root / 'barbara-bob.glb').write_bytes(glb)
provenance = {k: meta[k] for k in ['author', 'source', 'license', 'boneMap']}
provenance.update(author=meta['author'] + '; Rally House authored Barbara bob',
                  sha256=hashlib.sha256(glb).hexdigest(), rigSha256=meta['sha256'],
                  authoringScriptSha256=hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
                  triangles=len(indices), adaptation='Chin-length card guides; existing licensed strand atlas and exact athlete bind.')
(root / 'barbara-bob.json').write_text(json.dumps(provenance, indent=2) + '\n')
print(json.dumps({'vertices': len(positions), 'triangles': len(indices), 'bytes': len(glb)}))
