"""Inspect real GLB geometry, skeletons, clips and embedded texture dimensions without GPU."""
from pathlib import Path
from io import BytesIO
from PIL import Image
import json,struct,sys
p=Path(sys.argv[1]);data=p.read_bytes();length,kind=struct.unpack_from('<II',data,12)
g=json.loads(data[20:20+length]);off=20+length;blen,bkind=struct.unpack_from('<II',data,off);binary=data[off+8:off+8+blen]
triangles=sum((g['accessors'][q['indices']]['count'] if 'indices'in q else g['accessors'][q['attributes']['POSITION']]['count'])//3 for m in g.get('meshes',[]) for q in m['primitives'])
textures=[]
for im in g.get('images',[]):
    if 'bufferView'in im:
        v=g['bufferViews'][im['bufferView']];start=v.get('byteOffset',0);img=Image.open(BytesIO(binary[start:start+v['byteLength']]))
        textures.append({'name':im.get('name'),'size':img.size,'format':img.format})
result={'file':str(p),'bytes':len(data),'triangles':triangles,'meshes':len(g.get('meshes',[])),'materials':len(g.get('materials',[])),'textures':textures,'skins':[{'bones':len(s['joints']),'names':[g['nodes'][j].get('name') for j in s['joints']]} for s in g.get('skins',[])],'clips':[a.get('name') for a in g.get('animations',[])]}
print(json.dumps(result,indent=2))
