"""Export the actual E1aB history and content-addressed sealed JS sources."""
from common import *
import gzip,hashlib,json,stat,subprocess

destination=OUT/'E1aB/package'
destination.mkdir(parents=True,exist_ok=True)
def git(*args):return subprocess.check_output(['git',*args],cwd=ROOT)
def packed(path,data):
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_bytes(gzip.compress(data,mtime=0))
    return str(path.relative_to(OUT))

head=git('rev-parse','HEAD').decode().strip()
history=git('format-patch','--stdout',BASE+'..HEAD')
packed(destination/'history.patch.gz',history)
changed=git('diff','--name-only',BASE).decode().splitlines()
def allowed(name):
    if name in ['js/traffic.js','KNOWLEDGE.md','docs/E1aB_REPORT.md']:return True
    if name.startswith('tests/net/traffic_cd12a_') and name.endswith('.test.mjs'):return True
    return name.startswith('tools/qa/cd10/cd12a_') and name.endswith(('.mjs','.py'))
assert all(allowed(name) for name in changed),changed
old=git('show',BASE+':KNOWLEDGE.md');current=(ROOT/'KNOWLEDGE.md').read_bytes()
assert current.startswith(old)
assert current[len(old):].decode().count('## E1aB (2026-11-05)')==1
protected=['js/traffic_control.js','js/roadnet.js','tools/process_osm.mjs',
 'tools/qa/cd10/target_graph.mjs','js/mapdata.js','js/buildings_real.js']
assert not git('diff',BASE,'--',*protected)
assert not git('diff',BASE,'--','js/traffic.js'),'No rejected repair may remain'

sources=[]
for manifest in sorted(SOURCES.glob('*/manifest.json')):
    root=manifest.parent;data=json.loads(manifest.read_text());files={}
    for path in sorted((root/'js').rglob('*.js')):
        assert path.is_file() and not path.is_symlink()
        raw=path.read_bytes();sha=hashlib.sha256(raw).hexdigest()
        blob=destination/'blobs'/(sha+'.js.gz')
        if not blob.exists():packed(blob,raw)
        files[str(path.relative_to(root))]=sha
    if 'files' in data:assert files==data['files'],root
    saved=destination/'sources'/(root.name+'.json.gz')
    packed(saved,json.dumps({'source':str(root),'originalManifest':data,'files':files},ensure_ascii=False,indent=1).encode())
    sources.append({'source':str(root),'manifest':str(saved.relative_to(OUT)),'files':len(files)})
for path in sorted(SOURCES.glob('*.mjs')):
    packed(destination/'runners'/(path.name+'.gz'),path.read_bytes())
for path in (destination/'blobs').glob('*.js.gz'):
    assert hashlib.sha256(gzip.decompress(path.read_bytes())).hexdigest()==path.name.split('.')[0]

scope={'base':BASE,'head':head,'changed':changed,'onlyAllowedPaths':True,
 'knowledgeAppendOnly':True,'protectedUnchanged':True,'runtimeEqualsBase':True,
 'worktree':git('status','--porcelain').decode()}
save(OUT/'E1aB/file-scope.json',scope)
save(destination/'sources.json',sources)
save(destination/'README.json',{
 'base':BASE,'head':head,'history':'history.patch.gz',
 'sources':'sources.json','restore':'Each sources/*.json.gz maps js paths to SHA-256. Decompress blobs/<sha>.js.gz into those paths; the original manifest is embedded.',
 'scope':str((OUT/'E1aB/file-scope.json').relative_to(OUT)),
 'note':'Observed/instrumented snapshots are diagnostics; their manifests preserve exact bytes. Absolute hook imports refer to the QA files in the chronological history.'})
inventory=[]
index=destination/'inventory.json.gz'
for path in sorted(OUT.rglob('*')):
    assert not path.is_symlink(),path
    if not path.is_file() or path==index:continue
    assert stat.S_ISREG(path.stat().st_mode),path
    rel=path.relative_to(OUT).as_posix()
    assert len(rel.encode())<=240 and all(len(part.encode())<=99 for part in Path(rel).parts),rel
    inventory.append({'path':rel,'bytes':path.stat().st_size,'sha256':digest(path)})
total=sum(r['bytes'] for r in inventory)
assert total<300*1024*1024,total
packed(index,json.dumps(inventory,ensure_ascii=False).encode())
print(json.dumps({'head':head,'sources':len(sources),'files':len(inventory),'bytes':total,'scope':scope},ensure_ascii=False))
