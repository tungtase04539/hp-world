"""Blend inferred roof colors from the existing red-roof core to outer suburbs.
Run after horizon_build.py and horizon_core.py. Geometry is unchanged.
"""
import pathlib,json,gzip,struct,hashlib
import numpy as np
from PIL import Image
root=pathlib.Path(__file__).resolve().parent.parent;p=root/'content/horizon/manifest.json';m=json.loads(p.read_text())
gray=np.array([161,158,146]);red=np.array([164,117,93]);linear=np.rint(255*(gray/255)**2.2).astype('uint8')
def roof(x,z):
 t=np.clip((np.hypot(x,z)-1800)/4200,0,1);t=t*t*(3-2*t)
 return np.rint(red+(gray-red)*t[...,None]).astype('uint8')
im=np.array(Image.open(root/'assets/horizon/land.png').convert('RGBA'));mask=np.all(im[:,:,:3]==gray,axis=2);yy,xx=np.nonzero(mask);im[yy,xx,:3]=roof(xx*20-30000,yy*20-15000);full=Image.fromarray(im)
full.save(root/'assets/horizon/land.png',optimize=True);full.resize((2250,1375),Image.Resampling.BOX).save(root/'assets_lite/horizon/land.png',optimize=True)
for f in m['files']:
 path=root/f['path']
 if f['path'].endswith('.bin.gz'):
  b=bytearray(gzip.decompress(path.read_bytes()));n=struct.unpack_from('<I',b)[0];pos=np.frombuffer(b,dtype='<f4',count=n*3,offset=4).reshape((-1,3));normal=np.frombuffer(b,dtype='i1',count=n*3,offset=4+n*12).reshape((-1,3));color=np.frombuffer(b,dtype='u1',count=n*3,offset=4+n*15).reshape((-1,3));selected=np.all(color==linear,axis=1)&(normal[:,1]==127)
  if selected.any():
   stem=path.name[:-7];tx,tz=(0,0) if stem=='core' else map(int,stem.split('_'))
   rgb=roof(pos[selected,0]+tx*1000,pos[selected,2]+tz*1000);color[selected]=np.rint(255*(rgb/255)**2.2).astype('uint8');path.write_bytes(gzip.compress(b,compresslevel=6,mtime=0))
 if not f['path'].endswith('/classes.png'):
  data=path.read_bytes();f['bytes']=len(data);f['sha256']=hashlib.sha256(data).hexdigest()
m['bytes']=sum(f['bytes'] for f in m['files']);m['palette']='red-roof core to mixed outer roofs; inferred, 1.8-6 km continuous blend';p.write_text(json.dumps(m,separators=(',',':')),encoding='utf8');print('Roof palette blended; geometry preserved',m['bytes'])
