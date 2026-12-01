"""Four adjacent alternating AB/BA pairs per tier, with no other simulation."""
from pathlib import Path
import argparse,gzip,json,os,subprocess,statistics,time
from traffic_cd9_run import ROOT,OUT,ATTACH,save

def run(candidate,label,frames):
    # Refuse to compete with a headline/harness/motion process.
    processes=subprocess.check_output(['ps','-eo','args'],text=True).splitlines()
    active=[line for line in processes if line.startswith('node ') and any(x in line for x in ['traffic_jam_metrics','harness.mjs','traffic_cd9_motion','traffic_cd9_perf.mjs','--test'])]
    assert not active, 'simulation queue must drain first'
    dest=OUT/label/'perf';dest.mkdir(parents=True,exist_ok=True);pairs=[]
    save(dest/'quiet-start.json',{'time':time.time(),'activeSimulations':active,
                                'source':str(candidate),'frames':frames,'pairsPerTier':4,'tiers':[1,2]})
    for tier in [1,2]:
        for pair in range(4):
            order=['cd8','candidate'] if pair%2==0 else ['candidate','cd8'];data={}
            for version in order:
                source=ATTACH/'cd8/src-own' if version=='cd8' else Path(candidate)
                prefix=dest/f't{tier}-p{pair}-{version}';start=time.time()
                command=['node','--max-old-space-size=512','--import','./tests/net/register.mjs','--import','./tools/qa/traffic_cd8_seed_register.mjs','tools/qa/traffic_cd9_perf.mjs',str(source),str(prefix)+'.json.gz',str(frames)]
                with open(str(prefix)+'.log','w') as log:code=subprocess.call(command,cwd=ROOT,env={**os.environ,'HP_TIER':str(tier),'CD8_HARNESS_SEED':'1'},stdout=log,stderr=subprocess.STDOUT)
                save(str(prefix)+'.run.json',dict(command=command,start=start,end=time.time(),exit=code));assert code==0
                with gzip.open(str(prefix)+'.json.gz','rt') as f:data[version]=json.load(f)
            pairs.append({'tier':tier,'pair':pair,'order':order,'areas':[{'center':a['center'],'beforeCPU':a['cpuMs'],'afterCPU':b['cpuMs'],'ratio':b['cpuMs']['mean']/a['cpuMs']['mean'],'stateEqual':a['stateHash']==b['stateHash'],'beforeHash':a['stateHash'],'afterHash':b['stateHash']} for a,b in zip(data['cd8']['results'],data['candidate']['results'])]})
            save(dest/'pairs.json.gz',pairs);print(tier,pair,[round(a['ratio'],4) for a in pairs[-1]['areas']],flush=True)
    save(dest/'summary.json.gz',summarize(pairs))

def summarize(pairs):
    rows=[]
    for tier in [1,2]:
        p=[r for r in pairs if r['tier']==tier]
        ratios=[sum(a['afterCPU']['mean'] for a in r['areas'])/sum(a['beforeCPU']['mean'] for a in r['areas']) for r in p]
        areas=[]
        for index in range(len(p[0]['areas'])):
            measured=[r['areas'][index] for r in p]
            area_ratios=[r['ratio'] for r in measured]
            areas.append({'center':measured[0]['center'],'meanRatio':statistics.mean(area_ratios),
                          'medianRatio':statistics.median(area_ratios),'ratios':area_ratios,
                          'beforeMeanMs':statistics.mean(r['beforeCPU']['mean'] for r in measured),
                          'afterMeanMs':statistics.mean(r['afterCPU']['mean'] for r in measured),
                          'allStateHashesEqual':all(r['stateEqual'] for r in measured)})
        rows.append({'tier':tier,'pairs':len(p),'ratios':ratios,'medianRatio':statistics.median(ratios),
                     'meanRatio':statistics.mean(ratios),'pass':statistics.mean(ratios)<=1.05,'areas':areas,
                     'beforeMeanMs':statistics.mean(a['beforeMeanMs'] for a in areas),
                     'afterMeanMs':statistics.mean(a['afterMeanMs'] for a in areas)})
    return rows

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('candidate');p.add_argument('label');p.add_argument('--frames',type=int,default=12000);a=p.parse_args();run(a.candidate,a.label,a.frames)
