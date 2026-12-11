import json, struct, numpy as np, sys
src, dst = sys.argv[1], sys.argv[2]
b = open(src, 'rb').read()
jl = struct.unpack('<I', b[12:16])[0]
j = json.loads(b[20:20+jl])
binstart = 20 + jl + 8
binbuf = bytearray(b[binstart:])
prim = j['meshes'][0]['primitives'][0]

def read_acc(i):
    a = j['accessors'][i]; bv = j['bufferViews'][a['bufferView']]
    base = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    n = a['count']
    dt = {5126: '<f4', 5123: '<u2', 5125: '<u4', 5121: '<u1'}[a['componentType']]
    nc = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
    cs = np.dtype(dt).itemsize
    stride = bv.get('byteStride', cs * nc)
    raw = np.frombuffer(bytes(binbuf), dtype=np.uint8)
    idx = base + np.arange(n)[:, None] * stride + np.arange(nc * cs)[None, :]
    return raw[idx].view(dt).reshape(n, nc)

P = read_acc(prim['attributes']['POSITION']).astype(np.float64)
I = read_acc(prim['indices']).reshape(-1, 3).astype(np.int64)
x, y, z = P[:, 0], P[:, 1], P[:, 2]
A = np.array([-0.12, 1.0]); B = np.array([0.26, 1.76])
d = (B - A) / np.linalg.norm(B - A); L = np.linalg.norm(B - A)
v = np.stack([x - A[0], y - A[1]], 1)
t = v @ d
perp = np.abs(v[:, 0] * d[1] - v[:, 1] * d[0])
neck = (perp < 0.07) & (t > 0.15) & (t < L - 0.04) & (z < -0.10)
disc = ((x + 0.12) ** 2 + (y - 1.0) ** 2 < 0.13 ** 2) & (z < -0.10)
# Neck tip above the head, outside the right shoulder.
tip = (y > 1.55) & (x > 0.16) & (z < 0.0)
guitar = neck | disc | tip
keep = ~guitar[I].all(1)
print('verts', len(P), 'guitar verts', int(guitar.sum()), 'tris', len(I), 'removed', int((~keep).sum()))

newI = I[keep].astype(np.uint32).reshape(-1)
pad = (-len(binbuf)) % 4
binbuf += b'\0' * pad
off = len(binbuf)
binbuf += newI.tobytes()
j['bufferViews'].append({'buffer': 0, 'byteOffset': off, 'byteLength': newI.nbytes, 'target': 34963})
j['accessors'].append({'bufferView': len(j['bufferViews']) - 1, 'componentType': 5125, 'count': int(newI.size), 'type': 'SCALAR',
                       'max': [int(newI.max())], 'min': [int(newI.min())]})
prim['indices'] = len(j['accessors']) - 1
j['buffers'][0]['byteLength'] = len(binbuf)

js = json.dumps(j, separators=(',', ':')).encode()
js += b' ' * ((-len(js)) % 4)
out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(binbuf))
out += struct.pack('<II', len(js), 0x4E4F534A) + js
out += struct.pack('<II', len(binbuf), 0x004E4942) + bytes(binbuf)
open(dst, 'wb').write(out)
print('wrote', dst, len(out))
