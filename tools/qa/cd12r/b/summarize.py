"""Derive symptom tables from retained events, without rerunning any simulation.

E1c retirement also flips same-edge dir. Count a replan reversal only when the
recorded route was executed and the after-pose was NOT E1c retired. Raw events,
including those excluded from that classification, remain in the sidecar.
"""
import argparse
from collections import defaultdict
from common import *


def executed_replan(e):
    before,after=e['before'],e['after'];n=before['next'];r=e.get('replan')
    return (e['source']=='replan' and not after['retired'] and r is not None
            and n is not None and n['e']==before['e']==after['e']
            and n['dir']==after['dir']==(before['dir']^1)
            and r['next']['e']==n['e'] and r['next']['dir']==n['dir'])


def summarize(directory):
    directory=Path(directory);rows=[];events=[]
    for p in sorted(directory.glob('*.json.gz')):
        if not p.name.startswith(('matrix-','harness-')):continue
        data=read(p)
        if not isinstance(data,dict) or 'rows' not in data:continue
        for r in data['rows']:
            if r['frames']==0:continue  # original harness enumeration instance
            rev=[e for e in r['reversals'] if executed_replan(e)]
            retirement=[e for e in r['reversals'] if e['after']['retired']]
            releases=[c for c in r['calls'] if c['kind']=='release']
            stationary=sorted(e['replan']['stationaryPresentedBefore'] for e in rev)
            recent=defaultdict(list);paced=set()
            for e in rev:
                recent[e['id']]=[t for t in recent[e['id']] if e['t']-t<=120]+[e['t']]
                if len(recent[e['id']])>=2:paced.add(e['id'])
            waits=r['waits'];sites=[]
            for i,point in enumerate([[67,142],[-39.2,-4.24],[-64.938,85.294]]):
                near=[w for w in waits if i in w['nearSites']]
                sites.append({'point':point,'max':max([w['duration'] for w in near],default=0),
                    'over90':sum(w['duration']>90 for w in near),'reversals':sum(i in e['nearSites'] for e in rev),
                    'waits':sorted(near,key=lambda w:-w['duration'])})
            row={'source':str(p),'center':r['center'],'frames':r['frames'],'seconds':r['seconds'],
                 'visibleMax':max([w['duration'] for w in waits],default=0),'visibleOver90':sum(w['duration']>90 for w in waits),
                 'directionChanges':len(r['reversals']),'retirementDirectionChanges':len(retirement),
                 'replanReversals':len(rev),'pacing':len(paced),'chooseCalls':sum(e['kind']=='chooseNext' for e in r['calls']),
                 'releaseCalls':len(releases),'maxWaitAtReplanReversalChoice':max(stationary,default=0),
                 'choiceWaitQuantiles':[stationary[int(q*(len(stationary)-1))] if stationary else None for q in [.5,.9,.95,.99]],
                 'maxWaitAtAnyRelease':max([e['stationaryPresentedBefore'] for e in releases],default=0),
                 'rngTicks':len(r['rng']),'demandTicks':len(r['demand']),'rngLast':r['rng'][-1] if r['rng'] else None,
                 'sites':sites}
            rows.append(row)
            events.extend({'source':str(p),'center':r['center'],**e} for e in rev)
    out={'definition':'Executed replan reversal requires both recorded choose/release and before.next matching the executed same-edge direction. E1c retirements are separate. Visible waits use the original <0.2 m metric. No samples rerun or deleted.',
         'zoneLimit':'The raw sidecar zone.curve is conservative; mouth used unprovided spec.left/right and is not a valid eligibility oracle. Do not use allPavement/pavementMax to accept or reject a runtime. No runtime candidate was based on those fields.',
         'rows':rows,'events':events}
    save(directory/'derived.json.gz',out)
    print(json.dumps([{k:r[k] for k in ['source','center','visibleMax','visibleOver90','replanReversals','pacing','maxWaitAtReplanReversalChoice','maxWaitAtAnyRelease']} for r in rows]))
    return out


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('directory');a=p.parse_args();summarize(a.directory)
