"""Bounded resumable replay queue; writing limit=0 drains before CPU pairs."""
import argparse, json, time
from concurrent.futures import ThreadPoolExecutor, wait, FIRST_COMPLETED
from traffic_cd7_work import OUT, execute, matrix_jobs, harness_jobs, write

QUEUE=OUT/'queue'

def enqueue(label,mode,priority=100,indices=None):
    jobs=(matrix_jobs(label) if mode in ['matrix','all'] else [])
    jobs+=(harness_jobs(label,indices) if mode in ['harness','all'] else [])
    for command,prefix,env in jobs:
        path=QUEUE/f'{priority:04d}-{prefix.parent.name}-{prefix.name}.json'
        if not path.exists():write(path,{'command':command,'prefix':str(prefix),'env':env})

def run():
    QUEUE.mkdir(parents=True,exist_ok=True)
    # The initial port driver owns its slots until its last A/B is written.
    # Remaining interrupted near-end jobs are resumed by this same queue.
    prerequisites=[OUT/'ab-port-heading.json.gz']
    while not all(p.exists() for p in prerequisites):time.sleep(1)
    active={};claimed=set();exclusive=set()
    with ThreadPoolExecutor(max_workers=8) as pool:
        while True:
            limit=int((QUEUE/'limit').read_text()) if (QUEUE/'limit').exists() else 6
            assert 0<=limit<=8
            for path in sorted(QUEUE.glob('*.json')):
                if exclusive:break
                if path.name=='status.json' or path in claimed or path.with_suffix('.done').exists():continue
                if len(active)>=limit:break
                job=json.loads(path.read_bytes())
                if job.get('exclusive') and active:break
                claimed.add(path)
                future=pool.submit(execute,job['command'],job['prefix'],job['env']);active[future]=path
                if job.get('exclusive'):exclusive.add(future);break
            write(QUEUE/'status.json',{'time':time.time(),'limit':limit,'active':[p.name for p in active.values()]})
            if not active:
                if (QUEUE/'stop').exists():return
                time.sleep(1);continue
            done,_=wait(active,timeout=1,return_when=FIRST_COMPLETED)
            for future in done:
                path=active.pop(future)
                exclusive.discard(future)
                try:future.result();path.with_suffix('.done').write_text('complete\n')
                except Exception as error:
                    (QUEUE/'limit').write_text('0\n')
                    path.with_suffix('.failed').write_text(str(error));raise

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('mode',choices=['run','matrix','harness','all'])
    p.add_argument('label',nargs='?');p.add_argument('--priority',type=int,default=100);p.add_argument('--indices')
    a=p.parse_args()
    if a.mode=='run':run()
    else:enqueue(a.label,a.mode,a.priority,list(map(int,a.indices.split(','))) if a.indices else None)
