"""CPU-only derivatives; keep full-resolution originals outside code branch."""
import json,pathlib,hashlib
from PIL import Image,ImageDraw,ImageFont
R=pathlib.Path(__file__).resolve().parents[1]; source=R.parent/'art-source/d12a'; out=R/'assets/uikit/art'; out.mkdir(parents=True,exist_ok=True)
croot=pathlib.Path('C:/Users/Admin/hp-world-work/imgc')
old=json.loads((croot/'wt/docs/art/CDE_provenance.json').read_text(encoding='utf8'))['assets']
chosen=[a for a in old if a['kind']=='job' or a['id'] in ['C_map_market','C_map_station','C_map_dock','C_map_cafe']]
jobs=json.loads('[]')
for a in chosen:jobs.append({'id':a['id'],'title':a['title'],'file':pathlib.Path(a['file']),'origin':'CDE','prompt':a['prompt'],'model':a['model']})
titles={'club-shirt':'Áo hội','club-flag':'Cờ hội','club-frame':'Khung ảnh hội','sun-hat':'Mũ đi phố','coin-stack':'Tiền phố','merit-crystal':'Công trạng','spin-ticket':'Vé chủ đề','achievement':'Cúp thành tựu','title-badge':'Danh hiệu người đất Cảng','map-club':'Trụ sở hội','map-event':'Sự kiện'}
for a in [json.loads(l) for l in (source/'illustrations.jsonl').read_text().splitlines() if l]:jobs.append({**a,'file':source/'raw'/f"{a['id']}.png",'title':titles[a['id']],'origin':'D12a','model':'gpt-image-2.5-sunburst'})
manifest=[];provenance=[]
for a in jobs:
 p=a['file']; im=Image.open(p).convert('RGBA');alpha=im.getchannel('A'); assert alpha.getextrema()[0]==0,f'No alpha: {p}'
 # Remove near-transparent matte noise only. Preserve anti-aliased edges above 3/255.
 alpha=alpha.point(lambda v:0 if v<4 else v);im.putalpha(alpha);box=alpha.getbbox();assert box
 im=im.crop(box);sizes={}
 for size in [256,128,64]:
  copy=im.copy();copy.thumbnail((round(size*.84),round(size*.84)),Image.Resampling.LANCZOS)
  canvas=Image.new('RGBA',(size,size));canvas.alpha_composite(copy,((size-copy.width)//2,(size-copy.height)//2))
  paths={}
  for ext in ['png','webp']:
   dest=out/f"{a['id']}-{size}.{ext}";canvas.save(dest,**({'lossless':True,'method':6} if ext=='webp' else {'optimize':True}));paths[ext]=dest.relative_to(R).as_posix()
  sizes[str(size)]=paths
 manifest.append({'id':a['id'],'title':a['title'],'sizes':sizes})
 provenance.append({k:str(v) if isinstance(v,pathlib.Path) else v for k,v in a.items()}|{'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'alphaBox':list(box),'review':'See docs/uikit/REVIEW.md; resized alpha checked, originals retained externally.'})
(R/'assets/uikit/art.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
ledger=[json.loads(l) for l in (source/'spend.jsonl').read_text().splitlines() if l]
cost=sum(((a.get('usage') or {}).get('input_tokens',0)+(a.get('usage') or {}).get('output_tokens',0))*30/1e6 for a in ledger)
doc={'task':'D12a','capUsd':5,'conservativeEstimateUsd':cost,'costNote':'All input/output tokens valued conservatively at $30/M; not provider invoice. CDE reuse has no new API cost.','requests':len(ledger),'style':{'file':str(source/'raw/style.png'),'sha256':hashlib.sha256((source/'raw/style.png').read_bytes()).hexdigest(),'prompt':ledger[0]['prompt']},'ledger':ledger,'assets':provenance}
doc['webDerivatives']=[{'path':p.relative_to(R).as_posix(),'bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()} for p in sorted(out.iterdir())]
(R/'docs/uikit').mkdir(parents=True,exist_ok=True);(R/'docs/uikit/provenance.json').write_text(json.dumps(doc,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
style=Image.open(source/'raw/style.png');style.thumbnail((960,640));style.save(R/'docs/uikit/style-reference.webp',quality=90)
mp=R/'tools/pages_manifest.json';m=json.loads(mp.read_text(encoding='utf8'));m['include']=[a for a in m['include'] if not a['glob'].startswith('assets/uikit/')]
for p in sorted((R/'assets/uikit').rglob('*')):
 if p.is_file():m['include'].append({'glob':p.relative_to(R).as_posix(),'why':'D12a original UI kit; alpha derivatives documented in docs/uikit/provenance.json'})
mp.write_text(json.dumps(m,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
sheet=Image.new('RGB',(7*180,((len(jobs)+6)//7)*205),'#dce6e3');draw=ImageDraw.Draw(sheet)
font=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',14)
for i,a in enumerate(manifest):
 im=Image.open(R/a['sizes']['128']['png']);x=i%7*180;y=i//7*205;sheet.paste(im,(x+26,y+10),im);draw.text((x+8,y+146),a['id'],font=font,fill='#103b3f');draw.text((x+8,y+167),a['title'],font=font,fill='#103b3f')
sheet.save(source/'illustration-review.jpg',quality=92)
print(json.dumps({'assets':len(jobs),'requests':len(ledger),'conservativeEstimateUsd':cost,'derivativeBytes':sum(p.stat().st_size for p in out.iterdir())}))
