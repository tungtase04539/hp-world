"""Dark UV island beside a cream island on cream empty space."""
from pathlib import Path
import sys, json, tempfile, shutil
sys.dont_write_bytecode = True
import numpy as np
import copy
root = Path(__file__).resolve().parents[4]
sys.path.insert(0, str(root/'tools/npcm'))
import export as exporter

base = np.full((64,64,3), .95, dtype=np.float32)
labels = np.zeros((64,64),dtype=np.int32)
base[9:47,9:28] = .02; labels[9:47,9:28] = 1
base[9:47,34:55] = .80; labels[9:47,34:55] = 2
legacy = exporter.resize(base,8)
if hasattr(exporter,'downscale_base'):
    actual, owners = exporter.downscale_base(base,labels,8)
else:
    actual, owners = legacy, np.ones((8,8), dtype=np.int32)
assert float(legacy[3,3].mean())>.45, 'red control must mix cream into dark border'
assert abs(float(actual[3,3].mean())-.02)<1e-6, 'dark island acquired cream from outside its mask'
assert abs(float(actual[3,5].mean())-.80)<1e-6, 'neighboring island lost its own colour'
assert np.isfinite(actual).all()
metrics = exporter.base_bleed_metrics(base,labels,actual,owners)
assert metrics['darkPixels']>0 and metrics['maxLuminanceOutlier']<1e-6
bad = actual.copy(); bad[3,3] = .95
bad_metrics = exporter.base_bleed_metrics(base,labels,bad,owners)
assert bad_metrics['maxLuminanceOutlier']>.90
try: exporter.require_base_bleed(bad_metrics)
except ValueError as e: assert 'BASE_BLEED' in str(e)
else: raise AssertionError('cream contamination passed the production gate')
exporter.require_base_bleed(metrics)
# The UV raster must keep disconnected islands distinct and leave gutters empty.
uv = np.array([[.1,.1],[.4,.1],[.1,.8],[.6,.1],[.9,.1],[.9,.8]])
raster = exporter.uv_island_labels(uv,np.array([[0,1,2],[3,4,5]]),64)
assert len(np.unique(raster[raster>0]))==2 and raster[0,0]==0
# Component quantization retains the 512px normal detail; bound real decoded
# PNG8 angular error on a deterministic sphere, including grazing directions.
vectors=np.random.default_rng(471).normal(size=(64,64,3))
vectors/=np.linalg.norm(vectors,axis=-1,keepdims=True)
encoded,normal=exporter.normal_pixels(vectors,bits=6)
assert normal['maxAngleDeg']<1.8 and normal['p99AngleDeg']<1.5
assert len(np.unique(encoded))<=64
directory=Path(tempfile.mkdtemp(prefix='.scratch-png-',dir=Path(__file__).parent))
try:
    file=directory/'normal.png';exporter.save_png(file,encoded)
    import bpy
    image=bpy.data.images.load(str(file),check_existing=False);image.colorspace_settings.name='Non-Color'
    decoded=np.rint(exporter.pixels(image)*255).astype(np.uint8);bpy.data.images.remove(image)
    assert np.array_equal(decoded,np.rint(encoded*255).astype(np.uint8)), 'lossless deflate changed normal pixels'
finally:shutil.rmtree(directory)
# A coarse face can interpolate UVs into another chart even when the high-res
# texture is clean. Repair only source-dark faces, with source geometry fixed.
positions=np.array([[0,0,0],[1,0,0],[0,1,0],[10,0,0],[11,0,0],[10,1,0]],dtype=float)
triangles=np.array([[0,1,2],[3,4,5]])
source_uv=np.array([[.16,.16],[.32,.16],[.16,.32],[.60,.16],[.76,.16],[.60,.32]])
data={'positions':positions.tolist(),'uv':source_uv[[3,4,5,3,4,5]].tolist(),'indices':[0,1,2,3,4,5],
      'normals':[[0,0,1]]*6,'joints':[[0,0,0,0]]*6,'weights':[[1,0,0,0]]*6}
before=copy.deepcopy(data)
if hasattr(exporter,'repair_dark_uv_faces'):
    report=exporter.repair_dark_uv_faces(data,positions,triangles,source_uv,base)
else:report={'faces':0}
assert report['faces']==1, 'coarse dark face still samples the neighboring cream chart'
indices=np.asarray(data['indices']).reshape(-1,3)
assert np.array_equal(np.asarray(data['positions'])[indices],positions[triangles]), 'UV repair changed geometry'
assert np.array_equal(np.asarray(data['uv'])[indices[1]],source_uv[triangles[1]]), 'a bright source face was changed'
assert exporter.sample(base,np.asarray(data['uv'])[indices[0]].mean(axis=0)).mean()<.03
print('NPCM8F_BLEED',json.dumps(metrics),flush=True)
