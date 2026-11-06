"""Fail-closed import-closure/spot proof and immutable full-matrix aliasing."""
import argparse
import copy
import shutil
import subprocess
from common import *

HERE=Path(__file__).resolve().parent
PINNED=[ROOT/'tests/net/register.mjs',ROOT/'tests/net/loader.mjs',
        ROOT/'tools/qa/traffic_cd8_register.mjs',ROOT/'tools/qa/traffic_cd8_loader.mjs',
        ROOT/'tools/qa/traffic_cd9_run.py',ROOT/'tools/qa/traffic_cd9_diagnostic.mjs',
        ROOT/'tools/qa/traffic_cd6_seeded_observer.mjs',ROOT/'tools/qa/traffic_cd8_stream.mjs',
        HERE/'trace_register.mjs',HERE/'trace_loader.mjs']


def canonical_trace(trace,source,original):
    files={};errors=[];records=read_lines(trace)
    for row in records:
        path=Path(row.get('original',row['filename']))
        if row.get('original') and not row.get('transformationValid'):errors.append('invalid generated module '+row['filename'])
        relative=None
        for prefix in (source,SOURCES/(source.name+'-observed')):
            try:relative=path.relative_to(prefix);break
            except ValueError:pass
        if relative is not None:
            assert str(relative).startswith('js/'),relative
            target=original/relative;key=str(relative)
            if not target.exists():errors.append('missing original '+str(target));continue
            canonical=digest(target)
            # Only the known createTraffic diagnostic wrapper may differ.
            if path.name=='traffic.js' and '-observed/' in str(path):
                expected=target.read_text().replace('export function createTraffic(', 'function baseCreateTraffic(')
                expected+='\nimport {observe} from '+repr((ROOT/'tools/qa/traffic_cd9_diagnostic.mjs').as_uri())+';\nexport function createTraffic(...args){return observe(baseCreateTraffic(...args));}\n'
                if path.read_text()!=expected:errors.append('unknown observed transformation '+str(path))
            elif digest(path)!=canonical:errors.append('loaded source differs '+str(path))
        else:key='external:'+str(path);canonical=row['fileHash']
        old=files.get(key)
        if old is not None and old!=canonical:errors.append('inconsistent load '+key)
        files[key]=canonical
    if 'js/traffic.js' not in files or 'js/roadnet.js' not in files:errors.append('incomplete closure')
    return {'files':files,'records':records,'errors':errors,'pass':not errors}


def read_lines(path):
    return [json.loads(s) for s in Path(path).read_text().splitlines()]


def closure(a):
    assert a.workers==1
    out=Path(a.out);assert not out.exists(),'immutable proof directory already attempted'
    out.mkdir(parents=True)
    roots=[Path(a.before).resolve(),Path(a.after).resolve()]
    result={'roots':list(map(str,roots)),'sourceManifests':[hashes(r) for r in roots],
            'node':subprocess.check_output(['node','--version'],text=True).strip(),
            'pinned':{str(p):digest(p) for p in PINNED},'jobs':[],'errors':[]}
    labels={};traces={}
    for i,root in enumerate(roots):
        # Seal copies under unique names: the floor itself remains read-only.
        sealed=SOURCES/('cd12rb-closure-'+out.name+'-'+str(i));assert not sealed.exists()
        shutil.copytree(root/'js',sealed/'js');manifest={'label':sealed.name,'original':str(root),'files':hashes(sealed)}
        save(sealed/'manifest.json',manifest)
        for mode in ('plain','trace'):
            label=str((out/(str(i)+'-'+mode)).relative_to(OUT));labels[i,mode]=label
            queue=jobs(label,sealed,'harness',[a.harness])+jobs(label,sealed,'headline',[a.headline])
            for j in queue:
                kind=Path(j['prefix']).parent.name
                if mode=='trace':
                    trace=out/(f'{i}-{kind}.loads.jsonl')
                    j['command'][1:1]=['--import',str(HERE/'trace_register.mjs')]
                    j['env']['CD12RB_TRACE']=str(trace)
                meta=launch(j);assert meta is not None
                result['jobs'].append(meta);save(out/'progress.json',result)
                if meta['exit']!=0:result['errors'].append('failed '+str(j['prefix']));continue
                if mode=='trace':
                    check=canonical_trace(trace,sealed,root);traces[i,kind]=check
                    save(out/(f'{i}-{kind}.closure.json'),check);result['errors']+=check['errors']
    result['comparisons']={}
    for i in (0,1):result['comparisons'][f'{i}-noninterference']=raw_equal(OUT/labels[i,'plain'],OUT/labels[i,'trace'])
    result['comparisons']['spot']=raw_equal(OUT/labels[0,'plain'],OUT/labels[1,'plain'])
    for k,v in result['comparisons'].items():
        if not v['pass'] or len(v['files'])!=3:result['errors'].append('raw mismatch or incomplete '+k)
    result['closures']={str(i):{k:v['files'] for (n,k),v in traces.items() if n==i} for i in (0,1)}
    if result['closures']['0']!=result['closures']['1']:result['errors'].append('loaded closures differ')
    for i in (0,1):
        if len(result['closures'][str(i)])!=2:result['errors'].append('missing traced jobs')
    result['observerHashes']=read(OUT/'observer-hashes.json');result['planHash']=digest(OUT/'plan.json.gz')
    result['planSemanticHash']=hashlib.sha256(json.dumps(read(OUT/'plan.json.gz'),sort_keys=True).encode()).hexdigest()
    result['pass']=not result['errors'];save(out/'closure.json',result)
    print(json.dumps({'pass':result['pass'],'errors':result['errors']}));return not result['pass']


