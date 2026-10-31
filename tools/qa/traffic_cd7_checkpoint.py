"""Record the required halfway decision from complete raw headline replays."""
import argparse, time
from datetime import datetime, timezone
from traffic_cd7_work import OUT, read, write
from traffic_cd7_compare import headline

def main(wait=False):
    clock=read(OUT/'TASK_CLOCK.json');start=datetime.fromisoformat(clock['startedUtc']).timestamp()
    halfway=start+clock['halfwayMinutes']*60
    if wait:
        while time.time()<halfway:time.sleep(min(30,halfway-time.time()))
    now=time.time();assert now>=halfway,'The halfway checkpoint is not due yet'
    def summary(label):
        short,long=headline(label,15),headline(label,30)
        rows=[*short.values(),*long.values()]
        return {'short':len(short),'long':len(long),
            'maxStationary':max((r['diagnostic']['maxStationary'] for r in rows),default=None),
            'cycleSamples':sum(r['diagnostic']['cycleSamples'] for r in rows),
            'safety':sum(r['safety'] for r in rows)}
    base=summary('cd5');rows=[]
    for directory in sorted(OUT.glob('matrix-*-15')):
        label=directory.name[len('matrix-'):-len('-15')]
        if label in ['cd5','live'] or label.startswith('port-'):continue
        try:r=summary(label)
        except (OSError,ValueError,EOFError):continue
        if (r['short'],r['long'])!=(base['short'],base['long']):continue
        r['label']=label;r['improvedFailedGates']=[]
        if base['maxStationary']>120>=r['maxStationary']:r['improvedFailedGates'].append('headline stationary limit')
        if base['cycleSamples'] and not r['cycleSamples']:r['improvedFailedGates'].append('headline zero cycles')
        rows.append(r)
    improved=any(r['improvedFailedGates'] and not r['safety'] for r in rows)
    result={'atUtc':datetime.fromtimestamp(now,timezone.utc).isoformat(),'elapsedMinutes':(now-start)/60,
        'baseline':base,'completeCandidates':rows,'improved':improved,'action':'continue' if improved else 'report and stop'}
    write(OUT/'HALFWAY_CHECKPOINT.json',result);print(result,flush=True)

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--wait',action='store_true');main(p.parse_args().wait)
