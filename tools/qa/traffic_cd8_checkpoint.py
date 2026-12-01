"""Record the mandatory CD8 stop from completed jobs, without starting work.

Run only after the configured checkpoint. Running simulations must finish on
their own; this tool neither terminates processes nor launches validation.
"""
import json, time
from pathlib import Path
from traffic_cd8_run import OUT, ROOT, QUIET, dump, free_ram


def read(path):
    return json.loads(Path(path).read_text(encoding='utf-8'))


def coverage(source,checkpoint):
    jobs=read(OUT/(source+'-full-queue.json'))
    rows=[]
    for job in jobs:
        path=Path(job['prefix']+'.run.json')
        rows.append(read(path) if path.exists() else {'id':job['id'],'notStarted':True})
    return {'planned':len(jobs),'completed':sum(r.get('exit')==0 for r in rows),
            'notStarted':[r['id'] for r in rows if r.get('notStarted')],
            'unfinished':[r['id'] for r in rows if not r.get('notStarted') and r.get('exit') is None],
            'completedByCheckpoint':sum(r.get('exit')==0 and r['ended']<=checkpoint for r in rows)}


def main():
    start=read(OUT/'START.json');checkpoint=start['epoch']+start['checkpointMinutes']*60
    assert time.time()>=checkpoint,'The mandatory checkpoint has not arrived'
    ready=OUT/'CHECKPOINT_READY.json'
    assert not ready.exists() or read(ready)['time']>checkpoint,'Items 1-2 finished in time; continue the authorized round'
    decision_path=OUT/'CHECKPOINT.json'
    if decision_path.exists():assert read(decision_path)['items12Complete'] is False
    sources=['src-base','src-port','src-own','src-chain','src-bulbs','src-tring']
    cells={s:coverage(s,checkpoint) for s in sources}
    assert all(cells[s]['completed']==cells[s]['planned'] for s in sources[:4]),'Finish item 1 before stopping'
    active=[]
    for path in OUT.rglob('*.run.json'):
        row=read(path)
        if row.get('exit') is None:active.append(row['id'])
    assert not active,{'runningJobsMustFinish':active}
    jobs=read(OUT/'src-tring-full-queue.json')
    assert all(job.get('notAfter',float('inf'))<=checkpoint for job in jobs),'The remaining queue must refuse post-checkpoint launches'
    manifest=read(OUT/'src-own/manifest.json')
    assert all((ROOT/name).read_bytes().replace(b'\r\n',b'\n')==(OUT/'src-own'/name).read_bytes().replace(b'\r\n',b'\n') for name in manifest['files'])
    now=time.time()
    if not decision_path.exists():
        dump(decision_path,{'time':now,'items12Complete':False,
            'reason':'Full small-repair A/B and its matched second-seed analysis were not certified before the mandatory checkpoint.',
            'quietAtRecord':QUIET.exists()})
    dump(OUT/'CHECKPOINT_AUDIT.json',{'time':now,'checkpoint':checkpoint,'items12Complete':False,
        'source':'src-own','coverage':cells,'quietAtRecord':QUIET.exists(),'freeRamAtRecord':free_ram(),
        'activeJobs':active,'queueDeadlineEnforced':True,'measuredProductMatches':True})
    dump(OUT/'SELECTION.json',{'time':now,'source':'src-own','pieces':['perf-own'],
        'reason':'Mandatory checkpoint stop; retain only the fully measured base after reverting the regressive chain piece.'})
    decisions=read(OUT/'DECISIONS.json')
    decisions['summary']='The mandatory checkpoint stops this round with item 1 complete and item 2 incomplete. Port-perf and perf-own are retained with exact measured scalar equality. The original merge-chain bypass and both measured small-repair implementations are rejected. T-projection coverage is partial and already regressive; the second-seed checks did not complete. Prepared scouts and performance changes remain outside the product. Missing acceptance evidence fails the unchanged gates.'
    for row in decisions['pieces']:
        if row['decision']=='unmeasured':row['reason']='Prepared outside product; no simulation evidence. The mandatory checkpoint stopped the round before this lower-priority scout could start.'
    dump(OUT/'DECISIONS.json',decisions)
    print(json.dumps({'source':'src-own','coverage':cells,'checkpointStop':True}))


if __name__=='__main__':main()
