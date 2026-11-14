#!/usr/bin/env python3
"""Summarise raw native paired bins; never substitute calls or a software run."""
import argparse,json,statistics,hashlib
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('directory');a=p.parse_args();E=Path(a.directory)
s=json.loads((E/'native-perf.json').read_text());out={'sourceHashes':s.get('sourceHashes'),'complete':False,'errors':s['errors'],'bins':[],'method':'Six interleaved pairs per tier; changed N160 view and protected N003 control. Per bin: 10 s warm, 30 s raw frame/render CPU sample. Threshold min(5% B,max(2% B,2*baseline MAD)); noise is baseline range/median.'}
repeat=json.loads((E/'native-noise.json').read_text()) if (E/'native-noise.json').exists() else None
root=Path(__file__).resolve().parents[3]
sourceCurrent=all(hashlib.sha256((root/name).read_bytes()).hexdigest()==sha for name,sha in s.get('sourceHashes',{}).items())
repeatValid=bool(repeat and len(repeat['runs'])==6 and repeat.get('finished') and not repeat['errors'] and repeat.get('sourceHashes')==s.get('sourceHashes'))
median=statistics.median
for tier in [1,3]:
 runs=[r for r in s['runs'] if r['tier']==tier];noise=[r for r in runs if 'noise' in r]
 for view in ['N160','N003']:
  for metric in ['frame','renderCPU']:
   for quant in ['p50','p95']:
    def value(r):return next(v for v in r['views'] if v['id']==view)['timings'][metric][quant]
    pairs={}
    for r in runs:
     if 'pair' in r:pairs.setdefault(r['pair'],{})[r['kind']]=value(r)
    pairs=[pairs[k] for k in sorted(pairs) if set(pairs[k])=={'base','final'}]
    if len(noise)<3 or len(pairs)<6:continue
    initial=[value(r) for r in noise];B=median([v['base'] for v in pairs]);F=median([v['final'] for v in pairs]);M=median(initial);mad=median([abs(v-M) for v in initial]);noiseRel=(max(initial)-min(initial))/M if M else 0
    repeatValues=[value(r) for r in repeat['runs'] if r['tier']==tier] if repeatValid else []
    repeatRel=(max(repeatValues)-min(repeatValues))/median(repeatValues) if len(repeatValues)==3 and median(repeatValues) else None
    noiseUnresolved=noiseRel>.05 and (repeatRel is None or repeatRel>.05)
    usedMAD=median([abs(v-median(repeatValues)) for v in repeatValues]) if noiseRel>.05 and len(repeatValues)==3 else mad
    limit=min(.05*B,max(.02*B,2*usedMAD));delta=median([v['final']-v['base'] for v in pairs])
    row={'tier':tier,'view':view,'metric':metric,'quantile':quant,'noiseValues':initial,'noiseRangeRelative':noiseRel,'baselineMAD':usedMAD,'initialBaselineMAD':mad,'pairs':pairs,'baseMedian':B,'finalMedian':F,'pairedMedianDelta':delta,'relativeDelta':delta/B if B else 0,'allowedDelta':limit,'noiseOver5Percent':noiseRel>.05,'repeatNoiseValues':repeatValues,'repeatNoiseRangeRelative':repeatRel,'noiseUnresolved':noiseUnresolved,'timingPass':delta<=limit,'status':'FAIL' if noiseUnresolved or delta>limit else 'PASS'}
    out['bins'].append(row)
out['complete']=len(out['bins'])==16 and len(s['runs'])==30 and bool(s.get('finished')) and sourceCurrent
out['status']='PASS' if out['complete'] and not out['errors'] and all(r['status']=='PASS' for r in out['bins']) else 'FAIL'
out['repeatNoiseRequired']=any(r['noiseOver5Percent'] and r['repeatNoiseRangeRelative'] is None for r in out['bins'])
out['noiseRepeatComplete']=repeatValid
out['runtimeSourcesCurrent']=sourceCurrent
(E/'perf-summary.json').write_text(json.dumps(out,indent=2));print(json.dumps({'complete':out['complete'],'status':out['status'],'repeatNoiseRequired':out['repeatNoiseRequired'],'bins':len(out['bins'])}))
