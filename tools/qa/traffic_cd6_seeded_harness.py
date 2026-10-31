"""Identical per-bubble seeds on exact source bytes, with independent raw cells.

Each case loads a fresh query-qualified traffic.js module, resetting its private
production PRNG without editing any product source or exposing a seed setter.
Independent cases can run concurrently; CPU acceptance pairs stay serial.
"""
import argparse, gzip, hashlib, json
from concurrent.futures import ThreadPoolExecutor, as_completed
from traffic_cd6_work import ROOT, OUT
from traffic_cd6_accept import execute, read

def main(source,workers,blob_baselines=False):
    plan=OUT.parent/'cd5/deadend-plan.json.gz';observer=ROOT/'tools/qa/traffic_cd6_seeded_observer.mjs'
    plan_data=read(plan)['plan'];sampler=hashlib.sha256(observer.read_bytes()).hexdigest()
    versions=[('live','src-live-blob' if blob_baselines else 'src-live-exact'),('cd5','src-cd5-blob' if blob_baselines else 'src-cd5-exact'),('candidate-'+source.removeprefix('src-'),source)]
    def case_prefix(version,tier,index):
        tag=version+'-blob' if blob_baselines and version in ['live','cd5'] else version
        return OUT/f'seeded-harness/{tag}-t{tier}-b{index}'
    jobs=[(version,root,tier,index) for version,root in versions for tier in [1,3] for index in range(len(plan_data))]
    def run(job):
        version,root,tier,index=job;prefix=case_prefix(version,tier,index)
        execute(['node','--import','./tests/net/register.mjs',str(observer),str(OUT/root),str(prefix)+'.json.gz',str(plan)],
            prefix,{'HP_TIER':str(tier),'CD6_FRAMES':'36000','CD6_ONLY_INDEX':str(index)})
        d=read(str(prefix)+'.json.gz')
        assert d['samplerHash']==sampler and d['plan']==plan_data and d['frames']==36000
        assert len(d['cells'])==1 and d['cells'][0]['index']==index
        return job
    completed={}
    def merge(version,root,tier):
        data=None;cells=[];runs=[]
        for index in range(len(plan_data)):
            prefix=case_prefix(version,tier,index)
            d=read(str(prefix)+'.json.gz');data=data or d;cells.extend(d['cells']);runs.append(str(prefix)+'.run.json')
        data['cells']=sorted(cells,key=lambda c:c['index']);target=OUT/f'seeded-{version}-t{tier}'
        target.with_suffix('.json.gz').write_bytes(gzip.compress(json.dumps(data).encode()))
        target.with_suffix('.run.json').write_text(json.dumps({'exit':0,'source':root,'tier':tier,'frames':36000,
            'samplerHash':sampler,'seedPolicy':data['seedPolicy'],'caseRuns':runs},indent=1))
        print('COMPLETE',version,tier,len(cells),flush=True)
    with ThreadPoolExecutor(max_workers=workers) as pool:
        for future in as_completed([pool.submit(run,job) for job in jobs]):
            version,root,tier,index=future.result();done=completed.setdefault((version,root,tier),set());done.add(index)
            if len(done)==len(plan_data):merge(version,root,tier)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('source');parser.add_argument('--workers',type=int,default=6)
    parser.add_argument('--blob-baselines',action='store_true',default=True,help='Final live/CD5 baseline from literal Git blobs (default)')
    parser.add_argument('--archive-baselines',dest='blob_baselines',action='store_false',help='Historical exploratory archive exports only; final audit rejects this mode')
    args=parser.parse_args();main(args.source,args.workers,args.blob_baselines)
