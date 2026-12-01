"""One predeclared four-pair TIER 2 extension; retain every original sample."""
import argparse,gzip,json,os,shutil,subprocess,time
from pathlib import Path
from traffic_cd9_run import ROOT,OUT,ATTACH,save
from traffic_cd9_perf import summarize

def read(path):
    with gzip.open(path,'rt') if str(path).endswith('.gz') else open(path) as f:return json.load(f)

def run(label,source):
    dest=OUT/label/'perf';plan=read(dest/'extension-plan.json')
    assert plan['additionalPairs']==4 and plan['tier']==2 and plan['frames']==48000
    assert not (dest/'extension-complete.json').exists()
    active=[s for s in subprocess.check_output(['ps','-eo','args'],text=True).splitlines()
            if s.startswith('node ') and any(x in s for x in ['traffic_jam_metrics','harness.mjs','traffic_cd9_motion','traffic_cd9_perf.mjs','--test'])]
    assert not active,active
    save(dest/'quiet-extension-start.json',{'time':time.time(),'activeSimulations':active,'plan':plan})
    pairs=read(dest/'pairs.json.gz');assert len(pairs)==8
    for name in ['pairs','summary']:
        archive=dest/f'initial-{name}.json.gz';assert not archive.exists()
        shutil.copyfile(dest/f'{name}.json.gz',archive)
    for pair in range(4,8):
        order=['cd8','candidate'] if pair%2==0 else ['candidate','cd8'];data={}
        for version in order:
            root=ATTACH/'cd8/src-own' if version=='cd8' else Path(source)
            prefix=dest/f't2-p{pair}-{version}';assert not Path(str(prefix)+'.run.json').exists()
            command=['node','--max-old-space-size=512','--import','./tests/net/register.mjs','--import','./tools/qa/traffic_cd8_seed_register.mjs','tools/qa/traffic_cd9_perf.mjs',str(root),str(prefix)+'.json.gz',str(plan['frames'])]
            start=time.time()
            with open(str(prefix)+'.log','w') as log:
                code=subprocess.call(command,cwd=ROOT,env={**os.environ,'HP_TIER':'2','CD8_HARNESS_SEED':'1'},stdout=log,stderr=subprocess.STDOUT)
            save(str(prefix)+'.run.json',dict(command=command,start=start,end=time.time(),exit=code));assert code==0
            data[version]=read(str(prefix)+'.json.gz')
        pairs.append({'tier':2,'pair':pair,'order':order,'areas':[
            {'center':a['center'],'beforeCPU':a['cpuMs'],'afterCPU':b['cpuMs'],
             'ratio':b['cpuMs']['mean']/a['cpuMs']['mean'],'stateEqual':a['stateHash']==b['stateHash'],
             'beforeHash':a['stateHash'],'afterHash':b['stateHash']}
            for a,b in zip(data['cd8']['results'],data['candidate']['results'])]})
        save(dest/'pairs.json.gz',pairs);print('extension pair',pair+1,[a['ratio'] for a in pairs[-1]['areas']],flush=True)
    save(dest/'summary.json.gz',summarize(pairs))
    save(dest/'extension-complete.json',{'time':time.time(),'pairs':len(pairs),'tier2Pairs':8})

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('label');p.add_argument('source');a=p.parse_args();run(a.label,a.source)
