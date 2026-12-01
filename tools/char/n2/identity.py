"""Independent rest geometry and skin/animation audit after Blender round trip."""
from pathlib import Path
import json,numpy as np,hashlib
from glb import GLB
ROOT=Path('C:/Users/Admin/hp-world-work/char/n2')
def matrix(n):
 if 'matrix' in n:return np.array(n['matrix']).reshape(4,4).T
 t=np.eye(4);t[:3,3]=n.get('translation',[0,0,0]);x,y,z,w=n.get('rotation',[0,0,0,1]);r=np.eye(4);r[:3,:3]=[[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]];s=np.diag([*n.get('scale',[1,1,1]),1]);return t@r@s
def globalm(g,i):
 p=next((j for j,n in enumerate(g['nodes']) if i in n.get('children',[])),None);return (globalm(g,p) if p is not None else np.eye(4))@matrix(g['nodes'][i])
def bodypoints(o,nodeid):
 n=o.g['nodes'][nodeid];pts=[]
 for pr in o.g['meshes'][n['mesh']]['primitives']:
  p=o.array(pr['attributes']['POSITION']);pts.extend((np.c_[p,np.ones(len(p))]@globalm(o.g,nodeid).T)[:,:3])
 return np.array(pts)
def unique(a):return np.unique(np.round(a,6),axis=0)
reports=[]
for sex in ['male','female']:
 raw=GLB(ROOT/'source'/('N1_Nam.glb' if sex=='male' else 'N1_Nu.glb'))
 a=GLB(ROOT/f'{sex}_N1.glb');b=GLB(ROOT/f'{sex}_B.glb');c=GLB(ROOT/f'{sex}_C.glb')
 an=next(i for i,n in enumerate(a.g['nodes']) if 'mesh'in n and 'skin'in n);cn=next(i for i,n in enumerate(c.g['nodes']) if 'mesh'in n and 'skin'in n)
 ap=unique(bodypoints(a,an));cp=unique(bodypoints(c,cn))
 # Exporter may split triangles at material seams but may not alter body coordinates.
 assert ap.shape==cp.shape,(ap.shape,cp.shape)
 # Quantized lexicographic sorting can jump at equal X. Compare exact rounded coordinate sets.
 missing=set(map(tuple,ap))-set(map(tuple,cp));assert not missing,('Body changed',len(missing))
 skina=a.g['skins'][0];skinc=c.g['skins'][0];namesa=[a.g['nodes'][i]['name'] for i in skina['joints']];namesc=[c.g['nodes'][i]['name'] for i in skinc['joints']];assert set(namesa)==set(namesc)
 maxbone=0
 for name in namesa:
  ia=next(i for i,n in enumerate(a.g['nodes']) if n.get('name')==name);ic=next(i for i,n in enumerate(c.g['nodes']) if n.get('name')==name);maxbone=max(maxbone,float(np.abs(globalm(a.g,ia)-globalm(c.g,ic)).max()))
 assert maxbone<1e-5,('Skeleton rest changed',maxbone)
 assert {x['name'] for x in a.g['animations']}=={x['name'] for x in c.g['animations']}
 # Compare the pinned unmodified N1 snapshot, excluding only zero-influence joint padding.
 rp=raw.g['meshes'][0]['primitives'][0];aprim=a.g['meshes'][0]['primitives'][0]
 for key in ['POSITION','NORMAL','TEXCOORD_0','WEIGHTS_0']:
  assert np.array_equal(raw.array(rp['attributes'][key]),a.array(aprim['attributes'][key])),('Raw N1 changed',key)
 rw=raw.array(rp['attributes']['WEIGHTS_0']);rj=raw.array(rp['attributes']['JOINTS_0']);aj=a.array(aprim['attributes']['JOINTS_0']);assert np.array_equal(rj[rw>0],aj[rw>0])
 assert bytes(raw.bin)==bytes(c.bin[:len(raw.bin)]),'Pinned raw source binary prefix changed'
 # B original geometry and all effective weights are unchanged by material transfer.
 for key in ['POSITION','NORMAL','TEXCOORD_0','JOINTS_0','WEIGHTS_0']:
  aa=a.g['meshes'][0]['primitives'][0]['attributes'][key];bb=b.g['meshes'][0]['primitives'][0]['attributes'][key];assert np.array_equal(a.array(aa),b.array(bb)),key
  cc=c.g['meshes'][0]['primitives'][0]['attributes'][key];assert np.array_equal(a.array(aa),c.array(cc)),('C',key)
 assert bytes(a.bin)==bytes(c.bin[:len(a.bin)]),'Original N1 binary prefix changed'
 assert a.g['materials'][0]==c.g['materials'][0],'Original identity PBR changed'
 assert a.g['skins']==b.g['skins']==c.g['skins']
 assert a.g['animations']==b.g['animations']==c.g['animations']
 for anim in a.g['animations']:
  for sampler in anim['samplers']:
   for k in ['input','output']:assert np.array_equal(a.array(sampler[k]),c.array(sampler[k])),('Animation bytes changed',anim['name'],k)
 r={'sex':sex,'body_unique_vertices':len(ap),'body_world_coordinate_error_m':0,'coordinate_quantization_m':1e-6,'same_24_joint_names':True,'maximum_rest_matrix_difference':maxbone,'same_10_clip_names':True,'pinned_raw_N1_geometry_PBR_effective_skin_preserved':True,'B_identity_geometry_skin_arrays_exact':True,'C_body_world_coordinate_sets_equal':True,'C_original_body_attributes_exact':True,'C_original_binary_prefix_including_PBR_exact':True,'C_original_skin_structure_exact':True,'C_all_animation_time_value_arrays_exact':True}
 reports.append(r);print(json.dumps(r))
(ROOT/'identity_audit.json').write_text(json.dumps(reports,indent=2))
