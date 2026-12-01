"""Validate actual exported tiers, including skin weights and embedded textures."""
import io
import json
from pathlib import Path
import numpy as np
from PIL import Image
from pygltflib import GLTF2

ROOT = Path('C:/Users/Admin/hp-world-work/char/h3d')
TYPES = {'SCALAR':1, 'VEC2':2, 'VEC3':3, 'VEC4':4, 'MAT4':16}
DTYPES = {5126:'<f4', 5125:'<u4', 5123:'<u2', 5121:'u1'}
results = {}
for cid in ('N1_Nam', 'N1_Nu'):
    original = GLTF2().load(str(ROOT/'out'/f'{cid}.glb'))
    original_bones = [original.nodes[j].name for j in original.skins[0].joints]
    for suffix, resolution in (('',2048), ('_lite',1024)):
        path = ROOT/'out'/f'{cid}_paint{suffix}.glb'
        gltf = GLTF2().load(str(path))
        blob = gltf.binary_blob()
        def data(index):
            a = gltf.accessors[index]
            v = gltf.bufferViews[a.bufferView]
            dtype = np.dtype(DTYPES[a.componentType])
            n = TYPES[a.type]
            array = np.ndarray((a.count,n), dtype=dtype, buffer=blob,
                               offset=(v.byteOffset or 0)+(a.byteOffset or 0),
                               strides=(v.byteStride or dtype.itemsize*n,dtype.itemsize))
            return array.astype(float)/np.iinfo(dtype).max if a.normalized else array
        triangles = 0
        for mesh in gltf.meshes:
            for p in mesh.primitives:
                assert p.mode in (None,4)
                triangles += gltf.accessors[p.indices].count//3
                weights = data(p.attributes.WEIGHTS_0)
                assert np.isfinite(weights).all() and np.max(abs(weights.sum(1)-1))<1e-3
                assert data(p.attributes.JOINTS_0).max()<52
        assert triangles == 19800 and triangles <= 20000
        assert len(gltf.skins)==1 and len(gltf.skins[0].joints)==52
        assert [gltf.nodes[j].name for j in gltf.skins[0].joints] == original_bones
        clips = {}
        for animation in gltf.animations:
            clips[animation.name] = dict(
                seconds=max(float(data(s.input).max()) for s in animation.samplers),
                max_change=max(float(np.ptp(data(s.output),axis=0).max()) for s in animation.samplers))
        assert set(clips)=={'Idle','Walk'} and clips['Walk']['max_change']>.01
        assert len(gltf.images)==1
        view = gltf.bufferViews[gltf.images[0].bufferView]
        offset = view.byteOffset or 0
        image = Image.open(io.BytesIO(blob[offset:offset+view.byteLength]))
        assert image.size == (resolution,resolution)
        results[path.name] = dict(triangles=triangles,bones=52,clips=clips,
                                  texture=image.size,bytes=path.stat().st_size,weights_normalized=True)
(ROOT/'out'/'paint-validation.json').write_text(json.dumps(results,indent=2),encoding='utf-8')
print(json.dumps(results,indent=2))
