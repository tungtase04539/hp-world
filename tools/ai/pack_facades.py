"""Curate original floor images into stable atlas cells; no generated glyphs shipped.

Run after visual review.json is written. RGB PNGs are opaque; mask red stores exact
shader classes. Row zero is DataTexture row zero (each tile is vertically flipped).
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import numpy as np
import json, subprocess, hashlib

ROOT=Path('C:/Users/Admin/hp-world-work/imga')
OUT=Path('assets/facades'); OUT.mkdir(parents=True,exist_ok=True)
FONT=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',18)

def contact(items,out,cols=8,w=240,h=260):
 sheet=Image.new('RGB',(cols*w,((len(items)+cols-1)//cols)*h),(235,235,230)); d=ImageDraw.Draw(sheet)
 for n,(label,im) in enumerate(items):
  im=im.copy().convert('RGB');im.thumbnail((w-8,h-30))
  x=(n%cols)*w;y=(n//cols)*h
  sheet.paste(im,(x+(w-im.width)//2,y));d.text((x+5,y+h-26),label,font=FONT,fill=(25,25,25))
 sheet.save(out,quality=90)

def module(source,crop=None,glass_boxes=()):
 im=Image.open(source).convert('RGB')
 if crop: im=im.crop(crop)
 im=im.resize((256,256),Image.Resampling.LANCZOS)
 a=np.asarray(im).astype(float)
 # Neutral light plaster remains tintable. Pigmented shutters and rails stay KEEP.
 lum=a.mean(axis=2); sat=a.max(axis=2)-a.min(axis=2)
 wall=(lum>155)&(sat<52)
 mask=np.full((256,256),128,np.uint8);mask[wall]=255
 # Neutralize plaster toward the pre-existing atlas's bright wall contract.
 grey=np.clip(225+(lum-210)*0.18,217,239)
 a[wall]=np.repeat(grey[:,:,None],3,axis=2)[wall]
 # Glass regions are hand-reviewed normalized rectangles, dark and neutral only.
 for x0,y0,x1,y1 in glass_boxes:
  area=np.zeros((256,256),bool);area[int(y0*256):int(y1*256),int(x0*256):int(x1*256)]=True
  # Be conservative: black rails/mullions/deep voids and opaque colored shutters
  # must not become emissive. Uncertain panes remain KEEP rather than glowing.
  glass=area&(lum>65)&(lum<135)&(sat<28)
  mask[glass]=191
  a[glass]=np.clip(a[glass],30,130)
 # Both edges become exactly the same wall strip; corners are not mirrored.
 band=20
 edge=(a[:,0]+a[:,-1])/2
 for i in range(band):
  t=1 if i<10 else (band-i)/10
  for x in [i,255-i]:a[:,x]=a[:,x]*(1-t)+edge*t
 mask[:,:10]=mask[:,-10:]=128
 # Seam plaster is neutral and bright. KEEP would bypass each house's wall
 # tint, leaving a white stripe at dusk; classify pale neutral pixels as WALL.
 # Keep colored shutters and the hand-reviewed GLASS panes unchanged.
 pale=(a.sum(axis=2)>=525)&((a.max(axis=2)-a.min(axis=2))<=52)&(mask==128)
 mask[pale]=255
 a[mask==255]=np.clip(a[mask==255],217,239)
 a=np.rint(a).astype(np.uint8)
 return Image.fromarray(a),Image.fromarray(mask)

def main():
 review=json.loads((ROOT/'A_review.json').read_text(encoding='utf8'))
 mods=json.loads(subprocess.check_output(['node','--input-type=module','-e',"import{buildFacadeAtlas}from './js/facade_atlas.js'; console.log(JSON.stringify(buildFacadeAtlas(128).MOD))"],text=True))
 rgb=Image.new('RGB',(2048,3584)); mask=Image.new('L',(2048,3584))
 lite=Image.new('RGB',(1024,1792)); lm=Image.new('L',(1024,1792))
 selected=[];repeats=[];manifest_rows=[]
 for r in review['selected']:
  name=r['cell']; idx=mods[name]
  im,m=module(ROOT/r['file'],r.get('crop'),r.get('glass',[]))
  pos=((idx%8)*256,(idx//8)*256)
  rgb.paste(im.transpose(Image.Transpose.FLIP_TOP_BOTTOM),pos)
  mask.paste(m.transpose(Image.Transpose.FLIP_TOP_BOTTOM),pos)
  li=im.resize((128,128),Image.Resampling.LANCZOS)
  lp=np.array(li);lp[:,:5]=lp[:,0:1];lp[:,-5:]=lp[:,0:1]
  ml=np.array(m.resize((128,128),Image.Resampling.NEAREST));ml[:,:5]=ml[:,-5:]=128
  lp[ml==255]=np.clip(lp[ml==255],217,239)
  lite.paste(Image.fromarray(lp).transpose(Image.Transpose.FLIP_TOP_BOTTOM),((idx%8)*128,(idx//8)*128))
  lm.paste(Image.fromarray(ml).transpose(Image.Transpose.FLIP_TOP_BOTTOM),((idx%8)*128,(idx//8)*128))
  selected.append(name)
  rep=Image.new('RGB',(768,256));[rep.paste(im,(i*256,0)) for i in range(3)]
  false=Image.fromarray(np.stack([np.asarray(m),np.where(np.asarray(m)==191,255,0).astype(np.uint8),np.where(np.asarray(m)==128,255,0).astype(np.uint8)],axis=2))
  repeats.extend([(name+' repeat',rep),(name+' mask',false)])
  (ROOT/'modules-A').mkdir(exist_ok=True); im.save(ROOT/'modules-A'/f'{name}.png');m.save(ROOT/'modules-A'/f'{name}-mask.png')
  manifest_rows.append(dict(**r,index=idx,source_sha256=hashlib.sha256((ROOT/r['file']).read_bytes()).hexdigest(),mask_counts={str(k):int((np.asarray(m)==k).sum()) for k in [128,191,255]},seam_max=int(np.abs(np.asarray(im)[:,0].astype(int)-np.asarray(im)[:,-1]).max())))
 rgb.save(OUT/'full.png',optimize=True);mask.convert('RGB').save(OUT/'full-mask.png',optimize=True)
 lite.save(OUT/'lite.png',optimize=True)
 lm.convert('RGB').save(OUT/'lite-mask.png',optimize=True)
 manifest=dict(version=1,flipY=False,cells=selected,tiers={k:dict(rgb=k+'.png',mask=k+'-mask.png',width=w,height=h) for k,w,h in [('full',2048,3584),('lite',1024,1792)]})
 (OUT/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf8')
 (ROOT/'A_modules.json').write_text(json.dumps(manifest_rows,indent=2)+'\n',encoding='utf8')
 # Verify delivered assets, including the shader's inset sampling positions.
 for key,c in [('full',256),('lite',128)]:
  ar=np.array(Image.open(OUT/(key+'.png'))); am=np.array(Image.open(OUT/(key+'-mask.png')))
  assert ar.shape==(c*14,c*8,3) and am.shape==ar.shape
  assert set(np.unique(am[:,:,0])).issubset({0,128,191,255})
  for r in manifest_rows:
   idx=r['index'];x=idx%8*c;y=idx//8*c
   tr=ar[y:y+c,x:x+c];tm=am[y:y+c,x:x+c,0]
   assert np.array_equal(tr[:,3],tr[:,-4]),r['cell']+' inset RGB seam'
   assert np.array_equal(tm[:,3],tm[:,-4]),r['cell']+' inset mask seam'
   if np.any(tm==255):assert tr[tm==255].mean()/255>=0.85,r['cell']+' wall brightness'
 assert all(n.startswith('U_') for n in selected),'Only upper-floor modules are approved here'
 contact(repeats,ROOT/'A_modules.jpg',cols=4,w=420,h=180)
 files=sorted((ROOT/'final-A').glob('*-0.png'))
 contact([(f.stem,Image.open(f)) for f in files],ROOT/'A_contact.jpg')
 B=ROOT.parent/'imgb';bf=sorted((B/'final').glob('*-0.png'))
 contact([(f.stem,Image.open(f)) for f in bf],B/'B_contact.jpg',cols=2,w=768,h=540)
 print(json.dumps(dict(selected=len(selected),images=len(files),bytes={f.name:f.stat().st_size for f in OUT.iterdir()})))

if __name__=='__main__':main()
