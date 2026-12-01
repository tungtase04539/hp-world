"""Validate actual GLBs: all non-image buffers match Paint byte-for-byte."""
import io
import json
from PIL import Image
from hybrid import ROOT, GLTF2, accessor, np

results = {}
for cid in ('N1_Nam', 'N1_Nu'):
    original = GLTF2().load(str(ROOT/'out'/f'{cid}_paint.glb'))
    for suffix, size in [('',2048), ('_lite',1024)]:
        path = ROOT/'out'/f'{cid}_hybrid{suffix}.glb'
        g = GLTF2().load(str(path))
        assert len(g.bufferViews) == len(original.bufferViews)
        for i, (a,b) in enumerate(zip(original.bufferViews, g.bufferViews)):
            if i == original.images[0].bufferView:
                continue
            old = original.binary_blob()[(a.byteOffset or 0):(a.byteOffset or 0)+a.byteLength]
            new = g.binary_blob()[(b.byteOffset or 0):(b.byteOffset or 0)+b.byteLength]
            assert old == new, (path, i)
        # Apart from buffer offsets/lengths and PNG size, the document is identical.
        a,b = json.loads(original.to_json()),json.loads(g.to_json())
        for index, (old, new) in enumerate(zip(a['bufferViews'], b['bufferViews'])):
            old = {k:v for k,v in old.items() if k != 'byteOffset'}
            new = {k:v for k,v in new.items() if k != 'byteOffset'}
            if index == original.images[0].bufferView:
                old.pop('byteLength')
                new.pop('byteLength')
            assert old == new, (path, index, 'bufferView descriptor')
        for doc in (a,b):
            doc.pop('buffers')
            doc.pop('bufferViews')
        assert a == b, path
        prim = g.meshes[0].primitives[0]
        triangles = g.accessors[prim.indices].count//3
        assert triangles == 19800
        assert len(g.skins[0].joints) == 52
        w = accessor(g,prim.attributes.WEIGHTS_0)
        assert np.isfinite(w).all() and abs(w.sum(1)-1).max() < 1e-3
        assert {a.name for a in g.animations} == {'Idle','Walk'}
        view = g.bufferViews[g.images[0].bufferView]
        image = Image.open(io.BytesIO(g.binary_blob()[view.byteOffset:view.byteOffset+view.byteLength]))
        assert image.size == (size,size)
        results[path.name] = dict(triangles=triangles,bones=52,clips=['Idle','Walk'],
                                  texture=image.size,bytes=path.stat().st_size,
                                  non_image_buffers_identical=True,document_identical=True)
(ROOT/'out'/'hybrid-validation.json').write_text(json.dumps(results,indent=2))
print(json.dumps(results,indent=2))
