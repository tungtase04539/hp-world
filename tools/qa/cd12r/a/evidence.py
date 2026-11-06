"""P6 load-traced closure/spot evidence and immutable alias certificates."""
import argparse,gzip,json,os,sys,subprocess,shutil,time,math,hashlib
from pathlib import Path
from urllib.parse import urlparse,unquote
HERE=Path(__file__).resolve().parent;ROOT=HERE.parents[3]
os.environ.setdefault('CD9_ATTACH','/work/attach/CD10')
sys.path.insert(0,str(ROOT/'tools/qa'))
from traffic_cd9_run import jobs,launch,save,digest,OUT,SOURCES,FROZEN
from traffic_cd9_analyze import summary,read
sys.path.insert(0,str(ROOT/'tools/qa/cd12b'))
from reproduce import norm,differences

def plan_hash():return hashlib.sha256(gzip.decompress((OUT/'plan.json.gz').read_bytes())).hexdigest()
def source_manifest(root):return {str(p.relative_to(root)):digest(p) for p in sorted((root/'js').rglob('*.js'))}
def canonical_trace(path,source,observed):
    files={};loads=[]
    for line in path.read_text().splitlines():
        r=json.loads(line);u=urlparse(r['url'])
        if u.scheme!='file':loads.append(r);continue
        p=Path(r['generated']['origin']) if r.get('generated') else Path(unquote(u.path));key=str(p);canonical=r['generated']['originHash'] if r.get('generated') else r['diskHash'];wrapper=False
        diskHash=canonical
        for base in [observed,source]:
            if p.is_relative_to(base/'js'):
                rel=p.relative_to(base);key=str(rel);original=source/rel
                assert original.exists(),f'unmapped source {p}'
                canonical=digest(original)
                if p!=original and diskHash!=canonical:
                    assert rel==Path('js/traffic.js'),'unexpected wrapped source'
                    expected=original.read_text().replace('export function createTraffic(','function baseCreateTraffic(')
                    expected+="\nimport {observe} from '"+(ROOT/'tools/qa/traffic_cd9_diagnostic.mjs').as_uri()+"';\nexport function createTraffic(...args){return observe(baseCreateTraffic(...args));}\n"
                    assert p.read_text()==expected,'wrapper differs from unchanged runner'
                    wrapper=True
                break
        if key in files:assert files[key]['sha256']==canonical
        files[key]={'sha256':canonical,'actualPath':str(p),'diskHash':r['diskHash'],'wrapped':wrapper}
        loads.append({**r,'canonical':key,'canonicalHash':canonical})
    # These preloads precede tracer registration; pin their actual bytes, loader
    # and register calls explicitly, while their resolved imports are traced.
    preloads=['tests/net/register.mjs','tests/net/loader.mjs','tools/qa/traffic_cd8_register.mjs','tools/qa/traffic_cd8_loader.mjs']
    for rel in preloads:
        p=ROOT/rel;files[str(p)]={'sha256':digest(p),'actualPath':str(p),'preload':True}
    for p in [HERE/'trace_register.mjs',HERE/'trace_loader.mjs']:
        files[str(p)]={'sha256':digest(p),'actualPath':str(p),'tracer':True}
    return {'files':files,'loads':loads}

def raw_paths(prefix):
    return [p for p in [Path(str(prefix)+'.json.gz'),Path(str(prefix)+'.diag.json.gz')] if p.exists()]

def equal_raw(a,b):
    assert len(a)==len(b) and len(a)>0,'missing raw'
    r=[]
    for p,q in zip(a,b):
        delta=differences(norm(read(p)),norm(read(q)))
        r.append({'before':str(p),'after':str(q),'beforeHash':digest(p),'afterHash':digest(q),'equal':not delta,'differences':delta[:50]})
    return r

