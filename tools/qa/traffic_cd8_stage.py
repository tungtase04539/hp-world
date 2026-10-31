"""Run validation stages sequentially, with one shared six-slot guarded queue."""
import argparse,json,time
from itertools import zip_longest
from pathlib import Path
import ijson
from traffic_cd8_run import OUT,EVIDENCE,dump,run_queue,jobs_for
from traffic_cd8_analyze import summarize,compare,headline,harness,openraw

def normalized_events(path):
    with openraw(path) as f:
        for prefix,event,value in ijson.parse(f,use_float=True):
            if prefix in ['source','samplerHash']:continue
            if prefix=='' and event=='map_key' and value in ['source','samplerHash']:continue
            yield prefix,event,value

def spotcheck():
    checks=[]
    for label,tier,seed in [('live',1,1),('cd5',3,3)]:
        fresh=OUT/f'src-{label}/matrix-15/t{tier}-s{seed}.json.gz'
        historical=EVIDENCE/(f'cd2/pending-owner-matrix-live/t{tier}-s{seed}.json' if label=='live' else f'cd5/final3/t{tier}-s{seed}.json')
        a,b=headline(historical),headline(fresh)
        checks.append({'kind':'headline','version':label,'tier':tier,'seed':seed,
            'metricEqual':[x['D']==y['D'] for x,y in zip(a,b)],
            'binsEqual':[x['crossingMinutes']==y['crossingMinutes'] and x['stoppedByMinute']==y['stoppedByMinute'] for x,y in zip(a,b)],'fresh':str(fresh),'historical':str(historical)})
    for label,tier,index in [('live',1,22),('cd5',3,14)]:
        fresh=OUT/f'src-{label}/harness/t{tier}-b{index}.json.gz'
        historical=EVIDENCE/f'cd6/seeded-harness/{label}-blob-t{tier}-b{index}.json.gz'
        different=next(((i,a,b) for i,(a,b) in enumerate(zip_longest(normalized_events(fresh),normalized_events(historical))) if a!=b),None)
        checks.append({'kind':'harness','version':label,'tier':tier,'bubble':index,'allPayloadEqual':different is None,'firstDifference':different,'fresh':str(fresh),'historical':str(historical)})
    dump(OUT/'SPOTCHECKS.json',checks)
    print('SPOTCHECKS',json.dumps(checks,ensure_ascii=True),flush=True)

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--after',type=Path);p.add_argument('--baselines',action='store_true');p.add_argument('sources',nargs='*');a=p.parse_args()
    if a.after:
        while not a.after.exists():time.sleep(5)
        completion=json.loads(a.after.read_text(encoding='utf-8'));assert not completion['failed'],completion
    if a.baselines:
        baseline=summarize('src-base');cd5=json.loads((OUT/'cd5-summary.json').read_text(encoding='utf-8'))
        result=compare(cd5,baseline);dump(OUT/'AB-cd5-src-base.json',result)
        print('BASE',json.dumps({k:v for k,v in result.items() if k!='changes'}),flush=True)
        jobs=json.loads((OUT/'spotchecks-queue.json').read_text(encoding='utf-8'))
        jobs+=jobs_for('src-live','matrix')
        jobs=list({j['id']:j for j in jobs}.values());plan=OUT/'baseline-queue.json';dump(plan,jobs);run_queue(plan)
        spotcheck()
    for source in a.sources:
        plan=OUT/(source+'-full-queue.json');run_queue(plan)
        result=summarize(source)
        before='cd5' if source=='src-port' else 'src-port'
        comparison=compare(json.loads((OUT/(before+'-summary.json')).read_text(encoding='utf-8')),result)
        dump(OUT/f'AB-{before}-{source}.json',comparison)
        print('AB',json.dumps({k:v for k,v in comparison.items() if k!='changes'}),flush=True)
