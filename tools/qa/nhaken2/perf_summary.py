"""Summarise native paired evidence without changing the task thresholds."""
import argparse,json,statistics
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('--out',type=Path,required=True);a=p.parse_args();E=a.out
native=json.loads((E/'native-all.json').read_text());runs=[r for r in native['runs'] if 'bins' in r]
quietFile=E/'native-quiet.json';quiet=json.loads(quietFile.read_text()) if quietFile.exists() else None
summary={'sourceHashes':native.get('sourceHashes'),'complete':len(runs)==30 and not native['errors'] and native.get('serversStopped',False),'timings':[],'scene':[],'noiseRepeat':quiet is not None}
median=statistics.median
def noise(values):
 m=median(values);mad=median(abs(x-m) for x in values)
 return {'values':values,'median':m,'MAD':mad,'MADFraction':mad/m,'spreadFraction':(max(values)-min(values))/m}
for tier in [1,3]:
 prelim=[r for r in runs if r['tier']==tier and 'baseline' in r]
 pairs={i:{r['kind']:r for r in runs if r['tier']==tier and r.get('pair')==i} for i in range(6)}
 valid=[v for v in pairs.values() if set(v)=={'base','final'}]
 for view in ['entrance','interior','park-control']:
  for metric in ['frame','renderCPU']:
   for quantile in ['p50','p95']:
    if len(prelim)<3 or len(valid)<6:continue
    n=noise([r['bins'][view][metric][quantile] for r in prelim])
    base=[v['base']['bins'][view][metric][quantile] for v in valid];final=[v['final']['bins'][view][metric][quantile] for v in valid]
    b,f=median(base),median(final);limit=min(.05*b,max(.02*b,2*n['MAD']))
    q=[r for r in (quiet or {}).get('runs',[]) if r['tier']==tier and 'bins' in r]
    qn=noise([r['bins'][view][metric][quantile] for r in q]) if len(q)>=3 else None
    # The observed spread is retained alongside MAD. A noisy outlier cannot
    # silently disappear merely because a three-point MAD happened to be zero.
    noisy=max(n['MADFraction'],n['spreadFraction'])>.05
    resolved=not noisy or bool(qn and max(qn['MADFraction'],qn['spreadFraction'])<=.05)
    summary['timings'].append({'tier':tier,'bin':view,'metric':metric,'percentile':quantile,'preliminaryNoise':n,
      'pairedBase':base,'pairedFinal':final,'baseMedianMs':b,'finalMedianMs':f,'regressionMs':f-b,'regressionFraction':(f-b)/b,
      'limitMs':limit,'limitFraction':limit/b,'timingPass':f-b<=limit,'noiseOver5Percent':noisy,'quietNoise':qn,'noiseResolved':resolved})
  if len(valid)<6:continue
  callDeltas=[v['final']['bins'][view]['calls']['p50']-v['base']['bins'][view]['calls']['p50'] for v in valid]
  triDeltas=[v['final']['bins'][view]['triangles']['p50']-v['base']['bins'][view]['triangles']['p50'] for v in valid]
  sceneTris=[v['final']['inventory']['wholeScene']['triangles']-v['base']['inventory']['wholeScene']['triangles'] for v in valid]
  vegetationCalls=[v['final']['inventory']['installedVegetation']['calls']-v['base']['inventory']['installedVegetation']['calls'] for v in valid]
  textures=[v['final']['inventory']['wholeScene']['textureBytes']-v['base']['inventory']['wholeScene']['textureBytes'] for v in valid]
  summary['scene'].append({'tier':tier,'bin':view,'drawCallDeltas':callDeltas,'maxDrawCallDelta':max(callDeltas),'drawCallsPass':max(callDeltas)<=0,
    'renderedTriangleDeltas':triDeltas,'installedSceneTriangleDeltas':sceneTris,'triangleLimit':6000 if tier==1 else 12000,'trianglesPass':max(sceneTris)<=(6000 if tier==1 else 12000),
    'sharedVegetationCallDeltas':vegetationCalls,'vegetationCallsPass':max(vegetationCalls)<=1,'textureByteDeltas':textures})
summary['timingsPass']=len(summary['timings'])==24 and all(r['timingPass'] for r in summary['timings'])
summary['noisePass']=len(summary['timings'])==24 and all(r['noiseResolved'] for r in summary['timings'])
summary['scenePass']=len(summary['scene'])==6 and all(r['drawCallsPass'] and r['trianglesPass'] and r['vegetationCallsPass'] for r in summary['scene'])
summary['pass']=summary['complete'] and summary['timingsPass'] and summary['noisePass'] and summary['scenePass']
(E/'perf-summary.json').write_text(json.dumps(summary,indent=2))
print(json.dumps({k:v for k,v in summary.items() if k not in ['timings','scene','sourceHashes']},indent=2))
for r in summary['timings']:print('PERF',r['tier'],r['bin'],r['metric'],r['percentile'],round(r['baseMedianMs'],3),round(r['finalMedianMs'],3),'limit',round(r['limitMs'],3),'pass',r['timingPass'],'noise',r['noiseResolved'])
