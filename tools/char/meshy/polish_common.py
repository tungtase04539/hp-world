"""CPU GLB edits; animation/accessor buffers survive untouched unless explicitly edited."""
import io,json,struct
from pathlib import Path
import numpy as np
from PIL import Image
TYPES={5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1'}
WIDTH={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
class GLB:
 def __init__(self,path):
  data=Path(path).read_bytes(); n=struct.unpack_from('<I',data,12)[0]
  self.g=json.loads(data[20:20+n]); self.b=bytearray(data[28+n:]); self.p=self.g['meshes'][0]['primitives'][0]
 def array(self,index):
  a=self.g['accessors'][index];v=self.g['bufferViews'][a['bufferView']];d=np.dtype(TYPES[a['componentType']]);w=WIDTH[a['type']]
  return np.ndarray((a['count'],w),dtype=d,buffer=self.b,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',w*d.itemsize),d.itemsize)).copy()
 def put(self,index,values):
  a=self.g['accessors'][index];v=self.g['bufferViews'][a['bufferView']];d=np.dtype(TYPES[a['componentType']]);w=WIDTH[a['type']];off=v.get('byteOffset',0)+a.get('byteOffset',0);stride=v.get('byteStride',w*d.itemsize)
  target=np.ndarray((a['count'],w),dtype=d,buffer=self.b,offset=off,strides=(stride,d.itemsize));target[:]=values
  if 'min'in a:a['min']=values.min(0).tolist()
  if 'max'in a:a['max']=values.max(0).tolist()
 def attr(self,name):return self.array(self.p['attributes'][name])
 def image(self,index):
  v=self.g['bufferViews'][self.g['images'][index]['bufferView']];off=v.get('byteOffset',0)
  return Image.open(io.BytesIO(self.b[off:off+v['byteLength']])).convert('RGB')
 def save(self,path,images=None):
  replacements={}
  for i,im in (images or {}).items():
   stream=io.BytesIO();im.save(stream,format='PNG');replacements[self.g['images'][i]['bufferView']]=stream.getvalue();self.g['images'][i]['mimeType']='image/png'
  packed=bytearray()
  for i,v in enumerate(self.g['bufferViews']):
   off=v.get('byteOffset',0);data=replacements.get(i,self.b[off:off+v['byteLength']]);packed.extend(b'\0'*((-len(packed))%4));v['byteOffset']=len(packed);v['byteLength']=len(data);packed.extend(data)
  packed.extend(b'\0'*((-len(packed))%4));self.g['buffers'][0]['byteLength']=len(packed)
  doc=json.dumps(self.g,separators=(',',':')).encode();doc+=b' '*((-len(doc))%4)
  Path(path).write_bytes(struct.pack('<III',0x46546c67,2,28+len(doc)+len(packed))+struct.pack('<II',len(doc),0x4e4f534a)+doc+struct.pack('<II',len(packed),0x004e4942)+packed)
def raster(points,tri,width,height):
 for ids in tri:
  p=points[ids];lo=np.maximum(np.ceil(p.min(0)).astype(int),0);hi=np.minimum(np.floor(p.max(0)).astype(int),[width-1,height-1])
  if np.any(hi<lo):continue
  x,y=np.meshgrid(np.arange(lo[0],hi[0]+1),np.arange(lo[1],hi[1]+1));a,b,c=p;den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
  if abs(den)<1e-9:continue
  u=((b[1]-c[1])*(x-c[0])+(c[0]-b[0])*(y-c[1]))/den;v=((c[1]-a[1])*(x-c[0])+(a[0]-c[0])*(y-c[1]))/den;ok=(u>=-1e-5)&(v>=-1e-5)&(u+v<=1.00001)
  yield ids,y[ok],x[ok],np.stack((u[ok],v[ok],1-u[ok]-v[ok]),1)
def sample(im,u,v):
 import cv2
 shape=u.shape;out=[]
 if not u.size:return np.empty((*shape,*im.shape[2:]))
 for start in range(0,u.size,16000):out.append(cv2.remap(im,u.ravel()[start:start+16000][None].astype('f4'),v.ravel()[start:start+16000][None].astype('f4'),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)[0])
 return np.concatenate(out).reshape((*shape,*im.shape[2:]))
def preview(path,out):
 g=GLB(path);p=g.attr('POSITION');uv=g.attr('TEXCOORD_0');tri=g.array(g.p['indices']).reshape(-1,3);im=np.array(g.image(1));n=g.attr('NORMAL')
 # Crop face in world metres; pixel coordinates can be used as calibration landmarks.
 h=p[:,1].max();scale=1700;screen=np.stack((300+p[:,0]*scale,60+(h-p[:,1])*scale),1);zbuf=np.full((650,600),-1e6);img=np.full((650,600,3),70,dtype='u1')
 for ids,y,x,b in raster(screen,tri,600,650):
  depth=b@p[ids,2];ok=depth>zbuf[y,x];y,x,b,depth=y[ok],x[ok],b[ok],depth[ok];zbuf[y,x]=depth
  tex=b@uv[ids];col=sample(im,tex[:,0]*(im.shape[1]-1),tex[:,1]*(im.shape[0]-1));shade=.65+.35*np.clip((b@n[ids])@np.array([-.25,.3,.92]),0,1);img[y,x]=np.clip(col*shade[:,None],0,255)
 Image.fromarray(img).save(out)
if __name__=='__main__':
 import sys
 preview(sys.argv[1],sys.argv[2])
