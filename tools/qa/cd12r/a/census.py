"""Frozen-runner census, one simulation at a time; never edits a sealed runtime."""
import argparse, gzip, json, os, sys, shutil, subprocess, time, hashlib
from pathlib import Path
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[3]
os.environ.setdefault('CD9_ATTACH','/work/attach/CD10')
sys.path.insert(0,str(ROOT/'tools/qa'))
from traffic_cd9_run import jobs,launch,save,digest,SOURCES,OUT
sys.path.insert(0,str(ROOT/'tools/qa/cd12b'))
from reproduce import norm,differences

def compare_raw(before,after):
    rows=[]
    for p in sorted(after.glob('**/*.json.gz')):
        rel=p.relative_to(after)
        if rel.parts[0]!='harness' and not rel.parts[0].startswith('matrix-'):continue
        q=before/rel
        if not q.exists():rows.append({'file':str(rel),'equal':False,'missing':True});continue
        try:
            with gzip.open(p,'rt') as f:a=json.load(f)
            with gzip.open(q,'rt') as f:b=json.load(f)
        except (OSError, EOFError, ValueError) as error:
            rows.append({'file':str(rel),'equal':False,'incompleteRaw':str(error)});continue
        delta=differences(norm(b),norm(a))
        rows.append({'file':str(rel),'equal':not delta,'differences':delta[:30],'beforeSHA256':digest(q),'afterSHA256':digest(p)})
    return {'pass':bool(rows) and all(x['equal'] for x in rows),'files':rows,'excluded':['root','revision','sourceHashes','source','wallS','results[].fleet.ms']}

def summarize(out):
    rows=[]
    for p in sorted((out/'sidecars').glob('*.json.gz')):
        with gzip.open(p,'rt') as f:r=json.load(f)
        for i,row in enumerate(r['rows']):
            intervals=row.pop('intervals');roots=row.pop('roots');row.pop('owners')
            ds=sorted(d['duration'] for d in intervals)
            row['noDrain']={'count':len(ds),'max':max(ds,default=0),'p50':ds[len(ds)//2] if ds else 0,'p95':ds[min(len(ds)-1,int(len(ds)*.95))] if ds else 0,'open':sum(x['open'] for x in intervals)}
            row['file']=p.name;row['area']=i;row['topRoots']=sorted(roots,key=lambda x:(-x['ownerSeconds'],-x['stationarySeconds']))[:10]
            byExit={}
            for d in intervals:
                k=f"{d['junction']['x']},{d['junction']['z']}/{d['exitRef']}/{d['lane']}"
                x=byExit.setdefault(k,{'junction':d['junction'],'exitRef':d['exitRef'],'lane':d['lane'],'durations':[],'open':0})
                x['durations'].append(d['duration']);x['open']+=d['open']
            save(out/'distributions'/f'{p.stem}-{i}.json.gz',byExit)
            rows.append(row)
    headlines=[r for r in rows if r['file'].startswith('matrix-')]
    maximum=max((r['noDrain']['max'] for r in headlines),default=0)
    import math
    result={'rows':rows,'harnessRows':sum(r['file'].startswith('harness-') for r in rows),'headlineRows':len(headlines),'headlineMaxNoDrain':maximum,'T_stall':5*math.ceil((maximum+10)/5),'method':'5s root samples; weights capped at threshold crossing; exact membership/no-drain after prepare/update; conservative unknown-route classification'}
    save(out/'summary.json.gz',result)
    print(json.dumps({k:v for k,v in result.items() if k!='rows'}),flush=True)
    return result

def main():
    p=argparse.ArgumentParser();p.add_argument('--source',required=True);p.add_argument('--harness',required=True);p.add_argument('--headline',required=True);p.add_argument('--owner-over',type=float,default=60);p.add_argument('--stationary-over',type=float,default=120);p.add_argument('--sample-seconds',type=float,default=5);p.add_argument('--workers',type=int,default=1);p.add_argument('--out',type=Path,required=True);a=p.parse_args()
    assert a.workers==1,'BASE reserves three slots; census must use one'
    out=a.out.resolve();out.mkdir(parents=True,exist_ok=True)
    assert not (out/'queue.json').exists(),'immutable attempted census label'
    source=Path(a.source).resolve();sealed=SOURCES/('cd12ra-'+out.name+'-base')
    assert not sealed.exists(),'immutable census source'
    shutil.copytree(source/'js',sealed/'js')
    manifest={'label':sealed.name,'source':str(source),'revision':subprocess.check_output(['git','rev-parse','HEAD'],cwd=source,text=True).strip(),'files':{str(p.relative_to(sealed)):digest(p) for p in sorted((sealed/'js').rglob('*.js'))}}
    save(sealed/'manifest.json',manifest);save(out/'source-manifest.json',manifest)
    label=str(out.relative_to(OUT))
    # The original job builder supplies observer, seed, plan, clocks and durations.
    queue=jobs(label,sealed,'harness',a.harness.split(';'))+jobs(label,sealed,'headline',a.headline.split(';'))
    side=out/'sidecars';side.mkdir()
    code=out/'observer-source';code.mkdir()
    for file in ['owners.mjs','geometry.mjs','census_loader.mjs','census_register.mjs','census.py']:shutil.copy2(HERE/file,code/file)
    for job in queue:
        prefix=Path(job['prefix']);name=prefix.parent.name+'-'+prefix.name
        job['command'][2:2]=['--import',str(code/'census_register.mjs')]
        job['env'].update(CD12RA_SOURCE=str(sealed),CD12RA_CENSUS=str(side/(name+'.json.gz')),CD12RA_OWNER=str(a.owner_over),CD12RA_STATIONARY=str(a.stationary_over),CD12RA_SAMPLE=str(a.sample_seconds))
    save(out/'queue.json',queue);save(out/'observer-hashes.json',{str(p.relative_to(ROOT)):digest(p) for p in sorted(HERE.glob('*')) if p.is_file()})
    results=[]
    for job in queue:
        r=launch(job);results.append(r)
        save(out/'progress.json',{'completed':len(results),'total':len(queue),'results':results})
        if r is None or r['exit']!=0:raise RuntimeError('Failed census cell: no retry; '+job['prefix'])
    save(out/'complete.json',{'jobs':len(queue),'failures':[r for r in results if r['exit']!=0]})
    result=summarize(out)
    assert result['harnessRows']==len(a.harness.split(';')) and result['headlineRows']==3*len(a.headline.split(';'))
    equality=compare_raw(OUT/'base-repro',out);save(out/'non-interference.json',equality)
    # BASE may still be completing harness jobs. A missing reference is pending,
    # never a pass; rerun the comparison alone after BASE completes (no samples rerun).
    if not equality['pass']:print('NON_INTERFERENCE_PENDING_OR_FAILED',flush=True)

if __name__=='__main__':main()
