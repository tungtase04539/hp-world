"""Small lossless GLB container utilities; original accessors stay untouched."""
import json,struct,copy
from pathlib import Path
import numpy as np
class GLB:
 def __init__(self,path):
  b=Path(path).read_bytes(); n=struct.unpack_from('<I',b,12)[0]; self.g=json.loads(b[20:20+n]);self.bin=bytearray(b[28+n:])
 def array(self,i):
  a=self.g['accessors'][i];v=self.g['bufferViews'][a['bufferView']];d=np.dtype({5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']]);w={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
  return np.ndarray((a['count'],w),dtype=d,buffer=self.bin,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',w*d.itemsize),d.itemsize)).copy()
 def view(self,data):
  self.bin.extend(b'\0'*((-len(self.bin))%4)); i=len(self.g.setdefault('bufferViews',[]));self.g['bufferViews'].append({'buffer':0,'byteOffset':len(self.bin),'byteLength':len(data)});self.bin.extend(data);return i
 def accessor(self,a,ctype,typ):
  a=np.asarray(a,dtype={5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}[ctype]);v=self.view(a.tobytes());i=len(self.g['accessors']);self.g['accessors'].append({'bufferView':v,'componentType':ctype,'count':len(a),'type':typ});
  if typ=='SCALAR' and ctype==5126:self.g['accessors'][i].update(min=[float(a.min())],max=[float(a.max())])
  if typ=='SCALAR' and ctype in [5123,5125]:self.g['bufferViews'][v]['target']=34963
  return i
 def save(self,path):
  self.g['buffers']=[{'byteLength':len(self.bin)}];j=json.dumps(self.g,separators=(',',':')).encode();j+=b' '*((-len(j))%4);b=bytes(self.bin);b+=b'\0'*((-len(b))%4)
  Path(path).write_bytes(struct.pack('<5I',0x46546c67,2,28+len(j)+len(b),len(j),0x4e4f534a)+j+struct.pack('<2I',len(b),0x004e4942)+b)
 def materials_from(self,other):
  io=len(self.g.setdefault('images',[]));to=len(self.g.setdefault('textures',[]));so=len(self.g.setdefault('samplers',[]));mo=len(self.g.setdefault('materials',[]))
  for im in other.g['images']:
   im=copy.deepcopy(im);v=other.g['bufferViews'][im['bufferView']];im['bufferView']=self.view(other.bin[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]);self.g['images'].append(im)
  self.g['samplers'].extend(copy.deepcopy(other.g.get('samplers',[])))
  self.g['textures'].extend({**t,'source':t['source']+io,**({'sampler':t['sampler']+so} if 'sampler'in t else {})} for t in other.g['textures'])
  def adjust(x):
   if isinstance(x,dict):
    for k,v in x.items():
     if k.endswith('Texture') and isinstance(v,dict) and 'index'in v:v['index']+=to
     else:adjust(v)
   elif isinstance(x,list):
    for v in x:adjust(v)
  for m in other.g['materials']:
   m=copy.deepcopy(m);adjust(m);self.g['materials'].append(m)
  return mo
 def add_clip(self,other,name):
  assert len(other.g['animations'])==1
  a=copy.deepcopy(other.g['animations'][0]);a['name']=name
  needed=set(s[k] for s in a['samplers'] for k in ['input','output']);amap={}
  for idx in needed:
   acc=other.g['accessors'][idx];amap[idx]=self.accessor(other.array(idx),acc['componentType'],acc['type'])
  for s in a['samplers']:
   for k in ['input','output']:s[k]=amap[s[k]]
  for c in a['channels']:
   n=other.g['nodes'][c['target']['node']];matches=[i for i,b in enumerate(self.g['nodes']) if b.get('name')==n.get('name')];assert len(matches)==1,n.get('name');b=self.g['nodes'][matches[0]]
   for k,default in [('translation',[0,0,0]),('rotation',[0,0,0,1]),('scale',[1,1,1])]:
    x=np.array(n.get(k,default));y=np.array(b.get(k,default));assert np.allclose(x,y,atol=1e-3) or (k=='rotation' and np.allclose(x,-y,atol=1e-3)),(n.get('name'),k,x,y)
   c['target']['node']=matches[0]
  self.g['animations'].append(a)