def closure(a):
    out=a.out.resolve();assert not (out/'attempt.json').exists(),'immutable closure attempt'
    out.mkdir(parents=True,exist_ok=True);save(out/'attempt.json',vars_json(a))
    runs=[];traces={};raw={};manifests={}
    for name,root in [('before',a.before.resolve()),('after',a.after.resolve())]:
        manifests[name]={'root':str(root),'files':source_manifest(root)}
        for mode in ['plain','traced']:
            label=str((out/name/mode).relative_to(OUT))
            queue=jobs(label,root,'harness',[a.harness])+jobs(label,root,'headline',[a.headline])
            for i,job in enumerate(queue):
                key=f'{name}-{mode}-{i}';trace=out/(key+'.loads.jsonl')
                if mode=='traced':
                    # Register last, so source records include all existing wrappers.
                    idx=next(i for i,v in enumerate(job['command']) if v.endswith('harness.mjs') or v.endswith('traffic_jam_metrics.mjs'))
                    job['command'][idx:idx]=['--import',str(HERE/'trace_register.mjs')]
                    job['env']['CD12RA_TRACE']=str(trace)
                result=launch(job);assert result is not None,'reused attempt prohibited'
                runs.append(result);save(out/'progress.json',runs)
                assert result['exit']==0,'spot failed, no retry'
                paths=raw_paths(job['prefix']);assert len(paths)==(1 if i==0 else 2),'spot output missing'
                raw[key]=paths
                if mode=='traced':traces[f'{name}-{i}']=canonical_trace(trace,root,SOURCES/(root.name+'-observed'))
    comparisons=[]
    for i in range(2):
        for name in ['before','after']:comparisons+=equal_raw(raw[f'{name}-plain-{i}'],raw[f'{name}-traced-{i}'])
        comparisons+=equal_raw(raw[f'before-plain-{i}'],raw[f'after-plain-{i}'])
    hashes=lambda t:{k:v['sha256'] for k,v in t['files'].items()}
    closureEqual=all(hashes(traces[f'before-{i}'])==hashes(traces[f'after-{i}']) for i in range(2))
    runtime={k:v for k,v in hashes(traces['after-0']).items() if k.startswith('js/')}
    runtime.update({k:v for k,v in hashes(traces['after-1']).items() if k.startswith('js/')})
    externals={k:v for t in traces.values() for k,v in hashes(t).items() if not k.startswith('js/')}
    result={'pass':closureEqual and all(r['equal'] for r in comparisons),'closureEqual':closureEqual,'sourceRoots':{'before':str(a.before.resolve()),'after':str(a.after.resolve())},'sourceManifests':manifests,'runtimeClosure':runtime,'externalClosure':externals,'traces':traces,'runs':runs,'scalarEquality':comparisons,'node':subprocess.check_output(['node','--version'],text=True).strip(),'planSHA256':plan_hash(), 'planGzipSHA256':digest(OUT/'plan.json.gz'),'observerHashes':read(OUT/'observer-hashes.json'),'harness':a.harness,'headline':a.headline,'canonicalization':'exact validation of unchanged CD9 traffic wrapper, source disk SHA; actual loaded hashes retained including output transform'}
    save(out/'closure.json',result);print(json.dumps({'pass':result['pass'],'runtimeFiles':len(runtime),'externalFiles':len(externals),'comparisons':len(comparisons)}));return result['pass']

