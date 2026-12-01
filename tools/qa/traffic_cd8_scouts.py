"""After the small-repair A/B, run whole-matrix scouts in a single queue.

This coordinator deliberately does not edit product source in the worktree.
It honors the checkpoint by refusing new scout stages unless items 1 and 2
have completed before that checkpoint.
"""
import argparse,json,time
from traffic_cd8_run import OUT,EVIDENCE,MAIN,dump,run_queue,jobs_for
from traffic_cd8_analyze import summarize,compare,harness
from traffic_cd8_seed import prepare as seed_plan

def main():
    checkpoint=json.loads((OUT/'START.json').read_text(encoding='utf-8'))['epoch']+150*60
    required=[OUT/(s+'-full-queue.json.complete.json') for s in ['src-port','src-own','src-chain','src-bulbs','src-tring']]
    while not all(p.exists() for p in required):
        if time.time()>=checkpoint:
            dump(OUT/'CHECKPOINT.json',{'time':time.time(),'items12Complete':False,'missing':[str(p) for p in required if not p.exists()]});return
        time.sleep(5)
    # A guarded queue may publish its cancellation result exactly as the
    # checkpoint arrives. Check the deadline again after the waiting loop.
    if time.time()>=checkpoint:
        dump(OUT/'CHECKPOINT.json',{'time':time.time(),'items12Complete':False,
            'reason':'Required full A/B prerequisites were not certified before the mandatory checkpoint.',
            'quietAtRecord':(EVIDENCE.parent/'QUIET').exists()});return
    assert all(not json.loads(p.read_text(encoding='utf-8'))['failed'] for p in required)
    seed_queue=seed_plan('src-port','src-tring')
    seed_jobs=json.loads(seed_queue.read_text(encoding='utf-8'))
    for job in seed_jobs:job['notAfter']=checkpoint
    dump(seed_queue,seed_jobs);run_queue(seed_queue)
    completion=json.loads((OUT/(seed_queue.name+'.complete.json')).read_text(encoding='utf-8'))
    runs=[json.loads((OUT/(job['id']+'.run.json')).read_text(encoding='utf-8')) for job in seed_jobs if (OUT/(job['id']+'.run.json')).exists()]
    if completion['failed'] or len(runs)!=len(seed_jobs) or any(r.get('ended',float('inf'))>checkpoint for r in runs):
        dump(OUT/'CHECKPOINT.json',{'time':time.time(),'items12Complete':False,'reason':'The required matched second-seed checks were not complete at the mandatory checkpoint.','quietAtRecord':(EVIDENCE.parent/'QUIET').exists()});return
    second=[]
    for index,metric in [(10,'spurMax'),(14,'spurOver120')]:
        rows={source:harness(OUT/source/f'seed-2/t1-b{index}.json.gz')[0] for source in ['src-port','src-tring']}
        second.append({'tier':1,'bubble':index,'seed':2,'metric':metric,'before':rows['src-port'][metric],'after':rows['src-tring'][metric]})
    dump(OUT/'SECOND_SEED_RESULTS.json',second)
    if time.time()>=checkpoint:
        dump(OUT/'CHECKPOINT.json',{'time':time.time(),'items12Complete':False,'reason':'Second-seed analysis did not finish before the mandatory checkpoint.','quietAtRecord':(EVIDENCE.parent/'QUIET').exists()});return
    dump(OUT/'CHECKPOINT_READY.json',{'time':time.time(),'items12Complete':True,'secondSeedComplete':True})
    before=summarize('src-port')
    # Every scout receives the entire matrix early, without locally selecting
    # only favourable cells. No other simulation coordinator runs alongside.
    for source in ['src-adjacent','src-round-ped','src-slot','src-chain-stopped']:
        run_queue(OUT/(source+'-full-queue.json'))
        result=compare(before,summarize(source));dump(OUT/f'AB-src-port-{source}.json',result)
        print('SCOUT',json.dumps({k:v for k,v in result.items() if k!='changes'}),flush=True)
    # The disc reject preserves the pair-work schedule. Compare full-tour
    # hashes in both tiers before it can become part of the final candidate.
    jobs=[]
    for tier in [1,3]:
        for source in ['src-port','src-radial','src-batch']:
            prefix=OUT/source/f'hash-tour/t{tier}'
            jobs.append({'id':prefix.relative_to(OUT).as_posix(),'prefix':str(prefix),'kind':'untimed-state-tour',
                'command':['node','--max-old-space-size=512','--expose-gc','--import','./tests/net/register.mjs','--import','./tools/qa/traffic_cd8_state_register.mjs',str(EVIDENCE/'cd5/memtour_fixed.mjs'),str(OUT/source/'js'),'60','12',str(prefix)+'.json'],
                'env':{'HP_TIER':str(tier),'TRAFFIC_FIXED_TOUR':str(EVIDENCE/'cd5/perf-final3/tour.json'),'CD8_STATE_TOUR_MAIN':str(EVIDENCE/'cd5/memtour_fixed.mjs')}})
    plan=OUT/'radial-hash-queue.json';dump(plan,jobs);run_queue(plan,workers=6)
    from traffic_cd8_perf import read
    results=[]
    for tier in [1,3]:
        rows={source:read(OUT/source/f'hash-tour/t{tier}') for source in ['src-port','src-radial']}
        results.append({'tier':tier,'stateHashes':{s:r['stateHash'] for s,r in rows.items()},
            'exactStateHashes':{s:r['exactStateHash'] for s,r in rows.items()},
            'equal':rows['src-port']['stateHash']==rows['src-radial']['stateHash'] and rows['src-port']['exactStateHash']==rows['src-radial']['exactStateHash'],
            'sameTour':rows['src-port']['tourHash']==rows['src-radial']['tourHash']})
    dump(OUT/'RADIAL_HASHES.json',results)
    results=[]
    for tier in [1,3]:
        rows={source:read(OUT/source/f'hash-tour/t{tier}') for source in ['src-radial','src-batch']}
        results.append({'tier':tier,'stateHashes':{s:r['stateHash'] for s,r in rows.items()},
            'exactStateHashes':{s:r['exactStateHash'] for s,r in rows.items()},
            'equal':rows['src-radial']['stateHash']==rows['src-batch']['stateHash'] and rows['src-radial']['exactStateHash']==rows['src-batch']['exactStateHash'],
            'sameTour':rows['src-radial']['tourHash']==rows['src-batch']['tourHash']})
    dump(OUT/'BATCH_HASHES.json',results)
    dump(OUT/'SCOUTS_COMPLETE.json',{'time':time.time(),'sources':['src-adjacent','src-round-ped','src-slot','src-chain-stopped','src-radial','src-batch']})

if __name__=='__main__':main()
