"""Read completed immutable census samples; never reruns or alters a simulation."""
import argparse,collections,gzip,json,math,sys
from pathlib import Path
from census import compare_raw,summarize,save,OUT,digest
CLASSES=['RC-exit','RC-claim','RC-cycle','RC-geom','RC-other']
def read(p):
    with gzip.open(p,'rt') as f:return json.load(f)
def analyze(out, incomplete_report=False):
    summary=summarize(out);details=[];allroots=[]
    for p in sorted((out/'sidecars').glob('*.json.gz')):
        raw=read(p);areas={tuple(r['center']):r for r in raw['rows']}
        for r in areas.values():
            r['_events']=[]
        eventPath=Path(str(p)+'.events.jsonl.gz')
        assert eventPath.exists() or sum(r['sampleCount'] for r in raw['rows'])==0,'missing nonempty event log'
        with (gzip.open(eventPath,'rt') if eventPath.exists() else open('/dev/null')) as stream:
            for line in stream:
                e=json.loads(line);areas[tuple(e['center'])]['_events'].append(e)
        for i,r in enumerate(raw['rows']):
            owners=[o for o in r['owners'] if o['duration']>60]
            bykey=collections.defaultdict(list)
            for e in r['_events']:
                if e['ownerWeight'] and e['junction']:
                    j=e['junction'];bykey[(e['subject']['id'],j['x'],j['z'])].append(e)
            full={c:{'ownerSeconds':0,'ownerEpisodes':0,'openEpisodes':0} for c in CLASSES}
            for o in owners:
                j=o['junction'];events=[e for e in bykey[(o['id'],j['x'],j['z'])] if o['start']<=e['time']<=o['end']]
                weights=collections.Counter()
                for e in events:weights[e['class']]+=e['ownerWeight']
                winners=[c for c,v in weights.items() if v==max(weights.values(),default=0)]
                cls=winners[0] if len(winners)==1 else 'RC-other'
                full[cls]['ownerSeconds']+=o['duration'];full[cls]['ownerEpisodes']+=1;full[cls]['openEpisodes']+=o['open']
                o['modalRoot']=cls;o['sampleClassWeights']=dict(weights);o['classificationSamples']=len(events)
            boxes={}
            for o in r['owners']:
                j=o['junction'];key=f"{j['x']},{j['z']}";b=boxes.setdefault(key,{'junction':j,'ownerHoldMax':0,'membershipSeconds':0,'claimSeconds':0,'openMemberships':0,'longOwners':0})
                b['ownerHoldMax']=max(b['ownerHoldMax'],o['duration']);b['membershipSeconds']+=o['duration'];b['claimSeconds']+=o['claimSeconds'];b['openMemberships']+=o['open'];b['longOwners']+=o['duration']>60
            clssec=sum(v['ownerSeconds'] for v in full.values())
            row={'file':p.name,'area':i,'center':r['center'],'updates':r['updates'],'prepares':r['prepares'],'lastTime':r['now'],'sampleCount':r['sampleCount'],'maxOwnerHold':r['maxOwnerHold'],'maxNativeStationary':r['maxNativeStationary'],'blockingClaimSeconds':r['blockingClaimSeconds'],'postThresholdClasses':r['classes'],'fullMembershipClasses':full,'longOwnerSeconds':clssec,'boxes':list(boxes.values()),'noDrain':next(x['noDrain'] for x in summary['rows'] if x['file']==p.name and x['area']==i),'tailResets':r['tailResets']}
            details.append(row)
            save(out/'classified-owners'/f'{p.stem}-{i}.json.gz',owners)
            for root in r['roots']:allroots.append({'file':p.name,'area':i,'center':r['center'],**root})
    expectedH={f'harness-t{t}-b{b}.json.gz' for t,b in [(1,25),(3,25),(1,10),(3,10),(1,22)]}
    expectedN={f'matrix-{m}-t{t}-s{seed}.json.gz' for m in [15,30] for t in [1,3] for seed in [1,2,3]}
    expected={(name,0) for name in expectedH}|{(name,i) for name in expectedN for i in range(3)}
    observed={(r['file'],r['area']) for r in details}
    coverage=observed==expected and len(details)==41
    if not incomplete_report:assert coverage,'exact cohort coverage'
    for r in details:
        frames=18000 if r['file'].startswith('matrix-15-') else 36000
        assert r['updates']==frames and abs(r['lastTime']-(frames-1)*.05)<1e-6 and r['prepares']>0,'incomplete census duration'
        if r['file'] in expectedN:assert r['center']==[[-5,72],[150,-455],[260,450]][r['area']]
    target=next(r for r in details if r['file']=='harness-t3-b25.json.gz')
    dominant=max(CLASSES,key=lambda c:target['fullMembershipClasses'][c]['ownerSeconds'])
    decision='J-c' if dominant=='RC-exit' else 'J-b' if dominant=='RC-claim' else 'NO_CANDIDATE'
    if summary['T_stall']>90 or not coverage:decision='NO_CANDIDATE'
    equality=compare_raw(OUT/'base-repro',out);save(out/'non-interference-final.json',equality)
    complete=read_json(out/'complete.json') if (out/'complete.json').exists() else None
    result={'completeCoverage':coverage,'missingRows':sorted(expected-observed),'incompleteReport':incomplete_report,'pass':summary['harnessRows']==5 and summary['headlineRows']==36 and complete=={'jobs':17,'failures':[]} and equality['pass'],'decision':decision,'dominantT3b25':dominant,'T_stall':summary['T_stall'] if coverage else None,'observedThresholdLowerBound':summary['T_stall'],'headlineMaxNoDrain':summary['headlineMaxNoDrain'],'rows':details,'top10Roots':sorted(allroots,key=lambda r:(-r['ownerSeconds'],-r['stationarySeconds']))[:10],'sourceHashes':read_json(out/'source-manifest.json'),'inputs':{str(p.relative_to(out)):digest(p) for p in sorted((out/'sidecars').glob('*.gz'))},'classification':'Modal 5s root class allocates the full continuous membership of each >60s episode; ties/no observations conservatively RC-other. Post-threshold sample weights also retained. All open intervals included. RC-cycle requires every cycle body to own an active reservation or controlPassed; controlPassed alone may be false on an internal/final link.'}
    save(out/'analysis.json.gz',result)
    print(json.dumps({k:result[k] for k in ['pass','decision','dominantT3b25','T_stall','headlineMaxNoDrain']}));return result

def read_json(p):return json.loads(p.read_text())
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--out',type=Path,required=True);p.add_argument('--incomplete-report',action='store_true');a=p.parse_args();r=analyze(a.out,a.incomplete_report);raise SystemExit(0 if r['pass'] else 1)