def reuse(a):
    proof=read(a.closure);assert proof['pass'] and proof['closureEqual'],'closure failed'
    assert all(x['equal'] for x in proof['scalarEquality']) and len(proof['scalarEquality'])==9,'incomplete spots'
    origin=a.raw.resolve();out=a.out.resolve()/a.label;target=SOURCES/a.label
    assert not out.exists() and not target.exists(),'new immutable label required'
    manifest=read(origin/'source-manifest.json');files=manifest['files']
    for rel,sha in proof['runtimeClosure'].items():assert files.get(rel)==sha,'raw source not bound to traced closure'
    assert proof['node']==subprocess.check_output(['node','--version'],text=True).strip()
    assert proof['planSHA256']==plan_hash()
    for rel,sha in proof['observerHashes'].items():assert digest(FROZEN/rel)==sha
    for path,sha in proof['externalClosure'].items():assert digest(path)==sha,'external closure changed'
    assert read(origin/'full-complete.json')=={'jobs':66,'failures':[]},'incomplete source matrix'
    expected={f'harness/t{t}-b{i}' for t in [1,3] for i in range(27)}|{f'matrix-{m}/t{t}-s{s}' for m in [15,30] for t in [1,3] for s in [1,2,3]}
    assert len(list(origin.glob('**/*.run.json')))==66
    for prefix in expected:
        r=read(origin/(prefix+'.run.json'));assert r['exit']==0
        d=read(origin/(prefix+'.json.gz'))
        if prefix.startswith('harness/'):
            assert d['frames']==36000 and len(d['cells'])==1 and d['cells'][0]['frames']==36000 and d['minutes']==30
        else:
            m=int(prefix.split('/')[0].split('-')[1]);assert len(d['results'])==3 and all(x['minutes']==m for x in d['results'])
            assert len(read(origin/(prefix+'.diag.json.gz')))==3
    # Bind observed source wrappers to canonical raw source manifests.
    original=Path(read(origin/'full-queue.json')[0]['env']['ROOT']);wrapperManifest=read(original/'manifest.json')
    assert wrapperManifest['diagnostic']==digest(ROOT/'tools/qa/traffic_cd9_diagnostic.mjs')
    assert read(Path(wrapperManifest['source'])/'manifest.json')['files']==files
    destRoot=Path(proof['sourceRoots']['before'])
    assert source_manifest(destRoot)==proof['sourceManifests']['before']['files'],'target root changed'
    shutil.copytree(origin,out);shutil.copytree(destRoot/'js',target/'js')
    source={'label':a.label,'revision':'floor cc18e55e7df7c9a00fbac78012363709991bf24f','files':source_manifest(target),'aliasMeasuredManifest':manifest,'closure':str(a.closure),'closureSHA256':digest(a.closure)}
    save(target/'manifest.json',source)
    # Preserve original raw and .run metadata/source manifest byte for byte;
    # the separate certificate is the target-source binding.
    copied={str(p.relative_to(origin)):digest(p) for p in sorted(origin.rglob('*')) if p.is_file()}
    assert all(digest(out/rel)==sha for rel,sha in copied.items())
    cert={'pass':True,'measuredRawRoot':str(origin),'targetLabel':a.label,'targetSource':str(target),'targetManifestSHA256':digest(target/'manifest.json'),'closureSHA256':digest(a.closure),'copiedHashes':copied,'originalManifest':manifest,'targetFiles':source['files']}
    save(out/'alias-certificate.json',cert);summary(a.label)
    print(json.dumps({'pass':True,'jobs':66,'label':a.label}));return True

def vars_json(a):return {k:str(v) if isinstance(v,Path) else v for k,v in vars(a).items()}
def main():
    p=argparse.ArgumentParser();sub=p.add_subparsers(dest='mode',required=True)
    c=sub.add_parser('closure');c.add_argument('--before',type=Path,required=True);c.add_argument('--after',type=Path,required=True);c.add_argument('--harness',required=True);c.add_argument('--headline',required=True);c.add_argument('--workers',type=int,default=1);c.add_argument('--out',type=Path,required=True)
    r=sub.add_parser('reuse');r.add_argument('--from',dest='raw',type=Path,required=True);r.add_argument('--label',required=True);r.add_argument('--closure',type=Path,required=True);r.add_argument('--out',type=Path,required=True)
    a=p.parse_args();assert getattr(a,'workers',1)==1
    raise SystemExit(0 if (closure(a) if a.mode=='closure' else reuse(a)) else 1)
if __name__=='__main__':main()
