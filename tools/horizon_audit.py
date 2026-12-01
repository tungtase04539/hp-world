"""Validate the binary HLOD contract, winding, pair coverage and open-data mask."""
import pathlib,json,gzip,struct,hashlib,math,argparse
import numpy as np
from PIL import Image
p=argparse.ArgumentParser();p.add_argument('--out',required=True);a=p.parse_args()
root=pathlib.Path(__file__).resolve().parent.parent;m=json.loads((root/'content/horizon/manifest.json').read_text())
summary={'buildings':m['buildings'],'tiles':len(m['tiles']),'files':len(m['files']),'variants':{},'errors':[]}
for variant in ['assets','assets_lite']:
    result={'bytes':0,'triangles':0,'largestTileBytes':0,'tileFiles':0,'coreFiles':0}
    for meta in [f for f in m['files'] if f['path'].startswith(variant+'/')]:
        b=(root/meta['path']).read_bytes();assert len(b)==meta['bytes'];assert hashlib.sha256(b).hexdigest()==meta['sha256'];result['bytes']+=len(b)
        if not meta['path'].endswith('.bin.gz'):continue
        b=gzip.decompress(b);n=struct.unpack_from('<I',b)[0];assert n%3==0 and len(b)==4+n*18
        pos=np.frombuffer(b,dtype='<f4',count=n*3,offset=4).reshape((-1,3,3));normal=np.frombuffer(b,dtype='i1',count=n*3,offset=4+n*12).reshape((-1,3,3));assert np.isfinite(pos).all()
        dots=np.sum(np.cross(pos[:,1]-pos[:,0],pos[:,2]-pos[:,0])*normal[:,0],axis=1);assert np.all(dots>=-.01),meta['path']
        result['triangles']+=n//3;result['coreFiles' if meta['path'].endswith('/core.bin.gz') else 'tileFiles']+=1;result['largestTileBytes']=max(result['largestTileBytes'],meta['bytes'])
    image=Image.open(root/variant/'horizon/land.png');assert image.mode=='RGBA';result['textureSize']=list(image.size);result['textureMiBWithMips']=image.width*image.height*4*4/3/1048576
    result['waterMaskFraction']=float((np.array(image)[:,:,3]<128).mean());assert .1<result['waterMaskFraction']<.9
    summary['variants'][variant]=result
assert summary['variants']['assets']['tileFiles']==summary['variants']['assets_lite']['tileFiles']==len(m['tiles'])
pathlib.Path(a.out).write_text(json.dumps(summary,indent=2));print(json.dumps(summary,indent=2))
