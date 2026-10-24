"""Repack embedded PNGs losslessly; compare exact decoded pixels before promotion."""
import json,struct,io,hashlib,sys
from pathlib import Path
from PIL import Image
R=Path('C:/Users/Admin/hp-world-work/npc4');only=sys.argv[sys.argv.index('--id')+1] if '--id' in sys.argv else None
report=json.loads((R/'png_repack.json').read_text()) if only and (R/'png_repack.json').exists() else []
if only:report=[r for r in report if not Path(r['file']).name.startswith(only+'_')]
for tier in ['near','lod']:
 for f in sorted((R/'web'/tier).glob('*.glb')):
  if '.building.' in f.name or (only and not f.name.startswith(only+'_')):continue
  b=f.read_bytes();n=struct.unpack_from('<I',b,12)[0];g=json.loads(b[20:20+n]);raw=b[28+n:]
  image_views={im['bufferView'] for im in g.get('images',[]) if 'bufferView' in im}
  chunks=[];offset=0
  for index,v in enumerate(g['bufferViews']):
   data=raw[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]
   if index in image_views:
    original=Image.open(io.BytesIO(data));original.load();out=io.BytesIO();original.save(out,format='PNG',optimize=True,compress_level=9)
    candidate=out.getvalue();check=Image.open(io.BytesIO(candidate));check.load()
    assert original.mode==check.mode and original.size==check.size and original.tobytes()==check.tobytes()
    if len(candidate)<len(data):data=candidate
   v['byteOffset']=offset;v['byteLength']=len(data);chunks.append(data);pad=(-len(data))%4;chunks.append(bytes(pad));offset+=len(data)+pad
  binary=b''.join(chunks);g['buffers']=[{'byteLength':len(binary)}]
  text=json.dumps(g,separators=(',',':')).encode();text+=b' '*((-len(text))%4)
  packed=struct.pack('<IIIII',0x46546c67,2,28+len(text)+len(binary),len(text),0x4e4f534a)+text+struct.pack('<II',len(binary),0x004e4942)+binary
  if len(packed)<len(b):
   tmp=f.with_suffix('.repack');tmp.write_bytes(packed);tmp.replace(f)
  report.append({'file':str(f),'before':len(b),'after':min(len(b),len(packed)),'pixelEquality':True})
(R/'png_repack.json').write_text(json.dumps(report,indent=2))
print(json.dumps({'files':len(report),'savedBytes':sum(r['before']-r['after'] for r in report)}))
