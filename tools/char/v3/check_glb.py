"""Check generated approval assets: rig, finite weights, clips and hair masking."""
import json, struct, sys
from pathlib import Path
import numpy as np

def check(path):
    data=path.read_bytes(); magic,version,length=struct.unpack_from('<III',data)
    assert (magic,version,length)==(0x46546C67,2,len(data)), path
    size=struct.unpack_from('<I',data,12)[0]; doc=json.loads(data[20:20+size])
    binary=data[28+size:]
    def read(index):
        a=doc['accessors'][index]; v=doc['bufferViews'][a['bufferView']]
        types={5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}
        widths={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
        count=widths[a['type']]; dt=np.dtype(types[a['componentType']])
        offset=v.get('byteOffset',0)+a.get('byteOffset',0)
        return np.ndarray((a['count'],count),dtype=dt,buffer=binary,offset=offset,
                          strides=(v.get('byteStride',count*dt.itemsize),dt.itemsize))
    assert all(len(s['joints'])==52 for s in doc['skins'])
    clips={a['name'] for a in doc['animations']}
    assert {'Idle','Walk','Run','Jump_Start','Jump_Loop','Jump_Land','Sit','Wave'}<=clips,clips
    materials=doc['materials']; hairs=[m for m in materials if m['name'].endswith('_hair')]
    assert len(hairs)==1 and hairs[0]['alphaMode']=='MASK' and hairs[0]['doubleSided']
    tris=primitives=0
    for mesh in doc['meshes']:
        for p in mesh['primitives']:
            primitives+=1; attrs=p['attributes']; pos=read(attrs['POSITION'])
            assert np.isfinite(pos).all(),mesh['name']
            if 'WEIGHTS_0' in attrs:
                weights=read(attrs['WEIGHTS_0']); assert np.isfinite(weights).all()
                assert np.allclose(weights.sum(1),1,atol=.015),mesh['name']
                assert read(attrs['JOINTS_0']).max()<52
            tris+=doc['accessors'][p['indices']]['count']//3
    return dict(file=str(path),bytes=len(data),triangles=tris,primitives=primitives,bones=52,clips=sorted(clips))

if __name__=='__main__':
    for directory in sys.argv[1:]:
        for cid in ('N1_Nam','N1_Nu'): print(json.dumps(check(Path(directory)/(cid+'.glb'))))
