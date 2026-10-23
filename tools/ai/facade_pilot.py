from pathlib import Path
from PIL import Image,ImageDraw
import json
root=Path('C:/Users/Admin/hp-world-work/imga');out=root/'modules';out.mkdir(exist_ok=True)
# Pixel crops manually inspected in original 1024-square pilot outputs: one upper floor, no roof/ground.
spec=[('tube2','U_SHUT0',(70,185,945,525)),('tube3','U_BALC0',(225,397,798,692)),('tube4','U_SLIDE0',(307,460,721,700))]
manifest=[]
for source,target,box in spec:
 f=next((root/'samples').glob('*-'+source+'-0.png'));im=Image.open(f).convert('RGB').crop(box).resize((256,256),Image.Resampling.LANCZOS)
 # Match both horizontal edge strips with a common blend. Does not mirror windows or introduce a second facade.
 pix=im.load();band=16
 for y in range(256):
  edge=tuple(round((pix[0,y][c]+pix[255,y][c])/2) for c in range(3))
  for x in range(band):
   w=(band-x)/band
   for xx in (x,255-x):pix[xx,y]=tuple(round(pix[xx,y][c]*(1-w)+edge[c]*w) for c in range(3))
 rgba=im.convert('RGBA');rgba.putalpha(128) # M_KEEP: prototype retains color; production requires hand-authored glass/wall masks.
 rgba.save(out/(source+'.png'));(out/(source+'.rgba')).write_bytes(rgba.transpose(Image.Transpose.FLIP_TOP_BOTTOM).tobytes())
 rep=Image.new('RGB',(768,256));[rep.paste(im,(x*256,0)) for x in range(3)];rep.save(out/(source+'-repeat.jpg'))
 manifest.append(dict(source=str(f),target=target,crop=list(box),mask='M_KEEP=128; no glass illumination in pilot'))
(root/'module-manifest.json').write_text(json.dumps(manifest,indent=2),encoding='utf8')
