"""Summarize the final hardware matrix and create review sheets. No software timings."""
import pathlib,json,csv,statistics,argparse,hashlib
from PIL import Image,ImageDraw,ImageFont
p=argparse.ArgumentParser();p.add_argument('--root',default=str(pathlib.Path(__file__).resolve().parents[3]));p.add_argument('--phase',default='final');a=p.parse_args();root=pathlib.Path(a.root);results=root/'horizon-results'
rows=[];summary={'complete':True,'configurations':[],'errors':[]};hashes=[];font=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',17)
def load(path):return json.loads(path.read_text(encoding='utf8'))
for gpu in ['igpu','dgpu']:
 for quality in ['lite','full']:
  before={};after={};locations={};reports=[]
  for phase in ['before','before-oblique','before-night',a.phase,'after-oblique','after-night']:
   folder=results/f'{gpu}-{quality}-{phase}';file=folder/'measurements.json'
   if not file.exists():summary['complete']=False;continue
   r=load(file);reports.append(r)
   if r.get('hardware') is False:raise RuntimeError('Software result in hardware matrix')
   if r['errors']:summary['errors'].append(dict(gpu=gpu,quality=quality,phase=phase,errors=r['errors']))
   if not phase.startswith('before'):hashes.append(r.get('sourceHashes'))
   dest=before if phase.startswith('before') else after
   for v in r['rows']:dest[v['view']['id']]=v;locations[(phase.startswith('before'),v['view']['id'])]=folder
  if not before or not after:summary['complete']=False;continue
  config={'gpu':gpu,'tier':reports[-1]['tier'],'renderer':reports[-1]['gpu'],'views':len(after),'jsErrors':sum(len(r['errors']) for r in reports)}
  if len(after)!=18:summary['complete']=False
  matched=[]
  for ident,b in after.items():
   if ident not in before:summary['complete']=False;continue
   av=before[ident];delta=b['calls']-av['calls'];matched.append((ident,av,b))
   rows.append(dict(gpu=gpu,tier=config['tier'],view=ident,calls_before=av['calls'],calls_after=b['calls'],delta_calls=delta,triangles_before=av['triangles'],triangles_after=b['triangles'],frame_p50_before=av['frameMs']['p50'],frame_p50_after=b['frameMs']['p50'],frame_p95_before=av['frameMs']['p95'],frame_p95_after=b['frameMs']['p95'],heap_MiB_before=av['memory']['heap']/1048576,heap_MiB_after=b['memory']['heap']/1048576,hlod_geometry_MiB=b['horizon']['geometryBytes']/1048576,hlod_terrain_MiB=b['horizon']['terrainGeometryBytes']/1048576,hlod_texture_MiB=b['horizon']['textureBytesEstimate']/1048576))
  config.update(maxAddedCalls=max(b['calls']-av['calls'] for _,av,b in matched),maxFarAddedCalls=max(b['calls']-av['calls'] for ident,av,b in matched if ident.startswith('far_')),maxResident=max(b['horizon']['resident'] for _,_,b in matched),peakHlodGeometryMiB=max(b['horizon']['geometryBytes']/1048576 for _,_,b in matched),textureMiB=max(b['horizon']['textureBytesEstimate']/1048576 for _,_,b in matched),maxTriangles=max(b['triangles'] for _,_,b in matched),frameP50MedianBefore=statistics.median(av['frameMs']['p50'] for _,av,_ in matched),frameP50MedianAfter=statistics.median(b['frameMs']['p50'] for _,_,b in matched),maxFrameP95Before=max(av['frameMs']['p95'] for _,av,_ in matched),maxFrameP95After=max(b['frameMs']['p95'] for _,_,b in matched))
  main=load(results/f'{gpu}-{quality}-{a.phase}/measurements.json')
  config['zoomTraces']=len(main.get('zoom',[]));config['zoomMaxHeights']=[z['trace'][-1]['y'] for z in main.get('zoom',[])];config['bootMs']=main['bootMs'];summary['configurations'].append(config)
  batches=[('horizon',[f'far_{i}' for i in range(8)]),('oblique',[f'oblique_{h}' for h in [150,300,600]]+['night_horizon_0','night_horizon_1']),('quick',['oblique_150','oblique_600','far_0','night_horizon_0'])]
  for label,ids in batches:
   available=[i for i in ids if i in before and i in after]
   if not available:continue
   w,h=640,360;canvas=Image.new('RGB',(w*2,(h+27)*len(available)),'#1a242b');d=ImageDraw.Draw(canvas)
   for index,ident in enumerate(available):
    for side,isbefore in enumerate([True,False]):
     path=locations[(isbefore,ident)]/f'{ident}.png';canvas.paste(Image.open(path).convert('RGB').resize((w,h)),(side*w,index*(h+27)))
     d.text((side*w+8,index*(h+27)+h+4),f'{gpu} T{config["tier"]} / {ident} / {"BEFORE" if isbefore else "AFTER"}',font=font,fill='white')
   canvas.save(root/f'horizon-{label}-{gpu}-{quality}.jpg',quality=90)
summary['sameFinalSource']=bool(hashes) and all(h==hashes[0] and h is not None for h in hashes)
repo=pathlib.Path(__file__).resolve().parents[2]
summary['matchesCheckout']=bool(hashes) and all(hashlib.sha256((repo/p).read_bytes()).hexdigest()==h for p,h in (hashes[0] or {}).items())
summary['complete']=summary['complete'] and summary['sameFinalSource'] and summary['matchesCheckout'] and not summary['errors']
summary['sourceHashes']=hashes[0] if hashes else {};summary['acceptedPhase']=a.phase
summary['metricsScope']='Main scene calls/triangles; RAF frame samples; Chrome heap and HLOD buffer estimates; busy shared host'
(root/'horizon-summary.json').write_text(json.dumps(summary,indent=2),encoding='utf8')
if rows:
 with (root/'horizon-measurements.csv').open('w',newline='',encoding='utf8') as f:w=csv.DictWriter(f,fieldnames=list(rows[0]));w.writeheader();w.writerows(rows)
print(json.dumps(summary,indent=2))