def reuse(a):
    source=Path(a.from_dir);out=Path(a.out);proof=read(a.closure)
    assert proof['pass'] and not proof['errors'],'closure proof failed'
    assert proof['node']==subprocess.check_output(['node','--version'],text=True).strip()
    assert proof['pinned']=={p:digest(p) for p in proof['pinned']},'proof tooling changed'
    assert proof['observerHashes']==read(OUT/'observer-hashes.json'),'observer changed'
    assert proof['planSemanticHash']==hashlib.sha256(json.dumps(read(OUT/'plan.json.gz'),sort_keys=True).encode()).hexdigest()
    manifest=read(source/'source-manifest.json');assert manifest['files'] in proof['sourceManifests'],'unbound raw source'
    target_index=1-proof['sourceManifests'].index(manifest['files'])
    target_root=Path(proof['roots'][target_index]);assert hashes(target_root)==proof['sourceManifests'][target_index]
    assert read(source/'full-complete.json')=={'jobs':66,'failures':[]}
    runs=list(source.glob('harness/*.run.json'))+list(source.glob('matrix-*/*.run.json'))
    assert len(runs)==66 and all(read(p)['exit']==0 for p in runs),'incomplete runs'
    # Reuse only after the unchanged analyzer/gate has validated all raw cells.
    source_label=str(source.relative_to(OUT))
    env={**os.environ,'CD9_ATTACH':'/work/attach/CD10'}
    subprocess.run(['python3',str(ROOT/'tools/qa/cd10/analyze.py'),'compare',source_label,source_label],env=env,check=True)
    subprocess.run(['python3','/work/attach/CD12Rb-in/check_gate.py',source_label,source_label,'--full'],env=env,check=True)
    dest=out/a.label;assert not dest.exists(),'immutable alias label exists'
    shutil.copytree(source,dest)
    raw_hashes={str(p.relative_to(source)):digest(p) for p in source.rglob('*') if p.is_file()}
    assert raw_hashes=={str(p.relative_to(dest)):digest(p) for p in dest.rglob('*') if p.is_file()}
    sealed=SOURCES/a.label;assert not sealed.exists();shutil.copytree(target_root/'js',sealed/'js')
    target={'label':a.label,'revision':'cc18e55e7df7c9a00fbac78012363709991bf24f','files':hashes(sealed)}
    save(sealed/'manifest.json',target)
    # Raw metadata remains byte-identical, including the original measured
    # source-manifest. The alias certificate separately binds the target tree.
    cert={'source':str(source),'label':a.label,'closure':str(Path(a.closure).resolve()),'closureHash':digest(a.closure),
          'measuredManifest':manifest,'targetManifest':target,'files':raw_hashes,'pass':True}
    save(dest/'alias-certificate.json',cert)
    subprocess.run(['python3',str(ROOT/'tools/qa/cd10/analyze.py'),'compare',source_label,a.label],env=env,check=True)
    subprocess.run(['python3','/work/attach/CD12Rb-in/check_gate.py',source_label,a.label,'--full'],env=env,check=True)
    print(json.dumps({'pass':True,'alias':str(dest),'files':len(raw_hashes)}));return 0


def main():
    p=argparse.ArgumentParser(description=__doc__);s=p.add_subparsers(dest='mode',required=True)
    c=s.add_parser('closure');c.add_argument('--before',required=True);c.add_argument('--after',required=True)
    c.add_argument('--harness',required=True);c.add_argument('--headline',required=True);c.add_argument('--workers',type=int,default=1);c.add_argument('--out',required=True)
    c=s.add_parser('reuse');c.add_argument('--from',dest='from_dir',required=True);c.add_argument('--label',required=True);c.add_argument('--closure',required=True);c.add_argument('--out',required=True)
    a=p.parse_args();raise SystemExit(closure(a) if a.mode=='closure' else reuse(a))


if __name__=='__main__':main()
