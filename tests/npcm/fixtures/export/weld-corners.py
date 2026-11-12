"""Small actual BMesh regression; no source assets, GPU or network."""
from pathlib import Path
import sys, json, hashlib
sys.dont_write_bytecode = True
import bpy
import numpy as np
root = Path(__file__).resolve().parents[4]
sys.path.insert(0, str(root/'tools/npcm/feasibility'))
from blender_common import weld_uv_duplicates

fixture = json.loads(Path(__file__).with_suffix('.json').read_text())
def receipt(ob):
    return sorted((tuple(ob.data.vertices[l.vertex_index].co), tuple(ob.data.uv_layers[0].data[l.index].uv),
                   tuple(ob.data.uv_layers[1].data[l.index].uv)) for l in ob.data.loops)

for split, preserve in [(False,False),(True,False),(False,True)]:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mesh = bpy.data.meshes.new('corners')
    mesh.from_pydata(fixture['positions'], [], fixture['faces'])
    ob = bpy.data.objects.new('corners', mesh); bpy.context.scene.collection.objects.link(ob)
    for name,offset in [('uv0',0),('uv1',.125)]:
        layer = mesh.uv_layers.new(name=name)
        for poly, values in zip(mesh.polygons, fixture['uv']):
            for i, uv in zip(poly.loop_indices, values): layer.data[i].uv = [v+offset for v in uv]
    group=ob.vertex_groups.new(name='Hips'); group.add(list(range(len(mesh.vertices))),1,'REPLACE')
    before = receipt(ob); faces = len(mesh.polygons)
    result = weld_uv_duplicates([ob], split_nonmanifold=split, **({'preserve_uv_seams':True} if preserve else {}))
    assert receipt(ob) == before, 'position/corner UV associations changed'
    assert len(mesh.polygons) == faces and len(mesh.loops) == len(before), 'face/corner lost'
    if preserve:
        assert result[0]['uvSeamMergesSkipped']>0, 'hero charts were joined across a discontinuous seam'
    else:
        assert len(mesh.vertices) < len(fixture['positions']), 'safe seam weld must still run'
    assert all(abs(v.groups[0].weight-1)<1e-7 for v in mesh.vertices), 'deform layer lost'
    print('NPCM8F_WELD',split,preserve,json.dumps(result),flush=True)
