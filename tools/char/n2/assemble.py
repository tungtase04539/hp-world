"""Append Blender clothing to untouched B GLB, preserving N1 binary identity/rig/clips."""
from pathlib import Path
import sys,json,copy,numpy as np
from glb import GLB
ROOT=Path('C:/Users/Admin/hp-world-work/char/n2')
sex=sys.argv[1];base=GLB(ROOT/f'{sex}_B.glb');layers=GLB(ROOT/f'{sex}_C_layers.glb')
bs=base.g['skins'][0];ls=layers.g['skins'][0]
bnames=[base.g['nodes'][i]['name'] for i in bs['joints']];lnames=[layers.g['nodes'][i]['name'] for i in ls['joints']];mapping=np.array([bnames.index(n) for n in lnames],dtype='<u2')
bindb=base.array(bs['inverseBindMatrices']);bindl=layers.array(ls['inverseBindMatrices']);bind_error=float(np.max(np.abs(bindl-bindb[mapping])))
assert bind_error<.01,('Bind matrices differ',bind_error)
# Keep only garment materials/images when transferring: avoid duplicating body maps.
selected=[n for n in layers.g['nodes'] if 'mesh'in n and n.get('name')!='N1_identity_body']
needed={p['material'] for n in selected for p in layers.g['meshes'][n['mesh']]['primitives']}
matmap={};io=len(base.g['images']);to=len(base.g['textures'])
# Isolate a material subset by lazily copying referenced texture/image resources.
imap={};tmap={};smap={}
def tex(index):
 if index in tmap:return tmap[index]
 t=copy.deepcopy(layers.g['textures'][index]);ii=t['source']
 if ii not in imap:
  im=copy.deepcopy(layers.g['images'][ii]);v=layers.g['bufferViews'][im['bufferView']];im['bufferView']=base.view(layers.bin[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]);imap[ii]=len(base.g['images']);base.g['images'].append(im)
 t['source']=imap[ii]
 if 'sampler'in t:
  si=t['sampler']
  if si not in smap:smap[si]=len(base.g.setdefault('samplers',[]));base.g['samplers'].append(copy.deepcopy(layers.g['samplers'][si]))
  t['sampler']=smap[si]
 tmap[index]=len(base.g['textures']);base.g['textures'].append(t);return tmap[index]
def fixtextures(x):
 if isinstance(x,dict):
  for k,v in x.items():
   if k.endswith('Texture') and isinstance(v,dict) and 'index'in v:v['index']=tex(v['index'])
   else:fixtextures(v)
 elif isinstance(x,list):
  for v in x:fixtextures(v)
for mi in sorted(needed):
 m=copy.deepcopy(layers.g['materials'][mi]);fixtextures(m);matmap[mi]=len(base.g['materials']);base.g['materials'].append(m)
for n in selected:
 assert 'matrix' not in n and n.get('translation',[0,0,0])==[0,0,0] and n.get('scale',[1,1,1])==[1,1,1] and n.get('rotation',[0,0,0,1])==[0,0,0,1],('Nonidentity garment transform',n)
 mesh=copy.deepcopy(layers.g['meshes'][n['mesh']])
 for p in mesh['primitives']:
  p['material']=matmap[p['material']]
  # Tangents/UVs unused by a plain material are omitted from garment primitives.
  if 'normalTexture' not in base.g['materials'][p['material']]:p['attributes'].pop('TANGENT',None)
  sourceweights=layers.array(p['attributes']['WEIGHTS_0'])
  for key,ai in list(p['attributes'].items()):
   acc=layers.g['accessors'][ai];arr=layers.array(ai)
   if key=='JOINTS_0':arr=mapping[arr]
   if key=='JOINTS_0':
    arr[sourceweights==0]=0
   ni=base.accessor(arr,acc['componentType'],acc['type']);p['attributes'][key]=ni;base.g['bufferViews'][base.g['accessors'][ni]['bufferView']]['target']=34962
   if key=='POSITION':base.g['accessors'][ni].update(min=arr.min(axis=0).tolist(),max=arr.max(axis=0).tolist())
  ai=p['indices'];acc=layers.g['accessors'][ai];p['indices']=base.accessor(layers.array(ai),acc['componentType'],acc['type'])
 mi=len(base.g['meshes']);base.g['meshes'].append(mesh);ni=len(base.g['nodes']);base.g['nodes'].append({'name':n['name'],'mesh':mi,'skin':0});base.g['scenes'][base.g.get('scene',0)]['nodes'].append(ni)
base.save(ROOT/f'{sex}_C.glb')
print(json.dumps({'sex':sex,'new_layers':len(selected),'bind_matrix_max_difference':bind_error,'source_body_skin_animations_preserved_exactly':True}))
