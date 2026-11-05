"""Summarize E1aF raw measurements without treating a partial run as acceptance."""
from common import *
from traffic_cd9_analyze import read,summary,key
from analyze import compare
import argparse,collections,gzip,json,subprocess

def maybe(path):return read(path) if Path(path).exists() else None
def waits(label):
    result=[]
    for p in sorted((OUT/label/'walk-waits').glob('*.gz')):
        for row in read(p):
            if row['center'] is None:continue
            junctions=row['junctions']
            target=junctions.get('-211.000,116.000',{}).get('max',0)
            court=junctions.get('670.082,24.929',{}).get('max',0)
            totals=collections.defaultdict(float)
            for e in row['episodes']+row.get('openEpisodes',[]):
                if e['junction']=='670.082,24.929':totals[e['id']]+=e['seconds']
            result.append({'file':p.name,'center':row['center'],'targetMax':target,'courtMax':court,'courtCumulativeMax':max(totals.values(),default=0),'bodyOverlaps':row['bodyOverlaps']})
    return result

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--candidate',default='rng-no-cross');a=p.parse_args()
    base=summary('cd9',ATTACH/'cd9/src-own');flow={}
    for label in ['rng-base','rng-corner','rng-isolated','rng-pavement',a.candidate]:
        s=summary(label);ab=compare(base,s)
        flow[label]={k:ab[k] for k in ['counts','gateWorse','DMeanFailures']}
        flow[label]['changedScalars']=len(ab['changes'])
        flow[label]['complete']=maybe(OUT/label/'full-complete.json')
        flow[label]['headline']=s['headline'];flow[label]['harness']=s['harness']
    data={'flow':flow,'waits':{l:waits(l) for l in ['wait-base','wait-isolated','wait-pavement','wait-no-cross-centre']},
      'cpu':maybe(OUT/'e1af-final/perf/summary.json.gz'),
      'rng':maybe(OUT/'analysis'/f'rng-base-{a.candidate}-rng.json.gz'),
      'tests':{l:maybe(OUT/'tests'/f'{l}.json') for l in ['e1af-base-all','e1af-final-all','e1af-final-strict']}}
    save(OUT/'analysis/e1af-summary.json.gz',data)
    print(json.dumps({k:{label:v['counts'] for label,v in value.items()} if k=='flow' else {l:len(v) for l,v in value.items()} if k=='waits' else bool(value) for k,value in data.items()}))
if __name__=='__main__':main()
