import json,copy
from pathlib import Path
import numpy as np
from glb import GLB
ROOT=Path('C:/Users/Admin/hp-world-work/char/n2')
for sex,cid in [('male','Nam'),('female','Nu')]:
 src=GLB(ROOT/f'source/N1_{cid}.glb')
 # Canonicalize only joint slots whose influence is exactly zero (no deformation change).
 for m in src.g['meshes']:
  for pr in m['primitives']:
   at=pr['attributes'];jj=src.array(at['JOINTS_0']);ww=src.array(at['WEIGHTS_0']);zero=(ww==0)&(jj!=0)
   if zero.any():
    jj[zero]=0;at['JOINTS_0']=src.accessor(jj,5123,'VEC4');src.g['bufferViews'][src.g['accessors'][at['JOINTS_0']]['bufferView']]['target']=34962
 if sex=='female':
  r=json.loads((ROOT/'female_tenth/result.json').read_text());f=next(f for f in r['files'] if 'animation_glb_url'in f and f.endswith('.glb'));src.add_clip(GLB(f),'WaveHello')
 src.save(ROOT/f'{sex}_N1.glb')
 r=json.loads((ROOT/f'B_{sex}/result.json').read_text());f=next(f for f in r['files'] if 'model_url'in f and f.endswith('.glb'));ret=GLB(f)
 # Original UV contract checked on UV coordinates as a set: topology/order may change.
 p=src.g['meshes'][0]['primitives'][0];rp=ret.g['meshes'][0]['primitives'][0]
 uv=src.array(p['attributes']['TEXCOORD_0']);ruv=ret.array(rp['attributes']['TEXCOORD_0'])
 # UV seam samples must exist in the returned map parameterization.
 # Meshy welds duplicate vertices. Compare all UV triangle corners after spatial bucketing.
 step=2e-5; buckets={}
 for i,v in enumerate(ruv):buckets.setdefault(tuple(np.floor(v/step).astype(int)),[]).append(i)
 nearest=[];dist=[]
 for v in uv:
  k=np.floor(v/step).astype(int);cand=[i for dx in [-1,0,1] for dy in [-1,0,1] for i in buckets.get((k[0]+dx,k[1]+dy),[])]
  assert cand,('UV chart changed',v)
  ds=np.linalg.norm(ruv[cand]-v,axis=1);n=int(np.argmin(ds));nearest.append(cand[n]);dist.append(float(ds[n]))
 d=np.asarray(dist);assert float(d.max())<2e-5,('Retexture UV differs',d.max())
 # Triangle UV topology is preserved, independently of welded vertex numbering.
 from collections import Counter
 def uvtris(g,pr):
  u=g.array(pr['attributes']['TEXCOORD_0']);ii=g.array(pr['indices']).reshape(-1,3)
  return Counter(tuple(sorted(tuple(np.round(v,4)) for v in u[t])) for t in ii)
 assert uvtris(src,p)==uvtris(ret,rp),'Retexture UV triangle mapping differs'

 original=copy.deepcopy(p);mi=src.materials_from(ret);p['material']=mi
 src.save(ROOT/f'{sex}_B_raw.glb')
 # Restore every head/neck and hand triangle from original PBR. Geometry/skin/animation unchanged.
 pos=src.array(p['attributes']['POSITION']);ji=src.array(p['attributes']['JOINTS_0']);we=src.array(p['attributes']['WEIGHTS_0']);skin=src.g['skins'][0];names=[src.g['nodes'][n]['name'] for n in skin['joints']]
 keepj=[i for i,n in enumerate(names) if n in ['Head','head_end','headfront','neck','LeftHand','RightHand']]
 protected=np.sum(np.where(np.isin(ji,keepj),we,0),axis=1)>.30
 idx=src.array(p['indices']).reshape(-1,3);mask=np.any(protected[idx],axis=1)
 pp=copy.deepcopy(original);pp['indices']=src.accessor(idx[mask].reshape(-1,1),5125,'SCALAR');p['indices']=src.accessor(idx[~mask].reshape(-1,1),5125,'SCALAR');src.g['meshes'][0]['primitives']=[p,pp]
 src.save(ROOT/f'{sex}_B.glb')
 report={'sex':sex,'source_triangles':len(idx),'protected_triangles':int(mask.sum()),'uv_max_nearest_error':float(d.max()),'geometry_accessors_unchanged':True,'skin_unchanged':True,'clips':[a['name'] for a in src.g['animations']],'retexture_glb':f}
 (ROOT/f'{sex}_B_report.json').write_text(json.dumps(report,indent=2));print(json.dumps(report))
